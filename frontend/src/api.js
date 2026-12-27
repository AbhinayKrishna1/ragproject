export async function request(path, options) {
  const response = await fetch(path, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Request failed (${response.status})`);
  return payload;
}

export const getHealth = () => request("/api/health");

export const listDocuments = async () => (await request("/api/documents")).documents;

export async function uploadDocument(file, metadata = {}) {
  const body = new FormData();
  body.append("file", file);
  if (metadata.version) body.append("version", metadata.version);
  if (metadata.effectiveDate) body.append("effective_date", metadata.effectiveDate);
  return (await request("/api/documents", { method: "POST", body })).document;
}

export const deleteDocument = (id) => request(`/api/documents/${id}`, { method: "DELETE" });

export const askQuestion = (question, { system = "verified", retrieval = "auto" } = {}) =>
  request("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, top_k: 5, system, retrieval: retrieval === "auto" ? null : retrieval }),
  });

// Stable, distinct colour per document derived from its id.
export function hueFor(id) {
  let hash = 0;
  for (const character of id) hash = (hash * 31 + character.charCodeAt(0)) % 360;
  return hash;
}

export function queryTerms(question) {
  const unique = new Set(question.toLowerCase().match(/[a-z0-9]+/g) || []);
  return [...unique].filter((term) => term.length > 2);
}
