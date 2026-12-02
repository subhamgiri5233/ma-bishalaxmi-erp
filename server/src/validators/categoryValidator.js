const { z } = require('zod');

const unitsEnum = z.enum([
  'Bag',
  'Piece',
  'KG',
  'Litre',
  'CFT',
  'Packet',
  'Box',
  'Tin',
  'Quintal',
  'Ton',
  'Truck'
]);

const createCategorySchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Category name is required' })
      .trim()
      .min(2, 'Category name must be at least 2 characters')
      .max(100, 'Category name cannot exceed 100 characters'),
    code: z
      .string()
      .trim()
      .max(50)
      .optional(),
    unit: unitsEnum.default('Bag'),
    secondaryUnit: z.union([unitsEnum, z.literal('')]).optional().default(''),
    conversionFactor: z.coerce.number().positive('Conversion factor must be greater than zero').optional().default(1),
    minimumStockAlert: z.coerce.number().min(0, 'Minimum stock alert cannot be negative').default(10),
    description: z.string().trim().optional().default('')
  })
});

const updateCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    unit: unitsEnum.optional(),
    secondaryUnit: z.union([unitsEnum, z.literal('')]).optional(),
    conversionFactor: z.coerce.number().positive('Conversion factor must be greater than zero').optional(),
    minimumStockAlert: z.coerce.number().min(0).optional(),
    description: z.string().trim().optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional()
  })
});

module.exports = {
  createCategorySchema,
  updateCategorySchema
};
