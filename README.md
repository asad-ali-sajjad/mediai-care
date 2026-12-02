# 🩺 MediAI Care — Enterprise Multi-Clinic & Telemedicine Platform

> **Status:** Phases 0–8 Complete & Live on Vercel — Booking Core, Walk-In Queue, Notifications Outbox, Clinical Vault, Explainable Skin-Lesion AI, Clinic Admin Portal, pgvector RAG Assistant, Free-Tier Cron Automation, & Super-Admin Portal Deployed  
> **Live App:** [mediai-care-gamma.vercel.app](https://mediai-care-gamma.vercel.app/)

[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?style=flat-square&logo=postgresql)](https://supabase.com)
[![Prisma 6](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

MediAI Care is a multi-clinic appointment, queue management, billing, and clinical decision-support SaaS platform designed for modern medical centers. It unifies online patient bookings, atomic walk-in reception queues, instant + scheduled WhatsApp/Email reminders, private signed-URL medical vaults, clinic administration, explainable skin-lesion AI triage, a `pgvector`-powered clinical protocol assistant, and multi-clinic SaaS onboarding.

---

## 🌟 Overview & System Vision

* **Multi-Tenancy from Day One:** Every clinic operates in strict data isolation via PostgreSQL tenant triggers and application-level `clinicId` scoping.
* **Global Patient Portals:** Patients maintain a single global identity across partner clinics while keeping clinic-specific medical records, visits, and documents isolated.
* **Database-Hardened Integrity:** Double-booking prevention, E.164 phone standardization, append-only audit logs, and Row-Level Security (RLS) are enforced inside PostgreSQL.
* **Human-in-the-Loop Clinical AI:** Skin-lesion screening and protocol RAG Q&A enforce quality gates, abstention thresholds, source citations, and mandatory clinician oversight.

---

## 🏗️ Architecture & Technology Stack

```text
                       ┌──────────────────────────┐
  Browser Clients ───► │  Next.js 15 (App Router) │ ───► Resend / WhatsApp Cloud API
  (Patients/Staff)     │  TypeScript + Tailwind   │ ───► Supabase Private Vault
                       └───┬──────────┬───────────┘ ───► Vercel Cron (Daily Sweep)
                           │          │
             ┌─────────────▼┐      ┌──▼────────────────┐
             │ PostgreSQL   │      │ FastAPI AI Sidecar│
             │ + pgvector   │      │ ONNX + Grad-CAM   │
             └──────────────┘      └───────────────────┘
```

| Component | Technology | Purpose |
|---|---|---|
| **Framework** | Next.js 15 (App Router) | Server Components, Server Actions, and dynamic route handlers |
| **Language** | TypeScript (Strict Mode) | End-to-end compile-time type safety across UI, services, and DB |
| **Database** | PostgreSQL (Supabase) | Multi-tenant relational storage with `pgvector` and `pg_trgm` |
| **ORM** | Prisma 6 | Schema management, migrations, and type-safe transactions |
| **Authentication** | Auth.js (NextAuth v5) | Stateless JWT sessions with Edge middleware RBAC protection |
| **Validation** | Zod v4 | Runtime payload validation and automatic E.164 phone normalization |
| **Storage & Alerts** | Supabase Storage + Outbox | Private signed-URL vault, instant dispatch, & daily Vercel Cron sweep |

---

## 🛡️ Completed Phase Milestones (Phases 0–8)

### 1. Phase 0: Foundation, Database Guards & RBAC Security
* **Double-Booking Shield:** Partial unique index (`uniq_active_slot`) blocks overlapping active bookings directly inside PostgreSQL.
* **Tenant Isolation Wall:** Trigger `appt_tenant_guard` rejects cross-clinic doctor/patient appointment mismatches.
* **Immutable Audit Trail:** Append-only `AuditLog` table blocks `UPDATE` and `DELETE` operations on clinical and security events.
* **Hardened Auth:** Email/phone dual login, brute-force account lockouts, timing-attack protection, and Edge middleware route guards.

### 2. Phase 1: Booking Core Engine & Role Dashboards
* **Dynamic Slot Engine (`src/lib/slots.ts`):** Calculates open appointment slots across clinic timezones, doctor schedules, approved leaves, and minimum booking lead times.
* **Appointment Transactions (`src/server/services/appointments.ts`):** Auto-provisions clinic-scoped patient profiles and translates database conflict errors cleanly.
* **Patient & Doctor Views (`/doctors`, `/dashboard`):** Interactive specialist slot picker, appointment cancellation workflow, and daily doctor schedules.

### 3. Phase 2: Walk-In Queue & Reception Desk
* **Atomic Token Generator (`src/server/services/queue.ts`):** Uses transactional `QueueCounter` upserts to issue sequential daily tokens per doctor without race conditions.
* **Reception Workspace (`/reception`):** Front-desk walk-in registration and live status transitions (`BOOKED` → `CHECKED_IN` → `IN_PROGRESS` → `COMPLETED` / `NO_SHOW`).
* **Public Waiting-Room Display (`/queue/[doctorId]`):** Auto-refreshing dark-mode TV screen with privacy-masked patient names (`"Hamza A."`).

### 4. Phase 3: Transactional Notifications Outbox
* **Multi-Channel Gateways (`src/lib/notifications/providers.ts`):** Adapters for Resend Email and Meta WhatsApp Cloud API with automatic sandbox fallback.
* **Idempotent Outbox (`src/server/services/notifications.ts`):** Queues booking, cancellation, walk-in token, and room-call alerts using unique `dedupeKey` constraints and exponential backoff retries.
* **Cron Worker (`/api/cron/notifications`):** Bearer-token protected endpoint that drains queued notifications in batches.

### 5. Phase 4: Clinical Workspace & Private File Vault
* **Private Object Storage (`src/lib/storage.ts`):** Computes SHA-256 checksums, uploads medical files to private buckets, and serves 5-minute expiring signed URLs via `/api/documents/[documentId]`.
* **Doctor Consultation Room (`/doctor/consult/[appointmentId]`):** Records patient vitals, clinical notes, structured prescriptions, follow-up reminders, and prior visit history.

### 6. Phase 5: Explainable Skin-Lesion AI Screening
* **Calibrated Inference & Abstention (`src/lib/ai/skin-client.ts`):** Evaluates image quality gates, class probabilities, and Shannon entropy thresholds before assigning triage risk bands (`LOW_CONCERN`, `REVIEW_RECOMMENDED`, `URGENT_REVIEW`).
* **Consent & Clinician Sign-Off (`/doctor/skin-ai`):** Logs explicit `ConsentRecord` entries and requires licensed doctors to sign off (`AGREE`, `OVERRIDE`, `IN_PERSON_EXAM`, `NEED_NEW_IMAGE`, `UNCERTAIN`).

### 7. Phase 6: Clinic Admin Settings, Schedules & Billing (`/admin`)
* **Doctor Shift & Leave Manager (`src/server/services/admin.ts`):** Configures weekly clinic shifts (`DoctorSchedule`), blocks leave date ranges (`DoctorLeave`), and updates consultation fees and slot durations.
* **Fee & Refund Ledger (`Payment`):** Tracks gross collections, refunds, and net clinic revenue across Cash, Card, and Online channels.
* **Clinic Booking Policies:** Manages cancellation windows, advance booking days, minimum lead times, and `SUPER_ADMIN` multi-clinic switching.

### 8. Phase 7: RAG Clinical Knowledge Assistant (`/doctor/knowledge`)
* **Overlapping Chunker & Vector Indexing (`src/lib/rag/chunker.ts`, `src/server/services/knowledge.ts`):** Splits vetted clinical guidelines into overlapping segments and stores L2-normalized `vector(1024)` embeddings in PostgreSQL `pgvector`.
* **Grounded Retrieval & Abstention (`src/app/doctor/knowledge`):** Ranks relevant protocol sections using cosine similarity (`<=>`), attaches verifiable chunk citations to every reply, and abstains automatically when no approved document matches.

### 9. Phase 8: Free-Tier Cron Automation & Platform Super-Admin (`/super`)
* **Hybrid Outbox Dispatch (`vercel.json`, `src/server/services/notifications.ts`):** Flushes booking and walk-in notifications immediately on user actions while running a Vercel Free-Tier daily cron sweep (`0 8 * * *` UTC) for 24-hour reminders and retry backoffs.
* **Multi-Clinic SaaS Control Plane (`/super`, `src/server/services/super.ts`):** Enables `SUPER_ADMIN` accounts to onboard new partner clinics with initial `CLINIC_ADMIN` credentials, suspend/activate tenants, and trigger manual outbox sweeps.

---

## 📁 Repository Directory Structure

```text
mediai-care/
├── ai-service/                  # Python FastAPI ML & RAG sidecar service
├── prisma/
│   ├── migrations/
│   │   ├── 0_init/              # Baseline PostgreSQL tables & extensions
│   │   └── 1_db_guards/         # Custom SQL triggers, indexes, & CHECK constraints
│   ├── schema.prisma            # Master multi-tenant data model
│   └── seed.ts                  # Deterministic demo dataset generator
├── scripts/
│   ├── generate-tree.js         # Auto-generates STRUCTURE.md
│   └── verify-db.ts             # Automated PostgreSQL security guard test suite
├── src/
│   ├── app/
│   │   ├── admin/               # Clinic Admin settings, doctor schedules & billing ledger
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/         # Auth.js authentication handlers
│   │   │   ├── cron/notifications/         # Secret-protected outbox worker
│   │   │   ├── documents/[documentId]/     # Authorized signed-URL file proxy
│   │   │   └── health/                     # System & DB connectivity check
│   │   ├── dashboard/           # Role-tailored Patient, Doctor, & Staff portals
│   │   ├── doctor/
│   │   │   ├── consult/[appointmentId]/    # Vitals, SOAP notes, Rx, & vault upload
│   │   │   ├── knowledge/                  # pgvector RAG protocol ingestion & cited Q&A
│   │   │   └── skin-ai/                    # Explainable skin-lesion triage & review
│   │   ├── doctors/             # Public specialist directory & slot booking UI
│   │   ├── forbidden/           # 403 Unauthorized access page
│   │   ├── login/               # Email/phone sign-in interface
│   │   ├── queue/[doctorId]/    # Live auto-refreshing waiting room TV display
│   │   ├── reception/           # Front-desk walk-in registration & queue board
│   │   └── super/               # Platform Super-Admin onboarding & tenant control plane
│   ├── components/landing/      # Public landing page & interactive previews
│   ├── lib/
│   │   ├── ai/skin-client.ts    # FastAPI bridge & calibrated sandbox inference
│   │   ├── notifications/       # Email & WhatsApp delivery providers
│   │   ├── rag/chunker.ts       # Overlapping clinical text chunker & 1024-dim embeddings
│   │   ├── validators/          # Zod v4 schemas (booking, queue, clinical, skin-ai, admin, knowledge, super)
│   │   ├── db.ts                # PrismaClient singleton
│   │   ├── phone.ts             # E.164 international phone normalizer
│   │   ├── rbac.ts              # Role-based route permissions
│   │   ├── session.ts           # Server-side actor & role enforcement
│   │   ├── slots.ts             # Timezone-aware appointment slot engine
│   │   └── storage.ts           # SHA-256 hashing & Supabase signed-URL client
│   ├── server/services/         # Core domain services (appointments, queue, notifications, clinical, skin-ai, admin, knowledge, super)
│   ├── auth.config.ts           # Edge-compatible auth configuration
│   ├── auth.ts                  # Node.js Auth.js engine
│   └── middleware.ts            # Edge route protection guardian
├── vercel.json                  # Daily Vercel Cron trigger for notification reminders
└── README.md
```

---

## 🚦 Getting Started & Local Setup

### 1. Installation
```bash
git clone [https://github.com/asad-ali-sajjad/mediai-care.git](https://github.com/asad-ali-sajjad/mediai-care.git)
cd mediai-care
npm install
```

### 2. Environment Configuration
Create a `.env` file in the project root (and mirror production secrets in Vercel):

```env
# Core Database & Auth (Required)
DATABASE_URL="postgresql://user:password@host:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://user:password@host:5432/postgres"
AUTH_SECRET="your-32-byte-base64-secret"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
ALLOW_SEED="yes"

# Cron Worker Security (Required in Production)
CRON_SECRET="your-random-cron-bearer-secret"

# Optional Live Integrations (Runs in safe Sandbox Mode when omitted)
RESEND_API_KEY=""
EMAIL_FROM="MediAI Care <onboarding@resend.dev>"
WHATSAPP_TOKEN=""
WHATSAPP_PHONE_ID=""
SUPABASE_URL=""
SUPABASE_SERVICE_ROLE_KEY=""
SUPABASE_STORAGE_BUCKET="clinical-vault"
AI_SERVICE_URL=""
AI_SERVICE_SECRET=""
```

### 3. Database Migration, Seeding & Verification
```bash
npx prisma migrate deploy
npx tsx prisma/seed.ts
npx tsx scripts/verify-db.ts
```

### 4. Local Development & Production Build Check
```bash
npm run dev
npm run build
```

---

## 🔐 Role-Based Access Control (RBAC) Matrix

| Route / Workspace | `SUPER_ADMIN` | `CLINIC_ADMIN` | `RECEPTIONIST` | `DOCTOR` | `PATIENT` |
|---|:---:|:---:|:---:|:---:|:---:|
| **Platform Management (`/super`)** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Clinic Admin, Schedules & Billing (`/admin`)** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Reception & Walk-In Queue (`/reception`)** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Clinical Consult & Skin AI (`/doctor/consult`, `/doctor/skin-ai`)** | ❌ | ✅ *(AI Triage)* | ❌ | ✅ | ❌ |
| **Clinical Knowledge RAG (`/doctor/knowledge`)** | ✅ | ✅ | ❌ | ✅ | ❌ |
| **Patient Bookings & Vault (`/dashboard`, `/doctors`)** | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Waiting-Room TV Display (`/queue/[doctorId]`)** | 🌐 Public | 🌐 Public | 🌐 Public | 🌐 Public | 🌐 Public |

---

## 🗺️ Roadmap

* [x] **Phase 0: Foundation & Security Baseline** — Multi-tenant schema, SQL triggers, RLS, Auth.js v5 RBAC, & seed suite.
* [x] **Phase 1: Booking Core & Slot Engine** — Timezone-aware slot generator, appointment transactions, & role dashboards.
* [x] **Phase 2: Walk-In Queue & Reception Tools** — Atomic `QueueCounter` tokens, reception board, & live TV queue screens.
* [x] **Phase 3: Notifications Outbox** — Idempotent WhatsApp/Email outbox, exponential backoff retries, & cron worker.
* [x] **Phase 4: Clinical Workspace & Private File Vault** — Vitals, SOAP notes, prescriptions, & 5-minute signed-URL storage.
* [x] **Phase 5: Explainable Skin-Lesion AI Screening** — Quality gates, Shannon entropy abstention, consent logs, & clinician sign-off.
* [x] **Phase 6: Clinic Admin Settings, Schedules & Billing (`/admin`)** — Doctor weekly shift editor, leave manager, fee payment ledger, & clinic settings.
* [x] **Phase 7: RAG Clinical Knowledge Assistant (`/doctor/knowledge`)** — Approved medical document ingestion (`pgvector`) & grounded clinical Q&A chat.
* [x] **Phase 8: Free-Tier Cron Automation & Super-Admin Portal (`/super`)** — Daily Vercel Cron sweep, instant outbox flush, & multi-clinic onboarding.