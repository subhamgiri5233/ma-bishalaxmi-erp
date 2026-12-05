const express = require('express');
const router = express.Router();
const mahajonController = require('../controllers/mahajonController');
const { authenticateToken, requireModule } = require('../middleware/auth');

router.use(authenticateToken);
router.use(requireModule('BUSINESS'));

// Mahajon Advance Vouchers (must be mounted before /:id)
router.get('/advances', mahajonController.getMahajonAdvances);
router.post('/advances', mahajonController.recordMahajonAdvance);
router.put('/advances/:id', mahajonController.updateMahajonAdvance);
router.delete('/advances/:id', mahajonController.deleteMahajonAdvance);

// Mahajon Master CRUD
router.get('/', mahajonController.getMahajons);
router.post('/', mahajonController.createMahajon);
router.put('/:id', mahajonController.updateMahajon);
router.delete('/:id', mahajonController.deleteMahajon);

module.exports = router;
