# 🏭 ForgeFlow

### Forging Manufacturing & Batch Traceability Management System

ForgeFlow is a full-stack Manufacturing ERP and Batch Traceability platform built for forging and heavy engineering plants. It connects the entire shop-floor lifecycle—from supplier raw material inwarding and heat numbers through production, quality inspection gates, rejection tracking, dispatch, and customer root-cause traceability—in one role-protected web application.

---

## ✨ Key Features

- **Forward Batch Traceability** — Trace any batch end-to-end:
  `Supplier → Raw Material (Heat #) → Production Batch → Machine & Operator → Quality Inspection → Rejections → Dispatch → Customer`
- **Reverse Traceability (Root-Cause Analysis)** — Search by customer, dispatch number, heat number, or batch number to pinpoint the exact raw material lot and supplier behind a customer complaint. *(Manager roles & Admin)*
- **Automated Yield & Rejection Calculations** — Pre-save Mongoose hooks automatically compute `yieldPercentage` and `rejectionPercentage` from input, good, and rejected quantities (**standardized in `KG`**) and prevent output from exceeding input.
- **Quality Inspection Dispatch Gate** — Dispatches are blocked on both frontend and backend unless the batch status is `COMPLETED` and its latest quality inspection result is `PASS` or `CONDITIONAL_PASS` (`FAIL`, `HOLD`, and pending inspections cannot ship).
- **Transaction-Safe Concurrency Locks** — Creating/cancelling/deleting batches and recording dispatches or rejections execute inside MongoDB transactions with atomic batch locking (`concurrencyLock`) to prevent overshipping, over-rejecting, or stock drift.
- **Dynamic Batch QR Codes** — Generate and view/print unique QR codes per production batch for instant shop-floor lookup.
- **Global Search (`Ctrl / Cmd + K`)** — Debounced topbar search across batches, heat numbers, raw materials, products, suppliers, customers, machines, dispatches, and quick-jump pages (automatically filtered by user role).
- **Reports & Exports** — Live JSON summaries, filtered **Excel (`.xlsx`)** exports (`production`, `inventory`, `quality`), and **PDF Traceability Certificates** including batch, material, resource, quality inspection, and rejection sections.
- **Per-User Notifications & Preferences** — Automated `LOW_STOCK` (per-material `minStock`), `QUALITY_ALERT` (`FAIL`/`HOLD`), and `DISPATCH_ALERT` notifications with per-user preferences persisted in MongoDB.
- **Company Settings (Admin-Only)** — Stored centrally in MongoDB; editable and resettable only by `ADMIN`, read-only for all other roles.
- **Authentication & Recovery** — JWT authentication, public Sign Up (defaults to inactive `OPERATOR` pending Admin activation), Forgot Password & Reset Password flow (hashed 15-min SHA-256 tokens), and in-app password change.

---

## 🛡️ Role-Based Access Control (RBAC)

| Role | Access Summary |
| :--- | :--- |
| **ADMIN** | Full access across all modules, User Management, Company Settings, deletes |
| **PRODUCTION_MANAGER** | Production batches, products, customers, machines, rejections, dispatches, reports, traceability |
| **QUALITY_MANAGER** | Quality inspections, rejections, batches, dispatches, materials, suppliers, reports, traceability |
| **STORE_MANAGER** | Raw materials, inventory transactions, suppliers, dispatches, reports, traceability |
| **OPERATOR** | Dashboard, production, quality, rejections, forward traceability, products, machines, own profile/notifications/password *(blocked from customers, suppliers, reports, dispatches, transactions, raw materials, and reverse traceability)* |

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8 (route-level code splitting), Tailwind CSS v4, React Router v7, Axios, Recharts, Lucide Icons |
| **Backend** | Node.js, Express 5, MongoDB (replica set for transactions), Mongoose 9, JWT, `bcryptjs`, Helmet, CORS, `express-rate-limit` |
| **Exports & Utilities** | QRCode, ExcelJS, PDFKit |
| **CI / Quality** | GitHub Actions (`.github/workflows/ci.yml`), ESLint (`0` errors), 4 automated backend test suites (**77/77 passing**) |

