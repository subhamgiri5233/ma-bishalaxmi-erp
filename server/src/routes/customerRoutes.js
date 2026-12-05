const express = require('express');
const {
  getCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerProfile360,
  getEnterpriseAdvances,
  recordEnterpriseAdvance,
  updateEnterpriseAdvance,
  deleteEnterpriseAdvance
} = require('../controllers/customerController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

router.route('/advances')
  .get(getEnterpriseAdvances)
  .post(recordEnterpriseAdvance);

router.route('/advances/:id')
  .put(updateEnterpriseAdvance)
  .delete(deleteEnterpriseAdvance);

router.route('/')
  .get(getCustomers)
  .post(createCustomer);

router.route('/:id')
  .get(getCustomerById)
  .put(updateCustomer)
  .delete(deleteCustomer);

router.get('/:id/profile-360', getCustomerProfile360);

module.exports = router;
