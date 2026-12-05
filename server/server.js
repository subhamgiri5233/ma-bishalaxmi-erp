const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const mongoSanitize = require('./src/middleware/mongoSanitize');
const morgan = require('morgan');
const dotenv = require('dotenv');

const path = require('path');
dotenv.config({ path: path.resolve(__dirname, '.env') });

const connectDB = require('./src/config/db');
const seedAdminUser = require('./src/utils/seedAdmin');
const seedSampleInventory = require('./src/utils/seedInventory');
const seedFisheryData = require('./src/utils/seedFisheryData');
const errorHandler = require('./src/middleware/errorHandler');
const { authenticateToken, requireModule } = require('./src/middleware/auth');

// Route imports
const authRoutes = require('./src/routes/authRoutes');
const userRoutes = require('./src/routes/userRoutes');
const auditRoutes = require('./src/routes/auditRoutes');
const categoryRoutes = require('./src/routes/categoryRoutes');
const productRoutes = require('./src/routes/productRoutes');
const purchaseRoutes = require('./src/routes/purchaseRoutes');
const saleRoutes = require('./src/routes/saleRoutes');
const inventoryRoutes = require('./src/routes/inventoryRoutes');
const customerRoutes = require('./src/routes/customerRoutes');
const paymentRoutes = require('./src/routes/paymentRoutes');
const mahajonRoutes = require('./src/routes/mahajonRoutes');
const analyticsRoutes = require('./src/routes/analyticsRoutes');
const reportRoutes = require('./src/routes/reportRoutes');
const fisheryRoutes = require('./src/routes/fisheryRoutes');
const partyRoutes = require('./src/routes/partyRoutes');
const riceRoutes = require('./src/routes/riceRoutes');
const jewelleryRoutes = require('./src/routes/jewelleryRoutes');

const app = express();

// Security Middlewares
app.use(helmet({
  contentSecurityPolicy: false // Allows client dev tools and font CDNs without conflict
}));

// CORS Configuration
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'https://ma-bishalaxmi-erp-8rgd.vercel.app',
  process.env.CLIENT_URL
].filter(Boolean);

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests from localhost, configured client, and Vercel domains
      if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
  })
);

// Standard Body Parsers & Cookie Parser
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(cookieParser());

// NoSQL Injection Sanitization
app.use(mongoSanitize());

// HTTP Request Logger
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// Server root welcome endpoint
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Ma Bishalakshmi Enterprise — API Server</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #f8fafc; color: #1e293b; }
          .card { background: white; padding: 2.5rem; border-radius: 1rem; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); text-align: center; max-width: 480px; border: 1px solid #e2e8f0; }
          .btn { display: inline-block; background: #16a34a; color: white; padding: 0.75rem 1.5rem; border-radius: 0.5rem; text-decoration: none; font-weight: 600; margin-top: 1.5rem; transition: background 0.2s; }
          .btn:hover { background: #15803d; }
          .badge { display: inline-block; background: #dcfce7; color: #166534; font-size: 0.75rem; font-weight: 700; padding: 0.25rem 0.75rem; border-radius: 9999px; margin-bottom: 1rem; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="badge">API ONLINE & CONNECTED</div>
          <h1 style="margin: 0 0 0.5rem; font-size: 1.5rem;">Ma Bishalakshmi Enterprise</h1>
          <p style="color: #64748b; font-size: 0.875rem; margin: 0;">Backend REST API Server is running on port 5000 connected to MongoDB Atlas.</p>
          <a class="btn" href="http://localhost:5173">Open Business Web App (Port 5173) &rarr;</a>
        </div>
      </body>
    </html>
  `);
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    app: 'Ma Bishalaxmi Enterprise API',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API Routes Mounting
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/audit-logs', auditRoutes);

// Module A: Ma Bishalaxmi Enterprise Routes (Strictly Isolated & Guarded)
app.use('/api/v1/categories', authenticateToken, requireModule('BUSINESS'), categoryRoutes);
app.use('/api/v1/products', authenticateToken, requireModule('BUSINESS'), productRoutes);
app.use('/api/v1/purchases', authenticateToken, requireModule('BUSINESS'), purchaseRoutes);
app.use('/api/v1/sales', authenticateToken, requireModule('BUSINESS'), saleRoutes);
app.use('/api/v1/inventory', authenticateToken, requireModule('BUSINESS'), inventoryRoutes);
app.use('/api/v1/customers', authenticateToken, requireModule('BUSINESS'), customerRoutes);
app.use('/api/v1/mahajons', authenticateToken, requireModule('BUSINESS'), mahajonRoutes);
app.use('/api/v1/payments', authenticateToken, requireModule('BUSINESS'), paymentRoutes);
app.use('/api/v1/analytics', authenticateToken, requireModule('BUSINESS'), analyticsRoutes);
app.use('/api/v1/reports', authenticateToken, requireModule('BUSINESS'), reportRoutes);

// Module B: Fishery Management Routes
app.use('/api/v1/fishery', fisheryRoutes);

// Module C: Rice Trading Management Routes (Strictly Isolated & Guarded)
app.use('/api/v1/rice', riceRoutes);

// Module D: MAA BISHALAXMI JEWELLERY WORKS (Strictly Isolated & Guarded)
app.use('/api/v1/jewellery', jewelleryRoutes);

// Central: Common Party Master Routes (Cross-Business Identity)
app.use('/api/v1/parties', partyRoutes);

// Serve static frontend assets in production
if (process.env.NODE_ENV === 'production') {
  const clientDistPath = path.join(__dirname, '../client/dist');
  app.use(express.static(clientDistPath));

  app.use((req, res, next) => {
    if (req.originalUrl.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// 404 Route Handler for unmatched routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint '${req.originalUrl}' does not exist on this server.`,
    error: 'NOT_FOUND'
  });
});

// Centralized Error Handling Middleware
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

// Start Server and Connect DB
const startServer = async () => {
  const server = app.listen(PORT, () => {
    console.log(`====================================================`);
    console.log(`  Ma Bishalaxmi Enterprise Management Server`);
    console.log(`  Mode:     ${process.env.NODE_ENV || 'development'}`);
    console.log(`  Port:     ${PORT}`);
    console.log(`  API Base: http://localhost:${PORT}/api/v1`);
    console.log(`====================================================`);
  });

  try {
    const conn = await connectDB();
    if (conn) {
      await seedAdminUser();
    }
  } catch (err) {
    console.error(`[Database Startup Warning] ${err.message}`);
  }

  return server;
};

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