---

## 📂 Project Structure

```text
ForgeFlow/
├── .github/workflows/
│   └── ci.yml                   # Automated client lint/build & server tests
├── client/                      # React + Vite frontend
│   ├── src/
│   │   ├── components/layout/   # PageHeader, Sidebar, Topbar (Global Search + Notifications)
│   │   ├── context/             # AuthContext (JWT session, login, register, profile)
│   │   ├── hooks/               # useNotifications (polling + per-user prefs)
│   │   ├── layouts/             # MainLayout
│   │   ├── pages/               # 19 lazy-loaded pages:
│   │   │                        #   Auth: Login, Register, ForgotPassword, ResetPassword
│   │   │                        #   Core: Dashboard, Production, Quality, Rejections, Dispatch
│   │   │                        #   Inventory: Inventory, Transactions
│   │   │                        #   Analysis: Traceability, Reports
│   │   │                        #   Master: Products, Suppliers, Customers, Machines
│   │   │                        #   Admin/User: Users, Settings
│   │   ├── routes/              # AppRoutes (Protected, Public, RoleRoute)
│   │   ├── services/            # Axios instance with JWT & 401 interceptors
│   │   ├── utils/               # settingsStorage (local cache helpers)
│   │   └── index.css            # ForgeFlow design tokens & utility styles
│   ├── .env.example
│   ├── vercel.json              # SPA rewrite config for Vercel
│   └── vite.config.js           # Vendor chunk splitting config
├── server/                      # Express + MongoDB backend
│   ├── src/
│   │   ├── config/              # MongoDB connection
│   │   ├── controllers/         # Business logic for all 18 route modules
│   │   ├── middleware/          # JWT auth, RBAC authorizeRoles, error handler
│   │   ├── models/              # 13 Mongoose models (incl. CompanySettings)
│   │   ├── routes/              # 18 RESTful API route modules
│   │   ├── scripts/seed.js      # Idempotent demo seed script
│   │   ├── utils/notify.js      # Role-based & low-stock notification helpers
│   │   ├── app.js               # Express app (helmet, CORS, trust proxy, rate limiting)
│   │   └── server.js            # Startup env check & graceful SIGTERM/SIGINT shutdown
│   ├── test/                    # 4 test suites: auth, models, api, blueprint (77 tests)
│   └── .env.example
├── .gitignore                   # Root ignore rules for client & server
└── README.md
```

---

## ⚡ Local Setup

### Prerequisites
- **Node.js** v18+ (CI runs Node 20)
- **MongoDB** replica set (local `rs0` or MongoDB Atlas — required for transactions)

### 1. Clone & Install

```bash
git clone https://github.com/Divyang-ce/ForgeFlow.git
cd ForgeFlow

cd server && npm install
cd ../client && npm install
```

### 2. Configure Environment Variables

**Backend (`server/.env`)** — copy from `server/.env.example`:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/forgeflow?replicaSet=rs0&directConnection=true
JWT_SECRET=your_secure_random_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

