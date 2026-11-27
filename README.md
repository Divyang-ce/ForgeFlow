# 🏭 ForgeTrack (ForgeFlow)
### Forging Manufacturing & Batch Traceability Management System

ForgeTrack is an enterprise-grade web-based manufacturing execution and batch traceability system designed specifically for forging and heavy engineering manufacturing plants. It centralizes real-time shop floor operations, material heat genealogy, quality inspection gates, and customer dispatch tracking into a single unified platform.

---

## 🚀 Key Highlights & Killer Features

- **⭐ Complete Batch Traceability (Forward Genealogy)**:
  Track the complete life cycle of any batch in real time:
  $$\text{Supplier} \longrightarrow \text{Raw Material (Heat \#)} \longrightarrow \text{Production Batch} \longrightarrow \text{Machine \& Operator} \longrightarrow \text{Quality Inspection} \longrightarrow \text{Customer Dispatch}$$

- **⭐ Reverse Traceability (Root Cause Investigation)**:
  When a customer reports an issue, pinpoint the exact production batch, machine parameters, operator, and raw material supplier heat number in seconds.

- **📊 Automated Manufacturing Yield & Rejection Calculations**:
  - Automatically calculates $\text{Yield \%} = (\text{Good Output} / \text{Input}) \times 100$
  - Automatically calculates $\text{Rejection \%} = (\text{Rejected Quantity} / \text{Input}) \times 100$
  - Automatic segregation of rejection actions into **Rework**, **Scrap**, or **Hold**.

- **📱 Dynamic Batch QR Code Engine**:
  Generates high-resolution QR codes for each batch for instant mobile scanning and shop-floor verification.

- **📄 Reports & Certificates Engine**:
  - Export real-time Production, Inventory, and Quality reports into formatted **Excel (`.xlsx`)** spreadsheets.
  - Generate official, tamper-evident **PDF Traceability Certificates** with full genealogy and quality sign-offs.

- **🛡️ 4-Tier Role-Based Access Control (RBAC)**:
  - 👑 **Admin**: Full system management, user administration, master data.
  - 🏭 **Production Manager**: Batch creation, machine allocation, shift execution.
  - 🔬 **Quality Manager**: Parameterized inspection checklists (Dimensions, Hardness, Visual), approval/hold/rejection gates.
  - 📦 **Store Manager**: Raw material inwarding, heat number tracking, stock issuance and adjustment audit logs.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router v7, Axios, Lucide Icons, Recharts |
| **Backend** | Node.js, Express.js, MongoDB, Mongoose, JWT (JSON Web Tokens), Bcrypt.js |
| **Utilities** | QRCode, ExcelJS (streaming Excel exports), PDFKit (certificate generation) |
| **Testing** | Custom end-to-end integration and unit testing suite (100% passing across 4 suites) |

---

## 📂 Project Structure

```text
ForgeFlow/
├── client/                      # React + Vite Frontend
│   ├── src/
│   │   ├── api/                 # Axios client with JWT interceptor
│   │   ├── components/          # Reusable UI components & Layouts (Sidebar, Topbar)
│   │   ├── context/             # AuthContext (Role & session management)
│   │   ├── hooks/               # Custom hooks (e.g. useNotifications)
│   │   ├── pages/               # 16 Specialized Manufacturing Pages
│   │   │   ├── Dashboard.jsx
│   │   │   ├── RawMaterials.jsx
│   │   │   ├── Inventory.jsx
│   │   │   ├── Transactions.jsx
│   │   │   ├── Production.jsx
│   │   │   ├── Quality.jsx
│   │   │   ├── Rejections.jsx
│   │   │   ├── Dispatch.jsx
│   │   │   ├── Traceability.jsx
│   │   │   ├── Reports.jsx
│   │   │   ├── Products.jsx
│   │   │   ├── Machines.jsx
│   │   │   ├── Suppliers.jsx
│   │   │   ├── Customers.jsx
│   │   │   ├── Users.jsx
│   │   │   └── Profile.jsx
│   │   └── index.css            # ForgeFlow Industrial Design System
│   └── package.json
│
├── server/                      # Node.js + Express Backend
│   ├── src/
│   │   ├── config/              # Database connection & environment setup
│   │   ├── controllers/         # Business logic for all 12 modules
│   │   ├── middlewares/         # JWT Auth, RBAC permissions, error handlers
│   │   ├── models/              # 12 Mongoose Models with automated hooks & indexes
│   │   ├── routes/              # RESTful API routing
│   │   └── app.js               # Express application initialization
│   ├── test/                    # 4 Complete Automated Test Suites (54 Tests)
│   └── package.json
│
├── .gitignore                   # Universal git protection (keeps secrets & node_modules safe)
└── README.md                    # Project documentation
```

---

## ⚡ Quick Start Guide

### 1. Prerequisites
- **Node.js** (v18.x or later recommended)
- **MongoDB** (running locally or MongoDB Atlas URI)
- **Git**

---

### 2. Installation & Setup

#### Clone the Repository
```bash
git clone https://github.com/<your-username>/ForgeTrack.git
cd ForgeTrack
```

#### Setup Backend (`server`)
```bash
cd server
npm install

# Create .env from template
cp .env.example .env
```
Edit `server/.env` with your MongoDB URI and JWT Secret:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/forgeflow
JWT_SECRET=your_secure_random_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

#### Setup Frontend (`client`)
```bash
cd ../client
npm install

# Create .env from template
cp .env.example .env
```
Ensure `client/.env` points to the backend server:
```env
VITE_API_URL=http://localhost:5000/api
```

---

### 3. Running the Application

#### Start the Backend Server
```bash
cd server
npm run dev
# Server runs on http://localhost:5000
```

#### Start the Frontend Client
```bash
cd client
npm run dev
# Frontend runs on http://localhost:5173
```

---

### 4. Running Automated Tests
The backend includes a comprehensive 4-suite test suite verifying authentication, database models, manufacturing calculations, traceability genealogy, and PDF/Excel export endpoints:

```bash
cd server
npm test
```
**Result**: 54/54 Tests Passed (0 Failures).

---

## 🔒 Security Best Practices
- Passwords hashed using industry-standard `bcryptjs` with auto-salt generation.
- Stateless authentication with JSON Web Tokens (JWT).
- Environment files (`.env`) are strictly excluded from version control via `.gitignore`.
- Role-based authorization enforced on every sensitive endpoint.

---

## 📜 License
This project is open-source and available under the [MIT License](LICENSE).
