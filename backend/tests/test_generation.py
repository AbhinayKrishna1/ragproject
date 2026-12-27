import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import httpx

from confidence_rag.generation import (
    GenerationError,
    OpenAICompatibleGenerator,
    generator_from_env,
    load_env_file,
)


def generator() -> OpenAICompatibleGenerator:
    return OpenAICompatibleGenerator("openai", "sk-test", "https://llm.example/v1/", "test-model")


class OpenAICompatibleGeneratorTests(unittest.TestCase):
    def test_sends_chat_request_with_bearer_key_and_returns_content(self) -> None:
        reply = httpx.Response(200, json={"choices": [{"message": {"content": "Twenty days [1]."}}]})
        with mock.patch("confidence_rag.generation.httpx.post", return_value=reply) as post:
            self.assertEqual(generator().complete("system", "prompt"), "Twenty days [1].")

        url = post.call_args.args[0]
        kwargs = post.call_args.kwargs
        self.assertEqual(url, "https://llm.example/v1/chat/completions")
        self.assertEqual(kwargs["headers"]["Authorization"], "Bearer sk-test")
        self.assertEqual(kwargs["json"]["model"], "test-model")
        self.assertEqual(kwargs["json"]["temperature"], 0)

    def test_provider_errors_become_generation_errors_without_leaking_the_key(self) -> None:
        reply = httpx.Response(401, json={"error": {"message": "Incorrect API key provided"}})
        with mock.patch("confidence_rag.generation.httpx.post", return_value=reply):
            with self.assertRaises(GenerationError) as caught:
                generator().complete("system", "prompt")
        self.assertIn("HTTP 401: Incorrect API key provided", str(caught.exception))
        self.assertNotIn("sk-test", str(caught.exception))

    def test_network_failures_become_generation_errors(self) -> None:
        with mock.patch("confidence_rag.generation.httpx.post", side_effect=httpx.ConnectError("down")):
            with self.assertRaisesRegex(GenerationError, "Could not reach openai"):
                generator().complete("system", "prompt")

    def test_retries_transient_429_and_succeeds(self) -> None:
        sleeps: list[float] = []
        gen = OpenAICompatibleGenerator(
            "gemini",
            "sk-test",
            "https://llm.example/v1/",
            "model-a",
            sleep=sleeps.append,
            clock=lambda: 0.0,
        )
        rate_limited = httpx.Response(
            429,
            json={"error": {"message": "Rate limit reached, please retry in 0.5s."}},
        )
        ok = httpx.Response(200, json={"choices": [{"message": {"content": "Answer [1]."}}]})
        with mock.patch("confidence_rag.generation.httpx.post", side_effect=[rate_limited, ok]):
            self.assertEqual(gen.complete("system", "prompt"), "Answer [1].")
        self.assertEqual(sleeps, [0.5])

    def test_quota_429_skips_sleep_falls_back_to_next_model_and_cools_down_primary(self) -> None:
        sleeps: list[float] = []
        now = [100.0]
        gen = OpenAICompatibleGenerator(
            "gemini",
            "sk-test",
            "https://llm.example/v1/",
            "model-a",
            fallback_models=["model-b"],
            cooldown_seconds=300.0,
            sleep=sleeps.append,
            clock=lambda: now[0],
        )
        quota_429 = httpx.Response(
            429,
            json={"error": {"message": "You exceeded your current quota, please check your plan and billing details."}},
        )
        ok = httpx.Response(200, json={"choices": [{"message": {"content": "Fallback ok."}}]})
        with mock.patch("confidence_rag.generation.httpx.post", side_effect=[quota_429, ok]) as post:
            self.assertEqual(gen.complete("system", "prompt"), "Fallback ok.")
        self.assertEqual(sleeps, [])
        self.assertEqual(gen.model, "model-b")
        self.assertEqual([call.kwargs["json"]["model"] for call in post.call_args_list], ["model-a", "model-b"])

        # Subsequent call within cooldown sends model-b first without calling model-a.
        with mock.patch("confidence_rag.generation.httpx.post", return_value=ok) as post2:
            self.assertEqual(gen.complete("system", "prompt"), "Fallback ok.")
        self.assertEqual([call.kwargs["json"]["model"] for call in post2.call_args_list], ["model-b"])

        # After cooldown expires, model-a is tried first again.
        now[0] += 301.0
        with mock.patch("confidence_rag.generation.httpx.post", return_value=ok) as post3:
            self.assertEqual(gen.complete("system", "prompt"), "Fallback ok.")
        self.assertEqual([call.kwargs["json"]["model"] for call in post3.call_args_list], ["model-a"])
        self.assertEqual(gen.model, "model-a")

    def test_gemini_retries_without_reasoning_effort_on_400(self) -> None:
        gen = OpenAICompatibleGenerator("gemini", "sk-test", "https://llm.example/v1/", "gemini-2.0-flash")
        bad_param = httpx.Response(400, json={"error": {"message": 'Unknown name "reasoning_effort"'}})
        ok = httpx.Response(200, json={"choices": [{"message": {"content": "Ok without reasoning."}}]})
        with mock.patch("confidence_rag.generation.httpx.post", side_effect=[bad_param, ok]) as post:
            self.assertEqual(gen.complete("system", "prompt"), "Ok without reasoning.")
        self.assertIn("reasoning_effort", post.call_args_list[0].kwargs["json"])
        self.assertNotIn("reasoning_effort", post.call_args_list[1].kwargs["json"])

    def test_raises_with_tried_models_when_all_fallbacks_exhausted(self) -> None:
        gen = OpenAICompatibleGenerator(
            "gemini",
            "sk-test",
            "https://llm.example/v1/",
            "model-a",
            fallback_models=["model-b"],
            sleep=lambda _: None,
            clock=lambda: 0.0,
        )
        quota_429 = httpx.Response(
            429,
            json={"error": {"message": "You exceeded your current quota, please check your plan and billing details."}},
        )
        with mock.patch("confidence_rag.generation.httpx.post", return_value=quota_429):
            with self.assertRaises(GenerationError) as caught:
                gen.complete("system", "prompt")
        self.assertIn("(tried model-a, model-b)", str(caught.exception))
        self.assertNotIn("sk-test", str(caught.exception))


