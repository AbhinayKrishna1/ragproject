import { expect, test } from "@playwright/test";
import { buildPdf, policyPdf } from "./pdf.js";

test.beforeEach(async ({ page, request }) => {
  // Start every test from an empty library.
  const { documents } = await (await request.get("/api/documents")).json();
  for (const doc of documents) await request.delete(`/api/documents/${doc.id}`);
  await page.goto("/");
  await expect(page.locator("#server-status")).toHaveText("Ready");
});

async function upload(page, file = policyPdf()) {
  await page.locator("#file-input").setInputFiles(file);
  await expect(page.getByTestId("doc-card").filter({ hasText: file.name })).toHaveCount(1);
}

async function ask(page, question) {
  await page.locator("#question").fill(question);
  await page.locator("#question").press("Enter");
}

test("shows the welcome screen with suggestions and an empty library", async ({ page }) => {
  await expect(page).toHaveTitle(/Verity/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hello, researcher.");
  await expect(page.locator(".suggestion")).toHaveCount(4);
  await expect(page.locator("#doc-count")).toHaveText("0 documents");
  await expect(page.locator("#doc-empty")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
});

test("uploads a PDF and lists it in the sidebar library", async ({ page }) => {
  await upload(page);
  const card = page.getByTestId("doc-card");
  await expect(card).toContainText("2 pages");
  await expect(page.locator("#doc-count")).toHaveText("1 document");
  await expect(page.locator("#doc-empty")).toBeHidden();
  await expect(page.locator(".toast")).toContainText("1 document ready");
});

test("answers in the chat thread with cited, highlighted evidence", async ({ page }) => {
  await upload(page);
  await ask(page, "How many days of annual leave do employees receive?");

  await expect(page.getByTestId("user-message")).toHaveText(
    "How many days of annual leave do employees receive?",
  );
  await expect(page.locator("#question")).toHaveValue("");

  const reply = page.getByTestId("assistant-message");
  await expect(reply).toContainText("relevant passage");
  const first = reply.getByTestId("evidence-card").first();
  await expect(first.locator(".citation")).toHaveText("hr-policy.pdf, p. 1");
  await expect(first.locator(".key-sentence")).toContainText("twenty days of annual leave");
  await expect(first.locator("mark").first()).toBeVisible();
  await expect(first.locator(".relevance")).toContainText("100%");

  await first.getByText("Show full passage").click();
  await expect(first.locator(".context")).toBeVisible();
});

test("keeps conversation history and New chat clears it", async ({ page }) => {
  await upload(page);
  await ask(page, "annual leave");
  await expect(page.getByTestId("assistant-message").first().getByTestId("evidence-card").first()).toBeVisible();
  await ask(page, "travel approval");

  await expect(page.getByTestId("user-message")).toHaveCount(2);
  await expect(page.getByTestId("assistant-message")).toHaveCount(2);
  await expect(page.getByTestId("assistant-message").last()).toContainText("relevant passage");

  await page.getByRole("button", { name: "New chat" }).click();
  await expect(page.getByTestId("user-message")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Hello, researcher.");
  await expect(page.getByTestId("doc-card")).toHaveCount(1);
});

test("Shift+Enter adds a new line instead of sending", async ({ page }) => {
  await upload(page);
  await page.locator("#question").fill("annual");
  await page.locator("#question").press("Shift+Enter");
  await page.locator("#question").pressSequentially("leave");

  await expect(page.locator("#question")).toHaveValue("annual\nleave");
  await expect(page.getByTestId("user-message")).toHaveCount(0);
});

test("different documents get different accent colours", async ({ page }) => {
  await upload(page, policyPdf("alpha.pdf"));
  await upload(page, {
    name: "omega-handbook.pdf",
    mimeType: "application/pdf",
    buffer: buildPdf([["Remote work is allowed two days per week."]]),
  });
  const hues = await page
    .getByTestId("doc-card")
    .evaluateAll((cards) => cards.map((card) => card.style.getPropertyValue("--hue")));
  expect(hues).toHaveLength(2);
  expect(new Set(hues).size).toBe(2);
});

test("suggestion cards start a conversation", async ({ page }) => {
  await upload(page);
  await page.getByRole("button", { name: "What is the main objective?" }).click();
  await expect(page.getByTestId("user-message")).toHaveText("What is the main objective?");
  await expect(page.getByTestId("assistant-message")).toHaveAttribute("aria-busy", "false");
});

test("explains when no passage matches", async ({ page }) => {
  await upload(page);
  await ask(page, "quasar nebula");
  await expect(page.getByTestId("assistant-message")).toContainText("couldn't find a passage");
  await expect(page.getByTestId("evidence-card")).toHaveCount(0);
});

test("asks for a document before answering", async ({ page }) => {
  await ask(page, "annual leave");
  await expect(page.locator("#ask-message")).toContainText("Upload at least one PDF");
  await expect(page.getByTestId("user-message")).toHaveCount(0);

  await upload(page);
  await expect(page.locator("#ask-message")).toHaveCount(0);
});

test("rejects non-PDF files with a clear message", async ({ page }) => {
  await page.locator("#file-input").setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not a pdf"),
  });
  await expect(page.locator("#upload-message")).toContainText("only PDF files are supported");
  await expect(page.getByTestId("doc-card")).toHaveCount(0);

  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(page.locator("#upload-message")).toHaveCount(0);
});

test("rejects a file that is named .pdf but is not a PDF", async ({ page }) => {
  await page.locator("#file-input").setInputFiles({
    name: "fake.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("this is plain text"),
  });
  await expect(page.locator("#upload-message")).toContainText("not a valid PDF");
  await expect(page.getByTestId("doc-card")).toHaveCount(0);
});

test("removes a document from the library", async ({ page }) => {
  await upload(page);
  await page.getByRole("button", { name: "Remove hr-policy.pdf" }).click();
  await expect(page.getByTestId("doc-card")).toHaveCount(0);
  await expect(page.locator("#doc-count")).toHaveText("0 documents");
});

test("theme toggle switches and persists across reloads", async ({ page }) => {
  const html = page.locator("html");
  const initial = await html.getAttribute("data-theme");
  const next = initial === "dark" ? "light" : "dark";

  await page.locator("#theme-toggle").click();
  await expect(html).toHaveAttribute("data-theme", next);

  await page.reload();
  await expect(html).toHaveAttribute("data-theme", next);
});

test("neutralises hostile file names (no HTML injection)", async ({ page }) => {
  await page.locator("#file-input").setInputFiles(policyPdf("<img src=x onerror=window.__pwned=1>.pdf"));
  const card = page.getByTestId("doc-card");
  await expect(card).toHaveCount(1);
  await expect(card.locator(".doc-name")).not.toContainText("<");
  await expect(page.locator(".doc-list img")).toHaveCount(0);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
});

test("works on a phone: sidebar drawer and chat fit without horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await upload(page);

  await expect(page.getByTestId("doc-card")).toBeHidden();
  await page.getByRole("button", { name: "Open sidebar" }).click();
  await expect(page.getByTestId("doc-card")).toBeVisible();
  await page.getByRole("button", { name: "Close sidebar" }).click();
  await expect(page.getByTestId("doc-card")).toBeHidden();

  await ask(page, "annual leave");
  await expect(page.getByTestId("evidence-card").first()).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

// Replaces the backend's answer (and optionally the verification result) while keeping real retrieval.
async function mockAnswer(page, answer, extra = {}) {
  await page.route("**/api/ask", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({ response, json: { ...body, answer, ...extra } });
  });
}

const GENERATED = {
  status: "generated",
  model: "llama-3.1-8b-instant",
  text: "Employees receive twenty days of annual leave each year [1].",
  citations: [1],
  error: null,
};

function claim(id, status, { entailment = 0.9, contradiction = 0.02, relevance = 0.8, ...rest } = {}) {
  const best = {
    evidence_index: 1, source_name: "hr-policy.pdf", page_number: 1,
    relevance, entailment, contradiction, neutral: 1 - entailment - contradiction, score: relevance * entailment,
  };
  return {
    id, text: "Employees receive twenty days of annual leave each year.", citations: [1], status,
    raw_score: best.score, confidence: null, best,
    contradicting: status === "contradicted" ? [{ ...best, contradiction: 0.93, entailment: 0.03 }] : [],
    conflict: null, ...rest,
  };
}

const decision = (outcome, reason, counts) => ({
  outcome, reason, supported: 0, contradicted: 0, unresolved: 0, total: 0, ...counts,
});

test("shows a baseline RAG answer with clickable citations", async ({ page }) => {
  await mockAnswer(page, GENERATED, { system: "rag", decision: null, claims: [] });
  await upload(page);
  await ask(page, "How much annual leave do employees get?");

  const reply = page.getByTestId("assistant-message");
  await expect(reply.locator(".answer-text")).toContainText("twenty days of annual leave");
  await expect(reply.locator(".model-badge")).toContainText("llama-3.1-8b-instant");
  await expect(reply.locator(".unverified-badge")).toContainText("Baseline RAG");
  await expect(reply.getByTestId("outcome")).toHaveCount(0);
  await expect(reply.locator(".sources-title").last()).toHaveText("Sources");

  await reply.getByRole("button", { name: "Show source 1" }).click();
  await expect(reply.getByTestId("evidence-card").first()).toHaveClass(/is-flashing/);
});

test("verified answer shows the outcome banner and per-claim support scores", async ({ page }) => {
  await mockAnswer(page, GENERATED, {
    system: "verified", selective: true, answered: true,
    decision: decision("VERIFIED", "All 1 claims are supported by the cited evidence.", { supported: 1, total: 1 }),
    claims: [claim("c1", "supported")],
  });
  await upload(page);
  await ask(page, "How much annual leave do employees get?");

  const reply = page.getByTestId("assistant-message");
  const banner = reply.getByTestId("outcome");
  await expect(banner).toHaveAttribute("data-outcome", "VERIFIED");
  await expect(banner).toContainText("Verified");
  await expect(reply.locator(".answer-text")).toContainText("twenty days");

  const item = reply.getByTestId("claim");
  await expect(item).toHaveAttribute("data-status", "supported");
  await expect(item.locator(".claim-score")).toContainText("Support 0.72 = R 0.80 × E 0.90");
  await expect(item.locator(".claim-score")).toContainText("uncalibrated");

  await item.getByRole("button", { name: "Show evidence for claim c1" }).click();
  await expect(reply.getByTestId("evidence-card").first()).toHaveClass(/is-flashing/);
});

test("withholds a contradicted answer and shows the draft separately", async ({ page }) => {
  await mockAnswer(page, GENERATED, {
    system: "verified", selective: true, answered: false,
    decision: decision("CONTRADICTED", "1 of 1 claims conflict with relevant evidence.", { contradicted: 1, total: 1 }),
    claims: [claim("c1", "contradicted", { entailment: 0.03, contradiction: 0.93 })],
  });
  await upload(page);
  await ask(page, "How much annual leave do employees get?");

  const reply = page.getByTestId("assistant-message");
  await expect(reply.getByTestId("outcome")).toHaveAttribute("data-outcome", "CONTRADICTED");
  await expect(reply.locator(".abstain")).toContainText("conflicts with your documents");
  await expect(reply.getByTestId("claim")).toHaveAttribute("data-status", "contradicted");
  await expect(reply.getByTestId("claim")).toContainText("P(contradiction) 93%");

  const draft = reply.locator("details.draft");
  await expect(draft.locator(".answer-text")).toBeHidden();
  await draft.locator("summary").click();
  await expect(draft.locator(".answer-text")).toContainText("twenty days");
});

test("shows calibrated confidence and unresolved document conflicts", async ({ page }) => {
  await mockAnswer(page, GENERATED, {
    system: "verified", selective: true, answered: false,
    decision: decision("ABSTAIN", "Only 0 of 1 claims are supported by the evidence.", { unresolved: 1, total: 1 }),
    claims: [claim("c1", "unresolved", {
      confidence: 0.41,
      conflict: { documents: ["policy-2023.pdf", "policy-2024.pdf"], authoritative: null },
    })],
  });
  await upload(page);
  await ask(page, "How much annual leave do employees get?");

  const reply = page.getByTestId("assistant-message");
  await expect(reply.getByTestId("outcome")).toHaveAttribute("data-outcome", "ABSTAIN");
  await expect(reply.locator(".abstain")).toContainText("can't confirm");
  await expect(reply.locator(".claim-score")).toHaveText("Calibrated confidence 41%");
  await expect(reply.locator(".claim-conflict")).toContainText("policy-2023.pdf, policy-2024.pdf");
  await expect(reply.locator(".claim-conflict")).toContainText("left unresolved");
});

test("sidebar reports which pipeline components are available", async ({ page }) => {
  const status = page.locator("#pipeline-status");
  await expect(status.locator(".status-row")).toHaveCount(5);
  await expect(status.locator(".status-row").filter({ hasText: "LLM" })).toHaveAttribute("data-ok", "false");
  await expect(status.locator(".status-row").filter({ hasText: "NLI verifier" })).toHaveAttribute("data-ok", "false");
  await expect(page.locator("#retrieval-select option[value='dense']")).toBeDisabled();
  await expect(page.locator("#system-select")).toBeDisabled();
});

test("re-uploading identical content replaces the earlier copy", async ({ page }) => {
  await upload(page, policyPdf("first.pdf"));
  await upload(page, policyPdf("renamed-copy.pdf"));
  await expect(page.getByTestId("doc-card")).toHaveCount(1);
  await expect(page.locator("#doc-count")).toHaveText("1 document");
});

test("stores version and effective date with an uploaded document", async ({ page }) => {
  await page.locator(".upload-details summary").click();
  await page.locator("#doc-version").fill("v2");
  await page.locator("#doc-effective-date").fill("2024-04-01");
  await upload(page);
  const card = page.getByTestId("doc-card");
  await expect(card).toContainText("v2");
  await expect(card).toContainText("2024-04-01");
  await expect(page.locator("#doc-version")).toHaveValue("");
});

test("abstains instead of guessing when evidence is insufficient", async ({ page }) => {
  await mockAnswer(page, { status: "insufficient_evidence", model: "qwen2.5:3b", text: "", citations: [], error: null });
  await upload(page);
  await ask(page, "annual leave");
  await expect(page.locator(".abstain")).toContainText("won't guess");
  await expect(page.getByTestId("evidence-card").first()).toBeVisible();
});

test("falls back to evidence when the local model is unavailable", async ({ page }) => {
  await mockAnswer(page, {
    status: "unavailable",
    model: "qwen2.5:3b",
    text: "",
    citations: [],
    error: "Could not reach Ollama.",
  });
  await upload(page);
  await ask(page, "annual leave");
  await expect(page.locator(".llm-warning")).toContainText("Could not reach Ollama");
  await expect(page.getByTestId("evidence-card").first()).toBeVisible();
});

test("replies to greetings instantly, even before any PDF is uploaded", async ({ page }) => {
  await ask(page, "hello");
  await expect(page.getByTestId("user-message")).toHaveText("hello");
  await expect(page.locator(".small-talk")).toContainText("I'm Verity");
  await expect(page.locator(".small-talk")).toContainText("adding a PDF");
  await expect(page.locator("#ask-message")).toHaveCount(0);

  await ask(page, "thank you");
  await expect(page.locator(".small-talk").last()).toContainText("You're welcome");
  await expect(page.locator(".disclaimer")).toContainText("No language model configured");
});

test("filters retrieval by organization scope", async ({ page }) => {
  await page.locator(".upload-details summary").click();
  await page.locator("#doc-org-scope").fill("hr");
  await upload(page, {
    name: "hr-leave.pdf",
    mimeType: "application/pdf",
    buffer: buildPdf([["Annual leave is twenty days for permanent staff."]]),
  });

  await page.locator("#doc-org-scope").fill("engineering");
  await upload(page, {
    name: "eng-leave.pdf",
    mimeType: "application/pdf",
    buffer: buildPdf([["Annual leave is thirty days for engineering staff."]]),
  });

  await page.locator("#scope-select").selectOption("engineering");
  await ask(page, "How many days of annual leave?");

  const reply = page.getByTestId("assistant-message");
  await expect(reply.getByTestId("evidence-card").first()).toContainText("eng-leave.pdf");
  await expect(reply).not.toContainText("hr-leave.pdf");
});
