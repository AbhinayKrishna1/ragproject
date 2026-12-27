import { useEffect, useRef, useState } from "react";
import EvidenceCard from "./EvidenceCard.jsx";
import { ClaimList, OutcomeBanner } from "./Verification.jsx";

const SUGGESTIONS = [
  { icon: "◎", text: "What is the main objective?" },
  { icon: "⚑", text: "What are the key limitations?" },
  { icon: "⚙", text: "Summarize the methodology" },
  { icon: "▦", text: "What datasets are used?" },
];

function Welcome({ hasDocuments, onSuggestion }) {
  return (
    <div className="welcome">
      <h1>
        <span className="gradient-text">Hello, researcher.</span>
        <br />
        <span className="welcome-sub">What should we check today?</span>
      </h1>
      <p className="welcome-hint">
        {hasDocuments
          ? "Ask a question and every result comes with the exact passage and page it came from."
          : "Start by adding a PDF with the + button or drop one anywhere on this page."}
      </p>
      <div className="suggestions" aria-label="Example questions">
        {SUGGESTIONS.map((item, index) => (
          <button
            className="suggestion"
            type="button"
            key={item.text}
            style={{ "--hue": 220 + index * 45 }}
            onClick={() => onSuggestion(item.text)}
          >
            <span className="suggestion-text">{item.text}</span>
            <span className="suggestion-icon" aria-hidden="true">{item.icon}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function summary(evidence) {
  if (!evidence.length) {
    return "I couldn't find a passage that matches those words. Try rephrasing, or check that your documents cover this topic.";
  }
  const documents = new Set(evidence.map((item) => item.document_id)).size;
  const passages = `${evidence.length} relevant passage${evidence.length === 1 ? "" : "s"}`;
  return `I found ${passages} in ${documents} document${documents === 1 ? "" : "s"}. Here is the evidence, ranked by relevance:`;
}

// Turns "text [1][2]" into text with clickable citation chips.
function AnswerText({ text, count, onCite }) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(/\[(\d+)\]/g)) {
    const number = Number(match[1]);
    parts.push(text.slice(last, match.index));
    parts.push(
      number >= 1 && number <= count ? (
        <button
          type="button"
          className="cite-chip"
          key={match.index}
          aria-label={`Show source ${number}`}
          onClick={() => onCite(number)}
        >
          {number}
        </button>
      ) : null,
    );
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return <p className="assistant-text answer-text">{parts}</p>;
}

function Draft({ answer, evidence, onCite }) {
  return (
    <details className="draft">
      <summary>Show the unverified draft answer</summary>
      <AnswerText text={answer.text} count={evidence.length} onCite={onCite} />
    </details>
  );
}

function AnswerBlock({ message, onCite }) {
  const { answer, evidence, decision, claims, system } = message;
  if (!answer || answer.status === "disabled") return <p className="assistant-text">{summary(evidence)}</p>;

  if (answer.status === "unavailable") {
    return (
      <>
        <p className="notice is-error llm-warning">
          Language model unavailable{answer.error ? `: ${answer.error}` : "."} Showing evidence only.
        </p>
        <p className="assistant-text">{summary(evidence)}</p>
      </>
    );
  }

  if (answer.status === "insufficient_evidence") {
    return (
      <>
        {decision && <OutcomeBanner decision={decision} />}
        <p className="assistant-text abstain">
          {evidence.length
            ? "I can't answer this from your documents, so I won't guess. These are the closest passages I found:"
            : summary(evidence)}
        </p>
      </>
    );
  }

  const badge = <span className="model-badge">✦ {answer.model}</span>;
  if (system === "llm_only") {
    return (
      <>
        <AnswerText text={answer.text} count={0} onCite={onCite} />
        <div className="answer-meta">
          {badge}
          <span className="unverified-badge">Baseline: LLM only. No documents were used.</span>
        </div>
      </>
    );
  }
  if (!decision) {
    return (
      <>
        <AnswerText text={answer.text} count={evidence.length} onCite={onCite} />
        <div className="answer-meta">
          {badge}
          <span className="unverified-badge">Baseline RAG: claims are not verified. Check the sources below.</span>
        </div>
      </>
    );
  }

  const withheld = message.selective && !message.answered;
  return (
    <>
      <OutcomeBanner decision={decision} />
      {withheld ? (
        <>
          <p className="assistant-text abstain">
            {decision.outcome === "CONTRADICTED"
              ? "The draft answer conflicts with your documents, so I'm not presenting it as an answer. See the flagged claims below."
              : "I can't confirm an answer from your documents, so I won't present one. See what could and couldn't be verified below."}
          </p>
          <Draft answer={answer} evidence={evidence} onCite={onCite} />
        </>
      ) : (
        <AnswerText text={answer.text} count={evidence.length} onCite={onCite} />
      )}
      <ClaimList claims={claims} onCite={onCite} />
      <div className="answer-meta">{badge}</div>
    </>
  );
}

function AssistantMessage({ message, onToast }) {
  const thinking = message.status === "loading";
  const [flashed, setFlashed] = useState(null);

  const showSource = (number) => {
    document.getElementById(`${message.id}-src-${number}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlashed(number);
    setTimeout(() => setFlashed(null), 1400);
  };

  return (
    <article className="message assistant" data-testid="assistant-message" aria-busy={thinking}>
      <div className={`avatar${thinking ? " is-thinking" : ""}`} aria-hidden="true">✦</div>
      <div className="message-body">
        {thinking && (
          <div className="thinking">
            <span className="sr-only">Searching your documents and writing an answer…</span>
            <div className="shimmer-line" />
            <div className="shimmer-line" />
            <div className="shimmer-line short" />
          </div>
        )}
        {message.status === "error" && <p className="notice is-error">{message.error}</p>}
        {message.reply && <p className="assistant-text small-talk">{message.reply}</p>}
        {message.status === "done" && !message.reply && (
          <>
            <AnswerBlock message={message} onCite={showSource} />
            {message.evidence.length > 0 && message.answer && message.answer.status !== "disabled" && (
              <h3 className="sources-title">Sources</h3>
            )}
            <ol className="results">
              {message.evidence.map((item, index) => (
                <EvidenceCard
                  key={item.chunk_id}
                  item={item}
                  index={index}
                  question={message.question}
                  onCopy={onToast}
                  anchorId={`${message.id}-src-${index + 1}`}
                  flash={flashed === index + 1}
                />
              ))}
            </ol>
          </>
        )}
      </div>
    </article>
  );
}

export default function ChatThread({ messages, hasDocuments, onSuggestion, onToast }) {
  const end = useRef(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  if (!messages.length) return <Welcome hasDocuments={hasDocuments} onSuggestion={onSuggestion} />;

  return (
    <div className="thread" aria-live="polite">
      {messages.map((message) =>
        message.role === "user" ? (
          <div className="message user" data-testid="user-message" key={message.id}>
            <p className="bubble">{message.text}</p>
          </div>
        ) : (
          <AssistantMessage key={message.id} message={message} onToast={onToast} />
        ),
      )}
      <div ref={end} />
    </div>
  );
}
