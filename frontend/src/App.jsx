import { useCallback, useEffect, useRef, useState } from "react";
import { askQuestion, deleteDocument, getHealth, listDocuments, uploadDocument } from "./api.js";
import ChatThread from "./components/ChatThread.jsx";
import Composer from "./components/Composer.jsx";
import Sidebar from "./components/Sidebar.jsx";
import { useTheme } from "./hooks.js";

const SYSTEMS = [
  { value: "verified", label: "Verified RAG" },
  { value: "rag", label: "RAG baseline" },
  { value: "llm_only", label: "LLM-only baseline" },
];

function usePersisted(key, initial) {
  const [value, setValue] = useState(() => localStorage.getItem(key) || initial);
  useEffect(() => localStorage.setItem(key, value), [key, value]);
  return [value, setValue];
}

let lastId = 0;
const nextId = () => `id-${++lastId}`;

const GREETING_RE = /^(hi|hello|hey|good (morning|afternoon|evening))[\s!.?]*$/i;
const THANKS_RE = /^(thanks|thank you|thx)[\s!.?]*$/i;

function smallTalkReply(text, hasDocuments) {
  if (GREETING_RE.test(text)) {
    return hasDocuments
      ? "Hi! I'm Verity. Ask a question about your uploaded PDFs and I'll check each claim against the sources."
      : "Hi! I'm Verity. Start by adding a PDF, then ask a question and I'll verify the answer against your documents.";
  }
  if (THANKS_RE.test(text)) {
    return "You're welcome! Let me know if you have another question about your documents.";
  }
  return null;
}

