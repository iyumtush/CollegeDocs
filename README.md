# CollegeDocs — Java Spring Boot + React

Full-stack academic document management system (K.D.K. College of Engineering, Nagpur) with **Student**, **Class Incharge**, **HOD**, and **Admin Faculty Verification** portals.

## Repository Structure
- **`backend/`**: Java 21 / Spring Boot 3.5.0 backend with **Spring Data JPA & Hibernate**, **Spring Security (JWT + BCrypt)**, **PostgreSQL (Neon)**, **OpenPDF + ZXing** (A4 certificate PDFs with QR verification), **Cloudinary SDK**, and **Brevo REST API**. Includes `Dockerfile` for Render deployment.
- **`frontend/`**: **React 19 + HTML + CSS (Tailwind v4) + Vite** UI with Student, Faculty/HOD, Admin, and Support dashboards. Includes `vercel.json` for Vercel SPA routing.

## Quick Start

### 1. Backend (`backend/`)
```bash
cd backend
cp .env.example .env
# Fill in DATABASE_URL, JWT_SECRET, BREVO_*, CLOUDINARY_*, SUPPORT_EMAIL
set -a && source .env && set +a
mvn spring-boot:run
```
Runs on `http://localhost:4000`.

### 2. Frontend (`frontend/`)
```bash
cd frontend
cp .env.example .env
# VITE_API_BASE=http://localhost:4000
npm install
npm run dev
```
Runs on `http://localhost:5173`.

## Deployment
- **Frontend (Vercel)**: Root Directory `frontend`, Framework `Vite`, Output Directory `dist`, env var `VITE_API_BASE`.
- **Backend (Render)**: Root Directory `backend`, Runtime **Docker** (auto-detects `Dockerfile`), env vars matching `backend/.env.example` + `CORS_ALLOWED_ORIGINS`.
