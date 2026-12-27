# Verity IEEE Conference Paper (`paper/`)

This directory contains the complete Overleaf-ready IEEE two-column manuscript (`IEEEtran`) populated with the measured RAGTruth (`n=10,712`) and Curated Multi-Document QA & Conflict (`n=64`) experimental results.

## Files
- `main.tex` — Complete 6-page IEEE conference manuscript
- `references.bib` — 12 BibTeX citations (Lewis et al., RAGTruth, MiniCheck, RefChecker, Conformal Factuality, Sufficient Context, ClashEval, Astute RAG, DeBERTa, Guo et al., Geifman & El-Yaniv, Gao et al.)

## How to Compile in Overleaf
1. Create a new blank project in [overleaf.com](https://www.overleaf.com).
2. Upload `main.tex` and `references.bib`.
3. *(When on a network without Google Drive restrictions)* Download the 3 generated 300-DPI plots from `Google Drive/MyDrive/verity_colab/experiments/`:
   - `fig_reliability_ragtruth.png`
   - `fig_risk_coverage_ragtruth.png`
   - `fig_latency_breakdown.png`
   and upload them into a `figures/` folder inside your Overleaf project (`main.tex` already detects them automatically with `\IfFileExists`).
4. Set Compiler to **pdfLaTeX** and click **Recompile**.
5. Download the compiled PDF, run Turnitin plagiarism check (< 10–15% excluding references), review with your guide (Mr. M Anbarasu), and submit via your target IEEE/Springer Scopus conference portal (Microsoft CMT / EasyChair).
