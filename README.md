<div align="center">

<img src="frontend/public/collegedocs-logo.png" alt="CollegeDocs Logo" width="84" />

# CollegeDocs

**Academic Document Management & Multi-Level Approval Platform**  
Built for **K. D. K. College of Engineering, Nagpur** with **Java Spring Boot**, **JPA/Hibernate**, and **React**.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://college-docs2.vercel.app)
[![Backend API](https://img.shields.io/badge/API-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://collegedocs.onrender.com)
[![Java](https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)](#tech-stack)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.5-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)](#tech-stack)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](#tech-stack)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](#tech-stack)

</div>

---

## Why CollegeDocs? (Problem → Impact)

Traditionally, requesting a Bonafide, Attendance, Character, or Recommendation certificate requires students to visit multiple offices, carry paper forms between Class Incharge and HOD, wait days for manual typing/signing, and repeatedly check for updates. Administration also lacks centralized reporting across departments.

**CollegeDocs solves this end-to-end:**

- **For Students:** Apply online in seconds, track approval stages live with real-time updates, get email notifications at every step, and download signed, QR-verified `.pdf` certificates anytime.
- **For Faculty & HODs:** Review branch- and section-scoped queues from one dashboard, attach remarks or attendance percentages directly, and eliminate manual certificate drafting.
- **For Administrators:** Gatekeep newly registered faculty/HOD accounts with identity verification before they can approve student requests, and export institutional branch-wise reports in **PDF**, **Excel (`.xlsx`)**, or **CSV**.

---

## Workflow

```mermaid
flowchart LR
    A[Student Registers & Applies] --> B[Class Incharge Reviews<br/>Level 1]
    B -->|Attendance % + Remark| C[HOD Final Review<br/>Level 2]
    B -->|Reject| R[Rejected + Email Alert]
    C -->|Reject| R
    C -->|Approve| D[Auto-Generate A4 PDF<br/>+ Embedded QR Code]
    D --> E[Upload to Cloudinary<br/>& Email Download Link]
    E --> F[Student Downloads .pdf]

    G[Faculty / HOD Registers] --> H[Admin Verifies Account]
    H -->|Approved + Email| B
    H -->|Approved + Email| C
```

1. **Request Submission:** A student logs in (via **Password** or **6-digit Email OTP**) and submits a certificate request with academic session, semester, and purpose.
2. **Level 1 — Class Incharge Approval:** Only **admin-verified** Class Incharges assigned to the student's `branch` and `section` receive the alert and review it. For *Attendance Certificates*, entering the attendance percentage is enforced server-side.
3. **Level 2 — HOD Approval:** Once forwarded, the department's **admin-verified** HOD reviews the request (along with any Class Incharge remark) and gives final approval or rejection.
4. **Automatic Certificate Issuance:** Upon HOD approval, the Spring Boot backend renders an official A4 PDF (header, borders, principal signature block, unique Reference ID, and embedded **ZXing QR code**), uploads it as a `.pdf` to **Cloudinary**, saves the record in **PostgreSQL**, and emails the student via **Brevo**.
5. **Admin Verification & Reporting:** Newly registered `CLASS_INCHARGE` and `HOD` accounts remain `PENDING` (`403 Forbidden` on approval endpoints) until verified by an `ADMIN`. Verified accounts receive an email and unlock automatically on the live dashboard.

---

## Key Features

### Student Portal (`/student/dashboard`)
- Dual login chooser (**Password Login** by default or **Email OTP Login**) + isolated **Forgot / Reset Password** flow with OTP expiry.
- Create requests for **Bonafide**, **Attendance**, **Recommendation**, **Character**, or **Custom** documents.
- Real-time **5-second auto-sync** with toast alerts and an animated **4-stage approval stepper** (*Submitted → Class Incharge → HOD Approval → Completed*).
- Search & status filter pills, academic metadata pills, faculty remark callouts, and one-click **guaranteed `.pdf` downloads** via `GET /api/requests/{id}/download`.

### Faculty & HOD Portal (`/faculty/dashboard`)
- Role-aware dashboard for **Level 1 (Class Incharge)** and **Level 2 (HOD)** with branch/section filtering.
- Live **Queue Overview** with approval rate bar, pending counts, search, and document-type filter pills.
- Server-enforced **Admin Verification Banner** — unverified accounts cannot approve/reject until approved, and unlock automatically via live polling.
- Mandatory attendance % validation for Attendance certificates and optional remark/rejection feedback persisted to PostgreSQL.

### Admin Portal (`/admin/dashboard`)
- **Faculty & HOD Verification Console:** Review Employee ID, Department/Branch, Assigned Section, and registration date; **Verify & Approve**, **Reject**, **Revoke Access**, or **Move to Pending** with remarks and automatic email alerts.
- **Registered Students Directory:** Searchable table across College ID, Roll Number, Course, Branch, and Section.
- **Overall Records & Multi-Format Export:** Filter by **Branch**, **Certificate Type**, and **Status**, inspect the live **Branch-wise Summary** and **Detailed Application Log** (Ref ID, Date, Time, Status), and export directly as:
  - **PDF** (Landscape A4 institutional report via OpenPDF)
  - **Excel (`.xlsx`)** (Multi-sheet workbook via Apache POI: *Branch Summary* + *Detailed Records*)
  - **CSV** (UTF-8 BOM for clean Excel compatibility)

### Experience & UI Polish
- **Light & Dark Theme** with an icon-only Moon/Sun toggle and smooth **radial spread reveal** via the CSS View Transitions API (persisted in `localStorage`).
- Responsive frosted-glass headers, staggered card entrance animations, smooth tab/dialog transitions, and `prefers-reduced-motion` support.
- Dedicated **Support Page (`/support`)** with Cloudinary screenshot upload and Brevo email ticketing.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 3.5.0, Spring Web, Spring Security (stateless JWT + BCrypt), Spring Data JPA, Hibernate 6.6, Bean Validation |
| **Database** | PostgreSQL (hosted on **Neon**), HikariCP tuned for serverless pooling |
| **PDF / QR / Reports** | OpenPDF 2.0.3 (certificates & PDF reports), ZXing 3.5.3 (QR codes), Apache POI `poi-ooxml` 5.3.0 (`.xlsx` reports) |
| **Integrations** | Cloudinary Java SDK (PDF & screenshot storage), Brevo REST API via Spring `RestClient` (OTP, status, verification & support emails) |
| **Frontend** | React 19, Vite 6, React Router 7, Tailwind CSS v4, Lucide React, Sonner, `clsx` + `tailwind-merge` |
| **Deployment** | **Vercel** (frontend SPA with `vercel.json` rewrites), **Render** (multi-stage Java 21 Docker image) |

---

## Project Structure

```text
CollegeDocs/
├── backend/                     # Java Spring Boot 3.5 modular monolith
│   ├── Dockerfile               # Multi-stage Maven + Eclipse Temurin 21 Alpine build
│   ├── pom.xml
│   └── src/main/java/com/collegedocs/
│       ├── admin/               # Admin overview, faculty verification, PDF/XLSX/CSV reports
│       ├── auth/                # UserEntity, registration, login, OTP, password reset
│       ├── certificate/         # OpenPDF + ZXing A4 certificate generator
│       ├── common/              # Constants, ApiException, GlobalExceptionHandler
│       ├── config/              # DataSourceConfig (Neon URL parser), SecurityConfig, AppProperties
│       ├── notification/        # BrevoEmailService (styled HTML emails + error reporting)
│       ├── request/             # RequestEntity, 2-level workflow, guaranteed .pdf download
│       ├── security/            # JwtService (JJWT 0.12.6), JwtAuthFilter
│       ├── stats/               # Public /api/stats & health check
│       ├── storage/             # CloudinaryService & /api/upload
│       └── support/             # /api/support ticket endpoint
└── frontend/                    # React 19 + Vite + Tailwind CSS v4 SPA
    ├── vercel.json              # SPA fallback rewrite rules
    └── src/
        ├── api/client.js        # Centralized API client (VITE_API_BASE)
        ├── components/          # ThemeProvider, ThemeToggle, UI primitives
        ├── pages/               # Home, Student, Faculty/HOD, Admin, Support pages
        └── styles/main.css      # Animations, circular theme reveal & dark palette
```

---

## REST API Overview

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/`, `/api/stats` | Public | Health check & live portal counts |
| `POST` | `/api/auth/register` | Public | Register Student / Class Incharge / HOD |
| `POST` | `/api/auth/login` | Public | Password login → 8h JWT + user profile |
| `POST` | `/api/auth/send-otp` | Public | Verify credentials & send 6-digit login OTP |
| `POST` | `/api/auth/verify-otp` | Public | Verify login OTP → 8h JWT + user profile |
| `POST` | `/api/auth/forgot-password` | Public | Send 6-digit password reset OTP |
| `POST` | `/api/auth/reset-password` | Public | Reset password with valid unexpired OTP |
| `GET` | `/api/auth/me` | Auth | Fetch current authenticated user & verification status |
| `GET` | `/api/requests` | Auth | Role-filtered requests (own / section / branch) |
| `POST` | `/api/requests` | Auth | Submit new document request |
| `PATCH` | `/api/requests/{id}` | Verified CI/HOD | Approve/reject request (generates PDF + QR on HOD approval) |
| `GET` | `/api/requests/{id}/download` | Auth | Download certificate with guaranteed `.pdf` filename |
| `GET` | `/api/admin/overview` | Admin | Overall portal & verification KPIs |
| `GET` | `/api/admin/faculty` | Admin | Faculty & HOD list (pending queue first) |
| `PATCH` | `/api/admin/faculty/{id}/verify` | Admin | Approve, reject, or move faculty to pending + email alert |
| `GET` | `/api/admin/students` | Admin | Registered students directory |
| `GET` | `/api/admin/records` | Admin | Filtered branch-wise summary & application log |
| `GET` | `/api/admin/records/export` | Admin | Export filtered records (`?format=pdf\|xlsx\|csv`) |
| `POST` | `/api/upload` | Public | Upload support screenshot to Cloudinary |
| `POST` | `/api/support` | Public | Submit support ticket via Brevo email |

---

## Run Locally

### Prerequisites
- **Java 21+** & **Maven 3.9+**
- **Node.js 18+** & **npm**
- **PostgreSQL** database URL (e.g., Neon), **Cloudinary**, and **Brevo** credentials

### 1. Backend
```bash
cd backend
cp .env.example .env
# Edit .env with your DATABASE_URL, JWT_SECRET, CORS_ALLOWED_ORIGINS,
# BREVO_API_KEY, BREVO_SENDER_EMAIL, CLOUDINARY_*, and SUPPORT_EMAIL
set -a && source .env && set +a
mvn spring-boot:run
```
Runs at `http://localhost:4000`. Run unit tests with:
```bash
mvn clean test
```

### 2. Frontend
```bash
cd frontend
cp .env.example .env
# Set VITE_API_BASE=http://localhost:4000 for local backend
npm install
npm run dev
```
Runs at `http://localhost:5173`.

---

## Deployment

- **Frontend (Vercel):** Set Root Directory to `frontend`, Framework to `Vite`, Output Directory to `dist`, and environment variable `VITE_API_BASE` to your live backend URL.
- **Backend (Render):** Set Root Directory to `backend`, Runtime to **Docker** (uses [`backend/Dockerfile`](backend/Dockerfile)), and configure all environment variables from [`backend/.env.example`](backend/.env.example) including `CORS_ALLOWED_ORIGINS`.

> **Admin Access:** For security, the public registration form does not allow creating `ADMIN` accounts. To promote an account to Admin, register normally and run:
> ```sql
> UPDATE "User" SET role = 'ADMIN', "verificationStatus" = 'APPROVED' WHERE email = 'your-admin@example.com';
> ```

---

## Author

**Tushar Ingale**  
[GitHub](https://github.com/iyumtush) · [LinkedIn](https://www.linkedin.com/in/tushar-ingale/)
