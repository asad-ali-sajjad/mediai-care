# 🩺 MediAI Care — Enterprise Multi-Clinic & Telemedicine Platform

> **Status:** Phase 1 Complete — Dynamic Slot Calculation Engine, Appointment Service, Zod Guard Rails, & Dashboard UI Live

[![Next.js 15](https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-4169E1?style=flat-square&logo=postgresql)](https://supabase.com)
[![Prisma 6](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

MediAI Care is a multi-clinic appointment and decision-support healthcare platform designed for local medical centers. It transitions traditional clinic workflows (phone bookings, walk-in queues, doctor scheduling) into a scalable SaaS model, with seamless integration points for explainable skin-lesion AI screening and RAG health assistance.

---

## 🌟 Overview & System Vision

* **Multi-Tenancy from Day One:** Every clinic operates in complete data isolation via strict database-level tenant triggers and scoping rules (`clinicId`).
* **Global Patient Portals:** Patients maintain one global identity account across clinics, while individual clinic records and visits remain strictly isolated.
* **Fail-Safe Integrity:** Double-booking prevention, phone standardizations, append-only audit logging, and row-level security (RLS) are enforced directly inside PostgreSQL.
* **Explainable AI Ready:** Prepared for low-latency FastAPI sidecars running PyTorch lesion screening and vector-based RAG assistants.

---

## 🏗️ Architecture & Technology Stack

```
                       ┌──────────────────────────┐
  Browser Clients ───► │  Next.js 15 (App Router) │
  (Patients/Staff)     │  TypeScript + Tailwind   │
                       └───┬──────────┬───────────┘
                           │          │
             ┌─────────────▼┐      ┌──▼────────────────┐
             │ PostgreSQL   │      │ Auth.js (v5 Beta) │
             │ (Supabase)   │      │ JWT + Bcryptjs    │
             └──────────────┘      └───────────────────┘
```

| Component | Choice | Purpose |
|---|---|---|
| **Framework** | Next.js 15 (App Router) | Full-stack React server components & server actions |
| **Language** | TypeScript (Strict Mode) | End-to-end type safety and compile-time verification |
| **Database** | PostgreSQL on Supabase | Relational engine with `pgvector` and trigram search support |
| **ORM** | Prisma 6 | Type-safe query building and baseline migration management |
| **Authentication** | Auth.js (NextAuth v5) | Stateless JWT sessions with Role-Based Access Control (RBAC) |
| **Data Validation** | Zod | Unified schema validation across frontend and backend boundaries |

---

## 🛡️ Completed Phase Milestones & System Architecture

### 1. Phase 0: Database & Authentication Baseline
* **Double-Booking Shield:** Partial unique index (`uniq_active_slot`) blocks overlapping appointments for active bookings at the database engine level.
* **Tenant Isolation Wall:** A PostgreSQL trigger (`appt_tenant_guard`) automatically rejects any appointment linking a doctor or patient outside their designated clinic.
* **Immutable Audit Trail:** Trigger-enforced append-only `AuditLog` table prevents `UPDATE` or `DELETE` operations on security records.
* **Strict Format Enforcement:** Built-in `CHECK` constraints validate E.164 phone formats (`+923001234567`), lowercase emails, non-negative fees, and valid operating hours.
* **Row-Level Security (RLS):** Enabled across all public database tables to block unauthorized REST API access via public Supabase keys.
* **Robust Auth & RBAC:** Phone/email login with rate limiting, timing attack guards, lockouts, and middleware protection for protected routes.

### 2. Phase 1: Booking Core Engine & Dashboard Workspaces
* **Dynamic Slot Calculation (`src/lib/slots.ts`):** On-the-fly calculation of open times by evaluating timezone schedules, approved leaves, active bookings, and clinic minimum lead-time cutoffs.
* **Zod Input Schema Guard (`src/lib/validators/booking.ts`):** Enforces static type safety for booking requests and cancellations before hitting PostgreSQL or Vercel build functions.
* **Appointment Service Layer (`src/server/services/appointments.ts`):** Handles patient clinic-scoping provisioning, appointment state changes, and database double-booking error translation.
* **Interactive Doctor Directory (`src/app/doctors`):** Specialist search interface with client-side slot selector and instant booking confirmation.
* **Role-Tailored Dashboards (`src/app/dashboard`):** Real-time booking view with cancellation controls for patients and daily appointment queues for doctors.

---

## 📁 Repository Directory Structure

```text
mediai-care/
├── prisma/
│   ├── migrations/
│   │   ├── 0_init/              # Baseline PostgreSQL table definitions
│   │   └── 1_db_guards/         # SQL triggers, indexes, and CHECK constraints
│   ├── schema.prisma            # Master database datamodel (25 entities)
│   └── seed.ts                  # Deterministic demo dataset generator
├── scripts/
│   ├── generate-tree.js         # Repository structure visualizer script
│   └── verify-db.ts             # Database guard automated verification runner
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/  # Auth.js API catch-all endpoint
│   │   │   └── health/              # System ping & DB connectivity monitor
│   │   ├── dashboard/           # Role-based workspace (Patient & Doctor views)
│   │   ├── doctors/             # Public doctor search & interactive booking UI
│   │   ├── forbidden/           # 403 Security exception view
│   │   └── login/               # Interactive authentication interface
│   ├── lib/
│   │   ├── db.ts                # PrismaClient singleton instance
│   │   ├── phone.ts             # E.164 International phone normalizer
│   │   ├── rbac.ts              # Route permission mapping
│   │   ├── session.ts           # Server action permission validator
│   │   ├── slots.ts             # Dynamic time slot calculation engine
│   │   └── validators/
│   │       └── booking.ts       # Zod schema validation rules
│   ├── server/
│   │   └── services/
│   │       └── appointments.ts  # Core appointment business logic service
│   ├── auth.config.ts           # Edge-compatible authentication rules
│   ├── auth.ts                  # Node.js server authentication engine
│   └── middleware.ts            # Route protection guardian
├── docker-compose.yml           # Optional local PostgreSQL container config
└── README.md                    # System architecture documentation
```

---

## 🚦 Getting Started & Local Setup

### Prerequisites
* **Node.js:** v20 or higher
* **Package Manager:** `npm` v10+
* **Database:** Managed Supabase PostgreSQL project or local Docker instance

### 1. Installation
Clone the repository and install dependencies:
```bash
git clone https://github.com/asad-ali-sajjad/mediai-care.git
cd mediai-care
npm install
```

### 2. Environment Configuration
Create a `.env` file in the root directory:
```env
DATABASE_URL="postgresql://user:password@host:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://user:password@host:5432/postgres"
BETTER_AUTH_SECRET="your-32-byte-base64-secret"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
ALLOW_SEED="yes"
```

### 3. Deploy Migrations & Seed Data
Apply custom SQL guards and generate test data:
```bash
# Deploy migrations
npx prisma migrate deploy

# Seed multi-clinic test environment
npx tsx prisma/seed.ts

# Run security verification suite
npx tsx scripts/verify-db.ts
```

### 4. Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000/api/health` to verify system health.

---

## 🔐 Role-Based Access Control (RBAC) Matrix

| Action / Route | `SUPER_ADMIN` | `CLINIC_ADMIN` | `RECEPTIONIST` | `DOCTOR` | `PATIENT` |
|---|:---:|:---:|:---:|:---:|:---:|
| **Platform Management (`/super`)** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Clinic Staff & Settings (`/admin`)** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Reception & Queue (`/reception`)** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Clinical Workspace (`/doctor`)** | ❌ | ❌ | ❌ | ✅ | ❌ |
| **Patient Portal (`/patient`)** | ❌ | ❌ | ❌ | ❌ | ✅ |
| **Shared Dashboard (`/dashboard`)** | ✅ | ✅ | ✅ | ✅ | ✅ |

---

## 🗺️ Roadmap: Next Steps

* [x] **Phase 0: Foundation & Security Baseline** — Schema, DB guards, Auth.js, Seed pipeline.
* [x] **Phase 1: Booking Core & Slot Engine** — Dynamic slot calculation (`getSlots`), Zod schemas, transaction service, doctor booking UI & dashboards.
* [ ] **Phase 2: Walk-in Queue & Reception Tools** — Atomic token generator (`QueueCounter`), walk-in check-in flow, real-time public queue TV screen.
* [ ] **Phase 3: Notifications Outbox** — Idempotent reminder pipeline, email delivery worker, WhatsApp Cloud API gateway integration.
* [ ] **Phase 4: Clinical Workspace & Medical Vault** — Doctor visit notes, prescription storage via private buckets, signed expiring download URLs.
* [ ] **Phase 5: Skin-Lesion AI Module** — FastAPI service, ONNX model integration, Grad-CAM overlays, abstention gates, doctor review queues.