class ConfigurationTests(unittest.TestCase):
    def test_no_key_means_no_generator(self) -> None:
        with mock.patch.dict(os.environ, {"LLM_PROVIDER": "openai", "LLM_API_KEY": ""}, clear=True):
            self.assertIsNone(generator_from_env())

    def test_provider_preset_and_overrides(self) -> None:
        env = {"LLM_PROVIDER": "groq", "LLM_API_KEY": "key", "LLM_MODEL": "custom"}
        with mock.patch.dict(os.environ, env, clear=True):
            configured = generator_from_env()
        self.assertEqual(configured.base_url, "https://api.groq.com/openai/v1")
        self.assertEqual(configured.model, "custom")

    def test_generator_from_env_wires_gemini_fallbacks_and_override(self) -> None:
        with mock.patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "LLM_API_KEY": "key"}, clear=True):
            default_gen = generator_from_env()
        self.assertEqual(default_gen.model, "gemini-3.5-flash-lite")
        self.assertIn("gemini-2.5-flash", default_gen.models)

        env = {
            "LLM_PROVIDER": "gemini",
            "LLM_API_KEY": "key",
            "LLM_MODEL": "gemini-3.1-flash-lite",
            "LLM_FALLBACK_MODELS": "gemini-2.5-flash-lite, gemini-2.0-flash",
        }
        with mock.patch.dict(os.environ, env, clear=True):
            custom_gen = generator_from_env()
        self.assertEqual(custom_gen.models, ["gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.0-flash"])

    def test_env_file_does_not_override_real_environment(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / ".env"
            path.write_text('# comment\nLLM_API_KEY="from-file"\nLLM_MODEL=file-model\n')
            with mock.patch.dict(os.environ, {"LLM_MODEL": "from-shell"}, clear=True):
                load_env_file(path)
                self.assertEqual(os.environ["LLM_API_KEY"], "from-file")
                self.assertEqual(os.environ["LLM_MODEL"], "from-shell")
