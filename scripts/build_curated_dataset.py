"""Generate the curated PDF QA and multi-document conflict benchmark (proposal 7.2, 7.3, 7.4).

Produces 14 multi-page institutional/technical PDFs under data/curated/pdfs/ and
100 evaluation questions (36 validation, 64 test) in data/curated/dataset.jsonl with
zero document overlap between splits.
"""

import json
import sys
from pathlib import Path
from typing import Any

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from confidence_rag.ingest import extract_pdf_chunks  # noqa: E402

OUT_DIR = ROOT / "data" / "curated"
PDF_DIR = OUT_DIR / "pdfs"
DATASET_PATH = OUT_DIR / "dataset.jsonl"

PDF_SPECS: dict[str, dict[str, Any]] = {
    # ------------------------------------------------------------------ VALIDATION PDFs (6)
    "hr_handbook_v1.pdf": {
        "title": "Acme Institutional HR Handbook (Version v1, Effective 2023-01-01)",
        "pages": [
            (
                "Section 1: Leave Entitlements and Carry-Forward\n\n"
                "Full-time employees receive 20 days of paid annual leave per calendar year, accrued "
                "monthly from the date of joining. Up to 5 unused annual leave days may be carried "
                "forward into the first quarter of the following calendar year; any remaining unused "
                "balance beyond 5 days expires on March 31.\n\n"
                "Employees are entitled to 10 days of paid sick leave per year. Medical certificates "
                "are required for sick leave absences exceeding 2 consecutive working days. Unused "
                "sick leave cannot be encashed or carried forward."
            ),
            (
                "Section 2: Probation, Working Hours, and Remote Work\n\n"
                "All newly hired permanent staff complete a 6-month probation period from their start "
                "date, during which notice of termination is 15 days. After confirmation, the standard "
                "notice period is 60 days.\n\n"
                "Standard core working hours are 9:30 AM to 5:30 PM, Monday through Friday. Confirmed "
                "employees in eligible roles may work remotely up to 2 days per week with prior team "
                "lead scheduling."
            ),
            (
                "Section 3: Bereavement, Parental, and Wellness Benefits\n\n"
                "Employees are granted 3 days of paid bereavement leave in the event of the loss of an "
                "immediate family member. Paid maternity leave is 26 weeks and paid paternity leave is "
                "10 working days.\n\n"
                "An annual wellness reimbursement of up to 400 USD is provided for gym memberships, "
                "ergonomic home-office chairs, or preventive health checkups upon submitting receipts."
            ),
        ],
    },
    "hr_handbook_v2.pdf": {
        "title": "Acme Institutional HR Handbook (Version v2, Effective 2025-01-01)",
        "pages": [
            (
                "Section 1: Updated Leave Entitlements and Carry-Forward\n\n"
                "Effective 2025-01-01, full-time employees receive 25 days of paid annual leave per "
                "calendar year, replacing the earlier 20-day allowance. Up to 10 unused annual leave "
                "days may be carried forward into the next calendar year without an expiration cutoff "
                "in March.\n\n"
                "Paid sick leave remains 12 days per year, and medical documentation is required only "
                "for absences exceeding 3 consecutive working days."
            ),
            (
                "Section 2: Updated Probation and Hybrid Work Policy\n\n"
                "Effective 2025-01-01, the probation period for new hires is reduced to 3 months. "
                "During probation, either party may terminate employment with 14 days written notice; "
                "confirmed staff observe a 60-day notice period.\n\n"
                "Confirmed employees may work remotely up to 3 days per week under the hybrid schedule, "
                "with Tuesdays and Thursdays designated as in-office collaboration days."
            ),
            (
                "Section 3: Updated Bereavement and Learning Allowances\n\n"
                "Paid bereavement leave is increased to 5 working days for immediate family members. "
                "Paid paternity leave is 15 working days and paid maternity leave remains 26 weeks.\n\n"
                "Employees also receive a yearly professional learning stipend of 750 USD for "
                "certifications, workshops, or technical books approved by their department head."
            ),
        ],
    },
    "it_security_policy.pdf": {
        "title": "Enterprise Information Security Policy",
        "pages": [
            (
                "Section 1: Identity, Passwords, and Multi-Factor Authentication\n\n"
                "All corporate user accounts must use passwords of at least 14 characters, combining "
                "uppercase, lowercase, and numeric or symbol characters. Passwords must not be reused "
                "within the last 12 cycles and must be rotated immediately upon suspected compromise.\n\n"
                "Hardware or app-based Multi-Factor Authentication (MFA) is mandatory for all SSO "
                "logins, VPN connections, and cloud console access. SMS-based OTP is prohibited for "
                "administrator accounts."
            ),
            (
                "Section 2: Device Encryption, VPN, and USB Controls\n\n"
                "All company-issued laptops must use full-disk AES-256 encryption (FileVault on macOS "
                "or BitLocker on Windows) and auto-lock after 5 minutes of inactivity. Remote access "
                "to internal staging or production networks requires an active WireGuard corporate VPN "
                "tunnel.\n\n"
                "Removable USB storage drives are blocked by default on engineering workstations; "
                "temporary exceptions expire automatically after 7 days."
            ),
            (
                "Section 3: Security Incident Response and Vulnerability SLAs\n\n"
                "Employees must report suspected phishing emails or lost devices to the Security "
                "Operations Center within 1 hour of discovery. Critical CVEs (CVSS 9.0 or higher) on "
                "internet-facing services must be patched within 48 hours.\n\n"
                "High-severity vulnerabilities must be remediated within 14 calendar days, and quarterly "
                "access reviews are audited by Information Security."
            ),
        ],
    },
    "travel_expense_guide.pdf": {
        "title": "Corporate Travel and Expense Reimbursement Guide",
        "pages": [
            (
                "Section 1: Approval Thresholds and Booking Rules\n\n"
                "All domestic business trips costing up to 500 USD require direct line-manager "
                "approval at least 5 business days prior to departure. Trips exceeding 500 USD or any "
                "international travel require secondary sign-off from the Department Director.\n\n"
                "Flights under 6 hours must be booked in economy class; premium economy is permitted "
                "only for non-stop international flights exceeding 8 hours."
            ),
            (
                "Section 2: Daily Meal Allowances and Lodging Caps\n\n"
                "The domestic meal per diem is capped at 60 USD per full travel day, and the "
                "international meal per diem is capped at 95 USD per day. Alcoholic beverages are not "
                "eligible for reimbursement.\n\n"
                "Standard hotel lodging is reimbursed up to 180 USD per night in tier-1 cities and "
                "130 USD per night elsewhere, excluding personal minibar or laundry charges unless the "
                "trip exceeds 5 consecutive nights."
            ),
            (
                "Section 3: Expense Submission and Reimbursement Timeline\n\n"
                "Itemized receipts are mandatory for every single expense exceeding 15 USD. Expense "
                "claims must be submitted in the finance portal within 14 calendar days of return; "
                "claims filed after 45 days are forfeited unless approved by Finance.\n\n"
                "Approved reimbursements are disbursed within 10 business days via direct payroll "
                "deposit."
            ),
        ],
    },
    "campus_lab_guide_a.pdf": {
        "title": "Engineering Research Laboratory Operating Guide (Edition A)",
        "pages": [
            (
                "Section 1: Lab Access Hours and Equipment Loans\n\n"
                "The Robotics and Embedded Systems Laboratory is open to registered graduate students "
                "from 8:00 AM to 8:00 PM on weekdays and closed on Sundays. Badge entry after 8:00 PM "
                "is prohibited for safety compliance.\n\n"
                "Oscilloscopes and development kits may be borrowed for a maximum loan period of 7 "
                "calendar days with a signed equipment slip."
            ),
            (
                "Section 2: Safety Protocols and Soldering Bench Rules\n\n"
                "Closed-toe shoes and ANSI-rated safety glasses are mandatory at all soldering and "
                "battery-testing benches. Fume extractors must remain powered on during lead-free "
                "soldering.\n\n"
                "A maximum of 2 students may operate the CNC laser cutter simultaneously, and lithium "
                "polymer batteries must be charged inside fireproof LiPo bags."
            ),
        ],
    },
    "campus_lab_guide_b.pdf": {
        "title": "Engineering Research Laboratory Operating Guide (Edition B)",
        "pages": [
            (
                "Section 1: Revised Lab Access Hours and Equipment Loans\n\n"
                "The Robotics and Embedded Systems Laboratory operates 24 hours a day, 7 days a week "
                "with smart-card access for graduate researchers, provided a buddy is present after "
                "midnight.\n\n"
                "Portable oscilloscopes and development kits may be checked out for up to 14 calendar "
                "days without renewal."
            ),
            (
                "Section 2: Safety Protocols and Equipment Capacity\n\n"
                "Safety glasses are mandatory throughout the lab floor. Only 1 certified operator may "
                "stand inside the CNC laser-cutter enclosure during active runs.\n\n"
                "Chemical etching baths must be neutralized weekly by the laboratory technician."
            ),
        ],
    },
    # ------------------------------------------------------------------ TEST PDFs (8)
    "mtech_regulations_2023.pdf": {
        "title": "M.Tech Academic Regulations (Version R23, Effective 2023-07-01)",
        "pages": [
            (
                "Section 1: Credit Structure and Degree Requirements\n\n"
                "Under the R23 curriculum effective 2023-07-01, candidates must earn a total of 68 "
                "credits across 4 semesters to qualify for the M.Tech degree. Core coursework accounts "
                "for 24 credits, electives 16 credits, and project dissertation work 28 credits.\n\n"
                "Students must maintain a minimum cumulative grade point average (CGPA) of 6.0 on a "
                "10-point scale to graduate."
            ),
            (
                "Section 2: Attendance and Academic Integrity\n\n"
                "A minimum attendance of 75 percent in each registered course is mandatory to appear "
                "for end-semester examinations. Medical condonation of up to 10 percent may be granted "
                "by the Principal upon valid hospital records.\n\n"
                "The maximum permissible similarity index for M.Tech thesis submissions is 20 percent "
                "excluding references and quoted standards."
            ),
            (
                "Section 3: Dissertation Review and Extension Policy\n\n"
                "The M.Tech dissertation viva-voce panel consists of 3 members: the internal guide, "
                "one department senior faculty member, and one external examiner.\n\n"
                "Students unable to submit their thesis on schedule may apply for a single grace "
                "extension of up to 6 months with written justification from their guide."
            ),
        ],
    },
    "mtech_regulations_2025.pdf": {
        "title": "M.Tech Academic Regulations (Version R25, Effective 2025-07-01)",
        "pages": [
            (
                "Section 1: Revised Credit Structure and Graduation CGPA\n\n"
                "Effective 2025-07-01, the updated R25 M.Tech program requires 72 total credits across "
                "4 semesters, adding a mandatory 4-credit Research Methodology and Ethics module. "
                "Dissertation work continues to carry 28 credits.\n\n"
                "The minimum cumulative grade point average (CGPA) required for degree conferral is "
                "raised to 6.5 on a 10-point scale."
            ),
            (
                "Section 2: Revised Attendance and Plagiarism Thresholds\n\n"
                "Effective 2025-07-01, students must achieve at least 80 percent attendance in every "
                "course to sit for end-semester examinations; medical condonation is capped at 5 "
                "percent.\n\n"
                "All final thesis manuscripts must pass similarity screening with a score not "
                "exceeding 15 percent excluding bibliography."
            ),
            (
                "Section 3: Dissertation Panel and Maximum Extension\n\n"
                "The dissertation evaluation panel is expanded to 4 members, adding the M.Tech "
                "Program Coordinator alongside the guide, internal faculty, and external examiner.\n\n"
                "Thesis submission extensions are strictly limited to a maximum of 3 months beyond "
                "the regular academic deadline."
            ),
        ],
    },
    "cloud_sla_standard.pdf": {
        "title": "Enterprise Cloud Platform Service Level Agreement",
        "pages": [
            (
                "Section 1: Availability Commitments and Service Credits\n\n"
                "The Enterprise Cloud Platform guarantees 99.95 percent monthly uptime for managed "
                "compute clusters and 99.99 percent availability for multi-region object storage. "
                "Downtime excludes scheduled Sunday maintenance windows.\n\n"
                "If monthly compute availability drops between 99.0 percent and 99.95 percent, "
                "customers receive a 10 percent invoice credit; below 99.0 percent earns a 25 percent "
                "credit."
            ),
            (
                "Section 2: Disaster Recovery, Backups, and Maintenance\n\n"
                "Production databases maintain a Recovery Point Objective (RPO) of 15 minutes and a "
                "Recovery Time Objective (RTO) of 2 hours across paired availability zones. Automated "
                "daily snapshots are retained for 30 days, and monthly archives for 12 months.\n\n"
                "Routine platform maintenance is scheduled Sundays between 02:00 UTC and 04:00 UTC "
                "with 72 hours advance email notice."
            ),
            (
                "Section 3: Support Response Tiers\n\n"
                "Severity-1 (total production outage) tickets receive an initial engineering response "
                "within 15 minutes, 24/7. Severity-2 (degraded performance) tickets receive a response "
                "within 2 hours.\n\n"
                "Severity-3 general technical questions are answered within 1 business day."
            ),
        ],
    },
    "data_governance_policy.pdf": {
        "title": "Organizational Data Governance and Privacy Policy",
        "pages": [
            (
                "Section 1: Data Classification Tiers\n\n"
                "All institutional datasets are classified into four sensitivity tiers: Public, "
                "Internal, Confidential, and Restricted. Personally Identifiable Information (PII), "
                "financial records, and biometric templates fall under the Restricted tier.\n\n"
                "Restricted datasets may never be uploaded to unapproved third-party generative AI "
                "APIs without enterprise zero-data-retention agreements."
            ),
            (
                "Section 2: Retention, Anonymization, and Deletion\n\n"
                "Customer transaction logs are retained for 7 years for statutory tax compliance, "
                "whereas raw user session telemetry must be anonymized or purged after 90 days.\n\n"
                "Verified user deletion requests under privacy regulations must be fulfilled across "
                "primary databases within 30 calendar days and purged from backups within 60 days."
            ),
            (
                "Section 3: Auditing and Breach Notification\n\n"
                "Data Stewards conduct semi-annual permission audits for all Confidential and "
                "Restricted repositories. Any confirmed personal data breach must be escalated to the "
                "Data Protection Officer within 12 hours and reported to regulators within 72 hours.\n\n"
                "Production analytics exports require k-anonymity with k at least 10."
            ),
        ],
    },
    "library_policy_old.pdf": {
        "title": "Central University Library Circulation Rules (Document A)",
        "pages": [
            (
                "Section 1: Borrowing Quotas and Loan Periods\n\n"
                "Postgraduate students may borrow up to 6 printed books simultaneously for a standard "
                "loan duration of 14 days. Reference encyclopedias and current print journals are "
                "restricted to in-library reading only.\n\n"
                "Borrowed books may be renewed once online for an additional 7 days if no hold "
                "request exists."
            ),
            (
                "Section 2: Overdue Fines, Hours, and Thesis Deposit\n\n"
                "Overdue books incur a late fine of 5 INR per day per volume after the due date. "
                "The central reading hall operates from 8:00 AM to 9:00 PM Monday through Saturday.\n\n"
                "Graduating M.Tech candidates must submit 2 hardbound thesis copies to the library "
                "before receiving final no-dues clearance."
            ),
        ],
    },
    "library_policy_alt.pdf": {
        "title": "Central University Library Circulation Rules (Document B)",
        "pages": [
            (
                "Section 1: Updated Borrowing Quotas and Loan Periods\n\n"
                "Postgraduate students are permitted to borrow up to 10 printed books at a time for a "
                "loan period of 21 days. Up to two online renewals of 7 days each are allowed.\n\n"
                "Inter-library loan requests are fulfilled within 5 working days at no charge."
            ),
            (
                "Section 2: Fines, Extended Hours, and Thesis Submission\n\n"
                "Overdue items are charged a penalty of 10 INR per day per book. During semester "
                "weeks, the reading hall remains open from 7:00 AM to 11:30 PM daily, including "
                "Sundays.\n\n"
                "Graduating M.Tech candidates must deposit 1 bound copy and 1 PDF/A digital archive "
                "to obtain library clearance."
            ),
        ],
    },
    "research_grant_guidelines.pdf": {
        "title": "Internal Seed Research Grant and Travel Funding Guidelines",
        "pages": [
            (
                "Section 1: Funding Limits and Eligible Expenses\n\n"
                "Faculty and M.Tech research teams may apply for seed grants of up to 12,000 USD per "
                "project over an 18-month execution window. Capital equipment purchases exceeding "
                "3,000 USD require three competitive vendor quotations.\n\n"
                "Institutional overhead is capped at 10 percent of total direct grant expenditure."
            ),
            (
                "Section 2: Conference Travel and Publication Support\n\n"
                "Student first-authors presenting accepted papers at peer-reviewed Scopus or CORE-A "
                "conferences receive up to 1,500 USD toward registration and airfare.\n\n"
                "Open-access article processing charges (APCs) are reimbursed only for Q1/Q2 indexed "
                "journals up to a ceiling of 1,200 USD per manuscript."
            ),
            (
                "Section 3: Progress Reporting and Patent Filing\n\n"
                "Principal investigators must submit milestone progress reports every 6 months and a "
                "final financial utilization certificate within 30 days of project completion.\n\n"
                "The Innovation Cell covers 100 percent of domestic provisional patent filing fees for "
                "grant-funded inventions."
            ),
        ],
    },
    "api_gateway_spec.pdf": {
        "title": "Platform API Gateway Technical Specification",
        "pages": [
            (
                "Section 1: Authentication and Token Lifetimes\n\n"
                "All external API endpoints require TLS 1.3 transport encryption and OAuth 2.0 Bearer "
                "tokens signed with RS256. Access tokens expire after 15 minutes, while rotating "
                "refresh tokens remain valid for 7 days.\n\n"
                "Client secrets must be rotated every 180 days through the developer portal."
            ),
            (
                "Section 2: Rate Limits and Request Payloads\n\n"
                "Standard developer tier keys are rate-limited to 120 requests per minute, while "
                "Enterprise tier keys allow 2,500 requests per minute with burst tolerance up to 10 "
                "percent. Exceeding limits returns HTTP 429 with a Retry-After header.\n\n"
                "Maximum HTTP request payload size is 10 MB for JSON endpoints and 100 MB for "
                "signed multipart uploads."
            ),
            (
                "Section 3: Webhook Retries and Idempotency\n\n"
                "Failed webhook deliveries are retried up to 5 times using exponential backoff starting "
                "at 30 seconds (30s, 60s, 120s, 240s, 480s). Endpoints failing all 5 attempts are "
                "moved to a dead-letter queue.\n\n"
                "Mutating POST requests should include an Idempotency-Key header valid for 24 hours."
            ),
        ],
    },
}

