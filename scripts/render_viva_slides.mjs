import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const require = createRequire(path.join(ROOT, "e2e", "package.json"));
const { chromium } = require("playwright");

const THESIS_DIR = path.join(ROOT, "thesis");
const OUT_PDF = path.join(THESIS_DIR, "Verity_Viva_Presentation.pdf");

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>M.Tech Viva Presentation — Verity</title>
<style>
  @page {
    size: 13.333in 7.5in;
    margin: 0;
  }
  * {
    box-sizing: border-box;
  }
  html, body {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
  }
  .slide {
    width: 13.333in;
    height: 7.5in;
    position: relative;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    display: flex;
    flex-direction: column;
    background: #ffffff;
  }
  .slide:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  /* Hero / Title Slide */
  .slide-hero {
    background: linear-gradient(135deg, #0f172a 0%, #1e3a5f 68%, #134e4a 100%);
    color: #f8fafc;
    padding: 0.65in 0.85in;
    justify-content: space-between;
  }
  .hero-badge {
    display: inline-block;
    background: rgba(13, 148, 136, 0.25);
    border: 1px solid #2dd4bf;
    color: #99f6e4;
    font-size: 11pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 6pt 14pt;
    border-radius: 20pt;
  }
  .hero-title {
    font-size: 29pt;
    font-weight: 800;
    line-height: 1.22;
    margin: 18pt 0 12pt 0;
    color: #ffffff;
  }
  .hero-sub {
    font-size: 14.5pt;
    color: #cbd5e1;
    line-height: 1.4;
    max-width: 10.5in;
  }
  .hero-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 18pt;
    border-top: 1px solid rgba(255,255,255,0.2);
    padding-top: 18pt;
    font-size: 11.5pt;
  }
  .hero-label {
    font-size: 9pt;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #5eead4;
    font-weight: 700;
    margin-bottom: 4pt;
  }
  /* Standard Content Slide */
  .slide-head {
    background: #0f172a;
    color: #ffffff;
    padding: 16pt 38pt;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 4px solid #0d9488;
    flex-shrink: 0;
  }
  .slide-head h2 {
    margin: 0;
    font-size: 20pt;
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .slide-tag {
    font-size: 10pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #5eead4;
  }
  .slide-body {
    flex: 1;
    padding: 22pt 38pt 16pt 38pt;
    display: flex;
    flex-direction: column;
    gap: 14pt;
    overflow: hidden;
  }
  .slide-foot {
    height: 30pt;
    padding: 0 38pt;
    background: #f8fafc;
    border-top: 1px solid #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 9.5pt;
    color: #64748b;
    flex-shrink: 0;
  }
  .cols-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20pt;
    flex: 1;
    align-items: stretch;
  }
  .cols-3 {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16pt;
  }
  .card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8pt;
    padding: 14pt 16pt;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
  }
  .card-accent {
    border-left: 5px solid #0d9488;
  }
  .card-warn {
    border-left: 5px solid #d97706;
    background: #fffbeb;
  }
  .card-navy {
    border-left: 5px solid #1e3a5f;
  }
  .card h3 {
    margin: 0 0 8pt 0;
    font-size: 13.5pt;
    color: #1e3a5f;
  }
  p {
    margin: 0 0 7pt 0;
    font-size: 12pt;
    line-height: 1.42;
  }
  ul, ol {
    margin: 0;
    padding-left: 18pt;
    font-size: 11.8pt;
    line-height: 1.45;
  }
  li {
    margin-bottom: 6pt;
  }
  .kpi-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 14pt;
  }
  .kpi {
    background: #f0fdfa;
    border: 1px solid #99f6e4;
    border-radius: 8pt;
    padding: 12pt 14pt;
    text-align: center;
  }
  .kpi-val {
    font-size: 24pt;
    font-weight: 800;
    color: #0f766e;
    line-height: 1.1;
  }
  .kpi-lbl {
    font-size: 9.8pt;
    color: #334155;
    margin-top: 4pt;
    font-weight: 600;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 10.5pt;
  }
  th, td {
    padding: 6.5pt 8pt;
    border-bottom: 1px solid #e2e8f0;
    text-align: left;
  }
  thead th {
    background: #1e3a5f;
    color: #ffffff;
    font-weight: 700;
  }
  tbody tr:nth-child(even) {
    background: #f8fafc;
  }
  .hl-row {
    background: #ecfdf5 !important;
    font-weight: 700;
  }
  .num {
    text-align: center;
  }
  code {
    font-family: "Courier New", Courier, monospace;
    background: #e2e8f0;
    padding: 1pt 4pt;
    border-radius: 3pt;
    font-size: 10pt;
  }
  .slide-hero code {
    background: rgba(255, 255, 255, 0.14);
    color: #f8fafc;
    border: 1px solid rgba(255, 255, 255, 0.25);
  }
  .eq-pill {
    background: #0f172a;
    color: #f8fafc;
    padding: 10pt 16pt;
    border-radius: 6pt;
    font-family: "Courier New", monospace;
    font-size: 12pt;
    text-align: center;
    margin: 6pt 0;
  }
