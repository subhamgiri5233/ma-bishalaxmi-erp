const { z } = require('zod');

const loginSchema = z.object({
  body: z.object({
    mobileNumber: z
      .string({ required_error: 'Mobile number is required' })
      .trim()
      .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number (starts with 6, 7, 8, or 9)'),
    password: z
      .string({ required_error: 'Password is required' })
      .min(6, 'Password must be at least 6 characters')
  })
});

const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z
      .string({ required_error: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: z
      .string({ required_error: 'New password is required' })
      .min(6, 'New password must be at least 6 characters')
  })
});

const updatePreferencesSchema = z.object({
  body: z.object({
    preferredLanguage: z.enum(['en', 'bn'], {
      required_error: 'Valid language choice is required (en or bn)'
    })
  })
});

module.exports = {
  loginSchema,
  changePasswordSchema,
  updatePreferencesSchema
};

