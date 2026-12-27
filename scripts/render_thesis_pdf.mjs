import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const require = createRequire(path.join(ROOT, "e2e", "package.json"));
const { chromium } = require("playwright");

const THESIS_DIR = path.join(ROOT, "thesis");
const OUT_PDF = path.join(THESIS_DIR, "Verity_MTech_Thesis_Report.pdf");

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>M.Tech Project Report — Verity: Confidence-Aware RAG</title>
<style>
  @page {
    size: A4;
    margin: 0.9in 0.85in 0.9in 1.0in;
  }
  @page :first {
    margin: 0.85in;
  }
  * {
    box-sizing: border-box;
  }
  body {
    margin: 0;
    font-family: "Times New Roman", Times, Georgia, serif;
    font-size: 11pt;
    line-height: 1.46;
    color: #111827;
    text-align: justify;
  }
  .page-break {
    page-break-before: always;
    break-before: page;
  }
  /* Title Page */
  .title-page {
    text-align: center;
    padding-top: 10pt;
  }
  .title-kicker {
    font-size: 13pt;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #1e3a5f;
    margin-bottom: 6pt;
  }
  .title-sub {
    font-size: 10.5pt;
    color: #374151;
    margin-bottom: 24pt;
  }
  .title-main {
    font-size: 18pt;
    font-weight: 700;
    line-height: 1.3;
    color: #0f172a;
    border-top: 2pt solid #1e3a5f;
    border-bottom: 2pt solid #1e3a5f;
    padding: 18pt 12pt;
    margin: 0 auto 22pt auto;
  }
  .submitted-line {
    font-size: 11pt;
    font-style: italic;
    margin-bottom: 18pt;
  }
  .degree-box {
    font-size: 12pt;
    font-weight: 700;
    color: #1e3a5f;
    margin-bottom: 26pt;
    line-height: 1.5;
  }
  .title-meta {
    width: 82%;
    margin: 0 auto 30pt auto;
    border-collapse: collapse;
    text-align: left;
    font-size: 11pt;
  }
  .title-meta td {
    padding: 6pt 8pt;
    border-bottom: 0.5pt solid #d1d5db;
  }
  .title-meta td:first-child {
    font-weight: 700;
    width: 38%;
    color: #1e3a5f;
  }
  .inst-footer {
    margin-top: 32pt;
    font-size: 11.5pt;
    line-height: 1.5;
  }
  .inst-name {
    font-size: 13.5pt;
    font-weight: 700;
    text-transform: uppercase;
    color: #0f172a;
    letter-spacing: 0.03em;
  }
  /* Certificates & Front Matter */
  h1.front-title {
    font-size: 15pt;
    font-weight: 700;
    text-align: center;
    text-transform: uppercase;
    color: #1e3a5f;
    letter-spacing: 0.04em;
    border-bottom: 1.2pt solid #1e3a5f;
    padding-bottom: 6pt;
    margin: 0 0 18pt 0;
  }
  h1.chap-title {
    font-size: 15.5pt;
    font-weight: 700;
    color: #0f172a;
    border-bottom: 1.5pt solid #1e3a5f;
    padding-bottom: 6pt;
    margin: 0 0 14pt 0;
    text-align: left;
    break-after: avoid;
  }
  .chap-label {
    display: block;
    font-size: 10pt;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: #0d9488;
    margin-bottom: 2pt;
  }
  h2.sec-title {
    font-size: 12.5pt;
    font-weight: 700;
    color: #1e3a5f;
    margin: 14pt 0 6pt 0;
    text-align: left;
    break-after: avoid;
  }
  h3.sub-title {
    font-size: 11.2pt;
    font-weight: 700;
    color: #374151;
    margin: 10pt 0 4pt 0;
    text-align: left;
    break-after: avoid;
  }
  p {
    margin: 0 0 8pt 0;
  }
  ul, ol {
    margin: 4pt 0 10pt 0;
    padding-left: 20pt;
  }
  li {
    margin-bottom: 4pt;
  }
  code, pre {
    font-family: "Courier New", Courier, monospace;
    font-size: 9.2pt;
  }
  code {
    background: #f3f4f6;
    padding: 1pt 3pt;
    border-radius: 2pt;
  }
  pre {
    background: #f8fafc;
    border: 0.6pt solid #cbd5e1;
    border-left: 3pt solid #1e3a5f;
    padding: 8pt 10pt;
    margin: 8pt 0 10pt 0;
    line-height: 1.35;
    white-space: pre-wrap;
    text-align: left;
    break-inside: avoid;
  }
  .sig-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 36pt 28pt;
    margin-top: 48pt;
    text-align: center;
  }
  .sig-box {
    border-top: 0.8pt solid #374151;
    padding-top: 6pt;
    font-size: 10.5pt;
    line-height: 1.35;
  }
  .toc-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 10.5pt;
    margin-bottom: 14pt;
  }
  .toc-table td {
    padding: 4pt 4pt;
    border-bottom: 0.4pt dotted #cbd5e1;
    text-align: left;
  }
  .toc-table td.sec-col {
    width: 14%;
    font-weight: 700;
    color: #1e3a5f;
  }
  .toc-table td.ref-col {
    width: 24%;
    text-align: right;
    color: #4b5563;
    font-size: 9.5pt;
  }
  .data-table-wrap {
    margin: 10pt 0 14pt 0;
    break-inside: avoid;
  }
  .table-cap {
    font-size: 9.8pt;
    font-weight: 700;
    text-align: center;
    color: #0f172a;
    margin-bottom: 5pt;
  }
  table.data {
    width: 100%;
    border-collapse: collapse;
    font-size: 9.3pt;
    line-height: 1.3;
    text-align: left;
  }
  table.data th, table.data td {
    padding: 5pt 6pt;
    border-bottom: 0.5pt solid #d1d5db;
    vertical-align: top;
  }
  table.data thead th {
    background: #1e3a5f;
    color: #ffffff;
    font-weight: 700;
    border-bottom: 1pt solid #0f172a;
  }
  table.data tbody tr:nth-child(even) {
    background: #f8fafc;
  }
  table.data .num {
    text-align: center;
  }
  .eq-box {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #f8fafc;
    border: 0.5pt solid #e2e8f0;
    padding: 6pt 12pt;
    margin: 8pt 0 10pt 0;
    break-inside: avoid;
  }
  .eq-body {
    flex: 1;
    text-align: center;
    font-style: italic;
    font-size: 10.5pt;
  }
  .eq-num {
    font-size: 10pt;
    font-weight: 700;
    color: #475569;
  }
  figure {
    margin: 10pt 0 14pt 0;
    text-align: center;
    break-inside: avoid;
  }
  figcaption {
    font-size: 9.5pt;
    color: #374151;
    margin-top: 5pt;
    text-align: center;
    font-style: italic;
  }
  .callout {
    background: #f0fdfa;
    border-left: 3pt solid #0d9488;
    padding: 8pt 12pt;
    margin: 8pt 0 10pt 0;
    font-size: 10.2pt;
    break-inside: avoid;
  }
  .refs p {
    text-indent: -22pt;
    padding-left: 22pt;
    margin-bottom: 6pt;
    font-size: 10pt;
    line-height: 1.38;
    text-align: left;
  }
