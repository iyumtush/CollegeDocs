# CollegeDocs (Java + Spring Boot + React) — Full Implementation Plan

## 1. Objective & Scope
Rebuild **CollegeDocs (`DOCCLG`)** with:
- **Frontend (`frontend/`)**: Identical UI/UX to `DOCCLG-frontend` (landing page, login/register/OTP/forgot-password flows, Student Dashboard, Faculty Dashboard for Class Incharge & HOD, Support page, custom CSS animations, and live status polling/notifications) built using **React, HTML, and CSS** (with Vite + React Router + Tailwind/CSS).
- **Backend (`backend/`)**: Full **Java 21+ / Spring Boot 3.4+** backend using **Spring Data JPA + Hibernate**, **Spring Security + JWT**, **PostgreSQL**, **OpenPDF + ZXing** (for A4 certificate PDFs + QR codes), **Cloudinary Java SDK** (for certificate PDFs and support screenshots), and **Brevo REST API** (for OTP, status updates, and support emails).

---

## 2. Complete Analysis of Existing Project (`DOCCLG`)

### 2.1 Database Models (`DOCCLG-backend/prisma/schema.prisma`)
1. **`User` (`users` table)**
   - `id` (`UUID`, PK)
   - `name` (`String`)
   - `email` (`String`, unique)
   - `passwordHash` (`String`, BCrypt)
   - `role` (`STUDENT | CLASS_INCHARGE | HOD | ADMIN`)
   - `branch` (`String`, nullable)
   - `section` (`String`, nullable)
   - `collegeId` (`String`, nullable)
   - `rollNumber` (`String`, nullable)
   - `course` (`String`, nullable)
   - `yearOfStudy` (`String`, nullable)
   - `employeeId` (`String`, nullable)
   - `otp` (`String`, nullable)
   - `otpExpiry` (`Timestamp`, nullable)
   - `createdAt` (`Timestamp`)

2. **`Request` (`requests` table)**
   - `id` (`UUID`, PK)
   - `studentId` (FK → `users.id`)
   - `type` (`String`: Bonafide, Attendance, Recommendation, Character, etc.)
   - `reason` (`String`)
   - `course`, `yearOfStudy`, `academicSession`, `semester` (`String`)
   - `attendancePercentage` (`Double`, nullable; required for Attendance certificate when Class Incharge approves)
   - `status` (`PENDING | CLASS_INCHARGE_APPROVED | HOD_APPROVED | REJECTED`)
   - `branch`, `section` (`String`, indexed on `branch`)
   - `classInchargeComment`, `hodComment`, `rejectionReason` (`String`, nullable)
   - `certificateId` (`String`, nullable; format `KDKCE-<YEAR>-<TIMESTAMP>`)
   - `certificateUrl` (`String`, nullable; Cloudinary secure URL)
   - `createdAt` (`Timestamp`)

### 2.2 API Contract Preserved for the Frontend
| Method & Path | Auth | Behavior |
| :--- | :--- | :--- |
| `GET /` | Public | Health check |
| `GET /api/stats` | Public | Returns `{ students, faculty, documents }` |
| `POST /api/auth/register` | Public | Registers user, hashes password, sends welcome email |
| `POST /api/auth/login` | Public | Verifies email + password + selected role, returns 8h JWT + `user` |
| `POST /api/auth/send-otp` | Public | Verifies credentials & role, stores 6-digit OTP (5m TTL), emails OTP via Brevo |
| `POST /api/auth/verify-otp` | Public | Validates OTP & expiry, clears OTP, returns JWT + `user` |
| `POST /api/auth/forgot-password` | Public | Generates reset OTP and emails via Brevo |
| `POST /api/auth/reset-password` | Public | Validates OTP and updates BCrypt `passwordHash` |
| `GET /api/auth/me` | Bearer JWT | Returns current authenticated `user` |
| `GET /api/requests` | Bearer JWT | Role-filtered requests (`STUDENT`: own; `CLASS_INCHARGE`: `branch` + `section`; `HOD`: `branch`) |
| `POST /api/requests` | Bearer JWT | Creates `PENDING` request, notifies Class Incharge(s) & Student |
| `PATCH /api/requests/{id}` | Bearer JWT | 2-level approval (`CLASS_INCHARGE` → `CLASS_INCHARGE_APPROVED`, `HOD` → `HOD_APPROVED`, or `REJECTED`); generates PDF+QR on `HOD_APPROVED`, uploads to Cloudinary, emails Student |
| `POST /api/upload` | Public | Multipart image upload to Cloudinary (`collegedocs/support`) |
| `POST /api/support` | Public | Sends support ticket email to `SUPPORT_EMAIL` via Brevo |

