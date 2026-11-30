const express = require('express');
const {
  recordPayment,
  getPayments,
  getPaymentById
} = require('../controllers/paymentController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

router.route('/')
  .get(getPayments)
  .post(recordPayment);

router.route('/:id')
  .get(getPaymentById);

module.exports = router;