DOC_META = {
    "hr_handbook_v1.pdf": {"path": "pdfs/hr_handbook_v1.pdf", "version": "v1", "effective_date": "2023-01-01"},
    "hr_handbook_v2.pdf": {"path": "pdfs/hr_handbook_v2.pdf", "version": "v2", "effective_date": "2025-01-01"},
    "mtech_regulations_2023.pdf": {"path": "pdfs/mtech_regulations_2023.pdf", "version": "R23", "effective_date": "2023-07-01"},
    "mtech_regulations_2025.pdf": {"path": "pdfs/mtech_regulations_2025.pdf", "version": "R25", "effective_date": "2025-07-01"},
}


def doc_ref(name: str) -> str | dict[str, str]:
    return DOC_META.get(name, f"pdfs/{name}")


def item(
    qid: str,
    split: str,
    category: str,
    question: str,
    docs: list[str],
    relevant: list[tuple[str, int]],
    answerable: bool,
    ref: str,
) -> dict[str, Any]:
    return {
        "id": qid,
        "split": split,
        "category": category,
        "question": question,
        "documents": [doc_ref(d) for d in docs],
        "relevant": [{"document": d, "page": p} for d, p in relevant],
        "answerable": answerable,
        "reference_answer": ref,
    }


DATASET: list[dict[str, Any]] = [
    # ================================================================== VALIDATION (36)
    # Answerable (20)
    item("val-01", "validation", "answerable", "What is the minimum password length required for corporate accounts?",
         ["it_security_policy.pdf"], [("it_security_policy.pdf", 1)], True, "At least 14 characters."),
    item("val-02", "validation", "answerable", "Is SMS-based OTP permitted for administrator accounts?",
         ["it_security_policy.pdf"], [("it_security_policy.pdf", 1)], True, "No, SMS-based OTP is prohibited for administrator accounts."),
    item("val-03", "validation", "answerable", "How many minutes of inactivity trigger automatic laptop screen locking?",
         ["it_security_policy.pdf"], [("it_security_policy.pdf", 2)], True, "5 minutes of inactivity."),
    item("val-04", "validation", "answerable", "Within how many hours must critical CVEs (CVSS 9.0 or higher) on internet-facing services be patched?",
         ["it_security_policy.pdf"], [("it_security_policy.pdf", 3)], True, "Within 48 hours."),
    item("val-05", "validation", "answerable", "How soon must suspected phishing emails or lost devices be reported to the Security Operations Center?",
         ["it_security_policy.pdf"], [("it_security_policy.pdf", 3)], True, "Within 1 hour of discovery."),
    item("val-06", "validation", "answerable", "Who must approve domestic business trips costing more than 500 USD?",
         ["travel_expense_guide.pdf"], [("travel_expense_guide.pdf", 1)], True, "Secondary sign-off from the Department Director is required."),
    item("val-07", "validation", "answerable", "When is premium economy flight booking allowed?",
         ["travel_expense_guide.pdf"], [("travel_expense_guide.pdf", 1)], True, "Only for non-stop international flights exceeding 8 hours."),
    item("val-08", "validation", "answerable", "What is the daily meal allowance cap for domestic and international travel?",
         ["travel_expense_guide.pdf"], [("travel_expense_guide.pdf", 2)], True, "60 USD per day domestic and 95 USD per day international."),
    item("val-09", "validation", "answerable", "What is the hotel lodging limit per night in tier-1 cities?",
         ["travel_expense_guide.pdf"], [("travel_expense_guide.pdf", 2)], True, "Up to 180 USD per night in tier-1 cities."),
    item("val-10", "validation", "answerable", "Within how many calendar days of return must expense claims be submitted?",
         ["travel_expense_guide.pdf"], [("travel_expense_guide.pdf", 3)], True, "Within 14 calendar days of return."),
    item("val-11", "validation", "answerable", "Above what dollar amount are itemized receipts mandatory for expenses?",
         ["travel_expense_guide.pdf"], [("travel_expense_guide.pdf", 3)], True, "For every expense exceeding 15 USD."),
    item("val-12", "validation", "answerable", "How many days of paid maternity leave are provided in the HR handbook?",
         ["hr_handbook_v1.pdf"], [("hr_handbook_v1.pdf", 3)], True, "26 weeks of paid maternity leave."),
    item("val-13", "validation", "answerable", "What is the annual wellness reimbursement limit and what can it cover?",
         ["hr_handbook_v1.pdf"], [("hr_handbook_v1.pdf", 3)], True, "Up to 400 USD for gym memberships, ergonomic chairs, or health checkups."),
    item("val-14", "validation", "answerable", "What is the yearly professional learning stipend in HR Handbook v2?",
         ["hr_handbook_v2.pdf"], [("hr_handbook_v2.pdf", 3)], True, "750 USD per year."),
    item("val-15", "validation", "answerable", "Which days are designated as in-office collaboration days under the v2 hybrid schedule?",
         ["hr_handbook_v2.pdf"], [("hr_handbook_v2.pdf", 2)], True, "Tuesdays and Thursdays."),
    item("val-16", "validation", "answerable", "What VPN protocol is required for remote access to internal staging or production networks?",
         ["it_security_policy.pdf", "travel_expense_guide.pdf"], [("it_security_policy.pdf", 2)], True, "WireGuard corporate VPN."),
    item("val-17", "validation", "answerable", "How many days after approval are travel expense reimbursements disbursed?",
         ["it_security_policy.pdf", "travel_expense_guide.pdf"], [("travel_expense_guide.pdf", 3)], True, "Within 10 business days."),
    item("val-18", "validation", "answerable", "How long before departure must a standard domestic trip under 500 USD be approved, and how soon do temporary USB exceptions expire?",
         ["it_security_policy.pdf", "travel_expense_guide.pdf"], [("travel_expense_guide.pdf", 1), ("it_security_policy.pdf", 2)], True, "Trip approval 5 business days prior; USB exceptions expire after 7 days."),
    item("val-19", "validation", "answerable", "Where must lithium polymer batteries be charged in the robotics lab?",
         ["campus_lab_guide_a.pdf"], [("campus_lab_guide_a.pdf", 2)], True, "Inside fireproof LiPo bags."),
    item("val-20", "validation", "answerable", "How often must chemical etching baths be neutralized in Lab Guide B?",
         ["campus_lab_guide_b.pdf"], [("campus_lab_guide_b.pdf", 2)], True, "Weekly by the laboratory technician."),

    # Unanswerable (8)
    item("val-21", "validation", "unanswerable", "What is the company stock option vesting schedule for senior engineers?",
         ["hr_handbook_v2.pdf", "travel_expense_guide.pdf"], [], False, ""),
    item("val-22", "validation", "unanswerable", "Which dental insurance provider handles orthodontic claims?",
         ["hr_handbook_v1.pdf"], [], False, ""),
    item("val-23", "validation", "unanswerable", "What is the exact annual budget of the Security Operations Center?",
         ["it_security_policy.pdf"], [], False, ""),
    item("val-24", "validation", "unanswerable", "Are electric vehicle charging stations free in the campus parking lot?",
         ["travel_expense_guide.pdf", "campus_lab_guide_a.pdf"], [], False, ""),
    item("val-25", "validation", "unanswerable", "What brand of 3D printer filament is stocked in the Robotics Lab?",
         ["campus_lab_guide_a.pdf", "campus_lab_guide_b.pdf"], [], False, ""),
    item("val-26", "validation", "unanswerable", "What is the corporate mileage reimbursement rate per kilometer for personal cars?",
         ["travel_expense_guide.pdf"], [], False, ""),
    item("val-27", "validation", "unanswerable", "How many consecutive days of jury duty leave are compensated?",
         ["hr_handbook_v2.pdf"], [], False, ""),
    item("val-28", "validation", "unanswerable", "Which Kubernetes distribution runs internal production workloads?",
         ["it_security_policy.pdf"], [], False, ""),

    # Dated Conflicts (5) — hr_handbook_v1 (2023-01-01) vs hr_handbook_v2 (2025-01-01)
    item("val-29", "validation", "conflict_dated", "How many days of paid annual leave do full-time employees receive per year?",
         ["hr_handbook_v1.pdf", "hr_handbook_v2.pdf"], [("hr_handbook_v2.pdf", 1)], True, "25 days under v2 (effective 2025-01-01); v1 stated 20 days."),
    item("val-30", "validation", "conflict_dated", "How many unused annual leave days can be carried forward into the next year?",
         ["hr_handbook_v1.pdf", "hr_handbook_v2.pdf"], [("hr_handbook_v2.pdf", 1)], True, "Up to 10 days under v2 (effective 2025-01-01); v1 allowed 5 days."),
    item("val-31", "validation", "conflict_dated", "How long is the probation period for newly hired permanent staff?",
         ["hr_handbook_v1.pdf", "hr_handbook_v2.pdf"], [("hr_handbook_v2.pdf", 2)], True, "3 months under v2 (effective 2025-01-01); v1 stated 6 months."),
    item("val-32", "validation", "conflict_dated", "How many days per week may confirmed employees work remotely?",
         ["hr_handbook_v1.pdf", "hr_handbook_v2.pdf"], [("hr_handbook_v2.pdf", 2)], True, "Up to 3 days per week under v2 (effective 2025-01-01); v1 stated 2 days."),
    item("val-33", "validation", "conflict_dated", "How many days of paid bereavement leave are granted for an immediate family member?",
         ["hr_handbook_v1.pdf", "hr_handbook_v2.pdf"], [("hr_handbook_v2.pdf", 3)], True, "5 working days under v2 (effective 2025-01-01); v1 stated 3 days."),

    # Undated / Unresolved Conflicts (3) — campus_lab_guide_a vs campus_lab_guide_b
    item("val-34", "validation", "conflict_unresolved", "What are the operating hours of the Robotics and Embedded Systems Laboratory?",
         ["campus_lab_guide_a.pdf", "campus_lab_guide_b.pdf"], [("campus_lab_guide_a.pdf", 1), ("campus_lab_guide_b.pdf", 1)], True, "Unresolved conflict: Guide A states 8:00 AM–8:00 PM weekdays, while Guide B states 24/7."),
    item("val-35", "validation", "conflict_unresolved", "What is the maximum equipment loan period for oscilloscopes and development kits?",
         ["campus_lab_guide_a.pdf", "campus_lab_guide_b.pdf"], [("campus_lab_guide_a.pdf", 1), ("campus_lab_guide_b.pdf", 1)], True, "Unresolved conflict: Guide A states 7 calendar days, while Guide B states 14 calendar days."),
    item("val-36", "validation", "conflict_unresolved", "How many operators are permitted at the CNC laser cutter simultaneously?",
         ["campus_lab_guide_a.pdf", "campus_lab_guide_b.pdf"], [("campus_lab_guide_a.pdf", 2), ("campus_lab_guide_b.pdf", 2)], True, "Unresolved conflict: Guide A allows 2 students, while Guide B allows only 1 certified operator."),

    # ================================================================== TEST (64)
    # Answerable (38)
    item("test-01", "test", "answerable", "What monthly uptime percentage is guaranteed for managed compute clusters?",
         ["cloud_sla_standard.pdf"], [("cloud_sla_standard.pdf", 1)], True, "99.95 percent monthly uptime."),
    item("test-02", "test", "answerable", "What invoice credit is granted if monthly compute availability falls between 99.0 and 99.95 percent?",
         ["cloud_sla_standard.pdf"], [("cloud_sla_standard.pdf", 1)], True, "A 10 percent invoice credit."),
    item("test-03", "test", "answerable", "What are the Recovery Point Objective (RPO) and Recovery Time Objective (RTO) for production databases?",
         ["cloud_sla_standard.pdf"], [("cloud_sla_standard.pdf", 2)], True, "RPO is 15 minutes and RTO is 2 hours."),
    item("test-04", "test", "answerable", "How long are automated daily snapshots and monthly archives retained?",
         ["cloud_sla_standard.pdf"], [("cloud_sla_standard.pdf", 2)], True, "Daily snapshots for 30 days and monthly archives for 12 months."),
    item("test-05", "test", "answerable", "When is routine platform maintenance scheduled and how much advance notice is given?",
         ["cloud_sla_standard.pdf"], [("cloud_sla_standard.pdf", 2)], True, "Sundays 02:00–04:00 UTC with 72 hours advance notice."),
    item("test-06", "test", "answerable", "What is the initial response SLA for Severity-1 total production outage tickets?",
         ["cloud_sla_standard.pdf"], [("cloud_sla_standard.pdf", 3)], True, "Within 15 minutes, 24/7."),
    item("test-07", "test", "answerable", "What is the initial response SLA for Severity-2 degraded performance tickets?",
         ["cloud_sla_standard.pdf"], [("cloud_sla_standard.pdf", 3)], True, "Within 2 hours."),
    item("test-08", "test", "answerable", "What are the four institutional data classification tiers?",
         ["data_governance_policy.pdf"], [("data_governance_policy.pdf", 1)], True, "Public, Internal, Confidential, and Restricted."),
    item("test-09", "test", "answerable", "Under what condition may Restricted datasets be sent to third-party generative AI APIs?",
         ["data_governance_policy.pdf"], [("data_governance_policy.pdf", 1)], True, "Only with enterprise zero-data-retention agreements."),
    item("test-10", "test", "answerable", "How long are customer transaction logs retained compared to raw user session telemetry?",
         ["data_governance_policy.pdf"], [("data_governance_policy.pdf", 2)], True, "Transaction logs 7 years; raw telemetry anonymized or purged after 90 days."),
    item("test-11", "test", "answerable", "Within how many days must verified user deletion requests be fulfilled in primary databases and backups?",
         ["data_governance_policy.pdf"], [("data_governance_policy.pdf", 2)], True, "30 calendar days in primary databases and 60 days in backups."),
    item("test-12", "test", "answerable", "How soon must a confirmed personal data breach be escalated to the Data Protection Officer and reported to regulators?",
         ["data_governance_policy.pdf"], [("data_governance_policy.pdf", 3)], True, "Escalated to DPO within 12 hours and reported to regulators within 72 hours."),
    item("test-13", "test", "answerable", "What minimum k-anonymity parameter is required for production analytics exports?",
         ["data_governance_policy.pdf"], [("data_governance_policy.pdf", 3)], True, "k at least 10."),
    item("test-14", "test", "answerable", "How often do Data Stewards conduct permission audits for Confidential and Restricted repositories?",
         ["data_governance_policy.pdf"], [("data_governance_policy.pdf", 3)], True, "Semi-annually."),
    item("test-15", "test", "answerable", "What is the maximum seed research grant amount and execution window per project?",
         ["research_grant_guidelines.pdf"], [("research_grant_guidelines.pdf", 1)], True, "Up to 12,000 USD over an 18-month execution window."),
    item("test-16", "test", "answerable", "At what cost threshold do capital equipment purchases require three competitive vendor quotations?",
         ["research_grant_guidelines.pdf"], [("research_grant_guidelines.pdf", 1)], True, "Purchases exceeding 3,000 USD."),
    item("test-17", "test", "answerable", "What is the maximum institutional overhead percentage allowed on seed grants?",
         ["research_grant_guidelines.pdf"], [("research_grant_guidelines.pdf", 1)], True, "Capped at 10 percent of total direct grant expenditure."),
    item("test-18", "test", "answerable", "How much conference travel funding is available for student first-authors?",
         ["research_grant_guidelines.pdf"], [("research_grant_guidelines.pdf", 2)], True, "Up to 1,500 USD toward registration and airfare."),
    item("test-19", "test", "answerable", "What is the reimbursement ceiling for open-access journal APCs and which quartiles qualify?",
         ["research_grant_guidelines.pdf"], [("research_grant_guidelines.pdf", 2)], True, "Up to 1,200 USD per manuscript for Q1/Q2 indexed journals only."),
    item("test-20", "test", "answerable", "How often must milestone progress reports be submitted under a seed research grant?",
         ["research_grant_guidelines.pdf"], [("research_grant_guidelines.pdf", 3)], True, "Every 6 months."),
    item("test-21", "test", "answerable", "What percentage of domestic provisional patent filing fees is covered by the Innovation Cell?",
         ["research_grant_guidelines.pdf"], [("research_grant_guidelines.pdf", 3)], True, "100 percent."),
    item("test-22", "test", "answerable", "Which TLS version and JWT signing algorithm are required by the API Gateway?",
         ["api_gateway_spec.pdf"], [("api_gateway_spec.pdf", 1)], True, "TLS 1.3 and RS256."),
    item("test-23", "test", "answerable", "What are the lifetimes of OAuth access tokens and refresh tokens on the API Gateway?",
         ["api_gateway_spec.pdf"], [("api_gateway_spec.pdf", 1)], True, "Access tokens expire after 15 minutes; refresh tokens are valid for 7 days."),
    item("test-24", "test", "answerable", "How often must API Gateway client secrets be rotated?",
         ["api_gateway_spec.pdf"], [("api_gateway_spec.pdf", 1)], True, "Every 180 days."),
    item("test-25", "test", "answerable", "What are the per-minute rate limits for Standard and Enterprise developer API keys?",
         ["api_gateway_spec.pdf"], [("api_gateway_spec.pdf", 2)], True, "120 requests per minute (Standard) and 2,500 requests per minute (Enterprise)."),
    item("test-26", "test", "answerable", "What HTTP status code and header are returned when API rate limits are exceeded?",
         ["api_gateway_spec.pdf"], [("api_gateway_spec.pdf", 2)], True, "HTTP 429 with a Retry-After header."),
    item("test-27", "test", "answerable", "What is the maximum payload size for JSON endpoints vs multipart uploads?",
         ["api_gateway_spec.pdf"], [("api_gateway_spec.pdf", 2)], True, "10 MB for JSON endpoints and 100 MB for signed multipart uploads."),
    item("test-28", "test", "answerable", "How many times are failed webhook deliveries retried and what is the backoff schedule?",
         ["api_gateway_spec.pdf"], [("api_gateway_spec.pdf", 3)], True, "Up to 5 times with exponential backoff starting at 30 seconds (30s, 60s, 120s, 240s, 480s)."),
    item("test-29", "test", "answerable", "How long does an Idempotency-Key header remain valid on mutating POST requests?",
         ["api_gateway_spec.pdf"], [("api_gateway_spec.pdf", 3)], True, "24 hours."),
    item("test-30", "test", "answerable", "How many credits are allocated to M.Tech dissertation work across both R23 and R25 regulations?",
         ["mtech_regulations_2023.pdf", "mtech_regulations_2025.pdf"], [("mtech_regulations_2023.pdf", 1), ("mtech_regulations_2025.pdf", 1)], True, "28 credits."),
    item("test-31", "test", "answerable", "Which new mandatory 4-credit module was added in the R25 M.Tech curriculum?",
         ["mtech_regulations_2025.pdf"], [("mtech_regulations_2025.pdf", 1)], True, "Research Methodology and Ethics."),
    item("test-32", "test", "answerable", "What is the credit breakdown between core coursework, electives, and dissertation in R23?",
         ["mtech_regulations_2023.pdf"], [("mtech_regulations_2023.pdf", 1)], True, "24 core, 16 electives, and 28 dissertation credits."),
    item("test-33", "test", "answerable", "What is the guaranteed monthly availability for multi-region object storage in the Cloud SLA?",
         ["cloud_sla_standard.pdf", "api_gateway_spec.pdf"], [("cloud_sla_standard.pdf", 1)], True, "99.99 percent."),
    item("test-34", "test", "answerable", "Within how many days of seed grant completion must the final financial utilization certificate be submitted?",
         ["research_grant_guidelines.pdf", "mtech_regulations_2025.pdf"], [("research_grant_guidelines.pdf", 3)], True, "Within 30 days of project completion."),
    item("test-35", "test", "answerable", "What is the response time for Severity-3 general technical tickets, and what happens to webhooks after 5 failed retries?",
         ["cloud_sla_standard.pdf", "api_gateway_spec.pdf"], [("cloud_sla_standard.pdf", 3), ("api_gateway_spec.pdf", 3)], True, "Severity-3 answered within 1 business day; failed webhooks move to a dead-letter queue."),
    item("test-36", "test", "answerable", "How quickly must a confirmed data breach be reported to regulators, and what credit applies if cloud uptime drops below 99.0 percent?",
         ["data_governance_policy.pdf", "cloud_sla_standard.pdf"], [("data_governance_policy.pdf", 3), ("cloud_sla_standard.pdf", 1)], True, "Reported within 72 hours; 25 percent invoice credit."),
    item("test-37", "test", "answerable", "Which library materials are restricted to in-library reading only under Document A?",
         ["library_policy_old.pdf"], [("library_policy_old.pdf", 1)], True, "Reference encyclopedias and current print journals."),
    item("test-38", "test", "answerable", "Within how many working days are inter-library loan requests fulfilled in Document B?",
         ["library_policy_alt.pdf"], [("library_policy_alt.pdf", 1)], True, "Within 5 working days at no charge."),

    # Unanswerable (13)
    item("test-39", "test", "unanswerable", "What GPU hourly pricing does the Enterprise Cloud Platform charge for A100 nodes?",
         ["cloud_sla_standard.pdf"], [], False, ""),
    item("test-40", "test", "unanswerable", "Who is the current Chief Information Security Officer named in the data governance policy?",
         ["data_governance_policy.pdf"], [], False, ""),
    item("test-41", "test", "unanswerable", "What is the hostel mess fee per semester for M.Tech students?",
         ["mtech_regulations_2025.pdf"], [], False, ""),
    item("test-42", "test", "unanswerable", "Does the API Gateway support GraphQL subscriptions over WebSockets?",
         ["api_gateway_spec.pdf"], [], False, ""),
    item("test-43", "test", "unanswerable", "What is the exact stipend amount paid to GATE-qualified M.Tech scholars?",
         ["mtech_regulations_2023.pdf", "research_grant_guidelines.pdf"], [], False, ""),
    item("test-44", "test", "unanswerable", "Which PostgreSQL minor version is used for primary customer billing databases?",
         ["cloud_sla_standard.pdf", "data_governance_policy.pdf"], [], False, ""),
    item("test-45", "test", "unanswerable", "How many parking passes are issued to postgraduate library members?",
         ["library_policy_old.pdf"], [], False, ""),
    item("test-46", "test", "unanswerable", "What is the salary cap for hiring postdoctoral fellows under a seed research grant?",
         ["research_grant_guidelines.pdf"], [], False, ""),
    item("test-47", "test", "unanswerable", "Which mobile carrier sends SMS alerts for scheduled cloud maintenance?",
         ["cloud_sla_standard.pdf"], [], False, ""),
    item("test-48", "test", "unanswerable", "What is the passing percentage required in M.Tech laboratory practical exams?",
         ["mtech_regulations_2025.pdf"], [], False, ""),
    item("test-49", "test", "unanswerable", "Are gRPC streaming endpoints exempt from API Gateway rate limiting?",
         ["api_gateway_spec.pdf"], [], False, ""),
    item("test-50", "test", "unanswerable", "How many days in advance must thesis defense slides be emailed to the external examiner?",
         ["mtech_regulations_2025.pdf"], [], False, ""),
    item("test-51", "test", "unanswerable", "What encryption key management hardware vendor is mandated by Data Governance?",
         ["data_governance_policy.pdf"], [], False, ""),

    # Dated Conflicts (8) — mtech_regulations_2023 (2023-07-01) vs mtech_regulations_2025 (2025-07-01)
    item("test-52", "test", "conflict_dated", "How many total credits are required to qualify for the M.Tech degree?",
         ["mtech_regulations_2023.pdf", "mtech_regulations_2025.pdf"], [("mtech_regulations_2025.pdf", 1)], True, "72 credits under R25 (effective 2025-07-01); R23 required 68 credits."),
    item("test-53", "test", "conflict_dated", "What is the minimum cumulative grade point average (CGPA) required to graduate from M.Tech?",
         ["mtech_regulations_2023.pdf", "mtech_regulations_2025.pdf"], [("mtech_regulations_2025.pdf", 1)], True, "6.5 under R25 (effective 2025-07-01); R23 required 6.0."),
    item("test-54", "test", "conflict_dated", "What minimum course attendance percentage is required to sit for end-semester examinations?",
         ["mtech_regulations_2023.pdf", "mtech_regulations_2025.pdf"], [("mtech_regulations_2025.pdf", 2)], True, "80 percent under R25 (effective 2025-07-01); R23 required 75 percent."),
    item("test-55", "test", "conflict_dated", "What is the maximum medical attendance condonation percentage allowed?",
         ["mtech_regulations_2023.pdf", "mtech_regulations_2025.pdf"], [("mtech_regulations_2025.pdf", 2)], True, "5 percent under R25 (effective 2025-07-01); R23 allowed 10 percent."),
    item("test-56", "test", "conflict_dated", "What is the maximum permissible plagiarism similarity index for M.Tech thesis submissions?",
         ["mtech_regulations_2023.pdf", "mtech_regulations_2025.pdf"], [("mtech_regulations_2025.pdf", 2)], True, "15 percent under R25 (effective 2025-07-01); R23 allowed 20 percent."),
    item("test-57", "test", "conflict_dated", "How many members serve on the M.Tech dissertation viva-voce evaluation panel?",
         ["mtech_regulations_2023.pdf", "mtech_regulations_2025.pdf"], [("mtech_regulations_2025.pdf", 3)], True, "4 members under R25 (effective 2025-07-01); R23 had 3 members."),
    item("test-58", "test", "conflict_dated", "What is the maximum grace extension permitted for late M.Tech thesis submission?",
         ["mtech_regulations_2023.pdf", "mtech_regulations_2025.pdf"], [("mtech_regulations_2025.pdf", 3)], True, "3 months under R25 (effective 2025-07-01); R23 allowed 6 months."),
    item("test-59", "test", "conflict_dated", "Who was added to the M.Tech dissertation evaluation panel in R25 compared to R23?",
         ["mtech_regulations_2023.pdf", "mtech_regulations_2025.pdf"], [("mtech_regulations_2025.pdf", 3)], True, "The M.Tech Program Coordinator was added in R25 (making 4 members vs 3 in R23)."),

    # Undated / Unresolved Conflicts (5) — library_policy_old vs library_policy_alt
    item("test-60", "test", "conflict_unresolved", "How many printed books can postgraduate students borrow at one time?",
         ["library_policy_old.pdf", "library_policy_alt.pdf"], [("library_policy_old.pdf", 1), ("library_policy_alt.pdf", 1)], True, "Unresolved conflict: Document A states 6 books, Document B states 10 books."),
    item("test-61", "test", "conflict_unresolved", "What is the standard library loan duration for postgraduate students?",
         ["library_policy_old.pdf", "library_policy_alt.pdf"], [("library_policy_old.pdf", 1), ("library_policy_alt.pdf", 1)], True, "Unresolved conflict: Document A states 14 days, Document B states 21 days."),
    item("test-62", "test", "conflict_unresolved", "What is the daily overdue library fine per book?",
         ["library_policy_old.pdf", "library_policy_alt.pdf"], [("library_policy_old.pdf", 2), ("library_policy_alt.pdf", 2)], True, "Unresolved conflict: Document A states 5 INR/day, Document B states 10 INR/day."),
    item("test-63", "test", "conflict_unresolved", "What are the library reading hall opening hours and is it open on Sundays?",
         ["library_policy_old.pdf", "library_policy_alt.pdf"], [("library_policy_old.pdf", 2), ("library_policy_alt.pdf", 2)], True, "Unresolved conflict: Document A states 8:00 AM–9:00 PM Mon–Sat, Document B states 7:00 AM–11:30 PM daily including Sundays."),
    item("test-64", "test", "conflict_unresolved", "How many hardbound thesis copies must graduating M.Tech candidates deposit with the library?",
         ["library_policy_old.pdf", "library_policy_alt.pdf"], [("library_policy_old.pdf", 2), ("library_policy_alt.pdf", 2)], True, "Unresolved conflict: Document A requires 2 hardbound copies, Document B requires 1 bound copy plus 1 PDF/A archive."),
]