**Frontend (`client/.env`)** — copy from `client/.env.example`:
```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Seed Demo Data *(Optional, safe to re-run)*

```bash
npm run seed --prefix server
```

Creates sample suppliers, customers, products, machines, raw materials (including a low-stock heat lot), production batches, quality inspections (`PASS` and `FAIL` to demonstrate the dispatch gate), rejections, a delivered dispatch, company settings, and one demo account per role (default password: `ForgeFlow@2026`, override with `SEED_PASSWORD`).

| Role | Demo Email |
| :--- | :--- |
| Admin | `admin@forgeflow.local` |
| Production Manager | `production@forgeflow.local` |
| Quality Manager | `quality@forgeflow.local` |
| Store Manager | `store@forgeflow.local` |
| Operator | `operator@forgeflow.local` |

### 4. Run Development Servers

```bash
# Terminal 1 — Backend (http://localhost:5000)
npm run dev --prefix server

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev --prefix client
```

---

## 🔌 API Overview

| Prefix | Purpose |
| :--- | :--- |
| `/api/health` | Server health check |
| `/api/auth` | Register, login, forgot/reset password, profile, change password, notification preferences |
| `/api/users` | Admin user management (create, activate/deactivate, roles, delete) |
| `/api/settings` | Company information (`GET` all authenticated, `PUT`/`POST /reset` Admin only) |
| `/api/search` | Role-filtered global search across ERP modules |
| `/api/dashboard` | Live KPIs (per-material `minStock`, `CONDITIONAL_PASS`) & chart datasets |
| `/api/suppliers`, `/api/customers`, `/api/products`, `/api/machines` | Master data CRUD |
| `/api/raw-materials`, `/api/inventory-transactions` | Raw material inwarding, heat numbers & stock ledger |
| `/api/production-batches` *(alias `/api/batches`)* | Batch lifecycle, yield/rejection auto-calc, QR code, cancel, delete |
| `/api/quality-inspections`, `/api/rejections` | Quality inspection gates & scrap/rework/hold logs |
| `/api/dispatches` | QC-gated, transaction-safe customer dispatches |
| `/api/traceability` | Forward (`/batch/:batchNumber`), reverse (`/reverse`), and heat (`/heat/:heatNumber`) genealogy |
| `/api/reports` | JSON reports, filtered Excel exports, and PDF Traceability Certificates |
| `/api/notifications` | Per-user alert feed, mark read, mark all read, delete |

---

## 🧪 Checks & Testing

```bash
# Client ESLint
npm run lint --prefix client

# Client Production Build (code-split)
npm run build --prefix client

# Server Test Suite (77 tests across 4 suites)
npm test --prefix server
```

Latest verification results:
- **Client ESLint**: `0` errors, `0` warnings
- **Client Build**: Clean code-split production bundle, `0` chunk warnings
- **Server Tests**: `77 / 77` passed (`auth` 19, `models` 15, `api` 33, `blueprint` 10)

---

## 🚀 Deployment Guide

### Backend (Render / Railway / Docker)
- **Root Directory**: `server`
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Environment Variables**:
  - `NODE_ENV=production`
  - `MONGO_URI=<MongoDB Atlas connection string>`
  - `JWT_SECRET=<strong random secret>`
  - `JWT_EXPIRES_IN=7d`
  - `CLIENT_URL=https://<your-vercel-domain>` *(comma-separated for multiple origins; trailing slashes are normalized)*
- Verify `GET https://<your-backend-url>/api/health` returns `{"success":true,"status":"OK"}`.
- **Note on Forgot Password emails**: In development, the reset link is logged to the console and returned as `devResetPath`. In production, `devResetPath` is suppressed for security; configure an SMTP/email provider (e.g., Nodemailer or Resend) in `server/src/controllers/auth.controller.js` for self-service email delivery, or have an Admin reset passwords via **Users Management**.

### Frontend (Vercel)
- **Root Directory**: `client`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variable**: `VITE_API_URL=https://<your-backend-url>/api` *(redeploy after setting)*
- Client-side route refreshes are handled by `client/vercel.json`.

---

## 🔒 Security Highlights
- Password hashing with `bcryptjs` (8-character minimum across register, reset, change, and admin creation)
- SHA-256 hashed password reset tokens with 15-minute expiry and generic responses to prevent email enumeration
- Public registrations default to inactive `OPERATOR` pending Admin activation
- Least-privilege RBAC enforced on both backend routes and frontend navigation/guards
- `helmet()` security headers, `trust proxy` support, `1mb` request body limit, rate limiting on all auth endpoints, regex escaping on search queries, and strict `.env` exclusion via `.gitignore`

---

## 📜 License
Released under the ISC License.
