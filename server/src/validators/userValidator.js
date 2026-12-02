const { z } = require('zod');
const { ROLES } = require('../constants/roles');

const moduleEnum = z.enum(['BUSINESS', 'JEWELLERY', 'RICE_TRADING', 'FISHERY']);

const createPermissionsSchema = z.object({
  // Enterprise (BUSINESS)
  canRecordPurchases: z.boolean().default(false),
  canRecordSales: z.boolean().default(true),
  canViewReports: z.boolean().default(false),
  canViewInventory: z.boolean().default(true),
  canManageStockAdjustments: z.boolean().default(false),
  // Rice Trading
  canManageFarmers: z.boolean().default(false),
  canDisburseAdvances: z.boolean().default(false),
  canProcurePaddy: z.boolean().default(false),
  canManagePaddySales: z.boolean().default(false),
  canManageTransport: z.boolean().default(false),
  // Jewellery
  canManageJewellery: z.boolean().default(false),
  canCreateJewelleryBill: z.boolean().default(true)
});

const updatePermissionsSchema = z.object({
  canRecordPurchases: z.boolean().optional(),
  canRecordSales: z.boolean().optional(),
  canViewReports: z.boolean().optional(),
  canViewInventory: z.boolean().optional(),
  canManageStockAdjustments: z.boolean().optional(),
  canManageFarmers: z.boolean().optional(),
  canDisburseAdvances: z.boolean().optional(),
  canProcurePaddy: z.boolean().optional(),
  canManagePaddySales: z.boolean().optional(),
  canManageTransport: z.boolean().optional(),
  canManageJewellery: z.boolean().optional(),
  canCreateJewelleryBill: z.boolean().optional()
});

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
    allowedModules: z.array(moduleEnum).min(1, 'Select at least one shop').optional(),
    permissions: createPermissionsSchema.optional()
  })
});

const updateUserSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    mobileNumber: z.string().trim().regex(/^[6-9]\d{9}$/, 'Please enter a valid 10-digit Indian mobile number').optional(),
    allowedModules: z.array(moduleEnum).min(1, 'Select at least one shop').optional(),
    permissions: updatePermissionsSchema.optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
    newPassword: z.string().min(6).optional()
  })
});

module.exports = {
  createUserSchema,
  updateUserSchema
};