export default function App() {
  const [theme, toggleTheme] = useTheme();
  const [status, setStatus] = useState({ state: "connecting", label: "Connecting…" });
  const [documents, setDocuments] = useState([]);
  const [selectedDocIds, setSelectedDocIds] = useState([]);
  const [health, setHealth] = useState(null);
  const [system, setSystem] = usePersisted("verity-system", "verified");
  const [retrieval, setRetrieval] = usePersisted("verity-retrieval", "auto");
  const [conflictPrecedence, setConflictPrecedence] = usePersisted("verity-conflict-precedence", "none");
  const [orgScopeFilter, setOrgScopeFilter] = usePersisted("verity-org-scope", "");
  const [metadata, setMetadata] = useState({ version: "", effectiveDate: "", orgScope: "", priority: "" });
  const availableScopes = [...new Set(documents.map((doc) => doc.org_scope).filter(Boolean))].sort();
  const llm = health?.llm ?? null;
  const activeSystem = llm?.available ? system : "verified";
  const activeRetrieval = health?.retrieval?.available_modes?.includes(retrieval) ? retrieval : "auto";
  const [uploadNotice, setUploadNotice] = useState({ text: "", error: false });
  const [askNotice, setAskNotice] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [toasts, setToasts] = useState([]);
  const fileInput = useRef(null);
  const dragDepth = useRef(0);
  const busy = messages.some((message) => message.status === "loading");

  const toast = useCallback((text) => {
    const id = nextId();
    setToasts((current) => [...current, { id, text }]);
    setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 2800);
  }, []);

  useEffect(() => {
    listDocuments()
      .then((loaded) => {
        setDocuments(loaded);
        setSelectedDocIds(loaded.map((doc) => doc.id));
        setStatus({ state: "online", label: "Ready" });
      })
      .catch(() => setStatus({ state: "offline", label: "Offline" }));
    getHealth()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const toggleDocument = (id) => {
    setSelectedDocIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const handleUpload = async (files) => {
    const failures = [];
    let uploaded = 0;
    for (const file of files) {
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        failures.push(`${file.name}: only PDF files are supported`);
        continue;
      }
      setUploadNotice({ text: `Reading ${file.name}…`, error: false });
      try {
        const doc = await uploadDocument(file, metadata);
        setDocuments((current) => [...current.filter((item) => item.id !== doc.id), doc]);
        setSelectedDocIds((current) => (current.includes(doc.id) ? current : [...current, doc.id]));
        uploaded += 1;
      } catch (error) {
        failures.push(`${file.name}: ${error.message}`);
      }
    }
    setUploadNotice({ text: failures.join(" · "), error: failures.length > 0 });
    if (uploaded) {
      setAskNotice("");
      setMetadata({ version: "", effectiveDate: "", orgScope: "", priority: "" });
      toast(`${uploaded} document${uploaded === 1 ? "" : "s"} ready`);
    }
  };

  const handleRemove = async (doc) => {
    try {
      await deleteDocument(doc.id);
      setDocuments((current) => current.filter((item) => item.id !== doc.id));
      setSelectedDocIds((current) => current.filter((id) => id !== doc.id));
      toast(`Removed ${doc.name}`);
    } catch (error) {
      setUploadNotice({ text: error.message, error: true });
    }
  };

  const updateMessage = (id, changes) =>
    setMessages((current) => current.map((message) => (message.id === id ? { ...message, ...changes } : message)));

  const handleAsk = async (text) => {
    const question = text.trim();
    setAskNotice("");
    if (!question || busy) return;
    const reply = smallTalkReply(question, documents.length > 0);
    if (reply) {
      setMessages((current) => [
        ...current,
        { id: nextId(), role: "user", text: question },
        { id: nextId(), role: "assistant", status: "done", reply },
      ]);
      setDraft("");
      return;
    }
    if (documents.length === 0 && activeSystem !== "llm_only") {
      setAskNotice("Upload at least one PDF before asking a question.");
      return;
    }
    if (documents.length > 0 && selectedDocIds.length === 0 && activeSystem !== "llm_only") {
      setAskNotice("Select at least one document in the sidebar to query.");
      return;
    }

    const assistantId = nextId();
    setMessages((current) => [
      ...current,
      { id: nextId(), role: "user", text: question },
      { id: assistantId, role: "assistant", status: "loading" },
    ]);
    setDraft("");
    try {
      const result = await askQuestion(question, {
        system: activeSystem,
        retrieval: activeRetrieval,
        documentIds: activeSystem === "llm_only" ? null : selectedDocIds,
        conflictPrecedence,
        orgScope: activeSystem === "llm_only" ? null : (orgScopeFilter || null),
      });
      updateMessage(assistantId, { ...result, status: "done" });
    } catch (error) {
      updateMessage(assistantId, { status: "error", error: error.message });
    }
  };

  const startNewChat = () => {
    setMessages([]);
    setDraft("");
    setAskNotice("");
    setSidebarOpen(false);
  };

  const openFilePicker = () => {
    setSidebarOpen(false);
    fileInput.current.click();
  };

  const hasFiles = (event) => [...event.dataTransfer.types].includes("Files");
  const dragHandlers = {
    onDragEnter: (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      dragDepth.current += 1;
      setDragging(true);
    },
    onDragOver: (event) => {
      if (hasFiles(event)) event.preventDefault();
    },
    onDragLeave: () => {
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDragging(false);
    },
    onDrop: (event) => {
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      const files = [...event.dataTransfer.files];
      if (files.length) handleUpload(files);
    },
  };

  const isDark = theme === "dark";

  return (
    <div className="app" {...dragHandlers}>
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        documents={documents}
        selectedDocIds={selectedDocIds}
        onToggleDocument={toggleDocument}
        onNewChat={startNewChat}
        onAddDocuments={openFilePicker}
        onRemove={handleRemove}
        llm={llm}
        health={health}
        retrieval={activeRetrieval}
        onRetrievalChange={setRetrieval}
        conflictPrecedence={conflictPrecedence}
        onConflictPrecedenceChange={setConflictPrecedence}
        availableScopes={availableScopes}
        orgScopeFilter={orgScopeFilter}
        onOrgScopeFilterChange={setOrgScopeFilter}
        metadata={metadata}
        onMetadataChange={setMetadata}
      />

      <div className="main">
        <div className="aurora" aria-hidden="true"><span /><span /><span /></div>

        <header className="topbar">
          <button
            className="icon-button menu-button"
            type="button"
            aria-label="Open sidebar"
            onClick={() => setSidebarOpen(true)}
          >
            ☰
          </button>
          <div className="topbar-title">
            <span className="topbar-name">Verity</span>
            <span
              className="mode-chip"
              id="llm-chip"
              data-available={llm?.available ? "true" : "false"}
              title={llm?.error || ""}
            >
              {llm?.available ? llm.model : "Evidence search"}
            </span>
            <label className="sr-only" htmlFor="system-select">Answering system</label>
            <select
              id="system-select"
              className="system-select"
              value={activeSystem}
              onChange={(event) => setSystem(event.target.value)}
              disabled={!llm?.available}
              title="Compare the proposed system with the two baselines"
            >
              {SYSTEMS.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </div>
          <div className="topbar-actions">
            <span className="pill pill-live" id="server-status" role="status" data-state={status.state}>
              {status.label}
            </span>
            <button
              className="icon-button"
              id="theme-toggle"
              type="button"
              aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
              onClick={toggleTheme}
            >
              <span aria-hidden="true">{isDark ? "☀" : "☾"}</span>
            </button>
          </div>
        </header>

        <div className="chat-scroll">
          <ChatThread
            messages={messages}
            hasDocuments={documents.length > 0}
            onSuggestion={(text) => {
              setDraft(text);
              handleAsk(text);
            }}
            onToast={toast}
          />
        </div>

        <div className="composer-area">
          {uploadNotice.text && (
            <p className={`notice${uploadNotice.error ? " is-error" : ""}`} id="upload-message" role="status">
              <span>{uploadNotice.text}</span>
              <button
                type="button"
                className="notice-dismiss"
                aria-label="Dismiss"
                onClick={() => setUploadNotice({ text: "", error: false })}
              >
                ×
              </button>
            </p>
          )}
          {askNotice && (
            <p className="notice is-error" id="ask-message" role="alert">
              <span>{askNotice}</span>
            </p>
          )}
          <Composer value={draft} onChange={setDraft} onSend={handleAsk} onAttach={openFilePicker} busy={busy} />
          <p className="disclaimer">
            {!llm?.available
              ? "No language model configured, so Verity shows retrieved passages only. Relevance is a ranking, not a probability of correctness."
              : activeSystem === "verified"
                ? "Each claim is checked against your PDFs by an NLI model. Automated checks can be wrong, so confirm important facts in the cited pages."
                : "Baseline mode: answers are not fact-checked. Confirm them against the sources."}
          </p>
        </div>
      </div>

      <input
        ref={fileInput}
        id="file-input"
        type="file"
        accept="application/pdf,.pdf"
        multiple
        hidden
        onChange={(event) => {
          const files = [...event.target.files];
          event.target.value = "";
          if (files.length) handleUpload(files);
        }}
      />

      {dragging && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-card">
            <span className="drop-icon">⬆</span>
            <strong>Drop PDFs to add them</strong>
            <span>Up to 20 MB each</span>
          </div>
        </div>
      )}

      <div className="toast-region" aria-live="polite">
        {toasts.map((item) => (
          <div className="toast" key={item.id}>{item.text}</div>
        ))}
      </div>
    </div>
  );
}
