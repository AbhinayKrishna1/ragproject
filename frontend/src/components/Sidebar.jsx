import { hueFor } from "../api.js";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

function StatusRow({ label, ok, value, hint }) {
  return (
    <li className="status-row" data-ok={ok ? "true" : "false"} title={hint || ""}>
      <span className="status-dot" aria-hidden="true" />
      <span className="status-label">{label}</span>
      <span className="status-value">{value}</span>
    </li>
  );
}

function PipelineStatus({
  health,
  retrieval,
  onRetrievalChange,
  conflictPrecedence,
  onConflictPrecedenceChange,
  availableScopes = [],
  orgScopeFilter = "",
  onOrgScopeFilterChange,
}) {
  if (!health) return null;
  const modes = health.retrieval?.available_modes || ["bm25"];
  const calibration = health.calibration || {};
  const thresholds = health.thresholds || {};
  return (
    <section className="sidebar-section pipeline" aria-labelledby="pipeline-title">
      <div className="section-head">
        <h2 id="pipeline-title">Pipeline</h2>
      </div>
      <ul className="status-list" id="pipeline-status">
        <StatusRow label="LLM" ok={health.llm?.available} value={health.llm?.model || "not set"} hint={health.llm?.error} />
        <StatusRow
          label="Embeddings"
          ok={modes.length > 1}
          value={health.retrieval?.embedder || "BM25 only"}
          hint={health.retrieval?.error}
        />
        <StatusRow label="NLI verifier" ok={health.nli?.available} value={health.nli?.model || "not set"} hint={health.nli?.error} />
        <StatusRow
          label="Calibration"
          ok={Boolean(calibration.method)}
          value={calibration.method ? `${calibration.method} (n=${calibration.fitted_on})` : "uncalibrated"}
          hint="Fit on labelled validation claims with `experiments calibrate`."
        />
        <StatusRow
          label="Thresholds"
          ok={thresholds.provisional === false}
          value={thresholds.provisional === false ? "tuned" : "provisional"}
          hint="Select on validation data with `experiments tune`, then freeze."
        />
      </ul>
      <label className="field">
        <span>Retrieval</span>
        <select id="retrieval-select" value={retrieval} onChange={(event) => onRetrievalChange(event.target.value)}>
          <option value="auto">Auto ({modes.includes("hybrid") ? "hybrid" : "BM25"})</option>
          {["bm25", "dense", "hybrid"].map((mode) => (
            <option key={mode} value={mode} disabled={!modes.includes(mode)}>
              {mode === "bm25" ? "BM25 (lexical)" : mode === "dense" ? "Dense (Qdrant)" : "Hybrid (RRF)"}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Conflict rule</span>
        <select
          id="conflict-select"
          value={conflictPrecedence}
          onChange={(event) => onConflictPrecedenceChange(event.target.value)}
        >
          <option value="none">Flag unresolved</option>
          <option value="effective_date">Latest effective date</option>
          <option value="version">Highest version</option>
          <option value="priority">Admin priority</option>
        </select>
      </label>
      <label className="field">
        <span>Scope filter</span>
        <select
          id="scope-select"
          value={orgScopeFilter}
          onChange={(event) => onOrgScopeFilterChange(event.target.value)}
        >
          <option value="">All scopes</option>
          {availableScopes.map((scope) => (
            <option key={scope} value={scope}>{scope}</option>
          ))}
          {orgScopeFilter && !availableScopes.includes(orgScopeFilter) && (
            <option value={orgScopeFilter}>{orgScopeFilter}</option>
          )}
        </select>
      </label>
    </section>
  );
}

export default function Sidebar({
  open,
  onClose,
  documents,
  selectedDocIds,
  onToggleDocument,
  onNewChat,
  onAddDocuments,
  onRemove,
  llm,
  health,
  retrieval,
  onRetrievalChange,
  conflictPrecedence,
  onConflictPrecedenceChange,
  availableScopes,
  orgScopeFilter,
  onOrgScopeFilterChange,
  metadata,
  onMetadataChange,
}) {
  return (
    <>
      <aside className={`sidebar${open ? " is-open" : ""}`} aria-label="Sidebar">
        <div className="sidebar-top">
          <a className="brand" href="/" aria-label="Verity home">
            <span className="brand-mark" aria-hidden="true">V</span>
            <span className="brand-name">Verity</span>
          </a>
          <button className="icon-button sidebar-close" type="button" aria-label="Close sidebar" onClick={onClose}>
            ×
          </button>
        </div>

        <button className="new-chat" type="button" onClick={onNewChat}>
          <span className="new-chat-icon" aria-hidden="true">+</span>
          New chat
        </button>

        <section className="sidebar-section" aria-labelledby="library-title">
          <div className="section-head">
            <h2 id="library-title">Library</h2>
            <span className="pill" id="doc-count">{plural(documents.length, "document")}</span>
          </div>

          <ul className="doc-list" aria-label="Uploaded documents">
            {documents.map((doc) => (
              <li className="doc-card" data-testid="doc-card" key={doc.id} style={{ "--hue": hueFor(doc.id) }}>
                <input
                  className="doc-select"
                  type="checkbox"
                  checked={selectedDocIds.includes(doc.id)}
                  onChange={() => onToggleDocument(doc.id)}
                  aria-label={`Select ${doc.name}`}
                />
                <span className="doc-dot" aria-hidden="true">PDF</span>
                <div className="doc-meta">
                  <div className="doc-name" title={doc.name}>{doc.name}</div>
                  <div className="doc-sub">
                    {plural(doc.pages, "page")} · {doc.chunks} passages
                    {doc.version ? ` · ${doc.version}` : ""}
                    {doc.effective_date ? ` · eff. ${doc.effective_date}` : ""}
                    {doc.org_scope ? ` · ${doc.org_scope}` : ""}
                    {doc.priority != null ? ` · p${doc.priority}` : ""}
                  </div>
                </div>
                <button
                  className="doc-remove"
                  type="button"
                  aria-label={`Remove ${doc.name}`}
                  onClick={() => onRemove(doc)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          {documents.length === 0 && (
            <p className="doc-empty" id="doc-empty">No documents yet. Add a PDF to start asking questions.</p>
          )}

          <details className="upload-details">
            <summary>Version, scope &amp; precedence (optional)</summary>
            <div className="field-row">
              <label className="field">
                <span>Version</span>
                <input
                  id="doc-version"
                  value={metadata.version}
                  maxLength={40}
                  placeholder="v2"
                  onChange={(event) => onMetadataChange({ ...metadata, version: event.target.value })}
                />
              </label>
              <label className="field">
                <span>Effective date</span>
                <input
                  id="doc-effective-date"
                  type="date"
                  value={metadata.effectiveDate}
                  onChange={(event) => onMetadataChange({ ...metadata, effectiveDate: event.target.value })}
                />
              </label>
            </div>
            <div className="field-row" style={{ marginTop: 8 }}>
              <label className="field">
                <span>Org scope</span>
                <input
                  id="doc-org-scope"
                  value={metadata.orgScope}
                  maxLength={80}
                  placeholder="engineering"
                  onChange={(event) => onMetadataChange({ ...metadata, orgScope: event.target.value })}
                />
              </label>
              <label className="field">
                <span>Priority (1–100)</span>
                <input
                  id="doc-priority"
                  type="number"
                  min={1}
                  max={100}
                  value={metadata.priority}
                  placeholder="10"
                  onChange={(event) => onMetadataChange({ ...metadata, priority: event.target.value })}
                />
              </label>
            </div>
            <p className="field-hint">Applied to the next PDF you add. Used for scope filtering and resolving conflicts.</p>
          </details>

          <button className="add-docs" type="button" onClick={onAddDocuments}>
            <span aria-hidden="true">⬆</span> Add PDFs
          </button>
        </section>

        <PipelineStatus
          health={health}
          retrieval={retrieval}
          onRetrievalChange={onRetrievalChange}
          conflictPrecedence={conflictPrecedence}
          onConflictPrecedenceChange={onConflictPrecedenceChange}
          availableScopes={availableScopes}
          orgScopeFilter={orgScopeFilter}
          onOrgScopeFilterChange={onOrgScopeFilterChange}
        />

        <p className="sidebar-footer">
          {llm?.available
            ? `PDFs are stored on this machine. Only the passages relevant to a question are sent to ${llm.provider} to write the answer.`
            : "Runs locally. Your documents stay on this machine."}
        </p>
      </aside>
      {open && <div className="scrim" aria-hidden="true" onClick={onClose} />}
    </>
  );
}
