# MA BISHALAXMI ENTERPRISE & MAA BISHALAXMI JEWELLERY WORKS
## Integrated Multi-Business ERP System — Deployment & GitHub Guide

---

### 1. How to Upload Project to GitHub (`subhamgiri5233`)

The Git repository has already been **initialized and committed** on branch `main`!
The remote has already been configured to: `https://github.com/subhamgiri5233/ma-bishalaxmi-erp.git`

#### Step 1: Create the empty repository on GitHub
1. Open your browser and go to: **https://github.com/new**
2. Repository name: `ma-bishalaxmi-erp`
3. Description: `Ma Bishalaxmi Enterprise & Maa Bishalaxmi Jewellery Works ERP`
4. Set visibility: **Public** or **Private** (do NOT check "Add a README file", do NOT add `.gitignore`)
5. Click **Create repository**.

#### Step 2: Push your code to GitHub

**Method A (Direct via Push Script — No Git installation needed):**
Generate a GitHub Personal Access Token at https://github.com/settings/tokens (classic token with `repo` permission), then run:
```bash
node push_to_github.js YOUR_GITHUB_TOKEN
```

**Method B (If using Git in terminal or VS Code):**
In VS Code or terminal:
```bash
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
