const express = require('express');
const {
  getFarmers,
  getFarmerById,
  createFarmer,
  updateFarmer,
  disburseAdvance,
  getAdvances,
  getFarmerProfile360
} = require('../controllers/riceFarmerController');
const {
  recordPaddyProcurement,
  getPaddyProcurements,
  getPaddyProcurementById,
  payProcurementDue,
  getPaddyInventory,
  adjustPaddyStock
} = require('../controllers/paddyProcurementController');
const {
  getBuyers,
  getBuyerById,
  createBuyer,
  updateBuyer,
  getBuyerProfile360,
  recordPaddySale,
  getPaddySales,
  getPaddySaleById,
  paySaleDue,
  getTransportDispatches
} = require('../controllers/paddySalesController');
const { authenticateToken, requireModule } = require('../middleware/auth');

const router = express.Router();

// Strict Module Guard: Allow users authorized for RICE_TRADING or ADMIN
router.use(authenticateToken);
router.use(requireModule('RICE_TRADING'));

// Farmer Management Routes
router.route('/farmers')
  .get(getFarmers)
  .post(createFarmer);

router.route('/farmers/:id')
  .get(getFarmerById)
  .put(updateFarmer);

router.get('/farmers/:id/profile', getFarmerProfile360);

// Farmer Advances Routes
router.route('/advances')
  .get(getAdvances)
  .post(disburseAdvance);

// Paddy Procurement Routes
router.route('/procurements')
  .get(getPaddyProcurements)
  .post(recordPaddyProcurement);

router.route('/procurements/:id')
  .get(getPaddyProcurementById);

router.post('/procurements/:id/pay-due', payProcurementDue);

// Paddy Inventory & Stock Routes
router.get('/inventory', getPaddyInventory);
router.post('/inventory/adjust', adjustPaddyStock);

// Buyer Management Routes (Section 5.E)
router.route('/buyers')
  .get(getBuyers)
  .post(createBuyer);

router.route('/buyers/:id')
  .get(getBuyerById)
  .put(updateBuyer);

router.get('/buyers/:id/profile', getBuyerProfile360);

// Wholesale Paddy Sales Routes (Section 5.E)
router.route('/sales')
  .get(getPaddySales)
  .post(recordPaddySale);

router.route('/sales/:id')
  .get(getPaddySaleById);

router.post('/sales/:id/pay-due', paySaleDue);

// Transport & Long-Haul Logistics Route (Section 5.G)
router.get('/transport', getTransportDispatches);

module.exports = router;