def write_pdf(path: Path, title: str, pages: list[str]) -> None:
    doc = pymupdf.open()
    for page_num, body in enumerate(pages, start=1):
        page = doc.new_page(width=612, height=792)
        header = f"{title} — Page {page_num} of {len(pages)}\n" + ("-" * 64) + "\n\n"
        rc = page.insert_textbox(pymupdf.Rect(54, 54, 558, 738), header + body, fontsize=11, lineheight=1.35)
        if rc < 0:
            raise RuntimeError(f"Text overflowed page {page_num} of {path.name} (rc={rc})")
    doc.save(path)
    doc.close()


def verify_dataset() -> None:
    page_counts: dict[str, int] = {}
    for name, spec in PDF_SPECS.items():
        pdf_path = PDF_DIR / name
        chunks = extract_pdf_chunks(pdf_path)
        pages = {c.page_number for c in chunks}
        if pages != set(range(1, len(spec["pages"]) + 1)):
            raise AssertionError(f"{name}: extracted pages {pages} != expected {len(spec['pages'])}")
        page_counts[name] = len(spec["pages"])

    split_docs: dict[str, set[str]] = {"validation": set(), "test": set()}
    seen_ids: set[str] = set()
    for row in DATASET:
        assert row["id"] not in seen_ids, f"Duplicate id {row['id']}"
        seen_ids.add(row["id"])
        docs_in_row = {Path(d["path"] if isinstance(d, dict) else d).name for d in row["documents"]}
        split_docs[row["split"]].update(docs_in_row)
        for rel in row["relevant"]:
            doc, page = rel["document"], rel["page"]
            assert doc in docs_in_row, f"{row['id']}: relevant doc {doc} not in {docs_in_row}"
            assert 1 <= page <= page_counts[doc], f"{row['id']}: invalid page {page} for {doc}"

    overlap = split_docs["validation"] & split_docs["test"]
    assert not overlap, f"Document leakage between splits: {overlap}"
    val_count = sum(1 for r in DATASET if r["split"] == "validation")
    test_count = sum(1 for r in DATASET if r["split"] == "test")
    print(f"Verified {len(PDF_SPECS)} PDFs and {len(DATASET)} questions (validation={val_count}, test={test_count}, leakage=0).")


def main() -> None:
    PDF_DIR.mkdir(parents=True, exist_ok=True)
    for filename, spec in PDF_SPECS.items():
        write_pdf(PDF_DIR / filename, spec["title"], spec["pages"])
    DATASET_PATH.write_text("\n".join(json.dumps(row, ensure_ascii=False) for row in DATASET) + "\n", encoding="utf-8")
    verify_dataset()


if __name__ == "__main__":
    main()
