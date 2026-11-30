const { z } = require('zod');
const { ROLES } = require('../constants/roles');

const createUserSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'User name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name cannot exceed 100 characters'),
    mobileNumber: z
      .string({ required_error: 'Mobile number is required' })
      .trim()
      .regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number'),
    password: z
      .string({ required_error: 'Password is required' })
      .min(6, 'Password must be at least 6 characters'),
    role: z.enum([ROLES.ADMIN, ROLES.MEMBER]).default(ROLES.MEMBER),
    permissions: z
      .object({
        canRecordPurchases: z.boolean().default(false),
        canRecordSales: z.boolean().default(true),
        canViewReports: z.boolean().default(false),
        canViewInventory: z.boolean().default(true),
        canManageStockAdjustments: z.boolean().default(false)
      })
      .optional()
  })
});

const updateUserSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    permissions: z
      .object({
        canRecordPurchases: z.boolean().optional(),
        canRecordSales: z.boolean().optional(),
        canViewReports: z.boolean().optional(),
        canViewInventory: z.boolean().optional(),
        canManageStockAdjustments: z.boolean().optional()
      })
      .optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    newPassword: z.string().min(6).optional()
  })
});

module.exports = {
  createUserSchema,
  updateUserSchema
};

