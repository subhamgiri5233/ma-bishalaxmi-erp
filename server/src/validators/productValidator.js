const { z } = require('zod');
const { UNIT_LIST } = require('../constants/units');

const createProductSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Product name is required' })
      .trim()
      .min(2, 'Product name must be at least 2 characters')
      .max(150, 'Product name cannot exceed 150 characters'),
    productCode: z
      .string({ required_error: 'Product code / SKU is required' })
      .trim()
      .min(2, 'Product code must be at least 2 characters')
      .max(50, 'Product code cannot exceed 50 characters')
      .regex(/^[A-Za-z0-9_-]+$/, 'Product code can only contain letters, numbers, hyphens, and underscores'),
    categoryId: z
      .string({ required_error: 'Category is required' })
      .regex(/^[0-9a-fA-F]{24}$/, 'Invalid category ID format'),
    unit: z.enum(UNIT_LIST, {
      required_error: 'Please select a valid unit of measurement'
    }),
    minimumStockLevel: z
      .number({ required_error: 'Minimum stock level is required' })
      .min(0, 'Minimum stock level cannot be negative')
      .default(10),
    sellingRate: z
      .number()
      .min(0, 'Selling rate cannot be negative')
      .optional()
      .default(0),
    description: z.string().trim().optional().default('')
  })
});

const updateProductSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(150).optional(),
    categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    unit: z.enum(UNIT_LIST).optional(),
    minimumStockLevel: z.number().min(0).optional(),
    sellingRate: z.number().min(0).optional(),
    description: z.string().trim().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional()
  })
});

module.exports = {
  createProductSchema,
  updateProductSchema
};

