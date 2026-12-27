const OUTCOMES = {
  VERIFIED: { icon: "✓", label: "Verified", tone: "good" },
  PARTIALLY_SUPPORTED: { icon: "◐", label: "Partially supported", tone: "warn" },
  CONTRADICTED: { icon: "✕", label: "Contradicted", tone: "bad" },
  ABSTAIN: { icon: "∅", label: "Abstained", tone: "muted" },
};

const CLAIM_STATUS = {
  supported: { label: "Supported", tone: "good" },
  contradicted: { label: "Contradicted", tone: "bad" },
  unresolved: { label: "Unresolved", tone: "warn" },
  unverified: { label: "No evidence", tone: "muted" },
  verification_unavailable: { label: "Verification unavailable", tone: "muted" },
  not_checked: { label: "Not checked", tone: "muted" },
};

const pct = (value) => `${Math.round(value * 100)}%`;

export function OutcomeBanner({ decision }) {
  const outcome = OUTCOMES[decision.outcome] || OUTCOMES.ABSTAIN;
  return (
    <div className="outcome" data-tone={outcome.tone} data-testid="outcome" data-outcome={decision.outcome}>
      <span className="outcome-icon" aria-hidden="true">{outcome.icon}</span>
      <div>
        <strong>{outcome.label}</strong>
        <span className="outcome-reason">{decision.reason}</span>
      </div>
      {decision.total > 0 && (
        <div className="outcome-meter" aria-label={`${decision.supported} of ${decision.total} claims supported`}>
          <span style={{ flex: decision.supported }} data-tone="good" />
          <span style={{ flex: decision.unresolved }} data-tone="warn" />
          <span style={{ flex: decision.contradicted }} data-tone="bad" />
        </div>
      )}
    </div>
  );
}

function Score({ claim }) {
  if (claim.raw_score == null) return null;
  const best = claim.best;
  if (claim.confidence != null) {
    return (
      <span className="claim-score" title="Calibrated on labelled validation claims.">
        Calibrated confidence {pct(claim.confidence)}
      </span>
    );
  }
  return (
    <span
      className="claim-score"
      title="Heuristic support score C = R × E (evidence relevance × NLI entailment). Not a probability; it becomes one only after calibration."
    >
      Support {claim.raw_score.toFixed(2)} = R {best.relevance.toFixed(2)} × E {best.entailment.toFixed(2)}
      <em> · uncalibrated</em>
    </span>
  );
}

function Conflict({ conflict }) {
  if (!conflict) return null;
  return (
    <p className="claim-conflict" role="note">
      ⚠ Documents disagree: {conflict.documents.join(", ")}.{" "}
      {conflict.authoritative
        ? `Using the latest effective date: ${conflict.authoritative}.`
        : "No precedence rule applies, so this conflict is left unresolved."}
    </p>
  );
}

export function ClaimList({ claims, onCite }) {
  if (!claims?.length) return null;
  return (
    <section className="claims" aria-label="Claim verification">
      <h3 className="sources-title">Claims checked</h3>
      <ol className="claim-list">
        {claims.map((claim) => {
          const status = CLAIM_STATUS[claim.status] || CLAIM_STATUS.unresolved;
          const source = claim.contradicting?.[0] || claim.best;
          return (
            <li className="claim" key={claim.id} data-testid="claim" data-status={claim.status} data-tone={status.tone}>
              <span className="claim-status">{status.label}</span>
              <p className="claim-text">{claim.text}</p>
              <div className="claim-meta">
                <Score claim={claim} />
                {source && (
                  <button
                    type="button"
                    className="claim-source"
                    onClick={() => onCite(source.evidence_index)}
                    aria-label={`Show evidence for claim ${claim.id}`}
                  >
                    {source.source_name} · p.{source.page_number}
                  </button>
                )}
                {claim.status === "contradicted" && source && (
                  <span className="claim-score">P(contradiction) {pct(source.contradiction)}</span>
                )}
              </div>
              <Conflict conflict={claim.conflict} />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
