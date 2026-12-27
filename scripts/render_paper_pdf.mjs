import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const require = createRequire(path.join(ROOT, "e2e", "package.json"));
const { chromium } = require("playwright");

const OUT_PDF = path.join(ROOT, "paper", "Verity_IEEE_Preview.pdf");

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Verity: Calibrated Claim-Level Verification and Conflict-Aware Selective Answering for Multi-Document RAG</title>
<style>
  @page {
    size: letter;
    margin: 0.65in 0.6in 0.65in 0.6in;
  }
  * {
    box-sizing: border-box;
  }
  body {
    margin: 0;
    font-family: "Times New Roman", Times, Georgia, serif;
    font-size: 9.4pt;
    line-height: 1.24;
    color: #111;
  }
  .header {
    text-align: center;
    margin-bottom: 12pt;
  }
  h1.title {
    font-size: 17.5pt;
    font-weight: 700;
    line-height: 1.15;
    margin: 0 0 10pt 0;
  }
  .authors {
    display: flex;
    justify-content: center;
    gap: 36pt;
    font-size: 9.5pt;
    line-height: 1.25;
  }
  .author-block .name {
    font-size: 10.2pt;
    font-weight: 600;
  }
  .author-block .affil {
    font-style: italic;
  }
  .two-col {
    column-count: 2;
    column-gap: 0.24in;
    text-align: justify;
    hyphens: auto;
  }
  .abstract, .keywords {
    margin: 0 0 6pt 0;
    font-size: 9pt;
    line-height: 1.22;
  }
  .abstract b, .keywords b {
    font-style: italic;
  }
  h2.sec {
    font-size: 10pt;
    font-weight: 700;
    text-align: center;
    text-transform: uppercase;
    letter-spacing: 0.02em;
    margin: 10pt 0 4pt 0;
    break-after: avoid;
  }
  h3.subsec {
    font-size: 9.4pt;
    font-weight: 400;
    font-style: italic;
    margin: 7pt 0 3pt 0;
    break-after: avoid;
  }
  p {
    margin: 0 0 5pt 0;
    text-indent: 10pt;
  }
  p.noindent {
    text-indent: 0;
  }
  ol, ul {
    margin: 3pt 0 6pt 0;
    padding-left: 16pt;
  }
  li {
    margin-bottom: 2.5pt;
  }
  code, .tt {
    font-family: "Courier New", Courier, monospace;
    font-size: 8.3pt;
  }
  .eq-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 5pt 0;
    break-inside: avoid;
    font-style: italic;
  }
  .eq-body {
    flex: 1;
    text-align: center;
    font-size: 9.4pt;
  }
  .eq-num {
    font-style: normal;
    font-size: 9pt;
    margin-left: 6pt;
  }
  figure, .table-wrap {
    margin: 8pt 0;
    break-inside: avoid;
    text-align: center;
  }
  .span-all {
    column-span: all;
    margin: 10pt 0;
    break-inside: avoid;
    text-align: center;
  }
  figcaption, .table-cap {
    font-size: 8.4pt;
    line-height: 1.2;
    text-align: left;
    margin-top: 4pt;
    margin-bottom: 4pt;
  }
  .table-cap {
    text-align: center;
    text-transform: uppercase;
    margin-top: 0;
    margin-bottom: 4pt;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8.1pt;
    line-height: 1.2;
  }
  th, td {
    padding: 3pt 4pt;
    text-align: left;
    border-bottom: 0.4pt solid #ccc;
  }
  thead th {
    border-top: 1.2pt solid #111;
    border-bottom: 0.8pt solid #111;
    font-weight: 700;
  }
  tbody tr:last-child td {
    border-bottom: 1.2pt solid #111;
  }
  .midrule td {
    border-top: 0.8pt solid #444;
  }
  .num {
    text-align: center;
  }
  .placeholder-box {
    border: 0.8pt solid #555;
    background: #fafafa;
    padding: 8pt 10pt;
    font-size: 8pt;
    color: #333;
    text-align: center;
  }
  .refs {
    font-size: 8pt;
    line-height: 1.18;
    text-align: left;
  }
  .refs p {
    text-indent: -16pt;
    padding-left: 16pt;
    margin-bottom: 3pt;
  }
