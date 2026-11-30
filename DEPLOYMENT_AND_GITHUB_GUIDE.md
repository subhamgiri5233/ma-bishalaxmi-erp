# MA BISHALAXMI ENTERPRISE & MAA BISHALAXMI JEWELLERY WORKS
## Integrated Multi-Business ERP System — Deployment & GitHub Guide

---

### 1. How to Upload Project to GitHub

Follow these simple steps from PowerShell or Command Prompt in the `e:\Pritam` folder:

#### Step 1: Initialize Git Repository (if not already done)
```bash
git init
```

#### Step 2: Add all files (the `.gitignore` is already configured to automatically exclude `node_modules` and `.env` secrets)
```bash
git add .
```

#### Step 3: Create your first commit
```bash
git commit -m "feat: complete multi-business ERP system with computerized jewellery invoice, paddy trading, fishery and building materials"
```

#### Step 4: Link to your GitHub Repository
Go to [GitHub](https://github.com/new), create a new repository (e.g., `ma-bishalaxmi-erp`), and run:
```bash
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/ma-bishalaxmi-erp.git
git push -u origin main
```

---

### 2. How to Deploy on the Real Web (Production Hosting)

You can deploy the project using one of the following two recommended options:

#### Option A: Free/Low-Cost Cloud Deployment (Render + Vercel)
* **Backend (Node.js/Express) on [Render.com](https://render.com):**
  1. Click "New Web Service" and connect your GitHub repository.
  2. Root directory: `server`.
  3. Build Command: `npm install`.
  4. Start Command: `node server.js`.
  5. Add Environment Variables:
     - `NODE_ENV`: `production`
     - `MONGODB_URI`: (Your MongoDB Atlas connection string)
     - `JWT_SECRET`: (Your secure JWT secret)
     - `CLIENT_URL`: (Your frontend domain, e.g., `https://your-app.vercel.app`)
     - `ADMIN_MOBILE`: `8927797623`
     - `ADMIN_PASSWORD`: `Pritam@2002`

* **Frontend (React/Vite) on [Vercel.com](https://vercel.com):**
  1. Import the same repository on Vercel.
  2. Root directory: `client`.
  3. Framework: `Vite`.
  4. Build Command: `npm run build`.
  5. Output Directory: `dist`.
  6. Add Environment Variable:
     - `VITE_API_BASE_URL`: `https://your-render-backend.onrender.com/api/v1`

---

#### Option B: Single Fullstack Server Deployment (VPS / Ubuntu / Render)
The backend is already configured to serve the compiled frontend (`client/dist`) as static files when `NODE_ENV=production`.
1. Run: `npm run build`
2. Start server: `node server/server.js`
3. Everything (both frontend and API) will run together seamlessly on a single domain/port!