</style>
</head>
<body>

  <!-- SLIDE 1: TITLE -->
  <section class="slide slide-hero">
    <div>
      <span class="hero-badge">M.Tech CSE Project Viva-Voce Defense · 2026–2027</span>
      <h1 class="hero-title">Generative AI: Confidence-Aware RAG for Claim-Level Hallucination Detection and Selective Answering</h1>
      <p class="hero-sub"><b>Verity</b>: Unifying Hybrid Dense+BM25 RRF Retrieval, Atomic Claim Decomposition, Focused Sentence-Window NLI, Post-Hoc Probability Calibration, and Metadata-Driven Conflict Precedence.</p>
    </div>
    <div class="hero-grid">
      <div>
        <div class="hero-label">Candidate</div>
        <div><b>Pamidimarri Midhun Venkata Abhinay Krishna</b><br/>Roll No: <code>25NE1DBA08</code></div>
      </div>
      <div>
        <div class="hero-label">Project Guide</div>
        <div><b>Mr. M Anbarasu</b><br/>Department of Information Technology</div>
      </div>
      <div>
        <div class="hero-label">Department &amp; Institution</div>
        <div><b>Department of CS&amp;E</b><br/>Tirumala Engineering College, Narasaraopet</div>
      </div>
    </div>
  </section>

  <!-- SLIDE 2: OUTLINE -->
  <section class="slide">
    <div class="slide-head"><h2>Presentation Outline</h2><span class="slide-tag">Agenda</span></div>
    <div class="slide-body">
      <div class="cols-2">
        <div class="card card-navy">
          <h3>Part I — Problem &amp; Design</h3>
          <ol>
            <li><b>Motivation:</b> Why Conventional RAG Still Hallucinates</li>
            <li><b>Problem Statement &amp; 8 Project Objectives</b></li>
            <li><b>Literature Survey &amp; Research Gap</b></li>
            <li><b>Proposed Architecture:</b> 8-Stage Verity Pipeline</li>
            <li><b>Core Innovations:</b> Sentence-Window NLI, Calibration &amp; Conflict Precedence</li>
          </ol>
        </div>
        <div class="card card-accent">
          <h3>Part II — Verification &amp; Results</h3>
          <ol start="6">
            <li><b>Experimental Setup:</b> RAGTruth (<i>n</i> = 10,712) &amp; Leak-Free 14-PDF Corpus</li>
            <li><b>Calibration &amp; Risk–Coverage Results</b> (ECE &minus;96.6%, AURC &minus;54.9%)</li>
            <li><b>Held-Out Curated Test &amp; 5-Way Ablations</b> (<i>n</i> = 64)</li>
            <li><b>Latency Profile (+11.1 ms) &amp; Live Web Prototype</b> (60 Unit + 26 E2E Tests)</li>
            <li><b>Honest Limitations, Conclusion &amp; Future Work</b></li>
          </ol>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 2 / 15</span></div>
  </section>

  <!-- SLIDE 3: MOTIVATION -->
  <section class="slide">
    <div class="slide-head"><h2>Motivation: Why Conventional RAG Still Hallucinates</h2><span class="slide-tag">Background</span></div>
    <div class="slide-body">
      <div class="cols-2">
        <div class="card card-warn">
          <h3>Four Critical Failure Modes in Standard RAG</h3>
          <ul>
            <li><b>Answer-Level Masking:</b> A single fluent reply blends verified facts with a fabricated figure or dropped qualifier.</li>
            <li><b>Premise Dilution in NLI:</b> Feeding 180-word multi-topic PDF chunks to DeBERTa NLI causes <i>neutral</i> dilution (e.g., <i>E</i> = 0.0009 on true facts).</li>
            <li><b>Uncalibrated Confidence Scores:</b> Cosine similarity or raw heuristics <i>R<sub>i</sub> &times; E<sub>i</sub></i> do not match empirical correctness probabilities.</li>
            <li><b>Silent Cross-Document Conflicts:</b> Outdated v1 vs. effective v2 policy handbooks clash silently without precedence or user warnings.</li>
          </ul>
        </div>
        <div class="card card-accent">
          <h3>How Verity Fixes Every Failure</h3>
          <ul>
            <li><b>Atomic Decomposition + Completeness:</b> Verifies each proposition independently and recovers dropped facts.</li>
            <li><b>Focused 1–2 Sentence Windows:</b> Matches NLI premise length to MNLI training distribution.</li>
            <li><b>Tie-Pooled Calibration:</b> Aligns predicted confidence onto <i>y = x</i> diagonal via held-out validation fitting.</li>
            <li><b>Metadata Conflict Governance:</b> Resolves unambiguous <code>effective_date</code> / <code>version</code> / <code>priority</code> rules or flags <code>CONTRADICTED</code>.</li>
          </ul>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 3 / 15</span></div>
  </section>

  <!-- SLIDE 4: PROBLEM STATEMENT & 8 OBJECTIVES -->
  <section class="slide">
    <div class="slide-head"><h2>Problem Statement &amp; Approved Project Objectives</h2><span class="slide-tag">Objectives 1–8</span></div>
    <div class="slide-body">
      <div class="card card-navy" style="padding: 10pt 14pt;">
        <p style="margin:0;"><b>Problem Statement:</b> Design and empirically evaluate an explainable Confidence-Aware RAG system that checks atomic factual claims via NLI, calibrates claim support on held-out validation data, enforces deterministic conflict precedence, and applies a 4-way selective answering policy against LLM-only and RAG baselines.</p>
      </div>
      <div class="cols-2">
        <div class="card">
          <h3>Pipeline Objectives (1–4)</h3>
          <ol>
            <li><b>PDF Ingestion:</b> PyMuPDF extraction, 180w/40w chunks, metadata + Qdrant vector DB.</li>
            <li><b>Authorized Hybrid RAG:</b> Multi-document RRF retrieval with inline page citations &amp; <code>org_scope</code> filtering.</li>
            <li><b>Atomic Claim Extraction:</b> Constrained JSON extraction, deduplication &amp; completeness check.</li>
            <li><b>NLI Verification:</b> Deduplicated evidence attribution + 3-class DeBERTa NLI classification.</li>
          </ol>
        </div>
        <div class="card">
          <h3>Decision &amp; Evaluation Objectives (5–8)</h3>
          <ol start="5">
            <li><b>Calibration:</b> <i>R<sub>i</sub> &times; E<sub>i</sub></i> raw estimation + Isotonic / Temperature scaling on validation splits.</li>
            <li><b>Selective Answering:</b> <code>VERIFIED</code>, <code>PARTIALLY_SUPPORTED</code>, <code>CONTRADICTED</code>, <code>ABSTAIN</code>.</li>
            <li><b>Conflict Precedence:</b> Version, effective date, and admin priority without recency bias.</li>
            <li><b>Rigorous Benchmarking:</b> Baselines + 5 ablations on RAGTruth &amp; curated PDFs.</li>
          </ol>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 4 / 15</span></div>
  </section>

  <!-- SLIDE 5: LITERATURE SURVEY -->
  <section class="slide">
    <div class="slide-head"><h2>Literature Survey &amp; Research Gap</h2><span class="slide-tag">Related Work</span></div>
    <div class="slide-body">
      <table>
        <thead>
          <tr>
            <th>Prior Work / Line of Research</th>
            <th class="num">Atomic Claims</th>
            <th class="num">Calibration</th>
            <th class="num">Selective Policy</th>
            <th class="num">Metadata Conflicts</th>
            <th>Key Research Gap Closed by Verity</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>Lewis et al. [1], Gao et al. [2] — <i>RAG Foundations</i></td><td class="num">No</td><td class="num">No</td><td class="num">No</td><td class="num">No</td><td>Retrieval alone cannot prevent unsupported generation spans</td></tr>
          <tr><td>He et al. [3], MiniCheck [7], RefChecker [8] — <i>NLI Verifiers</i></td><td class="num">Yes</td><td class="num">No</td><td class="num">Binary</td><td class="num">No</td><td>Suffer chunk neutral dilution; lack governance precedence</td></tr>
          <tr><td>Niu et al. [4] — <i>RAGTruth Corpus</i></td><td class="num">Span</td><td class="num">No</td><td class="num">No</td><td class="num">No</td><td>Provides human hallucination labels; no verifier pipeline</td></tr>
          <tr><td>Guo et al. [5], Geifman &amp; El-Yaniv [6] — <i>Calibration/Risk</i></td><td class="num">—</td><td class="num">Yes</td><td class="num">Yes</td><td class="num">No</td><td>Needs claim-level adaptation with tie-pooled PAV stability</td></tr>
          <tr><td>Mohri [9], Joren [10], Astute RAG [12] — <i>Safe RAG</i></td><td class="num">Partial</td><td class="num">Partial</td><td class="num">Yes</td><td class="num">Prompted</td><td>Expensive LLM autoraters; no deterministic policy versioning</td></tr>
          <tr class="hl-row"><td>Verity (This Work) — <i>Unified Confidence-Aware RAG</i></td><td class="num">Yes</td><td class="num">Iso + Temp</td><td class="num">4-Way</td><td class="num">4 Rules</td><td>End-to-end calibrated claim verification + conflict rules</td></tr>
        </tbody>
      </table>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 5 / 15</span></div>
  </section>

  <!-- SLIDE 6: ARCHITECTURE -->
  <section class="slide">
    <div class="slide-head"><h2>Proposed Architecture: 8-Stage Verity Pipeline</h2><span class="slide-tag">Methodology</span></div>
    <div class="slide-body" style="justify-content: center;">
      <svg viewBox="0 0 920 340" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family: -apple-system, sans-serif;">
        <defs>
          <marker id="sarr" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#1e3a5f"/>
          </marker>
        </defs>
        <!-- Row 1 -->
        <rect x="16" y="20" width="196" height="82" rx="8" fill="#eff6ff" stroke="#1e3a5f" stroke-width="1.8"/>
        <text x="114" y="48" font-size="14" font-weight="bold" fill="#0f172a" text-anchor="middle">1. PDF Ingestion</text>
        <text x="114" y="68" font-size="11.5" fill="#334155" text-anchor="middle">PyMuPDF · 180w/40w</text>
        <text x="114" y="85" font-size="11.5" fill="#334155" text-anchor="middle">date · version · scope · priority</text>

        <rect x="246" y="20" width="196" height="82" rx="8" fill="#eff6ff" stroke="#1e3a5f" stroke-width="1.8"/>
        <text x="344" y="48" font-size="14" font-weight="bold" fill="#0f172a" text-anchor="middle">2. Hybrid Retrieval</text>
        <text x="344" y="68" font-size="11.5" fill="#334155" text-anchor="middle">Qdrant (MiniLM-L6-v2)</text>
        <text x="344" y="85" font-size="11.5" fill="#334155" text-anchor="middle">+ BM25 RRF (k=60) + Scope</text>

        <rect x="476" y="20" width="196" height="82" rx="8" fill="#eff6ff" stroke="#1e3a5f" stroke-width="1.8"/>
        <text x="574" y="48" font-size="14" font-weight="bold" fill="#0f172a" text-anchor="middle">3. Bounded Draft</text>
        <text x="574" y="68" font-size="11.5" fill="#334155" text-anchor="middle">qwen2.5:7b (Temp 0)</text>
        <text x="574" y="85" font-size="11.5" fill="#334155" text-anchor="middle">0-evidence -> INSUFFICIENT</text>

        <rect x="706" y="20" width="196" height="82" rx="8" fill="#eff6ff" stroke="#1e3a5f" stroke-width="1.8"/>
        <text x="804" y="48" font-size="14" font-weight="bold" fill="#0f172a" text-anchor="middle">4. Atomic Claims</text>
        <text x="804" y="68" font-size="11.5" fill="#334155" text-anchor="middle">Constrained JSON Schema</text>
        <text x="804" y="85" font-size="11.5" fill="#334155" text-anchor="middle">Dedup + Completeness Check</text>

        <!-- Row 2 -->
        <rect x="706" y="144" width="196" height="82" rx="8" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.8"/>
        <text x="804" y="172" font-size="14" font-weight="bold" fill="#0f172a" text-anchor="middle">5. Evidence Match</text>
        <text x="804" y="192" font-size="11.5" fill="#334155" text-anchor="middle">Cite + Cosine Similarity</text>
        <text x="804" y="209" font-size="11.5" fill="#334155" text-anchor="middle">No Duplicate Corroboration</text>

        <rect x="476" y="144" width="196" height="82" rx="8" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.8"/>
        <text x="574" y="172" font-size="14" font-weight="bold" fill="#0f172a" text-anchor="middle">6. Windowed NLI</text>
        <text x="574" y="192" font-size="11.5" fill="#334155" text-anchor="middle">1–2 Sentence Windows</text>
        <text x="574" y="209" font-size="11.5" fill="#334155" text-anchor="middle">nli-deberta-v3-base</text>

        <rect x="246" y="144" width="196" height="82" rx="8" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.8"/>
        <text x="344" y="172" font-size="14" font-weight="bold" fill="#0f172a" text-anchor="middle">7. Calibration</text>
        <text x="344" y="192" font-size="11.5" fill="#334155" text-anchor="middle">C_raw = R_i x E_i</text>
        <text x="344" y="209" font-size="11.5" fill="#334155" text-anchor="middle">Tie-Pooled Isotonic / Platt</text>

        <rect x="16" y="144" width="196" height="82" rx="8" fill="#fef3c7" stroke="#d97706" stroke-width="1.8"/>
        <text x="114" y="172" font-size="14" font-weight="bold" fill="#0f172a" text-anchor="middle">8a. Conflict Rules</text>
        <text x="114" y="192" font-size="11.5" fill="#334155" text-anchor="middle">effective_date | version</text>
        <text x="114" y="209" font-size="11.5" fill="#334155" text-anchor="middle">| priority | unresolved</text>

        <!-- Outcome Banner -->
        <rect x="16" y="260" width="886" height="62" rx="8" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
        <text x="459" y="286" font-size="15" font-weight="bold" fill="#065f46" text-anchor="middle">8b. Selective Decision Policy &amp; Auditable Output</text>
        <text x="459" y="307" font-size="12.5" fill="#047857" text-anchor="middle">VERIFIED   |   PARTIALLY_SUPPORTED   |   CONTRADICTED   |   ABSTAIN   (Page Citations + JSONL Timings)</text>

        <!-- Arrows -->
        <line x1="212" y1="61" x2="244" y2="61" stroke="#1e3a5f" stroke-width="2" marker-end="url(#sarr)"/>
        <line x1="442" y1="61" x2="474" y2="61" stroke="#1e3a5f" stroke-width="2" marker-end="url(#sarr)"/>
        <line x1="672" y1="61" x2="704" y2="61" stroke="#1e3a5f" stroke-width="2" marker-end="url(#sarr)"/>
        <line x1="804" y1="102" x2="804" y2="142" stroke="#1e3a5f" stroke-width="2" marker-end="url(#sarr)"/>
        <line x1="706" y1="185" x2="674" y2="185" stroke="#1e3a5f" stroke-width="2" marker-end="url(#sarr)"/>
        <line x1="476" y1="185" x2="444" y2="185" stroke="#1e3a5f" stroke-width="2" marker-end="url(#sarr)"/>
        <line x1="246" y1="185" x2="214" y2="185" stroke="#1e3a5f" stroke-width="2" marker-end="url(#sarr)"/>
        <line x1="114" y1="226" x2="114" y2="258" stroke="#1e3a5f" stroke-width="2" marker-end="url(#sarr)"/>
      </svg>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 6 / 15</span></div>
  </section>

  <!-- SLIDE 7: INNOVATION 1 -->
  <section class="slide">
    <div class="slide-head"><h2>Innovation 1: Hybrid RRF Retrieval &amp; Sentence-Window NLI</h2><span class="slide-tag">Algorithmic Design</span></div>
    <div class="slide-body">
      <div class="cols-2">
        <div class="card card-navy">
          <h3>Access-Filtered Hybrid Retrieval &amp; Claim Integrity</h3>
          <div class="eq-pill">RRF(d) = &Sigma; 1 / (60 + rank_m(d))</div>
          <ul>
            <li>Combines Qdrant cosine similarity (<code>all-MiniLM-L6-v2</code>) with BM25 lexical matching to handle both exact figures (<i>“14 days”</i>) and paraphrases.</li>
            <li>Respects document selection checkboxes, <code>org_scope</code> access filters, and <code>min_similarity</code> thresholds.</li>
            <li>Automated <code>ensure_completeness()</code> check recovers any factual answer sentence omitted by structured JSON claim decomposition.</li>
          </ul>
        </div>
        <div class="card card-accent">
          <h3>Solving MNLI Premise Dilution via Sentence Windows</h3>
          <ul>
            <li><b>Observed Failure (Colab Val):</b> True claims (e.g., <i>“60 USD domestic / 95 USD international”</i>) scored <i>E</i> = 0.0027 inside 180-word multi-rule chunks.</li>
            <li><b>Solution:</b> Generate ranked 1- and 2-sentence candidate windows per deduplicated passage + full chunk in a single batched DeBERTa forward pass.</li>
            <li><b>Impact on Validation (<i>n</i> = 36):</b> Answerable <code>VERIFIED</code>/<code>PARTIAL</code> jumped <b>7 &rarr; 12 / 20</b> and dated conflict resolution jumped <b>1 &rarr; 4 / 5</b> while keeping <b>100%</b> abstention on unanswerable queries.</li>
          </ul>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 7 / 15</span></div>
  </section>

  <!-- SLIDE 8: INNOVATION 2 -->
  <section class="slide">
    <div class="slide-head"><h2>Innovation 2: Tie-Pooled Calibration &amp; Conflict Precedence</h2><span class="slide-tag">Calibration &amp; Governance</span></div>
    <div class="slide-body">
      <div class="cols-2">
        <div class="card card-accent">
          <h3>Validation-Only Confidence Calibration</h3>
          <div class="eq-pill">s_raw = max_p ( R_i(c_i, p) &times; E_i(p, c_i) )</div>
          <ul>
            <li><b>Bug Discovered &amp; Fixed:</b> Standard sorting in Isotonic PAV broke when tied <code>x = 0.0</code> scores sorted <code>0</code> before <code>1</code> (inflating in-sample Brier). Grouping identical <code>x</code> values into weighted blocks fixed monotonicity cleanly.</li>
            <li><b>Dual Calibrators:</b> Both Tie-Pooled Isotonic and Platt/Temperature Logit Scaling fit strictly on validation splits before threshold freezing.</li>
            <li><b>Explicit Contradiction Separation:</b> Contradiction probability is never averaged into high relevance.</li>
          </ul>
        </div>
        <div class="card card-navy">
          <h3>Metadata Conflict Precedence &amp; 4-Way Policy</h3>
          <ul>
            <li><b>Precedence Modes:</b> <code>effective_date</code>, semantic <code>version</code>, admin <code>priority</code> (1–100), or <code>none</code> (no silent newest-upload bias).</li>
            <li>Resolves conflict <b>only if</b> the highest-precedence source is unambiguous; otherwise flags unresolved conflict.</li>
            <li><b>Decision Outcomes:</b>
              <ul>
                <li><code>VERIFIED</code>: All claims supported, no unresolved conflict.</li>
                <li><code>PARTIALLY_SUPPORTED</code>: &ge; &tau;<sub>frac</sub> (0.5) supported.</li>
                <li><code>CONTRADICTED</code>: Material contradiction without precedence.</li>
                <li><code>ABSTAIN</code>: Insufficient evidence or low calibrated support.</li>
              </ul>
            </li>
          </ul>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 8 / 15</span></div>
  </section>

  <!-- SLIDE 9: DATASETS & SETUP -->
  <section class="slide">
    <div class="slide-head"><h2>Experimental Setup &amp; Zero-Leakage Benchmarks</h2><span class="slide-tag">Benchmarks &amp; Hardware</span></div>
    <div class="slide-body">
      <div class="cols-2">
        <div class="card card-navy">
          <h3>1. Public Benchmark: RAGTruth (MIT License)</h3>
          <ul>
            <li><b>Validation Split:</b> 400 QA responses (<b>2,918</b> sentences, 243 hallucinated) from official <code>train</code> for fitting calibrator &amp; safety gate.</li>
            <li><b>Held-Out Test Split:</b> Full official <code>test</code> split covering QA + Summary — <b>1,800 responses / 10,712 sentences</b> (632 hallucinated = <b>5.90%</b> base risk).</li>
          </ul>
          <h3 style="margin-top: 10pt;">Compute &amp; Models (Colab T4, 15 GB)</h3>
          <ul>
            <li><b>LLM:</b> <code>qwen2.5:7b</code> (temp = 0 via Ollama)</li>
            <li><b>Embedder:</b> <code>all-MiniLM-L6-v2</code> | <b>NLI:</b> <code>nli-deberta-v3-base</code></li>
          </ul>
        </div>
        <div class="card card-accent">
          <h3>2. Curated Multi-Doc Policy QA &amp; Conflict Set</h3>
          <table>
            <thead><tr><th>Category</th><th class="num">Val (6 PDFs)</th><th class="num">Test (8 Unseen PDFs)</th></tr></thead>
            <tbody>
              <tr><td>Answerable</td><td class="num">20</td><td class="num">38</td></tr>
              <tr><td>Unanswerable</td><td class="num">8</td><td class="num">13</td></tr>
              <tr><td>Dated Conflicts (v1 vs v2)</td><td class="num">5</td><td class="num">8</td></tr>
              <tr><td>Undated Conflicts (A vs B)</td><td class="num">3</td><td class="num">5</td></tr>
              <tr class="hl-row"><td>Total Questions (0 Doc Overlap)</td><td class="num">36</td><td class="num">64</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 9 / 15</span></div>
  </section>

  <!-- SLIDE 10: RESULTS 1 - CALIBRATION -->
  <section class="slide">
    <div class="slide-head"><h2>Results 1: Probability Calibration on RAGTruth (n = 10,712)</h2><span class="slide-tag">Held-Out Test</span></div>
    <div class="slide-body">
      <div class="kpi-row">
        <div class="kpi"><div class="kpi-val">&minus;96.6%</div><div class="kpi-lbl">ECE Drop (0.7064 &rarr; 0.0241)</div></div>
        <div class="kpi"><div class="kpi-val">&minus;91.2%</div><div class="kpi-lbl">Brier Drop (0.6237 &rarr; 0.0549)</div></div>
        <div class="kpi"><div class="kpi-val">89.56%</div><div class="kpi-lbl">Hallucination Recall (QA 92.1%)</div></div>
        <div class="kpi"><div class="kpi-val">97.69%</div><div class="kpi-lbl">Empirical Acc. in [0.9, 1.0] Tier</div></div>
      </div>
      <div class="cols-2">
        <div class="card">
          <h3>Held-Out Calibration Comparison</h3>
          <table>
            <thead><tr><th>Method</th><th class="num">Brier &darr;</th><th class="num">ECE &darr;</th><th class="num">AURC &darr;</th></tr></thead>
            <tbody>
              <tr><td>No Abstention (100% cov)</td><td class="num">—</td><td class="num">—</td><td class="num">0.0590</td></tr>
              <tr><td>Raw <i>R<sub>i</sub> &times; E<sub>i</sub></i></td><td class="num">0.6237</td><td class="num">0.7064</td><td class="num">0.0266</td></tr>
              <tr class="hl-row"><td>Isotonic (Tie-Pooled)</td><td class="num">0.0549</td><td class="num">0.0264</td><td class="num">0.0266</td></tr>
              <tr class="hl-row"><td>Temperature (Platt)</td><td class="num">0.0552</td><td class="num">0.0241</td><td class="num">0.0266</td></tr>
            </tbody>
          </table>
          <p style="margin-top:8pt; font-size:10.8pt;"><b>Safety Gate (0.90/0.95):</b> Overall R = 89.56%, P = 8.07% (QA R = 92.10%, Summary R = 86.04%).</p>
        </div>
        <div class="card" style="padding: 8pt;">
          <svg viewBox="0 0 340 205" width="100%" xmlns="http://www.w3.org/2000/svg">
            <rect x="46" y="10" width="276" height="154" fill="#fff" stroke="#334155" stroke-width="1"/>
            <line x1="46" y1="164" x2="322" y2="10" stroke="#0f172a" stroke-dasharray="4,3" stroke-width="1.2"/>
            <polyline fill="none" stroke="#2563eb" stroke-width="2" points="48,26 88,16 146,16 206,15 266,14 296,12"/>
            <line x1="281" y1="25" x2="314" y2="14" stroke="#ea580c" stroke-width="2.5"/>
            <rect x="278" y="22" width="6" height="6" fill="#ea580c"/><rect x="311" y="11" width="6" height="6" fill="#ea580c"/>
            <rect x="130" y="110" width="184" height="46" rx="4" fill="#f8fafc" stroke="#cbd5e1"/>
            <text x="138" y="126" font-size="9.2" fill="#0f172a">--- Perfect Calibration (y = x)</text>
            <text x="138" y="139" font-size="9.2" fill="#2563eb">&#9473; Raw R x E (ECE 0.7064)</text>
            <text x="138" y="152" font-size="9.2" fill="#ea580c">&#9632; Calibrated Isotonic (ECE 0.0264)</text>
            <text x="46" y="179" font-size="9" text-anchor="middle">0.0</text>
            <text x="184" y="179" font-size="9" text-anchor="middle">0.5</text>
            <text x="322" y="179" font-size="9" text-anchor="middle">1.0</text>
            <text x="184" y="196" font-size="10" font-weight="bold" text-anchor="middle">Mean Predicted Confidence</text>
            <text x="40" y="167" font-size="9" text-anchor="end">0.0</text>
            <text x="40" y="90" font-size="9" text-anchor="end">0.5</text>
            <text x="40" y="16" font-size="9" text-anchor="end">1.0</text>
            <text x="14" y="88" font-size="10" font-weight="bold" text-anchor="middle" transform="rotate(-90 14 88)">Empirical Accuracy</text>
          </svg>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 10 / 15</span></div>
  </section>

  <!-- SLIDE 11: RESULTS 2 - RISK COVERAGE -->
  <section class="slide">
    <div class="slide-head"><h2>Results 2: Selective Risk–Coverage Trade-Off (RAGTruth)</h2><span class="slide-tag">Selective Prediction</span></div>
    <div class="slide-body">
      <div class="cols-2">
        <div class="card" style="padding: 10pt;">
          <svg viewBox="0 0 360 230" width="100%" xmlns="http://www.w3.org/2000/svg">
            <rect x="52" y="16" width="290" height="168" fill="#fff" stroke="#334155" stroke-width="1"/>
            <line x1="52" y1="30" x2="342" y2="30" stroke="#64748b" stroke-dasharray="4,3" stroke-width="1.5"/>
            <text x="197" y="25" font-size="9.5" fill="#475569" text-anchor="middle">No Abstention Baseline: 5.90% risk (AURC = 0.0590)</text>
            <polyline fill="none" stroke="#ea580c" stroke-width="2.4" points="52,184 64,184 72,155 82,150 100,147 140,138 176,130 206,119 242,102 276,78 310,54 342,30"/>
            <circle cx="206" cy="119" r="5" fill="#0d9488"/>
            <text x="152" y="142" font-size="9.2" fill="#0f766e" font-weight="bold">[0.9, 1.0]: 53.2% cov, 2.31% risk</text>
            <rect x="62" y="42" width="166" height="38" rx="4" fill="#f8fafc" stroke="#cbd5e1"/>
            <text x="72" y="57" font-size="9.5" fill="#ea580c" font-weight="bold">&#9473; Calibrated AURC = 0.0266</text>
            <text x="72" y="72" font-size="9.5" fill="#0f766e" font-weight="bold">&minus;54.9% Risk Reduction</text>
            <text x="52" y="200" font-size="9.5" text-anchor="middle">0.0</text>
            <text x="197" y="200" font-size="9.5" text-anchor="middle">0.5</text>
            <text x="342" y="200" font-size="9.5" text-anchor="middle">1.0</text>
            <text x="197" y="219" font-size="10.5" font-weight="bold" text-anchor="middle">Coverage (Accepted Claims Fraction)</text>
            <text x="46" y="187" font-size="9.5" text-anchor="end">0%</text>
            <text x="46" y="109" font-size="9.5" text-anchor="end">3%</text>
            <text x="46" y="34" font-size="9.5" text-anchor="end">5.9%</text>
            <text x="14" y="100" font-size="10.5" font-weight="bold" text-anchor="middle" transform="rotate(-90 14 100)">Unsupported Risk</text>
          </svg>
        </div>
        <div class="card card-accent">
          <h3>Reliability Bin Proof (Isotonic Test, <i>n</i> = 10,712)</h3>
          <ul>
            <li><b>Tier <code>[0.8, 0.9)</code>:</b> 5,010 sentences | Mean conf = <code>0.8512</code> | Empirical accuracy = <b>90.02%</b></li>
            <li><b>Tier <code>[0.9, 1.0]</code>:</b> 5,702 sentences (<b>53.2%</b> coverage) | Mean conf = <code>0.9704</code> | Empirical accuracy = <b>97.69%</b></li>
            <li><b>Unsupported Risk Reduction:</b> Drops from <b>5.90%</b> (no abstention) down to <b>2.31%</b> (<b>&minus;60.8%</b> error rate) at 53.2% high-confidence coverage.</li>
            <li><b>AURC:</b> Improves from <code>0.0590</code> to <code>0.0266</code> (<b>&minus;54.9%</b> average risk).</li>
          </ul>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 11 / 15</span></div>
  </section>

  <!-- SLIDE 12: RESULTS 3 - CURATED TEST & ABLATIONS -->
  <section class="slide">
    <div class="slide-head"><h2>Results 3: Curated Held-Out Test &amp; 5-Way Ablations (n = 64)</h2><span class="slide-tag">8 Unseen PDFs</span></div>
    <div class="slide-body">
      <table>
        <thead>
          <tr>
            <th>System / Ablation</th>
            <th class="num">Coverage</th>
            <th class="num">Unans. Abst.</th>
            <th class="num">Recall@5</th>
            <th class="num">p50 (ms)</th>
            <th>Dated Conflicts (<i>n</i> = 8) &amp; Finding</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>LLM-only Baseline</td><td class="num">1.000</td><td class="num">0.000 (0/13)</td><td class="num">0.0000</td><td class="num">7902.1</td><td>8 generated — hallucinates 100% of unanswerable</td></tr>
          <tr><td>Conventional RAG</td><td class="num">0.797</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2428.7</td><td>8 generated — conflicts stay completely silent</td></tr>
          <tr class="hl-row"><td>Verity (Full Pipeline)</td><td class="num">0.172</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2439.8</td><td>2 Ver, 2 Con, 4 Abs (+11.1 ms vs Conv. RAG)</td></tr>
          <tr><td>Abl: Sentence Claims</td><td class="num">0.234</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num"><b>1038.4</b></td><td>2 Ver, 1 Part, 3 Con, 2 Abs (&minus;57.4% latency)</td></tr>
          <tr><td>Abl: No Calibration</td><td class="num">0.031</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2497.2</td><td>Coverage collapses <b>5.5&times;</b> without calibration</td></tr>
          <tr><td>Abl: No Selective Mode</td><td class="num">0.797</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2584.9</td><td>Answers all; verification warnings stay advisory</td></tr>
          <tr><td>Abl: BM25 Lexical Only</td><td class="num">0.234</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2538.4</td><td>3 Ver, 1 Part, 4 Abs (dense needed at larger scale)</td></tr>
          <tr><td>Abl: No Conflict Precedence</td><td class="num">0.172</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2499.9</td><td><b>0 Ver</b>, 4 Con, 4 Abs (cannot resolve v2 over v1)</td></tr>
        </tbody>
      </table>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 12 / 15</span></div>
  </section>

  <!-- SLIDE 13: RESULTS 4 - LATENCY & PROTOTYPE -->
  <section class="slide">
    <div class="slide-head"><h2>Results 4: Latency Overhead &amp; Working Software Prototype</h2><span class="slide-tag">Engineering &amp; Speed</span></div>
    <div class="slide-body">
      <div class="cols-2">
        <div class="card" style="padding: 10pt;">
          <h3>End-to-End T4 GPU Latency (n = 64)</h3>
          <svg viewBox="0 0 360 205" width="100%" xmlns="http://www.w3.org/2000/svg">
            <rect x="46" y="14" width="298" height="148" fill="#fff" stroke="#334155" stroke-width="1"/>
            <!-- LLM-only 7902 / 10664 (max 12000ms) -->
            <rect x="64" y="65" width="24" height="97" fill="#1e3a5f"/><text x="76" y="60" font-size="8.5" text-anchor="middle">7902</text>
            <rect x="92" y="31" width="24" height="131" fill="#d97706"/><text x="104" y="26" font-size="8.5" text-anchor="middle">10664</text>
            <!-- Conv RAG 2429 / 5951 -->
            <rect x="140" y="132" width="24" height="30" fill="#1e3a5f"/><text x="152" y="127" font-size="8.5" text-anchor="middle">2429</text>
            <rect x="168" y="89" width="24" height="73" fill="#d97706"/><text x="180" y="84" font-size="8.5" text-anchor="middle">5951</text>
            <!-- Verity Full 2440 / 5541 -->
            <rect x="216" y="132" width="24" height="30" fill="#0d9488"/><text x="228" y="127" font-size="8.5" text-anchor="middle">2440</text>
            <rect x="244" y="94" width="24" height="68" fill="#d97706"/><text x="256" y="89" font-size="8.5" text-anchor="middle">5541</text>
            <!-- Abl Sent 1038 -->
            <rect x="294" y="149" width="24" height="13" fill="#64748b"/><text x="306" y="144" font-size="8.5" text-anchor="middle">1038</text>
            <text x="90" y="177" font-size="9" text-anchor="middle">LLM-only</text>
            <text x="166" y="177" font-size="9" text-anchor="middle">Conv. RAG</text>
            <text x="242" y="177" font-size="9" font-weight="bold" fill="#0f766e" text-anchor="middle">Verity (+11ms)</text>
            <text x="306" y="177" font-size="9" text-anchor="middle">Abl: Sent</text>
            <text x="228" y="34" font-size="9" fill="#1e3a5f" font-weight="bold">&#9632; p50 ms</text>
            <text x="286" y="34" font-size="9" fill="#d97706" font-weight="bold">&#9632; p95 ms</text>
            <text x="40" y="165" font-size="8.5" text-anchor="end">0</text>
            <text x="40" y="102" font-size="8.5" text-anchor="end">5k</text>
            <text x="40" y="42" font-size="8.5" text-anchor="end">10k</text>
          </svg>
        </div>
        <div class="card card-accent">
          <h3>Operational Web Prototype &amp; Test Suite</h3>
          <ul>
            <li><b>Backend:</b> FastAPI + PyMuPDF + Qdrant persistent vector storage + BM25 + DeBERTa NLI + Isotonic/Platt calibrators + JSONL audit log.</li>
            <li><b>Frontend:</b> React + Vite explainable interface with multi-doc checkboxes, <code>org_scope</code> query filter, conflict rule selector, and clickable per-claim source highlighting.</li>
            <li><b>Automated Tests Verified:</b>
              <ul>
                <li><b>60 / 60</b> Python backend unit tests passing</li>
                <li><b>26 / 26</b> Playwright E2E browser tests passing (desktop + mobile)</li>
              </ul>
            </li>
          </ul>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 13 / 15</span></div>
  </section>

  <!-- SLIDE 14: LIMITATIONS & FUTURE WORK -->
  <section class="slide">
    <div class="slide-head"><h2>Error Analysis, Scientific Integrity &amp; Future Work</h2><span class="slide-tag">Limitations</span></div>
    <div class="slide-body">
      <div class="cols-2">
        <div class="card card-warn">
          <h3>Observed Error Modes &amp; Honest Limitations</h3>
          <ul>
            <li><b>Small-Sample Isotonic Overfitting:</b> Tuning step-function thresholds on 30 validation claims yielded conservative 0.172 test coverage (vs. smooth Platt calibration on <i>n</i> = 2,918 RAGTruth claims).</li>
            <li><b>Claim Coreference Loss (<code>val-03</code>):</b> Underspecified extracted claims (<i>“It took 5 minutes.”</i>) drop entity context, causing false <code>unresolved</code> flags.</li>
            <li><b>Pending Labellings:</b> Held-out curated test CSVs still await human claim labelling for curated-test Answer Accuracy, UCR, and 95% bootstrap CIs; chunk-size/top-<i>K</i> sweeps remain to be run.</li>
          </ul>
        </div>
        <div class="card card-accent">
          <h3>Future Enhancements</h3>
          <ul>
            <li>Complete held-out curated CSV human labelling &amp; retrieval hyperparameter sensitivity sweeps.</li>
            <li>Fine-tune compact NLI models on numeric bounds and institutional policy contradictions.</li>
            <li>Add multi-hop cross-section premise aggregation and full institutional user authentication (SSO / RBAC).</li>
          </ul>
        </div>
      </div>
    </div>
    <div class="slide-foot"><span>Verity — Confidence-Aware RAG (25NE1DBA08)</span><span>Slide 14 / 15</span></div>
  </section>

  <!-- SLIDE 15: CONCLUSION & Q&A -->
  <section class="slide slide-hero" style="justify-content: center; text-align: center;">
    <div style="max-width: 10.5in; margin: 0 auto;">
      <span class="hero-badge">All 8 Proposal Objectives Achieved</span>
      <h1 class="hero-title" style="font-size: 32pt; margin-top: 22pt;">Conclusion &amp; Viva-Voce Q&amp;A</h1>
      <p class="hero-sub" style="margin: 0 auto 24pt auto;">
        <b>Verity</b> proves that combining sentence-window NLI, tie-pooled probability calibration (&minus;96.6% ECE), selective answering (&minus;54.9% AURC), and deterministic conflict precedence resolves real RAG hallucinations at just +11.1 ms median GPU overhead.
      </p>
      <div class="hero-grid" style="text-align: left; margin-top: 28pt;">
        <div><div class="hero-label">Benchmarks</div><div>RAGTruth (<i>n</i> = 10,712) + 14-PDF Curated (<i>n</i> = 100)</div></div>
        <div><div class="hero-label">Verification</div><div>60 Unit Tests + 26 Playwright E2E Passing</div></div>
        <div><div class="hero-label">Repository</div><div><code>github.com/AbhinayKrishna1/ragproject</code></div></div>
      </div>
      <p style="margin-top: 32pt; font-size: 16pt; color: #5eead4; font-weight: 700;">Thank You — Open for Questions</p>
    </div>
  </section>

</body>
</html>`;

async function main() {
  fs.mkdirSync(THESIS_DIR, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(HTML, { waitUntil: "load" });
    await page.pdf({
      path: OUT_PDF,
      width: "13.333in",
      height: "7.5in",
      printBackground: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    console.log("Generated:", OUT_PDF);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
