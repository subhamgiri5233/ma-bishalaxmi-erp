const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const {
  loginSchema,
  changePasswordSchema,
  updatePreferencesSchema
} = require('../validators/authValidator');

router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.post('/logout', authenticateToken, authController.logout);
router.get('/me', authenticateToken, authController.getMe);
router.put('/change-password', authenticateToken, validate(changePasswordSchema), authController.changePassword);
router.put('/preferences', authenticateToken, validate(updatePreferencesSchema), authController.updatePreferences);

module.exports = router;