### 2.3 Improvements Over Existing Node Backend
- Replace hardcoded `https://docclg-backend.onrender.com` URLs in frontend pages with a single `VITE_API_BASE` config.
- Persist `classInchargeComment`, `hodComment`, and `rejectionReason` properly during `PATCH /api/requests/{id}` (currently returned in DTOs but not saved in the Node route).
- Enforce OTP expiry on `reset-password` as well as `verify-otp`.
- Add `@ControllerAdvice` global exception handling and `@Valid` Bean Validation DTOs.
- Keep `DOCCLG-backend/uploads/logo.png` and `signature_stamp.png` as classpath resources in Spring Boot (`src/main/resources/assets/`).

---

## 3. Target Architecture

### 3.1 Frontend (`collegedocs-java/frontend/`)
Built with **React + HTML + CSS (Vite + React Router + Tailwind CSS)** keeping the exact visual design, colors, animations (`globals.css`), and screens:
- `src/pages/HomePage.jsx` — Landing page, live stats, benefits animated SVGs, Student/Faculty/Admin login, OTP verification modal, registration form, forgot/reset password flow.
- `src/pages/StudentDashboardPage.jsx` — Create certificate request dialog, real-time 5s polling + toast notifications, 3-step animated approval stepper, certificate download.
- `src/pages/FacultyDashboardPage.jsx` — Class Incharge & HOD dashboards, branch/section filtering, attendance percentage input for Attendance certificates, approve/reject with comments, history tabs.
- `src/pages/SupportPage.jsx` — Support issue form + screenshot upload.
- `src/api/client.js` — Centralized `fetch` wrapper using `import.meta.env.VITE_API_BASE` and `sessionStorage` JWT injection.

### 3.2 Backend (`collegedocs-java/backend/`)
Spring Boot 3.4+ (Maven, Java 21 bytecode target compatible with local OpenJDK 26) with **Spring Data JPA & Hibernate**:
- **Option A — Microservices Architecture** (recommended if showcasing distributed systems):
  1. `discovery-server/` (Eureka, port `8761`)
  2. `api-gateway/` (Spring Cloud Gateway, port `4000`, CORS + JWT pre-filter)
  3. `auth-service/` (`UserEntity`, `UserRepository`, `JwtService`, `AuthController`)
  4. `request-service/` (`RequestEntity`, `RequestRepository`, `WorkflowService`, `StatsController`, OpenFeign/RestClient)
  5. `certificate-storage-service/` (`PdfGeneratorService` using OpenPDF + ZXing QR, `CloudinaryService`)
  6. `notification-service/` (`BrevoEmailService`, `SupportController`)
- **Option B — Modular Monolith** (single Spring Boot service on port `4000` with separated packages `auth`, `request`, `certificate`, `notification`, `support` — fastest to run and deploy).

---

## 4. Implementation Phases
1. **Phase 1 — Backend Foundation & JPA/Hibernate Layer**: Maven multi-module (or modular) setup, PostgreSQL + Hibernate config, `UserEntity` & `RequestEntity` with Flyway/JPA schema validation, DTOs matching frontend JSON keys.
2. **Phase 2 — Security, Auth & OTP**: Spring Security stateless filter chain, `jjwt`, BCrypt, `register`, `login`, `send-otp`, `verify-otp`, `forgot-password`, `reset-password`, `/me`.
3. **Phase 3 — Request Workflow, PDF/QR & Integrations**: `GET/POST/PATCH /api/requests`, `/api/stats`, OpenPDF + ZXing KDKCE A4 certificate layout, Cloudinary upload, Brevo HTML email templates, `/api/upload`, `/api/support`.
4. **Phase 4 — React + HTML + CSS Frontend**: Recreate `HomePage`, `StudentDashboard`, `FacultyDashboard`, `SupportPage`, custom CSS animations, and `api/client.js`.
5. **Phase 5 — End-to-End Verification**: Maven unit/integration tests (`mvn test`), live local run against PostgreSQL + React frontend, verify Student → Class Incharge → HOD → PDF download flow.