</style>
</head>
<body>

  <!-- ==================== PAGE 1: TITLE PAGE ==================== -->
  <div class="title-page">
    <div class="title-kicker">M.Tech Project Dissertation Report</div>
    <div class="title-sub">Academic Year: 2026–2027 &nbsp;|&nbsp; Department of Computer Science &amp; Engineering</div>

    <div class="title-main">
      GENERATIVE AI: CONFIDENCE-AWARE RETRIEVAL-AUGMENTED GENERATION (RAG) FOR CLAIM-LEVEL HALLUCINATION DETECTION AND SELECTIVE ANSWERING
    </div>

    <p class="submitted-line">A Project Report submitted in partial fulfillment of the requirements for the award of the degree of</p>

    <div class="degree-box">
      MASTER OF TECHNOLOGY (M.Tech)<br/>
      IN<br/>
      COMPUTER SCIENCE AND ENGINEERING
    </div>

    <table class="title-meta">
      <tr><td>Submitted By</td><td>Pamidimarri Midhun Venkata Abhinay Krishna</td></tr>
      <tr><td>Roll Number</td><td>25NE1DBA08</td></tr>
      <tr><td>Project Guide</td><td>Mr. M Anbarasu, Department of Information Technology</td></tr>
      <tr><td>System Prototype</td><td>Verity — Confidence-Aware Multi-Document RAG</td></tr>
      <tr><td>Department</td><td>Department of Computer Science &amp; Engineering</td></tr>
    </table>

    <div class="inst-footer">
      <div class="inst-name">Tirumala Engineering College</div>
      <div>Narasaraopet, Palnadu District, Andhra Pradesh, India</div>
      <div style="margin-top: 10pt; font-weight: 700; color: #1e3a5f;">2026 – 2027</div>
    </div>
  </div>

  <!-- ==================== PAGE 2: BONAFIDE CERTIFICATE ==================== -->
  <div class="page-break">
    <h1 class="front-title">Bonafide Certificate</h1>
    <p style="margin-top: 18pt;">
      This is to certify that the M.Tech project dissertation entitled <b>“Generative AI: Confidence-Aware Retrieval-Augmented Generation (RAG) for Claim-Level Hallucination Detection and Selective Answering”</b> is a bonafide record of independent research and software engineering work carried out by <b>Pamidimarri Midhun Venkata Abhinay Krishna</b> (Roll Number: <b>25NE1DBA08</b>) in partial fulfillment of the requirements for the award of the degree of <b>Master of Technology in Computer Science and Engineering</b> at <b>Tirumala Engineering College</b> during the academic year 2026–2027.
    </p>
    <p>
      The work embodied in this dissertation has been carried out under my supervision and guidance, and the experimental metrics, software artifacts, and analyses reported herein reflect genuine observed system executions without fabrication.
    </p>

    <div class="sig-grid">
      <div class="sig-box">
        <b>Project Guide</b><br/>
        Mr. M Anbarasu<br/>
        Department of Information Technology<br/>
        Tirumala Engineering College
      </div>
      <div class="sig-box">
        <b>M.Tech Coordinator</b><br/>
        Department of CS&amp;E<br/>
        Tirumala Engineering College
      </div>
      <div class="sig-box">
        <b>Head of the Department</b><br/>
        Department of CS&amp;E<br/>
        Tirumala Engineering College
      </div>
      <div class="sig-box">
        <b>External Examiner</b><br/>
        Date of Viva-Voce: _______________
      </div>
    </div>
  </div>

  <!-- ==================== PAGE 3: DECLARATION & ACKNOWLEDGEMENT ==================== -->
  <div class="page-break">
    <h1 class="front-title">Declaration</h1>
    <p>
      I hereby declare that the project report titled <b>“Generative AI: Confidence-Aware Retrieval-Augmented Generation (RAG) for Claim-Level Hallucination Detection and Selective Answering”</b> submitted to the Department of Computer Science &amp; Engineering, Tirumala Engineering College, is a record of original work executed by me under the guidance of <b>Mr. M Anbarasu</b>. All benchmark datasets (RAGTruth) and open-source pretrained models are used strictly in accordance with their licenses and properly cited.
    </p>
    <p style="margin-top: 24pt; text-align: right;">
      <b>Pamidimarri Midhun Venkata Abhinay Krishna</b><br/>
      Roll Number: 25NE1DBA08
    </p>

    <h1 class="front-title" style="margin-top: 38pt;">Acknowledgement</h1>
    <p>
      I express my sincere gratitude to my project guide, <b>Mr. M Anbarasu</b>, Department of Information Technology, for his continuous technical guidance, critical feedback on experimental design, and emphasis on rigorous, reproducible evaluation throughout this research.
    </p>
    <p>
      I am grateful to the Head of the Department and the M.Tech Coordinator, Department of Computer Science &amp; Engineering, Tirumala Engineering College, for providing academic support and review milestones. I also acknowledge the open-source research communities behind PyMuPDF, Qdrant, Sentence-Transformers, DeBERTa, Ollama, and the RAGTruth benchmark corpus.
    </p>
  </div>

  <!-- ==================== PAGE 4: ABSTRACT ==================== -->
  <div class="page-break">
    <h1 class="front-title">Abstract</h1>
    <p>
      Retrieval-Augmented Generation (RAG) grounds Large Language Model (LLM) responses in external document collections, yet conventional RAG pipelines remain vulnerable to localized factual hallucinations, unsupported source citations, uncalibrated confidence heuristics, and silent failures when multiple authorized documents contain conflicting rules or outdated revisions. Treating an entire generated response as one indivisible unit conceals partially fabricated claims, while feeding long multi-paragraph PDF chunks directly into Natural Language Inference (NLI) encoders causes systematic neutral dilution.
    </p>
    <p>
      This thesis designs, implements, and empirically evaluates <b>Verity</b>, an end-to-end Confidence-Aware RAG framework for claim-level hallucination detection and selective answering. Verity integrates eight tightly coupled stages: (1) page-aware PyMuPDF ingestion storing document version, effective date, owner, organization scope, and administrator priority separately from vectors; (2) Reciprocal Rank Fusion (RRF, <i>k</i> = 60) hybrid retrieval over persistent Qdrant dense embeddings (<code>all-MiniLM-L6-v2</code>) and BM25 lexical search with scope filtering; (3) bounded citation-constrained answer generation; (4) structured JSON atomic claim decomposition paired with an automated token-overlap completeness check; (5) passage deduplication and focused 1–2 sentence-window DeBERTa-v3 NLI verification; (6) post-hoc probability calibration via tie-pooled isotonic regression and Platt temperature scaling fitted exclusively on validation claims; (7) deterministic cross-document conflict precedence (<code>effective_date</code>, <code>version</code>, <code>priority</code>, or <code>none</code>); and (8) a 4-way selective answering decision policy (<code>VERIFIED</code>, <code>PARTIALLY_SUPPORTED</code>, <code>CONTRADICTED</code>, and <code>ABSTAIN</code>).
    </p>
    <p>
      Controlled experiments executed on an NVIDIA Tesla T4 GPU evaluate Verity against LLM-only and conventional RAG baselines as well as five single-component ablations across two benchmarks. On the official held-out <b>RAGTruth</b> test split (1,800 responses; <i>n</i> = 10,712 sentences; 5.90% hallucination base rate), post-hoc calibration cuts Expected Calibration Error (ECE) by <b>96.6%</b> (0.7064 to 0.0241 via temperature scaling; 0.0264 via tie-pooled isotonic regression) and Brier score by <b>91.2%</b> (0.6237 to 0.0549). Selective ranking lowers average unsupported-claim risk (AURC) by <b>54.9%</b> (0.0590 to 0.0266), achieving <b>97.69%</b> empirical support accuracy (2.31% unsupported risk, &minus;60.8%) in the calibrated [0.9, 1.0] tier at 53.2% coverage, while flagging <b>89.56%</b> of hallucinated sentences overall (92.10% QA, 86.04% Summary). On a leak-free <b>14-PDF Curated Multi-Document Policy QA</b> benchmark (<i>n</i> = 36 validation; <i>n</i> = 64 unseen test questions across 8 unseen PDFs), sentence-window NLI doubles dated-conflict resolution and lifts answerable verification coverage from 7/20 to 12/20 on validation. On the unseen test split, Verity achieves <b>1.0000 Recall@5</b>, <b>100% abstention</b> on unanswerable questions (vs. 0% for LLM-only), resolves dated policy conflicts that conventional RAG answers unflagged, and adds just <b>11.1 ms</b> median latency (2,439.8 ms vs. 2,428.7 ms) over conventional RAG. The software prototype passes 60 backend unit tests and 26 Playwright end-to-end browser tests.
    </p>
  </div>

  <!-- ==================== PAGE 5: TABLE OF CONTENTS & LISTS ==================== -->
  <div class="page-break">
    <h1 class="front-title">Table of Contents</h1>
    <table class="toc-table">
      <tr><td class="sec-col">Front Matter</td><td>Bonafide Certificate, Declaration, Acknowledgement, Abstract, Lists</td><td class="ref-col">Preliminaries</td></tr>
      <tr><td class="sec-col">Chapter 1</td><td><b>Introduction</b> — Background, Problem Statement, Objectives, Contributions</td><td class="ref-col">Objectives 1–8</td></tr>
      <tr><td class="sec-col">Chapter 2</td><td><b>Literature Survey</b> — RAG, NLI Verifiers, Calibration, Selective Prediction, Conflicts</td><td class="ref-col">Refs [1]–[12]</td></tr>
      <tr><td class="sec-col">Chapter 3</td><td><b>System Architecture &amp; Methodology</b> — 8-Stage Pipeline, RRF, NLI, Policy</td><td class="ref-col">Stages 6.1–6.9</td></tr>
      <tr><td class="sec-col">Chapter 4</td><td><b>System Implementation</b> — Backend Modules, Persistent Storage, React UI, Tests</td><td class="ref-col">60 Unit + 26 E2E</td></tr>
      <tr><td class="sec-col">Chapter 5</td><td><b>Experimental Setup &amp; Datasets</b> — RAGTruth, 14-PDF Curated Set, Metrics</td><td class="ref-col">Stage 6.10 &amp; Sec. 7</td></tr>
      <tr><td class="sec-col">Chapter 6</td><td><b>Experimental Results &amp; Analysis</b> — Calibration, Ablations, Latency, Errors</td><td class="ref-col">All Measured Data</td></tr>
      <tr><td class="sec-col">Chapter 7</td><td><b>Conclusion &amp; Future Work</b> — Objective Audit &amp; Research Roadmap</td><td class="ref-col">Outcome 9.1–9.8</td></tr>
      <tr><td class="sec-col">References</td><td>IEEE Bibliographic References</td><td class="ref-col">12 Citations</td></tr>
      <tr><td class="sec-col">Appendix A</td><td>Reproducibility &amp; Experiment CLI Reference</td><td class="ref-col">CLI Commands</td></tr>
    </table>

    <h2 class="sec-title">List of Figures</h2>
    <table class="toc-table">
      <tr><td class="sec-col">Fig. 3.1</td><td>End-to-End 8-Stage Verity Confidence-Aware RAG Architecture</td><td class="ref-col">Chapter 3</td></tr>
      <tr><td class="sec-col">Fig. 6.1</td><td>RAGTruth Held-Out Test Reliability Diagram (<i>n</i> = 10,712)</td><td class="ref-col">Chapter 6</td></tr>
      <tr><td class="sec-col">Fig. 6.2</td><td>RAGTruth Held-Out Test Risk–Coverage Curve (AURC = 0.0266)</td><td class="ref-col">Chapter 6</td></tr>
      <tr><td class="sec-col">Fig. 6.3</td><td>Curated Held-Out Test End-to-End Latency Comparison (<i>p</i><sub>50</sub> / <i>p</i><sub>95</sub>, T4 GPU)</td><td class="ref-col">Chapter 6</td></tr>
    </table>

    <h2 class="sec-title">List of Tables</h2>
    <table class="toc-table">
      <tr><td class="sec-col">Table 2.1</td><td>Comparative Summary of Related Hallucination &amp; Selective RAG Approaches</td><td class="ref-col">Chapter 2</td></tr>
      <tr><td class="sec-col">Table 4.1</td><td>Backend Python Module Responsibilities in <code>confidence_rag</code></td><td class="ref-col">Chapter 4</td></tr>
      <tr><td class="sec-col">Table 5.1</td><td>Leak-Free Curated Multi-Document Policy QA &amp; Conflict Benchmark Splits</td><td class="ref-col">Chapter 5</td></tr>
      <tr><td class="sec-col">Table 6.1</td><td>RAGTruth Held-Out Test Calibration &amp; Risk–Coverage (<i>n</i> = 10,712)</td><td class="ref-col">Chapter 6</td></tr>
      <tr><td class="sec-col">Table 6.2</td><td>RAGTruth Sentence-Level Hallucination Detection by Task</td><td class="ref-col">Chapter 6</td></tr>
      <tr><td class="sec-col">Table 6.3</td><td>Curated Validation Breakdown: Chunk-Only vs. Sentence-Window NLI (<i>n</i> = 36)</td><td class="ref-col">Chapter 6</td></tr>
      <tr><td class="sec-col">Table 6.4</td><td>Curated Held-Out Test &amp; 5-Way Ablation Comparison (<i>n</i> = 64)</td><td class="ref-col">Chapter 6</td></tr>
      <tr><td class="sec-col">Table 7.1</td><td>Proposal Objective-by-Objective Fulfillment Summary</td><td class="ref-col">Chapter 7</td></tr>
    </table>

    <h2 class="sec-title">List of Abbreviations</h2>
    <table class="toc-table">
      <tr><td class="sec-col">AURC</td><td>Area Under the Risk–Coverage Curve</td><td class="ref-col">Selective Prediction</td></tr>
      <tr><td class="sec-col">BM25</td><td>Best Matching 25 (Okapi Lexical Retrieval Scoring)</td><td class="ref-col">Sparse Retrieval</td></tr>
      <tr><td class="sec-col">ECE</td><td>Expected Calibration Error</td><td class="ref-col">Calibration Metric</td></tr>
      <tr><td class="sec-col">LLM</td><td>Large Language Model</td><td class="ref-col">Generation</td></tr>
      <tr><td class="sec-col">NLI</td><td>Natural Language Inference (Entailment / Contradiction / Neutral)</td><td class="ref-col">Verification</td></tr>
      <tr><td class="sec-col">PAV</td><td>Pool-Adjacent-Violators Algorithm</td><td class="ref-col">Isotonic Regression</td></tr>
      <tr><td class="sec-col">RAG</td><td>Retrieval-Augmented Generation</td><td class="ref-col">Grounded QA</td></tr>
      <tr><td class="sec-col">RRF</td><td>Reciprocal Rank Fusion (<i>k</i> = 60)</td><td class="ref-col">Hybrid Retrieval</td></tr>
      <tr><td class="sec-col">UCR</td><td>Unsupported Claim Rate</td><td class="ref-col">Factuality Risk</td></tr>
    </table>
  </div>

  <!-- ==================== CHAPTER 1: INTRODUCTION ==================== -->
  <div class="page-break">
    <h1 class="chap-title"><span class="chap-label">Chapter 1</span>Introduction</h1>

    <h2 class="sec-title">1.1 Background and Motivation</h2>
    <p>
      Generative Artificial Intelligence systems powered by Large Language Models (LLMs) are widely deployed as natural-language interfaces over enterprise policies, technical specifications, and academic regulations. Despite their fluency, parametric LLMs frequently emit statements that are factually fabricated, out of date, or inconsistent with authoritative source texts—a failure mode known as hallucination. Retrieval-Augmented Generation (RAG) mitigates stale parametric memory by retrieving top-<i>K</i> relevant passages from a trusted corpus and supplying them in context prior to generation.
    </p>
    <p>
      However, empirical studies demonstrate that retrieval alone does not guarantee factual faithfulness. Even when the exact answer passage appears in the context window, a generator may misread numeric bounds, blend rules across documents, drop mandatory qualifiers, or extrapolate beyond the retrieved snippet. Treating a multi-sentence answer as a single indivisible output obscures exactly which statement is grounded and which statement failed.
    </p>

    <h2 class="sec-title">1.2 Limitations of Conventional RAG Systems</h2>
    <ol>
      <li><b>Answer-level opacity:</b> A response containing four supported facts and one fabricated number still misleads end users unless verified at atomic claim granularity.</li>
      <li><b>Retrieval mistaken for verification:</b> High cosine similarity or BM25 rank indicates topical overlap, not logical entailment.</li>
      <li><b>NLI premise dilution on PDF chunks:</b> Encoder cross-encoders trained on short sentence pairs predict excessive <i>neutral</i> scores when evaluated against multi-paragraph PDF chunks.</li>
      <li><b>Uncalibrated confidence heuristics:</b> Combining similarity and raw entailment yields numbers such as <i>C</i><sub><i>i</i></sub> = 0.72 that cannot safely be interpreted as a 72% empirical probability of correctness.</li>
      <li><b>Silent multi-document conflicts:</b> When two uploaded PDFs state inconsistent dates, policy limits, or regulations, top-<i>K</i> RAG silently picks whichever snippet ranked higher or blends both without warning.</li>
    </ol>

    <h2 class="sec-title">1.3 Problem Statement</h2>
    <p>
      The central problem addressed in this thesis is to design, implement, and rigorously evaluate a <b>Confidence-Aware RAG framework (Verity)</b> that performs atomic claim decomposition, focused sentence-window NLI verification, validation-fitted probability calibration, metadata-driven multi-document conflict precedence, and transparent 4-way selective answering—providing document/page traceability and demonstrating measurable improvements over LLM-only and conventional RAG baselines.
    </p>

    <h2 class="sec-title">1.4 Project Objectives</h2>
    <p>In strict alignment with the approved M.Tech proposal (Section 5), the eight objectives of this project are:</p>
    <ol>
      <li>Design and implement a page-aware PDF ingestion pipeline with whitespace/artifact cleaning, metadata storage (<code>version</code>, <code>effective_date</code>, <code>owner</code>, <code>org_scope</code>, <code>priority</code>), overlapping chunking, and vector indexing in Qdrant.</li>
      <li>Develop a hybrid RAG retrieval pipeline over one or more user-authorized PDFs with inline source and page citations.</li>
      <li>Decompose draft responses into deduplicated atomic factual claims with completeness verification.</li>
      <li>Associate each atomic claim with deduplicated evidence passages and classify entailment, contradiction, or neutral relationships using NLI.</li>
      <li>Estimate claim-level support (<i>R</i><sub><i>i</i></sub> &times; <i>E</i><sub><i>i</i></sub>) and calibrate confidence probabilities using held-out validation data.</li>
      <li>Implement a selective-answering decision policy supporting <code>VERIFIED</code>, <code>PARTIALLY_SUPPORTED</code>, <code>CONTRADICTED</code>, and <code>ABSTAIN</code> outcomes.</li>
      <li>Investigate cross-document conflict detection and precedence using effective dates, versions, and administrator priority without assuming the newest upload is authoritative.</li>
      <li>Evaluate the proposed system against LLM-only and conventional RAG baselines plus single-component ablations using factuality, calibration, coverage, abstention, retrieval, and latency metrics.</li>
    </ol>

    <h2 class="sec-title">1.5 Key Contributions and Organization</h2>
    <p>
      The remainder of this dissertation is organized as follows. <b>Chapter 2</b> surveys RAG, NLI verification, calibration, selective classification, and knowledge conflict literature. <b>Chapter 3</b> formalizes the 8-stage Verity methodology. <b>Chapter 4</b> details the modular FastAPI/React implementation, persistent storage, and 86 automated tests. <b>Chapter 5</b> describes the RAGTruth benchmark and our leak-free 14-PDF curated corpus. <b>Chapter 6</b> presents full quantitative results, ablation findings, latency analysis, and honest limitations. <b>Chapter 7</b> concludes with an objective-by-objective audit and future directions.
    </p>
  </div>

  <!-- ==================== CHAPTER 2: LITERATURE SURVEY ==================== -->
  <div class="page-break">
    <h1 class="chap-title"><span class="chap-label">Chapter 2</span>Literature Survey</h1>

    <h2 class="sec-title">2.1 Retrieval-Augmented Generation Foundations</h2>
    <p>
      Lewis et al. [1] formalized Retrieval-Augmented Generation (RAG), coupling parametric seq2seq generators with non-parametric dense document indices for knowledge-intensive NLP tasks. Subsequent surveys by Gao et al. [2] categorized the evolution of Naive, Advanced, and Modular RAG architectures across pre-retrieval query rewriting, hybrid dense-plus-BM25 retrieval, reranking, and faithfulness evaluation. While RAG reduces out-of-date parametric errors, it introduces context-faithfulness failures whenever models ignore, misinterpret, or extrapolate beyond retrieved passages.
    </p>

    <h2 class="sec-title">2.2 Claim-Level Hallucination Detection and NLI</h2>
    <p>
      The RAGTruth corpus by Niu et al. [4] provides human span-level hallucination annotations across Question Answering, Summarization, and Data-to-Text RAG outputs, establishing that modern LLMs still generate unsupported spans even with gold context. Natural Language Inference (NLI), powered by disentangled-attention cross-encoders such as DeBERTa [3], formulates verification as 3-way classification (<i>entailment</i>, <i>contradiction</i>, <i>neutral</i>). Lightweight factual verifiers such as MiniCheck [7] and triplet-based RefChecker [8] show that compact DeBERTa-scale verifiers can match much larger LLM judges at a small fraction of latency and cost. However, standard chunk-level premises dilute entailment probability across unrelated sentences—directly motivating Verity’s focused sentence-window NLI aggregation.
    </p>

    <h2 class="sec-title">2.3 Confidence Calibration and Selective Prediction</h2>
    <p>
      Guo et al. [5] demonstrated that modern neural networks exhibit severe miscalibration and introduced Temperature Scaling alongside Expected Calibration Error (ECE) and Brier score diagnostics. Non-parametric isotonic regression provides monotone probability mapping when validation sample sizes allow, provided tied scores are pooled prior to Pool-Adjacent-Violators (PAV). Geifman and El-Yaniv [6] formalized Selective Classification via the Risk–Coverage trade-off and Area Under the Risk–Coverage Curve (AURC). Recently, Mohri and Hashimoto [9] applied conformal prediction to claim-level factuality pruning, while Joren et al. [10] studied sufficient context for selective RAG abstention.
    </p>

    <h2 class="sec-title">2.4 Cross-Document Knowledge Conflicts</h2>
    <p>
      Wu et al. [11] (ClashEval) quantified how irrelevant or conflicting context skews LLM responses, and Wang et al. [12] (Astute RAG) proposed multi-step iterative consolidation across conflicting passages. In institutional document libraries, however, disagreements often reflect superseded policy editions where governance metadata (effective date, numeric version, or administrator priority) dictates which document is authoritative—or require explicit flagging when no precedence metadata resolves the conflict.
    </p>

    <div class="data-table-wrap">
      <div class="table-cap">Table 2.1: Comparative Analysis of Related Approaches and Verity Research Gap</div>
      <table class="data">
        <thead>
          <tr>
            <th>Work / System</th>
            <th class="num">Atomic Claims</th>
            <th class="num">Post-Hoc Calibration</th>
            <th class="num">4-Way Abstention</th>
            <th class="num">Metadata Conflict Rule</th>
            <th>Primary Limitation Addressed by Verity</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>Lewis et al. [1] (RAG)</td><td class="num">No</td><td class="num">No</td><td class="num">No</td><td class="num">No</td><td>No post-generation verification or abstention</td></tr>
          <tr><td>MiniCheck [7] / RefChecker [8]</td><td class="num">Yes</td><td class="num">Limited</td><td class="num">Binary</td><td class="num">No</td><td>Detection only; lacks governance precedence</td></tr>
          <tr><td>Conformal Factuality [9]</td><td class="num">Yes</td><td class="num">Guarantee</td><td class="num">Prune</td><td class="num">No</td><td>Targets closed-book LLM self-consistency</td></tr>
          <tr><td>Sufficient Context [10]</td><td class="num">Answer</td><td class="num">Prompted</td><td class="num">Abstain</td><td class="num">No</td><td>Relies on expensive LLM autoraters</td></tr>
          <tr><td>Astute RAG [12]</td><td class="num">Answer</td><td class="num">No</td><td class="num">Implicit</td><td class="num">Prompted</td><td>No deterministic version/date/priority policy</td></tr>
          <tr><td><b>Verity (Proposed)</b></td><td class="num"><b>Yes</b></td><td class="num"><b>Yes (Iso/Temp)</b></td><td class="num"><b>Yes (4-Way)</b></td><td class="num"><b>Yes (4 Modes)</b></td><td><b>Unified, calibrated, sentence-window NLI + precedence</b></td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <!-- ==================== CHAPTER 3: SYSTEM ARCHITECTURE & METHODOLOGY ==================== -->
  <div class="page-break">
    <h1 class="chap-title"><span class="chap-label">Chapter 3</span>System Architecture and Methodology</h1>

    <h2 class="sec-title">3.1 End-to-End 8-Stage Pipeline Overview</h2>
    <p>
      Verity decouples answer generation from factual verification so every generated proposition receives an auditable confidence score, source/page trace, and conflict check before reaching the user. Figure 3.1 depicts the complete execution flow from PDF upload through final selective output.
    </p>

    <figure>
      <svg viewBox="0 0 680 250" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family: 'Times New Roman', serif;">
        <defs>
          <marker id="arr" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,0 L7,3.5 L0,7 Z" fill="#1e3a5f"/>
          </marker>
        </defs>
        <!-- Row 1 -->
        <rect x="12" y="14" width="146" height="58" rx="6" fill="#eff6ff" stroke="#1e3a5f" stroke-width="1.2"/>
        <text x="85" y="34" font-size="10" font-weight="bold" fill="#0f172a" text-anchor="middle">1. PDF Ingestion</text>
        <text x="85" y="49" font-size="8.5" fill="#334155" text-anchor="middle">PyMuPDF page extraction</text>
        <text x="85" y="61" font-size="8.5" fill="#334155" text-anchor="middle">180w / 40w overlap + metadata</text>

        <rect x="182" y="14" width="146" height="58" rx="6" fill="#eff6ff" stroke="#1e3a5f" stroke-width="1.2"/>
        <text x="255" y="34" font-size="10" font-weight="bold" fill="#0f172a" text-anchor="middle">2. Hybrid Retrieval</text>
        <text x="255" y="49" font-size="8.5" fill="#334155" text-anchor="middle">Qdrant Dense + BM25 RRF</text>
        <text x="255" y="61" font-size="8.5" fill="#334155" text-anchor="middle">org_scope &amp; similarity filters</text>

        <rect x="352" y="14" width="146" height="58" rx="6" fill="#eff6ff" stroke="#1e3a5f" stroke-width="1.2"/>
        <text x="425" y="34" font-size="10" font-weight="bold" fill="#0f172a" text-anchor="middle">3. Bounded Generation</text>
        <text x="425" y="49" font-size="8.5" fill="#334155" text-anchor="middle">Temp 0 LLM + [n] cites</text>
        <text x="425" y="61" font-size="8.5" fill="#334155" text-anchor="middle">Zero-evidence short-circuit</text>

        <rect x="522" y="14" width="146" height="58" rx="6" fill="#eff6ff" stroke="#1e3a5f" stroke-width="1.2"/>
        <text x="595" y="34" font-size="10" font-weight="bold" fill="#0f172a" text-anchor="middle">4. Claim Extraction</text>
        <text x="595" y="49" font-size="8.5" fill="#334155" text-anchor="middle">JSON Schema + Dedup</text>
        <text x="595" y="61" font-size="8.5" fill="#334155" text-anchor="middle">+ Completeness Recovery</text>

        <!-- Row 2 -->
        <rect x="522" y="106" width="146" height="58" rx="6" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.2"/>
        <text x="595" y="126" font-size="10" font-weight="bold" fill="#0f172a" text-anchor="middle">5. Evidence Matching</text>
        <text x="595" y="141" font-size="8.5" fill="#334155" text-anchor="middle">Cite + cosine relevance</text>
        <text x="595" y="153" font-size="8.5" fill="#334155" text-anchor="middle">Text-hash deduplication</text>

        <rect x="352" y="106" width="146" height="58" rx="6" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.2"/>
        <text x="425" y="126" font-size="10" font-weight="bold" fill="#0f172a" text-anchor="middle">6. Windowed NLI</text>
        <text x="425" y="141" font-size="8.5" fill="#334155" text-anchor="middle">1–2 sentence windows + chunk</text>
        <text x="425" y="153" font-size="8.5" fill="#334155" text-anchor="middle">nli-deberta-v3-base</text>

        <rect x="182" y="106" width="146" height="58" rx="6" fill="#f0fdfa" stroke="#0d9488" stroke-width="1.2"/>
        <text x="255" y="126" font-size="10" font-weight="bold" fill="#0f172a" text-anchor="middle">7. Calibration</text>
        <text x="255" y="141" font-size="8.5" fill="#334155" text-anchor="middle">C_raw = R_i x E_i</text>
        <text x="255" y="153" font-size="8.5" fill="#334155" text-anchor="middle">Tie-pooled Iso / Platt</text>

        <rect x="12" y="106" width="146" height="58" rx="6" fill="#fef3c7" stroke="#d97706" stroke-width="1.2"/>
        <text x="85" y="126" font-size="10" font-weight="bold" fill="#0f172a" text-anchor="middle">8a. Conflict Precedence</text>
        <text x="85" y="141" font-size="8.5" fill="#334155" text-anchor="middle">effective_date | version</text>
        <text x="85" y="153" font-size="8.5" fill="#334155" text-anchor="middle">| priority | none</text>

        <!-- Bottom Decision Banner -->
        <rect x="12" y="192" width="656" height="44" rx="6" fill="#ecfdf5" stroke="#059669" stroke-width="1.5"/>
        <text x="340" y="211" font-size="10.5" font-weight="bold" fill="#065f46" text-anchor="middle">8b. Selective Decision Policy &amp; Traceable Output</text>
        <text x="340" y="227" font-size="9" fill="#047857" text-anchor="middle">VERIFIED  |  PARTIALLY_SUPPORTED  |  CONTRADICTED  |  ABSTAIN  (with citations &amp; timings)</text>

        <!-- Arrows -->
        <line x1="158" y1="43" x2="180" y2="43" stroke="#1e3a5f" stroke-width="1.4" marker-end="url(#arr)"/>
        <line x1="328" y1="43" x2="350" y2="43" stroke="#1e3a5f" stroke-width="1.4" marker-end="url(#arr)"/>
        <line x1="498" y1="43" x2="520" y2="43" stroke="#1e3a5f" stroke-width="1.4" marker-end="url(#arr)"/>
        <line x1="595" y1="72" x2="595" y2="104" stroke="#1e3a5f" stroke-width="1.4" marker-end="url(#arr)"/>
        <line x1="522" y1="135" x2="500" y2="135" stroke="#1e3a5f" stroke-width="1.4" marker-end="url(#arr)"/>
        <line x1="352" y1="135" x2="330" y2="135" stroke="#1e3a5f" stroke-width="1.4" marker-end="url(#arr)"/>
        <line x1="182" y1="135" x2="160" y2="135" stroke="#1e3a5f" stroke-width="1.4" marker-end="url(#arr)"/>
        <line x1="85" y1="164" x2="85" y2="190" stroke="#1e3a5f" stroke-width="1.4" marker-end="url(#arr)"/>
      </svg>
      <figcaption>Figure 3.1: End-to-end 8-stage Confidence-Aware RAG architecture implemented in Verity.</figcaption>
    </figure>

    <h2 class="sec-title">3.2 Hybrid RRF Retrieval and Bounded Generation</h2>
    <p>
      Documents uploaded as PDFs (up to 20 MB) are parsed page-by-page with PyMuPDF (<code>fitz</code>), normalized for repeated whitespace and empty pages, and segmented into overlapping 180-word chunks with 40-word overlap. Dense vectors from <code>all-MiniLM-L6-v2</code> are stored in Qdrant (cosine distance) while raw PDFs and document metadata reside separately on disk. At query time, allowed documents matching selected IDs and <code>org_scope</code> are searched using both Qdrant dense similarity and BM25 lexical scoring, fused via Reciprocal Rank Fusion (RRF):
    </p>
    <div class="eq-box">
      <div class="eq-body">RRF(d) = &Sigma;<sub>m &isin; {dense, bm25}</sub> 1 / (60 + rank<sub>m</sub>(d))</div>
      <div class="eq-num">(3.1)</div>
    </div>
    <p>
      If zero passages pass retrieval filters (including <code>min_similarity</code>), Verity immediately returns <code>insufficient_evidence</code> without invoking the LLM, eliminating ungrounded speculation.
    </p>

    <h2 class="sec-title">3.3 Atomic Claim Decomposition and Completeness Check</h2>
    <p>
      Generated drafts are parsed via a constrained JSON schema prompt (<code>claims-v1</code>) into standalone atomic claims with pronoun resolution and citation retention. Non-factual filler phrases are stripped and duplicate propositions are merged. To guard against structured-extractor omissions (Proposal Sec. 6.5), <code>ensure_completeness()</code> compares the extracted claim set against deterministic sentence units using alphanumeric content-token overlap and automatically recovers any omitted factual sentence whose token overlap is below 50%.
    </p>

    <h2 class="sec-title">3.4 Focused Sentence-Window NLI and Probability Calibration</h2>
    <p>
      To prevent encoder cross-attention dilution over long chunks, Verity constructs top-ranked 1- and 2-sentence candidate windows alongside the full chunk for each deduplicated evidence passage and runs batched NLI inference via <code>nli-deberta-v3-base</code>. Window probabilities are aggregated per passage by preserving the strongest contradiction window when <i>P</i><sub>con</sub> &gt; <i>P</i><sub>ent</sub> and the strongest entailment window otherwise. Raw heuristic support combines normalized claim-evidence cosine relevance <i>R</i><sub><i>i</i></sub> and entailment probability <i>E</i><sub><i>i</i></sub>:
    </p>
    <div class="eq-box">
      <div class="eq-body">s<sub>i</sub><sup>raw</sup> = max<sub>p &isin; P<sub>i</sub></sub> ( R<sub>i</sub>(c<sub>i</sub>, p) &middot; E<sub>i</sub>(p, c<sub>i</sub>) )</div>
      <div class="eq-num">(3.2)</div>
    </div>
    <p>
      Post-hoc calibration maps <i>s</i><sub><i>i</i></sub><sup>raw</sup> &rarr; <i>p&#770;</i><sub><i>i</i></sub> &isin; [0, 1] using parameters fitted strictly on labelled validation data via either <b>Tie-Pooled Isotonic Regression</b> (pooling tied raw scores into weighted blocks before PAV so ties cannot distort monotone steps) or <b>Platt / Temperature Logit Scaling</b> <i>&sigma;(a &middot; logit(s<sub>i</sub><sup>raw</sup>) + b)</i>.
    </p>

    <h2 class="sec-title">3.5 Conflict Precedence and 4-Way Decision Policy</h2>
    <p>
      Contradiction is never averaged into relevance: a passage flags contradiction if <i>P</i><sub>con</sub> &ge; &tau;<sub>contra</sub>, <i>P</i><sub>con</sub> &gt; <i>P</i><sub>ent</sub>, and <i>R</i><sub><i>i</i></sub> &ge; &tau;<sub>rel</sub>. When distinct documents support and contradict a claim, Verity checks deterministic precedence (<code>effective_date</code>, semantic numeric <code>version</code>, or administrator <code>priority</code> 1–100) only if an unambiguous highest-precedence document exists; otherwise, the conflict remains <code>unresolved</code>. Finally, the decision engine returns <code>CONTRADICTED</code> if any unresolved material contradiction occurs, <code>VERIFIED</code> if all claims are supported, <code>PARTIALLY_SUPPORTED</code> if at least &tau;<sub>frac</sub> (default 0.5) are supported, and <code>ABSTAIN</code> otherwise.
    </p>
  </div>

  <!-- ==================== CHAPTER 4: SYSTEM IMPLEMENTATION ==================== -->
  <div class="page-break">
    <h1 class="chap-title"><span class="chap-label">Chapter 4</span>System Implementation</h1>

    <h2 class="sec-title">4.1 Technology Stack and Software Architecture</h2>
    <p>
      Verity is engineered as a modular Python 3 / FastAPI backend paired with a responsive React + Vite single-page frontend. All components run seamlessly on CPU, Apple Silicon (MPS), or NVIDIA CUDA GPUs via automatic device selection (<code>select_torch_device()</code>). Table 4.1 documents every backend module.
    </p>

    <div class="data-table-wrap">
      <div class="table-cap">Table 4.1: Backend Module Map (<code>backend/confidence_rag/</code>)</div>
      <table class="data">
        <thead>
          <tr><th>Module</th><th>Proposal Stage</th><th>Core Responsibility</th></tr>
        </thead>
        <tbody>
          <tr><td><code>ingest.py</code></td><td>6.2 PDF Extraction</td><td>PyMuPDF page extraction, whitespace normalization, 180w/40w overlapping chunking</td></tr>
          <tr><td><code>embeddings.py</code></td><td>6.3 Embeddings</td><td>Local <code>sentence-transformers</code> or API embedder with CUDA/MPS/CPU selection</td></tr>
          <tr><td><code>vector_index.py</code></td><td>6.3 Vector DB</td><td>Persistent local Qdrant index with cosine distance and metadata payloads</td></tr>
          <tr><td><code>retrieval.py</code></td><td>6.3 Retrieval</td><td>Okapi BM25 lexical index, Reciprocal Rank Fusion (<i>k</i> = 60), Recall@K helper</td></tr>
          <tr><td><code>store.py</code></td><td>6.2 &amp; 6.3 Storage</td><td>Separates raw PDFs + <code>library.json</code> from Qdrant; validates metadata &amp; scope filters</td></tr>
          <tr><td><code>generation.py</code></td><td>6.4 Generation</td><td>OpenAI/Gemini/Groq/Ollama/OpenRouter client, fallback chain, bounded prompts</td></tr>
          <tr><td><code>claims.py</code></td><td>6.5 Claims</td><td>Structured JSON extraction, hedge removal, dedup, <code>ensure_completeness()</code></td></tr>
          <tr><td><code>verification.py</code></td><td>6.6 &amp; 6.9 NLI</td><td>Claim-evidence matching, passage dedup, sentence-window DeBERTa, conflict rules</td></tr>
          <tr><td><code>calibration.py</code></td><td>6.7 Calibration</td><td>Tie-pooled isotonic regression, Platt temperature scaling, Brier &amp; ECE metrics</td></tr>
          <tr><td><code>policy.py</code></td><td>6.8 &amp; 6.9 Policy</td><td>4-way selective decision engine, conflict precedence ordering, threshold persistence</td></tr>
          <tr><td><code>pipeline.py</code></td><td>6.10 Orchestration</td><td>Runs <code>llm_only</code>, <code>rag</code>, <code>verified</code> + ablations; logs timings to <code>runs/runs.jsonl</code></td></tr>
          <tr><td><code>api.py</code></td><td>REST Interface</td><td>FastAPI endpoints: <code>/api/health</code>, <code>/api/documents</code>, <code>/api/ask</code> + lifespan close</td></tr>
          <tr><td><code>experiments.py</code></td><td>6.10 CLI Suite</td><td><code>ragtruth</code>, <code>run</code>, <code>calibrate</code>, <code>tune</code>, <code>score</code> subcommands</td></tr>
        </tbody>
      </table>
    </div>

    <h2 class="sec-title">4.2 Persistent Storage and Scope/Conflict Controls</h2>
    <p>
      Uploaded documents persist inside <code>backend/.storage/</code> across server restarts using three separated stores: original PDFs under <code>pdfs/</code>, structured metadata under <code>library.json</code> (recording <code>id</code>, <code>pages</code>, <code>chunks</code>, <code>version</code>, <code>effective_date</code>, <code>owner</code>, <code>org_scope</code>, <code>priority</code>, and <code>status</code> = <code>indexed</code> or <code>indexed_bm25</code>), and Qdrant vector shards under <code>qdrant/</code>. The API cleanly closes Qdrant locks on shutdown via FastAPI’s async lifespan context manager.
    </p>

    <h2 class="sec-title">4.3 Explainable React User Interface and Test Verification</h2>
    <p>
      The React frontend exposes multi-document selection checkboxes in the sidebar library, optional upload metadata fields (Version, Effective date, Org scope, Priority 1–100), live component health indicators (LLM, Embeddings, NLI, Calibration, Thresholds), Retrieval mode selector, Conflict rule selector (<code>none</code>, <code>effective_date</code>, <code>version</code>, <code>priority</code>), Scope filter dropdown (<code>#scope-select</code>), and System selector comparing Verified RAG against RAG and LLM-only baselines. When claims are checked, each claim displays its individual badge, support/contradiction probability, calibrated vs. raw status, source citations, and clickable evidence highlighting.
    </p>
    <div class="callout">
      <b>Software Quality Verification:</b> All software modules were verified locally after the final edit with <b>60/60 passing Python backend unit tests</b> (covering ingestion, API persistence, scope/similarity filtering, tie-pooled isotonic calibration, completeness recovery, sentence-window NLI, and version/priority precedence) and <b>26/26 passing Playwright end-to-end Chromium browser tests</b> (including desktop, mobile drawer visibility, scope filtering, conflict banners, and baseline comparisons).
    </div>
  </div>

  <!-- ==================== CHAPTER 5: EXPERIMENTAL SETUP & DATASETS ==================== -->
  <div class="page-break">
    <h1 class="chap-title"><span class="chap-label">Chapter 5</span>Experimental Setup and Datasets</h1>

    <h2 class="sec-title">5.1 Public Benchmark: RAGTruth (MIT License)</h2>
    <p>
      Following Proposal Section 6.1, we inspected the schema and MIT license of the official RAGTruth corpus [4], which provides human span-level hallucination annotations on real RAG generations. Sentences overlapping an annotated hallucinated span are labelled <code>0</code> (unsupported), and clean sentences are labelled <code>1</code> (supported). We allocated <b>400 QA responses</b> (<i>n</i> = 2,918 sentences; 243 hallucinated) from the official <code>train</code> split strictly for validation calibration and threshold tuning, and held out the entire official <b><code>test</code> split covering QA and Summarization</b> (1,800 responses; <i>n</i> = 10,712 sentences; 632 hallucinated / 5.90% unsupported base rate) for single-pass final testing.
    </p>

    <h2 class="sec-title">5.2 Curated Multi-Document Policy QA &amp; Conflict Benchmark</h2>
    <p>
      Because RAGTruth lacks controlled multi-document temporal conflicts and unanswerable PDF tests, we generated 14 multi-page policy and regulation PDFs (2–3 pages each) alongside 100 structured questions using <code>scripts/build_curated_dataset.py</code>. Crucially, the corpus is split with <b>zero document overlap</b> between validation and test so thresholds and calibrators are evaluated strictly on unseen documents (Table 5.1).
    </p>

    <div class="data-table-wrap">
      <div class="table-cap">Table 5.1: Curated Multi-Document PDF Benchmark Design (Zero Document Leakage)</div>
      <table class="data">
        <thead>
          <tr><th>Split</th><th class="num">PDFs</th><th class="num">Questions</th><th class="num">Answerable</th><th class="num">Unanswerable</th><th class="num">Dated Conflicts</th><th class="num">Undated Conflicts</th></tr>
        </thead>
        <tbody>
          <tr><td><b>Validation</b> (Policy, HR, Security, Lab)</td><td class="num">6</td><td class="num">36</td><td class="num">20</td><td class="num">8</td><td class="num">5 (HR v1 vs v2)</td><td class="num">3 (Lab A vs B)</td></tr>
          <tr><td><b>Held-Out Test</b> (M.Tech Regs, Grant, Library)</td><td class="num">8</td><td class="num">64</td><td class="num">38</td><td class="num">13</td><td class="num">8 (Acad v1 vs v2)</td><td class="num">5 (Lib A vs B)</td></tr>
          <tr><td><b>Total</b></td><td class="num"><b>14</b></td><td class="num"><b>100</b></td><td class="num"><b>58</b></td><td class="num"><b>21</b></td><td class="num"><b>13</b></td><td class="num"><b>8</b></td></tr>
        </tbody>
      </table>
    </div>

    <h2 class="sec-title">5.3 Hardware Environment, Models, and Evaluation Metrics</h2>
    <p>
      All GPU benchmark runs executed on a single <b>NVIDIA Tesla T4 (15 GB VRAM)</b> on Google Colab using <code>qwen2.5:7b</code> (temperature 0 via Ollama) for answer drafting and atomic claim extraction, <code>sentence-transformers/all-MiniLM-L6-v2</code> for dense retrieval and claim-evidence cosine relevance, and <code>cross-encoder/nli-deberta-v3-base</code> for NLI verification. Metrics include:
    </p>
    <ul>
      <li><b>Calibration:</b> Brier Score (mean squared probability error) and 10-bin Expected Calibration Error (ECE).</li>
      <li><b>Selective Risk–Coverage:</b> Area Under the Risk–Coverage Curve (AURC) and empirical tier accuracy vs. unsupported risk.</li>
      <li><b>Detection &amp; Retrieval:</b> Sentence/claim precision, recall, F1; Unanswerable Abstention Rate; Answer Coverage; Hybrid Recall@5; and end-to-end <i>p</i><sub>50</sub>/<i>p</i><sub>95</sub> millisecond latency.</li>
    </ul>
  </div>

  <!-- ==================== CHAPTER 6: EXPERIMENTAL RESULTS & ANALYSIS ==================== -->
  <div class="page-break">
    <h1 class="chap-title"><span class="chap-label">Chapter 6</span>Experimental Results and Analysis</h1>

    <h2 class="sec-title">6.1 Probability Calibration and Selective Risk–Coverage on RAGTruth</h2>
    <p>
      Across <i>n</i> = 10,712 unseen test sentences in RAGTruth, raw uncalibrated <i>R</i><sub><i>i</i></sub> &times; <i>E</i><sub><i>i</i></sub> scores suffer severe underconfidence (Brier = 0.6237, ECE = 0.7064) because zero-shot MNLI cross-encoders output low raw entailment on paraphrased summaries and multi-clause QA sentences. Fitting post-hoc calibrators exclusively on the 2,918 validation sentences eliminates almost all miscalibration out-of-sample (Table 6.1, Figures 6.1–6.2).
    </p>

    <div class="data-table-wrap">
      <div class="table-cap">Table 6.1: RAGTruth Held-Out Test Calibration &amp; Risk–Coverage (<i>n</i> = 10,712, Base Unsupported Rate = 5.90%)</div>
      <table class="data">
        <thead>
          <tr><th>Scoring Method</th><th class="num">Brier &darr;</th><th class="num">ECE &darr;</th><th class="num">AURC &darr;</th><th>Key Operating Behavior</th></tr>
        </thead>
        <tbody>
          <tr><td>No Abstention Baseline</td><td class="num">—</td><td class="num">—</td><td class="num">0.0590</td><td>100% coverage at 5.90% unsupported claim risk</td></tr>
          <tr><td>Raw <i>R</i><sub><i>i</i></sub> &times; <i>E</i><sub><i>i</i></sub></td><td class="num">0.6237</td><td class="num">0.7064</td><td class="num">0.0266</td><td>Thresholds non-probabilistic; massive underconfidence</td></tr>
          <tr><td><b>Isotonic (Tie-Pooled)</b></td><td class="num"><b>0.0549</b> (&minus;91.2%)</td><td class="num">0.0264 (&minus;96.3%)</td><td class="num"><b>0.0266</b> (&minus;54.9%)</td><td>[0.9, 1.0] tier (53.2% cov): 97.69% acc / 2.31% risk</td></tr>
          <tr><td><b>Temperature (Platt)</b></td><td class="num">0.0552 (&minus;91.1%)</td><td class="num"><b>0.0241</b> (&minus;96.6%)</td><td class="num"><b>0.0266</b> (&minus;54.9%)</td><td>Smooth sigmoid probability mapping</td></tr>
        </tbody>
      </table>
    </div>

    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12pt; margin: 10pt 0; break-inside: avoid;">
      <figure style="margin: 0;">
        <svg viewBox="0 0 300 205" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family: 'Times New Roman', serif;">
          <rect x="42" y="14" width="242" height="150" fill="#fff" stroke="#334155" stroke-width="0.9"/>
          <!-- Grid -->
          <line x1="42" y1="89" x2="284" y2="89" stroke="#e2e8f0" stroke-width="0.6"/>
          <line x1="163" y1="14" x2="163" y2="164" stroke="#e2e8f0" stroke-width="0.6"/>
          <!-- Ideal diagonal -->
          <line x1="42" y1="164" x2="284" y2="14" stroke="#0f172a" stroke-dasharray="4,3" stroke-width="1"/>
          <!-- Raw curve approximate bins from observed RAGTruth raw distribution -->
          <polyline fill="none" stroke="#2563eb" stroke-width="1.5" points="44,28 78,19 104,20 127,18 151,18 176,16 199,17 223,17 243,15 262,14"/>
          <circle cx="44" cy="28" r="2.5" fill="#2563eb"/><circle cx="78" cy="19" r="2.5" fill="#2563eb"/><circle cx="151" cy="18" r="2.5" fill="#2563eb"/><circle cx="262" cy="14" r="2.5" fill="#2563eb"/>
          <!-- Exact Test Isotonic bins: (0.8512, 0.9002) and (0.9704, 0.9769) -->
          <line x1="248" y1="29" x2="277" y2="17.5" stroke="#ea580c" stroke-width="2"/>
          <rect x="245" y="26" width="6" height="6" fill="#ea580c"/>
          <rect x="274" y="14.5" width="6" height="6" fill="#ea580c"/>
          <!-- Legend box bottom-right -->
          <rect x="135" y="114" width="143" height="44" rx="3" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.7"/>
          <line x1="142" y1="125" x2="158" y2="125" stroke="#0f172a" stroke-dasharray="3,2" stroke-width="1"/>
          <text x="163" y="128" font-size="8" fill="#0f172a">Perfect (y = x)</text>
          <line x1="142" y1="138" x2="158" y2="138" stroke="#2563eb" stroke-width="1.5"/>
          <text x="163" y="141" font-size="8" fill="#2563eb">Raw R x E (ECE 0.7064)</text>
          <line x1="142" y1="151" x2="158" y2="151" stroke="#ea580c" stroke-width="2"/>
          <text x="163" y="154" font-size="8" fill="#ea580c">Isotonic (ECE 0.0264)</text>
          <!-- Ticks -->
          <text x="42" y="177" font-size="8" text-anchor="middle">0.0</text>
          <text x="163" y="177" font-size="8" text-anchor="middle">0.5</text>
          <text x="284" y="177" font-size="8" text-anchor="middle">1.0</text>
          <text x="163" y="193" font-size="8.5" text-anchor="middle" font-weight="bold">Mean Predicted Confidence</text>
          <text x="37" y="167" font-size="8" text-anchor="end">0.0</text>
          <text x="37" y="92" font-size="8" text-anchor="end">0.5</text>
          <text x="37" y="18" font-size="8" text-anchor="end">1.0</text>
          <text x="12" y="89" font-size="8.5" text-anchor="middle" font-weight="bold" transform="rotate(-90 12 89)">Empirical Support Acc.</text>
        </svg>
        <figcaption>Figure 6.1: RAGTruth held-out test reliability diagram (<i>n</i> = 10,712).</figcaption>
      </figure>

      <figure style="margin: 0;">
        <svg viewBox="0 0 300 205" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family: 'Times New Roman', serif;">
          <rect x="46" y="14" width="238" height="150" fill="#fff" stroke="#334155" stroke-width="0.9"/>
          <!-- Y range: 0.00 to 0.065; y=164 is 0.00, y=28 is 0.059 -->
          <line x1="46" y1="96" x2="284" y2="96" stroke="#e2e8f0" stroke-width="0.6"/>
          <!-- No abstention 0.0590 -->
          <line x1="46" y1="28" x2="284" y2="28" stroke="#64748b" stroke-dasharray="3,2" stroke-width="1.2"/>
          <text x="145" y="23" font-size="7.8" fill="#475569" text-anchor="middle">No Abstention Baseline: 5.90% risk</text>
          <!-- Selective Risk-Coverage curve matching observed Colab plot -->
          <polyline fill="none" stroke="#ea580c" stroke-width="1.8" points="46,164 56,164 62,140 70,136 86,133 118,125 148,118 175,112 204,96 232,74 260,50 284,28"/>
          <!-- Operating point marker at 53.2% coverage, 2.31% risk -->
          <circle cx="173" cy="111" r="3.5" fill="#0d9488"/>
          <text x="178" y="124" font-size="7.6" fill="#0f766e" font-weight="bold">53.2% cov: 2.31% risk</text>
          <!-- Legend box top-left -->
          <rect x="54" y="36" width="132" height="32" rx="3" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.7"/>
          <line x1="60" y1="47" x2="74" y2="47" stroke="#ea580c" stroke-width="1.8"/>
          <text x="79" y="50" font-size="7.8" fill="#0f172a">Calibrated (AURC = 0.0266)</text>
          <text x="79" y="62" font-size="7.5" fill="#0d9488">Risk reduction: &minus;54.9%</text>
          <!-- Ticks -->
          <text x="46" y="177" font-size="8" text-anchor="middle">0.0</text>
          <text x="165" y="177" font-size="8" text-anchor="middle">0.5</text>
          <text x="284" y="177" font-size="8" text-anchor="middle">1.0</text>
          <text x="165" y="193" font-size="8.5" text-anchor="middle" font-weight="bold">Coverage (Accepted Fraction)</text>
          <text x="41" y="167" font-size="8" text-anchor="end">0%</text>
          <text x="41" y="99" font-size="8" text-anchor="end">3%</text>
          <text x="41" y="31" font-size="8" text-anchor="end">5.9%</text>
          <text x="12" y="89" font-size="8.5" text-anchor="middle" font-weight="bold" transform="rotate(-90 12 89)">Unsupported Risk</text>
        </svg>
        <figcaption>Figure 6.2: RAGTruth risk–coverage trade-off curve.</figcaption>
      </figure>
    </div>

    <div class="data-table-wrap">
      <div class="table-cap">Table 6.2: RAGTruth Held-Out Test Hallucination Detection by Task (Threshold Support = 0.90, Contra = 0.95)</div>
      <table class="data">
        <thead>
          <tr><th>Evaluation Slice</th><th class="num">Sentences (<i>n</i>)</th><th class="num">Hallucinated Support</th><th class="num">Recall</th><th class="num">Precision</th><th class="num">F1</th></tr>
        </thead>
        <tbody>
          <tr><td><b>Overall (QA + Summary)</b></td><td class="num">10,712</td><td class="num">632 (5.90%)</td><td class="num"><b>89.56%</b></td><td class="num">8.07%</td><td class="num">0.1481</td></tr>
          <tr><td>Task: Question Answering (QA)</td><td class="num">5,643</td><td class="num">367 (6.50%)</td><td class="num"><b>92.10%</b></td><td class="num">9.75%</td><td class="num">0.1764</td></tr>
          <tr><td>Task: Summarization</td><td class="num">5,069</td><td class="num">265 (5.23%)</td><td class="num">86.04%</td><td class="num">6.42%</td><td class="num">0.1196</td></tr>
        </tbody>
      </table>
    </div>

    <h2 class="sec-title">6.2 Sentence-Window NLI Breakthrough (Validation, <i>n</i> = 36)</h2>
    <p>
      Initial validation runs with full-chunk NLI premises suffered from severe neutral dilution on true facts (e.g., <code>val-08</code>, <code>val-14</code>, and <code>val-29</code> produced <i>E</i> &le; 0.0027 despite cosine relevance 0.50–0.64). Introducing 1–2 sentence-window premises in <code>verification.py</code> resolved this bottleneck prior to freezing thresholds (Table 6.3).
    </p>

    <div class="data-table-wrap">
      <div class="table-cap">Table 6.3: Curated Validation Outcome Shift — Chunk-Only vs. Sentence-Window NLI (<i>n</i> = 36)</div>
      <table class="data">
        <thead>
          <tr><th>Question Category (<i>n</i>)</th><th>Chunk-Only NLI</th><th>Sentence-Window NLI</th></tr>
        </thead>
        <tbody>
          <tr><td>Answerable (20)</td><td>7 VERIFIED, 13 ABSTAIN</td><td><b>11 VERIFIED, 1 PARTIAL</b>, 7 ABSTAIN, 1 CONTRADICTED</td></tr>
          <tr><td>Conflict — Dated (5)</td><td>1 VERIFIED, 4 CONTRADICTED</td><td><b>4 VERIFIED</b>, 1 CONTRADICTED</td></tr>
          <tr><td>Conflict — Unresolved (3)</td><td>3 CONTRADICTED</td><td><b>3 CONTRADICTED (100%)</b></td></tr>
          <tr><td>Unanswerable (8)</td><td>8 ABSTAIN</td><td><b>8 ABSTAIN (100%)</b></td></tr>
        </tbody>
      </table>
    </div>

    <h2 class="sec-title">6.3 Curated Held-Out Test, 5-Way Ablation, and Latency (<i>n</i> = 64)</h2>
    <p>
      Following manual labelling of all 30 validation claims and freezing <code>curated_policy.json</code> (support = 0.85, contradiction = 0.80, precedence = <code>effective_date</code>), all 8 configurations ran once on the 64 unseen test questions across 8 unseen PDFs (Table 6.4 and Figure 6.3).
    </p>

    <div class="data-table-wrap">
      <div class="table-cap">Table 6.4: Curated Held-Out Test &amp; 5-Way Ablation Results (<i>n</i> = 64 Unseen Questions, T4 GPU)</div>
      <table class="data">
        <thead>
          <tr><th>System / Ablation</th><th class="num">Coverage</th><th class="num">Unans. Abst.</th><th class="num">Recall@5</th><th class="num">p50 (ms)</th><th>Dated Conflicts (<i>n</i> = 8)</th></tr>
        </thead>
        <tbody>
          <tr><td>LLM-only Baseline</td><td class="num">1.000</td><td class="num">0.000 (0/13)</td><td class="num">0.0000</td><td class="num">7902.1</td><td>8 generated (ungrounded)</td></tr>
          <tr><td>Conventional RAG Baseline</td><td class="num">0.797</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2428.7</td><td>8 generated (conflicts silent)</td></tr>
          <tr><td><b>Verity (Full Pipeline)</b></td><td class="num">0.172</td><td class="num"><b>1.000 (13/13)</b></td><td class="num"><b>1.0000</b></td><td class="num">2439.8</td><td>2 Ver, 2 Con, 4 Abs</td></tr>
          <tr><td>Abl: Sentence Claims</td><td class="num">0.234</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num"><b>1038.4</b></td><td>2 Ver, 1 Part, 3 Con, 2 Abs</td></tr>
          <tr><td>Abl: No Calibration</td><td class="num">0.031</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2497.2</td><td>2 Ver, 2 Con, 4 Abs</td></tr>
          <tr><td>Abl: No Selective Abstention</td><td class="num">0.797</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2584.9</td><td>2 Ver, 2 Con, 4 Abs</td></tr>
          <tr><td>Abl: BM25 Lexical Only</td><td class="num">0.234</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2538.4</td><td>3 Ver, 1 Part, 4 Abs</td></tr>
          <tr><td>Abl: No Conflict Precedence</td><td class="num">0.172</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2499.9</td><td>0 Ver, 4 Con, 4 Abs</td></tr>
        </tbody>
      </table>
    </div>

    <figure>
      <svg viewBox="0 0 560 155" width="88%" xmlns="http://www.w3.org/2000/svg" style="font-family: 'Times New Roman', serif;">
        <rect x="58" y="10" width="480" height="106" fill="#fff" stroke="#334155" stroke-width="0.8"/>
        <!-- p50 & p95 bars (max 12500ms) -->
        <!-- LLM-only: p50=7902, p95=10664 -->
        <rect x="85" y="49.0" width="32" height="67.0" fill="#1e3a5f"/>
        <text x="101" y="44" font-size="8" text-anchor="middle">7902</text>
        <rect x="121" y="25.6" width="32" height="90.4" fill="#d97706"/>
        <text x="137" y="21" font-size="8" text-anchor="middle">10664</text>
        <!-- Conv. RAG: p50=2429, p95=5951 -->
        <rect x="200" y="95.4" width="32" height="20.6" fill="#1e3a5f"/>
        <text x="216" y="90" font-size="8" text-anchor="middle">2429</text>
        <rect x="236" y="65.5" width="32" height="50.5" fill="#d97706"/>
        <text x="252" y="61" font-size="8" text-anchor="middle">5951</text>
        <!-- Verity Full: p50=2440, p95=5541 -->
        <rect x="315" y="95.3" width="32" height="20.7" fill="#0d9488"/>
        <text x="331" y="90" font-size="8" text-anchor="middle">2440</text>
        <rect x="351" y="69.0" width="32" height="47.0" fill="#d97706"/>
        <text x="367" y="64" font-size="8" text-anchor="middle">5541</text>
        <!-- Abl Sentence: p50=1038 -->
        <rect x="430" y="107.2" width="32" height="8.8" fill="#64748b"/>
        <text x="446" y="102" font-size="8" text-anchor="middle">1038</text>
        <!-- Legend -->
        <rect x="380" y="16" width="146" height="26" rx="3" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.6"/>
        <rect x="388" y="24" width="10" height="8" fill="#1e3a5f"/>
        <text x="402" y="31" font-size="8">p50 median (ms)</text>
        <rect x="470" y="24" width="10" height="8" fill="#d97706"/>
        <text x="484" y="31" font-size="8">p95 (ms)</text>
        <!-- X Labels -->
        <text x="119" y="131" font-size="8.5" text-anchor="middle">LLM-only</text>
        <text x="234" y="131" font-size="8.5" text-anchor="middle">Conv. RAG</text>
        <text x="349" y="131" font-size="8.5" text-anchor="middle">Verity (Full)</text>
        <text x="446" y="131" font-size="8.5" text-anchor="middle">Abl: Sentence</text>
        <text x="298" y="147" font-size="9" font-weight="bold" text-anchor="middle">Measured End-to-End Latency on NVIDIA T4 GPU (n = 64)</text>
        <text x="52" y="118" font-size="8" text-anchor="end">0</text>
        <text x="52" y="75" font-size="8" text-anchor="end">5000</text>
        <text x="52" y="33" font-size="8" text-anchor="end">10000</text>
      </svg>
      <figcaption>Figure 6.3: End-to-end latency comparison showing only +11.1 ms median verification overhead over Conventional RAG.</figcaption>
    </figure>

    <h2 class="sec-title">6.4 Error Analysis and Honest Scientific Limitations</h2>
    <ul>
      <li><b>Conservative Small-Sample Isotonic Calibration:</b> Removing calibration collapsed curated test coverage 5.5&times; (0.172 &rarr; 0.031), proving calibration is essential; however, fitting step-function isotonic thresholds on only 30 validation claims still left curated test coverage conservative (0.172). By contrast, fitting Platt scaling on 2,918 RAGTruth validation claims produced smooth calibration (ECE = 0.0241).</li>
      <li><b>Conflict Precedence Necessity:</b> Disabling <code>effective_date</code> precedence (<code>Abl: No Prec</code>) dropped dated-conflict verification to 0/8 (4 contradicted, 4 abstained), whereas Verity resolved dated updates while continuing to flag undated library disagreements.</li>
      <li><b>Coreference Loss in Claims:</b> In <code>val-03</code>, an underspecified extracted claim (<i>“It took 5 minutes.”</i>) dropped its subject entity (laptop inactivity auto-lock), preventing verification.</li>
      <li><b>Remaining Evaluation Work:</b> Curated held-out test CSVs (<code>curated_test_main/claims.csv</code> and <code>answers.csv</code>) still require manual ground-truth labelling to compute held-out curated Answer Accuracy, Unsupported Claim Rate, and 95% bootstrap confidence intervals, and retrieval chunk-size/top-<i>K</i> sweeps remain future empirical extensions beyond the Hybrid vs. BM25 ablation.</li>
    </ul>
  </div>

  <!-- ==================== CHAPTER 7: CONCLUSION & FUTURE WORK ==================== -->
  <div class="page-break">
    <h1 class="chap-title"><span class="chap-label">Chapter 7</span>Conclusion and Future Work</h1>

    <h2 class="sec-title">7.1 Objective-by-Objective Fulfillment Summary</h2>
    <p>
      This dissertation presented <b>Verity</b>, an integrated Confidence-Aware RAG prototype designed to close five practical gaps in document question answering: localized claim verification, sentence-window NLI accuracy, post-hoc confidence calibration, selective abstention, and deterministic cross-document conflict precedence. Table 7.1 audits each proposal objective against observed deliverables.
    </p>

    <div class="data-table-wrap">
      <div class="table-cap">Table 7.1: Fulfillment Audit Against Approved Proposal Objectives</div>
      <table class="data">
        <thead>
          <tr><th class="num">#</th><th>Proposal Objective</th><th>Status &amp; Evidence</th></tr>
        </thead>
        <tbody>
          <tr><td class="num">1</td><td>Page-aware PDF ingestion, metadata, Qdrant index</td><td><b>Done:</b> PyMuPDF + persistent Qdrant + version/date/scope/priority</td></tr>
          <tr><td class="num">2</td><td>Hybrid RAG over authorized docs with page citations</td><td><b>Done:</b> Hybrid RRF (Recall@5 = 1.0000), multi-doc &amp; scope UI</td></tr>
          <tr><td class="num">3</td><td>Atomic factual claim decomposition</td><td><b>Done:</b> JSON LLM extractor + dedup + <code>ensure_completeness()</code></td></tr>
          <tr><td class="num">4</td><td>Claim-evidence matching &amp; NLI verification</td><td><b>Done:</b> Deduplicated evidence + sentence-window DeBERTa-v3 NLI</td></tr>
          <tr><td class="num">5</td><td>Confidence estimation &amp; validation calibration</td><td><b>Done:</b> ECE 0.7064 &rarr; 0.0241 (&minus;96.6%), Brier 0.6237 &rarr; 0.0549 (&minus;91.2%)</td></tr>
          <tr><td class="num">6</td><td>4-way selective answering decision policy</td><td><b>Done:</b> AURC 0.0590 &rarr; 0.0266 (&minus;54.9%); 100% unanswerable abstention</td></tr>
          <tr><td class="num">7</td><td>Multi-doc conflict detection &amp; precedence</td><td><b>Done:</b> <code>none</code>, <code>effective_date</code>, <code>version</code>, <code>priority</code> verified</td></tr>
          <tr><td class="num">8</td><td>Baselines, ablations &amp; research documentation</td><td><b>Done (core) / Pending test CSV labels:</b> RAGTruth + Curated + Thesis + IEEE Paper</td></tr>
        </tbody>
      </table>
    </div>

    <h2 class="sec-title">7.2 Future Work</h2>
    <ol>
      <li>Complete human ground-truth labelling on the 64 held-out curated test responses and compute Answer Accuracy, UCR, and 95% bootstrap confidence intervals alongside a <code>chunk_size</code>/<code>top_k</code> retrieval sweep.</li>
      <li>Fine-tune compact NLI verifiers on numeric and institutional policy contradiction pairs to raise recall without conservative over-abstention.</li>
      <li>Support multi-hop cross-document premise chaining for claims spanning multiple non-adjacent sections.</li>
      <li>Deploy the frozen local DeBERTa/MiniLM weights and calibrators on dedicated university/enterprise hardware for full user-authenticated production testing.</li>
    </ol>

    <h2 class="sec-title">References</h2>
    <div class="refs">
      <p>[1] P. Lewis, E. Perez, A. Piktus, et al., “Retrieval-augmented generation for knowledge-intensive NLP tasks,” in <i>Adv. Neural Inf. Process. Syst. (NeurIPS)</i>, vol. 33, pp. 9459–9474, 2020.</p>
      <p>[2] Y. Gao, Y. Xiong, X. Gao, et al., “Retrieval-augmented generation for large language models: A survey,” <i>arXiv preprint arXiv:2312.10997</i>, 2024.</p>
      <p>[3] P. He, X. Liu, J. Gao, and W. Chen, “DeBERTa: Decoding-enhanced BERT with disentangled attention,” in <i>Int. Conf. Learn. Represent. (ICLR)</i>, 2021.</p>
      <p>[4] C. Niu, Y. Wu, J. Zhu, et al., “RAGTruth: A hallucination corpus for developing trustworthy retrieval-augmented language models,” in <i>Proc. 62nd Annu. Meeting Assoc. Comput. Linguist. (ACL)</i>, pp. 10862–10878, 2024.</p>
      <p>[5] C. Guo, G. Pleiss, Y. Sun, and K. Q. Weinberger, “On calibration of modern neural networks,” in <i>Proc. 34th Int. Conf. Mach. Learn. (ICML)</i>, pp. 1321–1330, 2017.</p>
      <p>[6] Y. Geifman and R. El-Yaniv, “Selective classification for deep neural networks,” in <i>Adv. Neural Inf. Process. Syst. (NeurIPS)</i>, vol. 30, 2017.</p>
      <p>[7] L. Tang, P. Laban, and G. Durrett, “MiniCheck: Efficient fact-checking of LLMs on grounding documents,” in <i>Proc. EMNLP</i>, pp. 8818–8847, 2024.</p>
      <p>[8] X. Hu, D. Ru, L. Qiu, et al., “RefChecker: Reference-based fine-grained hallucination checker and benchmark for large language models,” <i>arXiv preprint arXiv:2405.14486</i>, 2024.</p>
      <p>[9] C. Mohri and T. Hashimoto, “Language models with conformal factuality guarantees,” in <i>Proc. 41st Int. Conf. Mach. Learn. (ICML)</i>, pp. 36029–36047, 2024.</p>
      <p>[10] H. Joren, J. Zhang, C.-S. Ferng, et al., “Sufficient context: A new lens on retrieval augmented generation systems,” in <i>Int. Conf. Learn. Represent. (ICLR)</i>, 2025.</p>
      <p>[11] K. Wu, E. Wu, and J. Zou, “How easily do irrelevant inputs skew the responses of large language models?” in <i>Adv. Neural Inf. Process. Syst. (NeurIPS), Datasets &amp; Benchmarks</i>, 2024.</p>
      <p>[12] F. Wang, X. Wan, R. Sun, J. Chen, and S. Ö. Arık, “Astute RAG: Overcoming imperfect retrieval augmentation and knowledge conflicts for large language models,” in <i>Proc. ACL</i>, 2025.</p>
    </div>
  </div>

  <!-- ==================== APPENDIX A: REPRODUCIBILITY CLI ==================== -->
  <div class="page-break">
    <h1 class="chap-title"><span class="chap-label">Appendix A</span>Reproducibility and CLI Reference</h1>
    <p>
      All software tests and benchmark commands are reproducible from the project repository (<code>https://github.com/AbhinayKrishna1/ragproject.git</code>) using the commands summarized below.
    </p>
    <h2 class="sec-title">A.1 Local Software Verification</h2>
<pre># Backend unit tests (60 tests)
cd backend && ../.venv/bin/python -m unittest discover -s tests -v

# Frontend production bundle + Playwright E2E browser suite (26 tests)
cd frontend && npm run build
cd ../e2e && npm test</pre>

    <h2 class="sec-title">A.2 RAGTruth Calibration and Held-Out Testing</h2>
<pre># 1. Validation baseline + calibrator fitting + threshold tuning (train QA, n=2,918)
python -m confidence_rag.experiments ragtruth --split train --task QA --limit 400 --out runs/rt_val
python -m confidence_rag.experiments calibrate --claims runs/rt_val/ragtruth_claims.csv --method isotonic --out calibrator.json
python -m confidence_rag.experiments tune --claims runs/rt_val/ragtruth_claims.csv --calibrator calibrator.json --out policy.json

# 2. Single-pass evaluation on official held-out test split (QA + Summary, n=10,712)
python -m confidence_rag.experiments ragtruth --split test --limit 1800 --policy policy.json --calibrator calibrator.json --out runs/rt_test</pre>

    <h2 class="sec-title">A.3 Curated Multi-Document Benchmarking &amp; Ablations</h2>
<pre># Generate leak-free 14-PDF curated benchmark
python scripts/build_curated_dataset.py

# Validation run, calibration, and frozen policy
python -m confidence_rag.experiments run --dataset ../data/curated/dataset.jsonl --split validation --conflict-precedence effective_date --out runs/curated_val
python -m confidence_rag.experiments calibrate --claims runs/curated_val/claims.csv --method isotonic --out curated_calibrator.json
python -m confidence_rag.experiments tune --claims runs/curated_val/claims.csv --calibrator curated_calibrator.json --conflict-precedence effective_date --out curated_policy.json

# Main held-out test + 5 ablations
python -m confidence_rag.experiments run --dataset ../data/curated/dataset.jsonl --split test --policy curated_policy.json --calibrator curated_calibrator.json --out runs/curated_test_main
python -m confidence_rag.experiments run --dataset ../data/curated/dataset.jsonl --split test --systems verified --claim-method sentence --policy curated_policy.json --calibrator curated_calibrator.json --out runs/curated_abl_sentence
python -m confidence_rag.experiments run --dataset ../data/curated/dataset.jsonl --split test --systems verified --no-calibrate --policy curated_policy.json --out runs/curated_abl_nocal
python -m confidence_rag.experiments run --dataset ../data/curated/dataset.jsonl --split test --systems verified --no-selective --policy curated_policy.json --calibrator curated_calibrator.json --out runs/curated_abl_noselective
python -m confidence_rag.experiments run --dataset ../data/curated/dataset.jsonl --split test --systems verified --retrieval bm25 --policy curated_policy.json --calibrator curated_calibrator.json --out runs/curated_abl_bm25
python -m confidence_rag.experiments run --dataset ../data/curated/dataset.jsonl --split test --systems verified --conflict-precedence none --policy curated_policy.json --calibrator curated_calibrator.json --out runs/curated_abl_noprec</pre>
  </div>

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
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate:
        '<div style="width:100%;font-size:8pt;font-family:Times New Roman,serif;color:#64748b;padding:0 0.85in 0 1in;display:flex;justify-content:space-between;"><span>Verity: Confidence-Aware RAG for Hallucination Detection</span><span>M.Tech Dissertation (2026–2027)</span></div>',
      footerTemplate:
        '<div style="width:100%;font-size:8.5pt;font-family:Times New Roman,serif;color:#475569;text-align:center;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
      margin: { top: "0.9in", bottom: "0.9in", left: "1.0in", right: "0.85in" },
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
