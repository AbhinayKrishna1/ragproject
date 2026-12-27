import { useEffect, useState } from "react";
import { hueFor, queryTerms } from "../api.js";

function Highlighted({ text, terms }) {
  if (!terms.length) return text;
  const pattern = new RegExp(`\\b(${terms.join("|")})\\b`, "gi");
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    parts.push(text.slice(last, match.index));
    parts.push(<mark key={match.index}>{match[0]}</mark>);
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}

export default function EvidenceCard({ item, index, question, onCopy, anchorId, flash }) {
  const terms = queryTerms(question);
  const percent = Math.round(item.relative_score * 100);
  const citation = `${item.source_name}, p. ${item.page_number}`;
  const [barWidth, setBarWidth] = useState(0);

  // Mount at 0% then grow, so the relevance bar animates in.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setBarWidth(percent));
    return () => cancelAnimationFrame(frame);
  }, [percent]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(citation);
      onCopy("Citation copied");
    } catch {
      onCopy("Copy is not available in this browser");
    }
  };

  return (
    <li
      className={`result${flash ? " is-flashing" : ""}`}
      id={anchorId}
      data-testid="evidence-card"
      style={{ "--hue": hueFor(item.document_id), "--i": index }}
    >
      <div className="result-top">
        <span className="rank">{index + 1}</span>
        <span className="citation">{citation}</span>
        <button className="copy" type="button" onClick={copy}>Copy citation</button>
      </div>
      <p className="key-sentence">
        <Highlighted text={item.key_sentence} terms={terms} />
      </p>
      <details>
        <summary>Show full passage</summary>
        <p className="context">
          <Highlighted text={item.text} terms={terms} />
        </p>
      </details>
      <div className="relevance">
        <span>Relative relevance</span>
        <div className="relevance-track">
          <div className="relevance-fill" style={{ width: `${barWidth}%` }} />
        </div>
        <span>{percent}%</span>
      </div>
    </li>
  );
}
