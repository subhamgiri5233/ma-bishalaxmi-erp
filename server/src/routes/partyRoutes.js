const express = require('express');
const {
  getParties,
  searchParties,
  getPartyById,
  createParty,
  updatePartyLinks
} = require('../controllers/partyController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

// Party Master Endpoints
router.route('/')
  .get(getParties)
  .post(createParty);

router.get('/search', searchParties);

router.route('/:id')
  .get(getPartyById)
  .put(updatePartyLinks);

module.exports = router;
