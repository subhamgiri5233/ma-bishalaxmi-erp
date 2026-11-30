# Maity and Sonas Business — Inventory & Business Management System

A modern, scalable, secure, and bilingual ERP & Inventory Management platform engineered for **Maity and Sonas Business**.

---

## 🌟 Tech Stack

- **Frontend**: React 18 + Vite, Tailwind CSS, Lucide React, Recharts, i18next (English & বাংলা)
- **Backend**: Node.js + Express.js 5, Mongoose ODM, Zod, JWT in HTTP-Only Secure Cookies, bcrypt
- **Database**: MongoDB Atlas (`cluster0.6eachq9.mongodb.net`)
- **Typography**: Hind Siliguri (Bengali) & Inter (English)
- **Timezone**: Asia/Kolkata (IST = UTC+5:30)
- **Currency**: INR (₹)

---

## 🚀 Quick Start Guide

### 1. Database Configuration
Your MongoDB Atlas connection is configured in `server/.env`:
```env
MONGODB_URI=mongodb+srv://subhamgiri5233_db_user:cBtAT60vB9hU5Fmb@cluster0.6eachq9.mongodb.net/maity_sonas_business?retryWrites=true&w=majority
```

### 2. Default Initial Admin Account
The initial Administrator account is seeded into your MongoDB Atlas database:
- **Mobile Number**: `9876543210`
- **Default Password**: `Admin@123456`

*(You can update your password inside the application under **Profile > Change Password**)*

### 3. Running Development Servers

Open two terminal windows:

**Terminal 1 — Backend API Server:**
```bash
cd server
npm run dev
```
*API runs at http://localhost:5000/api/v1*

**Terminal 2 — Frontend Application:**
```bash
cd client
npm run dev
```
*Vite frontend runs at http://localhost:5173*

---

## 📋 Phased Progress

- [x] **Phase 1: Foundation**
  - [x] MERN Architecture & directory separation (`client` & `server`)
  - [x] All 8 Mongoose models (User, Category, Product, Purchase, Sale, StockMovement, StockAdjustment, AuditLog)
  - [x] JWT authentication with secure HTTP-only cookies
  - [x] Admin & Member role-based authorization with granular permissions
  - [x] Environment-driven Admin provisioning
  - [x] Fully responsive ERP layout (Desktop Sidebar, Top Header, Mobile Drawer)
  - [x] 100% English & Bengali (বাংলা) bilingual dictionary with Hind Siliguri typography
  - [x] Admin Staff Management page (Create Member, Edit Permissions, Deactivate/Activate)
  - [x] Audit Logging engine

- [x] **Phase 2: Core Inventory**
  - [x] Category Management (CRUD, unique codes, active toggle, product count metrics)
  - [x] Product Catalog (SKU generation, category linking, measurement units, reorder alert limits)
  - [x] Purchase Management (Inward stock voucher, auto `Qty × Rate = Total`, moving Weighted Average Costing, stock increment, voucher cancellation with stock reversal)
  - [x] Sales Management (Customer receipt generation, real-time stock sufficiency guard, negative-stock prevention, COGS and gross profit calculation, sale cancellation with stock replenishment)
  - [x] Stock Movement Ledger (Chronological immutable timeline of every single quantity shift)
  - [x] Stock Adjustments (Authorized manual inventory count reconciliations with mandatory reason codes)
  - [x] Seeded initial sample products & categories into MongoDB Atlas

- [ ] **Phase 3: Dashboard & Analytics** (Real-time MongoDB aggregation KPIs, Recharts sales/purchases trends, top sellers, category distribution)
- [ ] **Phase 4: Reports & Exports** (Daily/monthly reports, stock audit, CSV/Excel downloads, print layout)
- [ ] **Phase 5: Security Hardening & Concurrency Testing**