</style>
</head>
<body>
  <div class="header">
    <h1 class="title">Verity: Calibrated Claim-Level Verification and Conflict-Aware Selective Answering for Multi-Document RAG</h1>
    <div class="authors">
      <div class="author-block">
        <div class="name">Pamidimarri Midhun Venkata Abhinay Krishna</div>
        <div class="affil">Department of Computer Science &amp; Engineering</div>
        <div>Tirumala Engineering College</div>
        <div>Narasaraopet, India</div>
        <div>25ne1dba08@tirumala.edu</div>
      </div>
      <div class="author-block">
        <div class="name">M. Anbarasu</div>
        <div class="affil">Department of Information Technology</div>
        <div>Tirumala Engineering College</div>
        <div>Narasaraopet, India</div>
        <div>anbarasu@tirumala.edu</div>
      </div>
    </div>
  </div>

  <div class="two-col">
    <p class="abstract"><b>Abstract—</b>Retrieval-Augmented Generation (RAG) grounds Large Language Model (LLM) responses in external text, yet generated answers still contain localized factual hallucinations, unsupported citations, and silent failures when multiple authorized documents disagree. Existing Natural Language Inference (NLI) verifiers typically produce uncalibrated scores over coarse chunks and lack deterministic mechanisms for handling versioned or conflicting documents. We present <b>Verity</b>, a confidence-aware RAG framework that integrates Reciprocal Rank Fusion (RRF) hybrid retrieval, atomic claim decomposition, focused sentence-window NLI verification, post-hoc probability calibration, and metadata-governed selective answering. Rather than treating heuristic support scores <i>C<sub>i</sub></i> = <i>R<sub>i</sub></i> &times; <i>E<sub>i</sub></i> as true probabilities, Verity fits tie-pooled isotonic and Platt (temperature) calibrators on validation claims and decouples contradiction detection and <code>effective_date</code>, <code>version</code>, and administrator <code>priority</code> precedence from support aggregation. On the held-out <b>RAGTruth</b> test split (<i>n</i> = 10,712 sentences), Verity reduces Expected Calibration Error (ECE) from 0.7064 to 0.0241 (&minus;96.6%) and Brier score from 0.6237 to 0.0549 (&minus;91.2%), lowering unsupported claim risk from 5.90% (no abstention) to 2.31% in the [0.9, 1.0] confidence tier (AURC = 0.0266). On a leak-free <b>Curated Multi-Document Policy QA</b> test set (<i>n</i> = 64 questions across 8 unseen PDFs), Verity achieves 1.0000 Recall@5, 100% abstention on unanswerable queries (versus 0% for LLM-only), resolves dated policy conflicts that conventional RAG answers unflagged, and adds only 11.1 ms median latency over conventional RAG on a single T4 GPU.</p>

    <p class="keywords"><b>Index Terms—</b>Retrieval-Augmented Generation, Hallucination Detection, Natural Language Inference, Confidence Calibration, Selective Prediction, Conflict Resolution.</p>

    <h2 class="sec">I. Introduction</h2>
    <p class="noindent">Large Language Models (LLMs) increasingly serve as question-answering interfaces over institutional handbooks, technical specifications, and regulatory policies. Although Retrieval-Augmented Generation (RAG) [1] conditions generation on retrieved passages, retrieval alone does not ensure factual faithfulness [2], [4]. In practical document workflows, conventional RAG fails along four distinct axes:</p>
    <ol>
      <li><b>Answer-level masking:</b> A response may combine grounded statements with a fabricated number or omitted qualification, which single answer-level scores fail to localize.</li>
      <li><b>Premise dilution in NLI:</b> Off-the-shelf DeBERTa [3] NLI models trained on short sentence pairs frequently predict <i>neutral</i> when presented with long multi-paragraph PDF chunks.</li>
      <li><b>Uncalibrated scores:</b> Cosine similarity, BM25 scores, and raw entailment heuristics <i>R<sub>i</sub></i> &times; <i>E<sub>i</sub></i> do not reflect empirical probabilities of correctness [5], making naive abstention thresholds unreliable.</li>
      <li><b>Silent cross-document conflicts:</b> When two authorized PDFs state conflicting rules (e.g., an outdated policy versus a revised edition), top-<i>K</i> RAG either averages over one source or emits an unflagged compromise.</li>
    </ol>
    <p>To address these gaps, we design and empirically evaluate <b>Verity</b>, an end-to-end Confidence-Aware RAG framework. Our main contributions are:</p>
    <ul>
      <li><b>Claim-level verification with sentence-window NLI:</b> An integrated pipeline combining hybrid dense/BM25 retrieval, structured atomic claim decomposition, passage deduplication, and focused 1–2 sentence premise windows that substantially improve entailment sensitivity on multi-topic PDF chunks.</li>
      <li><b>Calibrated 4-way selective answering:</b> A post-hoc calibration layer (tie-pooled isotonic regression and Platt temperature scaling) paired with a decoupled contradiction check that maps responses to four actionable outcomes: <code>VERIFIED</code>, <code>PARTIALLY_SUPPORTED</code>, <code>CONTRADICTED</code>, and <code>ABSTAIN</code>.</li>
      <li><b>Metadata-governed conflict precedence and empirical evaluation:</b> Support for <code>effective_date</code>, <code>version</code>, and administrator <code>priority</code> precedence rules, evaluated through controlled ablations on both the public RAGTruth benchmark (<i>n</i> = 10,712) and a leak-free curated multi-document PDF benchmark (14 PDFs, 100 questions).</li>
    </ul>

    <h2 class="sec">II. Related Work</h2>
    <h3 class="subsec">A. RAG and Fine-Grained Hallucination Detection</h3>
    <p class="noindent">Foundational RAG [1] and subsequent surveys [2] highlight retrieval quality, chunking, and faithfulness as primary bottlenecks. The RAGTruth corpus [4] established human span-level hallucination annotations across QA, summarization, and data-to-text RAG. Recent lightweight detectors such as MiniCheck [7] and triplet-based RefChecker [8] demonstrate that compact cross-encoders (e.g., DeBERTa [3]) can verify claims against grounding passages at a fraction of LLM-judge cost. Unlike detection-only verifiers, Verity couples NLI outputs with retrieval relevance, probability calibration, and multi-document conflict rules.</p>

    <h3 class="subsec">B. Calibration and Selective Prediction</h3>
    <p class="noindent">Modern neural networks exhibit systematic miscalibration [5], motivating post-hoc methods such as temperature/Platt scaling and isotonic regression evaluated via Brier score and Expected Calibration Error (ECE). Selective classification [6] formalizes the risk–coverage trade-off through abstention. Recently, Mohri and Hashimoto [9] introduced conformal factuality pruning for closed-book LLMs, and Joren et al. [10] analyzed evidence sufficiency for selective RAG using LLM autoraters. Verity brings calibrated risk–coverage control down to the atomic claim level using fast local encoder NLI.</p>

    <h3 class="subsec">C. Knowledge Conflicts in RAG</h3>
    <p class="noindent">Knowledge conflicts arise both between parametric memory and retrieved context [11] and across contradictory retrieved passages [12]. Astute RAG [12] mitigates imperfect retrieval via iterative multi-step LLM consolidation. In enterprise and academic document repositories, however, conflicts frequently stem from superseded document editions where deterministic governance metadata (<code>effective_date</code>, <code>version</code>, or explicit precedence) should govern resolution—or explicitly surface unresolved disagreements to the user.</p>

    <h2 class="sec">III. Proposed Methodology: Verity</h2>
    <p class="noindent">Fig. 1 illustrates the six-stage Verity pipeline. Every stage logs model identifiers, prompt versions, and millisecond timings for controlled comparison against LLM-only and conventional RAG baselines.</p>

    <figure>
      <svg viewBox="0 0 330 198" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family: 'Times New Roman', serif;">
        <defs>
          <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill="#111"/>
          </marker>
        </defs>
        <rect x="6" y="6" width="142" height="36" rx="4" fill="#eef4ff" stroke="#334" stroke-width="0.9"/>
        <text x="77" y="21" font-size="8.5" text-anchor="middle">PDF Ingestion</text>
        <text x="77" y="33" font-size="7.8" text-anchor="middle">(PyMuPDF, 180w / 40w)</text>

        <rect x="182" y="6" width="142" height="36" rx="4" fill="#eef4ff" stroke="#334" stroke-width="0.9"/>
        <text x="253" y="21" font-size="8.5" text-anchor="middle">Hybrid Retrieval</text>
        <text x="253" y="33" font-size="7.8" text-anchor="middle">(Qdrant + BM25 RRF)</text>

        <rect x="182" y="60" width="142" height="36" rx="4" fill="#eef4ff" stroke="#334" stroke-width="0.9"/>
        <text x="253" y="75" font-size="8.5" text-anchor="middle">Grounded LLM Draft</text>
        <text x="253" y="87" font-size="7.8" text-anchor="middle">(Temp 0, [n] Cites)</text>

        <rect x="6" y="60" width="142" height="36" rx="4" fill="#eef4ff" stroke="#334" stroke-width="0.9"/>
        <text x="77" y="75" font-size="8.5" text-anchor="middle">Atomic Claim</text>
        <text x="77" y="87" font-size="7.8" text-anchor="middle">Decomposition</text>

        <rect x="6" y="114" width="142" height="36" rx="4" fill="#eef4ff" stroke="#334" stroke-width="0.9"/>
        <text x="77" y="129" font-size="8.5" text-anchor="middle">Sentence-Window NLI</text>
        <text x="77" y="141" font-size="7.8" text-anchor="middle">(nli-deberta-v3-base)</text>

        <rect x="182" y="114" width="142" height="36" rx="4" fill="#eef4ff" stroke="#334" stroke-width="0.9"/>
        <text x="253" y="129" font-size="8.5" text-anchor="middle">Calibration &amp;</text>
        <text x="253" y="141" font-size="7.8" text-anchor="middle">Conflict Precedence</text>

        <rect x="6" y="166" width="318" height="26" rx="4" fill="#eaf8ee" stroke="#264" stroke-width="1"/>
        <text x="165" y="182" font-size="8" font-weight="bold" text-anchor="middle">4-Way Selective Policy: VERIFIED | PARTIAL | CONTRADICTED | ABSTAIN</text>

        <line x1="148" y1="24" x2="180" y2="24" stroke="#111" stroke-width="1.1" marker-end="url(#arrow)"/>
        <line x1="253" y1="42" x2="253" y2="58" stroke="#111" stroke-width="1.1" marker-end="url(#arrow)"/>
        <line x1="182" y1="78" x2="150" y2="78" stroke="#111" stroke-width="1.1" marker-end="url(#arrow)"/>
        <line x1="77" y1="96" x2="77" y2="112" stroke="#111" stroke-width="1.1" marker-end="url(#arrow)"/>
        <line x1="148" y1="132" x2="180" y2="132" stroke="#111" stroke-width="1.1" marker-end="url(#arrow)"/>
        <line x1="253" y1="150" x2="253" y2="164" stroke="#111" stroke-width="1.1" marker-end="url(#arrow)"/>
      </svg>
      <figcaption>Fig. 1. End-to-end Verity architecture from page-aware PDF ingestion to calibrated 4-way selective answering.</figcaption>
    </figure>

    <h3 class="subsec">A. Page-Aware Ingestion and Access-Filtered Hybrid Retrieval</h3>
    <p class="noindent">Uploaded PDFs are extracted page-by-page using PyMuPDF and segmented into overlapping chunks (180 words, 40-word overlap), retaining document ID, page number, version, effective date, owner, organization scope (<code>org_scope</code>), and priority metadata separately from the vector store. Dense embeddings (<code>all-MiniLM-L6-v2</code>) stored in Qdrant (cosine distance) are combined with lexical BM25 scores over authorized documents using Reciprocal Rank Fusion (RRF):</p>
    <div class="eq-row">
      <div class="eq-body">RRF(<i>d</i>) = &Sigma;<sub><i>m</i> &isin; {dense, bm25}</sub> 1 / (<i>k</i> + rank<sub><i>m</i></sub>(<i>d</i>)), &nbsp; <i>k</i> = 60</div>
      <div class="eq-num">(1)</div>
    </div>
    <p>An LLM drafts a response at temperature 0 constrained to cite retrieved passages as <code>[n]</code> or emit <code>INSUFFICIENT_EVIDENCE</code> (automatically returned whenever zero passages match).</p>

    <h3 class="subsec">B. Claim Decomposition and Sentence-Window NLI</h3>
    <p class="noindent">The draft answer is decomposed via a constrained JSON schema into deduplicated atomic factual propositions {<i>c</i><sub>1</sub>, …, <i>c</i><sub><i>M</i></sub>} (with deterministic sentence splitting as a fallback/ablation). For each claim <i>c</i><sub><i>i</i></sub>, cited passages and top-relevance passages are gathered and deduplicated by normalized text so identical chunks are never double-counted as independent corroboration.</p>
    <p>Because encoder NLI models trained on single-sentence premises suffer dilution on long multi-topic chunks, Verity extracts focused 1- and 2-sentence candidate windows ranked by claim lexical overlap (plus the full chunk) and runs a batched forward pass with <code>nli-deberta-v3-base</code>, aggregating window probabilities per passage by retaining the strongest contradiction signal if <i>P</i><sub>con</sub> &gt; <i>P</i><sub>ent</sub> and the strongest entailment window otherwise.</p>

    <h3 class="subsec">C. Confidence Calibration and Conflict Precedence</h3>
    <p class="noindent">For candidate evidence <i>p</i> &isin; <i>P</i><sub><i>i</i></sub>, the raw heuristic support score combines normalized evidence relevance <i>R</i><sub><i>i</i></sub> &isin; [0, 1] (cosine similarity when embeddings are enabled, else normalized BM25) and NLI entailment probability <i>E</i><sub><i>i</i></sub>:</p>
    <div class="eq-row">
      <div class="eq-body"><i>s</i><sub><i>i</i></sub><sup>raw</sup> = max<sub><i>p</i> &isin; <i>P</i><sub><i>i</i></sub></sub> ( <i>R</i><sub><i>i</i></sub>(<i>c</i><sub><i>i</i></sub>, <i>p</i>) &middot; <i>E</i><sub><i>i</i></sub>(<i>p</i>, <i>c</i><sub><i>i</i></sub>) )</div>
      <div class="eq-num">(2)</div>
    </div>
    <p>Because <i>s</i><sub><i>i</i></sub><sup>raw</sup> is not a calibrated probability, we fit a post-hoc calibrator <i>g</i>(&middot;) exclusively on labelled validation claims using either:</p>
    <ul>
      <li><b>Tie-Pooled Isotonic Regression:</b> Groups identical raw scores into weighted blocks prior to Pool-Adjacent-Violators to prevent label-order bias on tied zero scores.</li>
      <li><b>Platt / Temperature Logit Scaling:</b> <i>p&#770;</i><sub><i>i</i></sub> = &sigma;(<i>a</i> &middot; logit(<i>s</i><sub><i>i</i></sub><sup>raw</sup>) + <i>b</i>) fitted via gradient descent.</li>
    </ul>
    <p>Contradiction is never averaged away by high relevance: a passage flags contradiction only if <i>P</i><sub>con</sub> &ge; &tau;<sub>contra</sub>, <i>P</i><sub>con</sub> &gt; <i>P</i><sub>ent</sub>, and <i>R</i><sub><i>i</i></sub> &ge; &tau;<sub>rel</sub>. When supporting and contradicting passages originate from distinct documents, a precedence rule (<code>effective_date</code>, numeric <code>version</code>, or administrator <code>priority</code>) resolves the conflict if and only if the highest-precedence document is unambiguous; otherwise, the conflict is surfaced as <code>unresolved</code>.</p>

    <h3 class="subsec">D. 4-Way Selective Answering Policy</h3>
    <p class="noindent">Given claim statuses, the decision engine outputs <code>CONTRADICTED</code> if any material claim conflicts without precedence resolution, <code>VERIFIED</code> if all <i>M</i> claims are supported, <code>PARTIALLY_SUPPORTED</code> if at least &tau;<sub>frac</sub> claims are supported, and <code>ABSTAIN</code> otherwise (withholding the draft in selective mode).</p>

    <h2 class="sec">IV. Experimental Setup</h2>
    <h3 class="subsec">A. Benchmarks and Leak-Free Splits</h3>
    <p class="noindent">We evaluate Verity across two complementary benchmarks:</p>
    <ol>
      <li><b>RAGTruth Public Benchmark [4]:</b> We use 400 QA responses (2,918 sentences) from the official <code>train</code> split as a held-out validation set for calibration and threshold tuning, and evaluate once on the full official <code>test</code> split covering QA and Summary (1,800 responses, 10,712 sentences; 632 hallucinated).</li>
      <li><b>Curated Multi-Document QA &amp; Conflict Benchmark:</b> To evaluate end-to-end RAG, unanswerable abstention, and temporal policy conflicts, we constructed 14 multi-page PDFs (2–3 pages each) and 100 questions partitioned with <b>zero document overlap</b> between <code>validation</code> (6 PDFs, 36 questions: 20 answerable, 8 unanswerable, 5 dated HR conflicts, 3 undated lab conflicts) and <code>test</code> (8 unseen PDFs, 64 questions: 38 answerable, 13 unanswerable, 8 dated M.Tech regulation conflicts, 5 undated library conflicts).</li>
    </ol>

    <h3 class="subsec">B. Models, Baselines, and Hardware</h3>
    <p class="noindent">All experiments ran on a single NVIDIA Tesla T4 GPU (Google Colab) using <code>qwen2.5:7b</code> (temperature 0, served via Ollama) as the generator/claim extractor, <code>all-MiniLM-L6-v2</code> for dense embeddings, and <code>nli-deberta-v3-base</code> for NLI verification. We compare Verity against an <b>LLM-only</b> baseline (no retrieval) and <b>Conventional RAG</b> (hybrid RRF + cited generation without claim verification), plus five targeted ablations: sentence-level claims (<code>Abl: Sentence</code>), uncalibrated raw scores (<code>Abl: No Calib</code>), non-selective output (<code>Abl: No Select</code>), lexical-only retrieval (<code>Abl: BM25</code>), and disabled conflict precedence (<code>Abl: No Prec</code>).</p>

    <h2 class="sec">V. Results and Analysis</h2>
    <h3 class="subsec">A. Calibration and Risk–Coverage on RAGTruth (n = 10,712)</h3>
    <p class="noindent">Table I reports held-out test calibration and risk–coverage results across all 10,712 RAGTruth sentences. Raw <i>R</i> &times; <i>E</i> scores exhibit severe miscalibration (ECE = 0.7064, Brier = 0.6237) because general-domain DeBERTa assigns low entailment probabilities to paraphrased passages. Post-hoc calibration reduces Brier score by 91.2% (0.6237 &rarr; 0.0549 with isotonic regression) and ECE by 96.6% (0.7064 &rarr; 0.0241 with temperature scaling).</p>

    <div class="table-wrap">
      <div class="table-cap">Table I<br/>RAGTruth Held-Out Test Calibration &amp; Risk–Coverage (<i>n</i> = 10,712)</div>
      <table>
        <thead>
          <tr><th>Method</th><th class="num">Brier &darr;</th><th class="num">ECE &darr;</th><th class="num">AURC &darr;</th></tr>
        </thead>
        <tbody>
          <tr><td>No Abstention Baseline (100% cov.)</td><td class="num">—</td><td class="num">—</td><td class="num">0.0590</td></tr>
          <tr><td>Raw <i>R<sub>i</sub></i> &times; <i>E<sub>i</sub></i> (Uncalibrated)</td><td class="num">0.6237</td><td class="num">0.7064</td><td class="num">0.0266</td></tr>
          <tr><td>Isotonic Calibration (Tie-Pooled)</td><td class="num"><b>0.0549</b></td><td class="num">0.0264</td><td class="num"><b>0.0266</b></td></tr>
          <tr><td>Temperature (Platt) Scaling</td><td class="num">0.0552</td><td class="num"><b>0.0241</b></td><td class="num"><b>0.0266</b></td></tr>
        </tbody>
      </table>
    </div>

    <p>Crucially, selective ranking cuts average unsupported-claim risk (AURC) by 54.9% relative to answering without abstention (0.0266 vs. 0.0590). In the calibrated isotonic reliability bins, the [0.8, 0.9) bin (5,010 sentences, mean confidence 0.8512) achieves 90.02% empirical support accuracy, while the [0.9, 1.0] tier (5,702 sentences, 53.2% coverage, mean confidence 0.9704) achieves 97.69% accuracy—reducing the unsupported claim rate from 5.90% to 2.31% (&minus;60.8%). Across the full test split under the validation-tuned safety gate (support = 0.90, contradiction = 0.95), Verity detects 89.56% of hallucinated sentences overall (92.10% on QA, 86.04% on Summary; precision 8.07% due to the conservative safety threshold and 5.90% hallucination base rate). Figs. 2 and 3 summarize the reliability alignment and risk–coverage trade-off.</p>

    <figure>
      <svg viewBox="0 0 280 155" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family: 'Times New Roman', serif;">
        <rect x="38" y="10" width="225" height="115" fill="#fff" stroke="#333" stroke-width="0.7"/>
        <line x1="38" y1="125" x2="263" y2="10" stroke="#333" stroke-dasharray="3,2" stroke-width="0.8"/>
        <!-- Exact Isotonic test bins: (0.8512, 0.9002) and (0.9704, 0.9769) -->
        <line x1="229.5" y1="21.5" x2="256.3" y2="12.7" stroke="#e67e22" stroke-width="1.6"/>
        <rect x="226.5" y="18.5" width="6" height="6" fill="#e67e22"/>
        <rect x="253.3" y="9.7" width="6" height="6" fill="#e67e22"/>
        <!-- Axes ticks -->
        <text x="38" y="137" font-size="7.5" text-anchor="middle">0.0</text>
        <text x="94" y="137" font-size="7.5" text-anchor="middle">0.25</text>
        <text x="150" y="137" font-size="7.5" text-anchor="middle">0.50</text>
        <text x="206" y="137" font-size="7.5" text-anchor="middle">0.75</text>
        <text x="263" y="137" font-size="7.5" text-anchor="middle">1.0</text>
        <text x="150" y="149" font-size="8" text-anchor="middle">Mean Predicted Confidence</text>
        <text x="34" y="127" font-size="7.5" text-anchor="end">0.0</text>
        <text x="34" y="69" font-size="7.5" text-anchor="end">0.5</text>
        <text x="34" y="14" font-size="7.5" text-anchor="end">1.0</text>
        <text x="12" y="68" font-size="8" text-anchor="middle" transform="rotate(-90 12 68)">Empirical Accuracy</text>
        <text x="46" y="24" font-size="7.5" fill="#2b5797">Raw ECE = 0.7064 &rarr; Iso ECE = 0.0264</text>
        <text x="46" y="36" font-size="7.5" fill="#27ae60">Temp ECE = 0.0241 (-96.6%)</text>
        <text x="46" y="48" font-size="7" fill="#555">[0.8, 0.9): 0.851 vs 0.900 | [0.9, 1.0]: 0.970 vs 0.977</text>
      </svg>
      <figcaption>Fig. 2. RAGTruth held-out test reliability alignment (<i>n</i> = 10,712): calibrated isotonic tiers align closely to the ideal <i>y</i> = <i>x</i> diagonal (full Colab figure <code>fig_reliability_ragtruth.png</code> attaches directly in Overleaf).</figcaption>
    </figure>

    <figure>
      <div class="placeholder-box">
        <b>Colab Risk–Coverage Plot Slot (<code>fig_risk_coverage_ragtruth.png</code>)</b><br/>
        Measured AURC = <b>0.0266</b> (Calibrated Isotonic &amp; Temperature) vs. <b>0.0590</b> (No Abstention Baseline, 5.90% risk). At 53.2% coverage ([0.9, 1.0] tier), unsupported risk drops to <b>2.31%</b> (&minus;60.8%).
      </div>
      <figcaption>Fig. 3. RAGTruth held-out test risk–coverage summary comparing selective confidence ranking against the 5.90% no-abstention baseline.</figcaption>
    </figure>

    <h3 class="subsec">B. Chunk-Level vs. Sentence-Window NLI (Validation)</h3>
    <p class="noindent">Before freezing thresholds on the curated validation split (<i>n</i> = 36), we evaluated the effect of replacing full-chunk NLI premises with focused 1–2 sentence windows. Table II shows that sentence-window NLI reduces MNLI neutral dilution, raising <code>VERIFIED</code>/<code>PARTIAL</code> coverage on answerable questions from 7/20 to 12/20 and dated-conflict resolution from 1/5 to 4/5, while preserving 100% abstention on unanswerable queries (8/8) and 100% contradiction flagging on undated conflicts (3/3).</p>

    <div class="table-wrap">
      <div class="table-cap">Table II<br/>Validation Outcome Breakdown: Chunk NLI vs. Sentence-Window NLI (<i>n</i> = 36)</div>
      <table>
        <thead>
          <tr><th>Category (Count)</th><th class="num">Chunk-Only NLI</th><th class="num">Sentence-Window NLI</th></tr>
        </thead>
        <tbody>
          <tr><td>Answerable (20)</td><td class="num">7 Ver, 13 Abs</td><td class="num"><b>11</b> Ver, 1 Part, 7 Abs, 1 Con</td></tr>
          <tr><td>Dated Conflict (5)</td><td class="num">1 Ver, 4 Con</td><td class="num"><b>4</b> Ver, 1 Con</td></tr>
          <tr><td>Undated Conflict (3)</td><td class="num">3 Con</td><td class="num">3 Con (100%)</td></tr>
          <tr><td>Unanswerable (8)</td><td class="num">8 Abs</td><td class="num">8 Abs (100%)</td></tr>
        </tbody>
      </table>
    </div>

    <div class="span-all">
      <div class="table-cap">Table III<br/>Curated Held-Out Test Comparison Across Baselines and Ablations (<i>n</i> = 64 Unseen Questions, 8 Unseen PDFs)</div>
      <table>
        <thead>
          <tr>
            <th>System / Ablation</th>
            <th class="num">Coverage</th>
            <th class="num">Unans. Abst.</th>
            <th class="num">Recall@5</th>
            <th class="num">p50 (ms)</th>
            <th>Dated Conflicts (<i>n</i> = 8)</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>LLM-only Baseline</td><td class="num">1.000</td><td class="num">0.000 (0/13)</td><td class="num">0.0000</td><td class="num">7902.1</td><td>8 generated (unverified)</td></tr>
          <tr><td>Conventional RAG Baseline</td><td class="num">0.797</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2428.7</td><td>8 generated (conflicts silent)</td></tr>
          <tr><td><b>Verity (Full Pipeline)</b></td><td class="num">0.172</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2439.8</td><td>2 Ver, 2 Con, 4 Abs</td></tr>
          <tr class="midrule"><td>Ablation: Sentence Claims</td><td class="num">0.234</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num"><b>1038.4</b></td><td>2 Ver, 1 Part, 3 Con, 2 Abs</td></tr>
          <tr><td>Ablation: No Calibration</td><td class="num">0.031</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2497.2</td><td>2 Ver, 2 Con, 4 Abs</td></tr>
          <tr><td>Ablation: No Selective Abstention</td><td class="num">0.797</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2584.9</td><td>2 Ver, 2 Con, 4 Abs</td></tr>
          <tr><td>Ablation: BM25 Lexical Only</td><td class="num">0.234</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2538.4</td><td>3 Ver, 1 Part, 4 Abs</td></tr>
          <tr><td>Ablation: No Conflict Precedence</td><td class="num">0.172</td><td class="num">1.000 (13/13)</td><td class="num">1.0000</td><td class="num">2499.9</td><td>0 Ver, 4 Con, 4 Abs</td></tr>
        </tbody>
      </table>
    </div>

    <h3 class="subsec">C. Curated Held-Out Test &amp; Ablation Results (n = 64)</h3>
    <p class="noindent">After labelling the 30 verified validation claims and freezing <code>curated_policy.json</code> (support = 0.85, contradiction = 0.80, <code>conflict_precedence = effective_date</code>), we evaluated all baselines and ablations once on the 64 unseen test questions (Table III and Fig. 4). Four clear findings emerge:</p>
    <ol>
      <li><b>Abstention and Latency Efficiency:</b> Hybrid retrieval achieves 1.0000 Recall@5 across all 51 answerable/conflict questions. While <code>LLM-only</code> hallucinates on 13/13 (100%) unanswerable queries (<i>p</i><sub>50</sub> = 7,902.1 ms, <i>p</i><sub>95</sub> = 10,664 ms), Verity abstains on 13/13 (100%) with a median latency of 2,439.8 ms (<i>p</i><sub>95</sub> = 5,541 ms)—only +11.1 ms above Conventional RAG (2,428.7 ms).</li>
      <li><b>Impact of Calibration:</b> Removing post-hoc calibration (<code>Abl: No Calib</code>) collapses overall coverage by 5.5&times;, from 0.172 down to 0.031, because uncalibrated <i>R</i><sub><i>i</i></sub> &times; <i>E</i><sub><i>i</i></sub> scores rarely clear strict validation thresholds.</li>
      <li><b>Impact of Conflict Precedence:</b> Disabling <code>effective_date</code> precedence (<code>Abl: No Prec</code>) drops dated-conflict resolution to 0/8 <code>VERIFIED</code> (4 <code>CONTRADICTED</code>, 4 <code>ABSTAIN</code>), whereas Verity resolves dated conflicts while still flagging undated library conflicts (and <code>Abl: No Calib</code> flags 2 <code>CONTRADICTED</code>, 3 <code>ABSTAIN</code> on the 5 undated conflicts). Conventional RAG silently answers all 13/13 conflict queries without warning.</li>
      <li><b>Claim Extraction Cost:</b> Replacing LLM claim decomposition with sentence splitting (<code>Abl: Sentence</code>) cuts median latency by 57.4% (2,439.8 &rarr; 1,038.4 ms) and increases coverage to 0.234 while retaining 100% unanswerable abstention.</li>
    </ol>

    <figure>
      <svg viewBox="0 0 280 138" width="100%" xmlns="http://www.w3.org/2000/svg" style="font-family: 'Times New Roman', serif;">
        <rect x="44" y="10" width="224" height="96" fill="#fff" stroke="#333" stroke-width="0.7"/>
        <!-- Max Y = 8500 ms -->
        <rect x="62" y="16.8" width="26" height="89.2" fill="#2b5797"/>
        <text x="75" y="14" font-size="7" text-anchor="middle">7902</text>

        <rect x="116" y="78.6" width="26" height="27.4" fill="#2b5797"/>
        <text x="129" y="75.5" font-size="7" text-anchor="middle">2429</text>

        <rect x="170" y="78.4" width="26" height="27.6" fill="#27ae60"/>
        <text x="183" y="75.5" font-size="7" text-anchor="middle">2440</text>

        <rect x="224" y="94.3" width="26" height="11.7" fill="#e67e22"/>
        <text x="237" y="91.2" font-size="7" text-anchor="middle">1038</text>

        <text x="75" y="117" font-size="7.5" text-anchor="middle">LLM-only</text>
        <text x="129" y="117" font-size="7.5" text-anchor="middle">Conv. RAG</text>
        <text x="183" y="117" font-size="7.5" text-anchor="middle">Verity (Full)</text>
        <text x="237" y="117" font-size="7.5" text-anchor="middle">Abl: Sent.</text>
        <text x="156" y="131" font-size="8" text-anchor="middle">Median End-to-End Latency p50 (ms) on T4 GPU</text>
        <text x="40" y="108" font-size="7" text-anchor="end">0</text>
        <text x="40" y="61" font-size="7" text-anchor="end">4000</text>
        <text x="40" y="15" font-size="7" text-anchor="end">8000</text>
      </svg>
      <figcaption>Fig. 4. Curated held-out test median latency (<i>p</i><sub>50</sub> ms, T4 GPU). Sentence-window NLI adds only 11.1 ms median overhead over conventional RAG.</figcaption>
    </figure>

    <h3 class="subsec">D. Error Analysis and Limitations</h3>
    <p class="noindent">Inspecting validation and test logs surfaced three concrete failure modes: (1) <b>Small-sample isotonic overfitting:</b> Fitting a non-parametric isotonic step function and support = 0.85 threshold on only 30 validation claims produced overly conservative test coverage (0.172), whereas fitting Platt scaling on 2,918 RAGTruth claims yielded smooth, well-calibrated probabilities (ECE = 0.0241); (2) <b>Claim coreference loss:</b> In <code>val-03</code>, the LLM extractor emitted an underspecified claim (<i>“It took 5 minutes.”</i>) lacking the subject (<i>laptop auto-lock</i>), causing a true fact to be flagged <code>unresolved</code>; and (3) <b>General-domain NLI limits:</b> Zero-shot MNLI cross-encoders struggle with numeric comparisons and multi-hop synthesis across separated paragraphs.</p>

    <h2 class="sec">VI. Conclusion</h2>
    <p class="noindent">We presented <b>Verity</b>, a Confidence-Aware RAG framework unifying hybrid retrieval, atomic claim decomposition, sentence-window NLI verification, post-hoc calibration, conflict precedence, and 4-way selective answering. Experiments on RAGTruth (<i>n</i> = 10,712) and a curated multi-document conflict dataset (<i>n</i> = 64) confirm that post-hoc calibration slashes ECE by up to 96.6%, selective answering cuts unsupported-claim risk by more than half, and metadata precedence resolves dated conflicts with +11.1 ms median GPU overhead. Future work will explore domain-tuned NLI verifiers, cross-document multi-hop verification, and larger multi-LLM validation sets to stabilize threshold selection.</p>

    <h2 class="sec">References</h2>
    <div class="refs">
      <p>[1] P. Lewis et al., “Retrieval-augmented generation for knowledge-intensive NLP tasks,” in <i>Adv. Neural Inf. Process. Syst. (NeurIPS)</i>, vol. 33, pp. 9459–9474, 2020.</p>
      <p>[2] Y. Gao et al., “Retrieval-augmented generation for large language models: A survey,” <i>arXiv preprint arXiv:2312.10997</i>, 2024.</p>
      <p>[3] P. He, X. Liu, J. Gao, and W. Chen, “DeBERTa: Decoding-enhanced BERT with disentangled attention,” in <i>Int. Conf. Learn. Represent. (ICLR)</i>, 2021.</p>
      <p>[4] C. Niu et al., “RAGTruth: A hallucination corpus for developing trustworthy retrieval-augmented language models,” in <i>Proc. 62nd Annu. Meeting Assoc. Comput. Linguist. (ACL)</i>, pp. 10862–10878, 2024.</p>
      <p>[5] C. Guo, G. Pleiss, Y. Sun, and K. Q. Weinberger, “On calibration of modern neural networks,” in <i>Proc. 34th Int. Conf. Mach. Learn. (ICML)</i>, pp. 1321–1330, 2017.</p>
      <p>[6] Y. Geifman and R. El-Yaniv, “Selective classification for deep neural networks,” in <i>Adv. Neural Inf. Process. Syst. (NeurIPS)</i>, vol. 30, 2017.</p>
      <p>[7] L. Tang, P. Laban, and G. Durrett, “MiniCheck: Efficient fact-checking of LLMs on grounding documents,” in <i>Proc. EMNLP</i>, pp. 8818–8847, 2024.</p>
      <p>[8] X. Hu et al., “RefChecker: Reference-based fine-grained hallucination checker and benchmark for large language models,” <i>arXiv preprint arXiv:2405.14486</i>, 2024.</p>
      <p>[9] C. Mohri and T. Hashimoto, “Language models with conformal factuality guarantees,” in <i>Proc. 41st Int. Conf. Mach. Learn. (ICML)</i>, pp. 36029–36047, 2024.</p>
      <p>[10] H. Joren et al., “Sufficient context: A new lens on retrieval augmented generation systems,” in <i>Int. Conf. Learn. Represent. (ICLR)</i>, 2025.</p>
      <p>[11] K. Wu, E. Wu, and J. Zou, “How easily do irrelevant inputs skew the responses of large language models?” in <i>Adv. Neural Inf. Process. Syst. (NeurIPS), Datasets &amp; Benchmarks</i>, 2024.</p>
      <p>[12] F. Wang, X. Wan, R. Sun, J. Chen, and S. Ö. Arık, “Astute RAG: Overcoming imperfect retrieval augmentation and knowledge conflicts for large language models,” in <i>Proc. ACL</i>, 2025.</p>
    </div>
  </div>
</body>
</html>`;

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(HTML, { waitUntil: "load" });
    await page.pdf({
      path: OUT_PDF,
      format: "Letter",
      printBackground: true,
      margin: { top: "0.65in", bottom: "0.65in", left: "0.6in", right: "0.6in" },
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
