const { z } = require('zod');
const { ADJUSTMENT_REASONS } = require('../constants/movementTypes');

const createPurchaseSchema = z.object({
  body: z.object({
    purchaseDate: z.string().optional(),
    mahajonId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid Mahajon ID').optional().nullable(),
    supplierName: z.string().trim().optional().default(''),
    invoiceRefNumber: z.string().trim().optional().default(''),
    categoryId: z.string({ required_error: 'Category is required' }).regex(/^[0-9a-fA-F]{24}$/, 'Invalid category ID'),
    quantity: z.coerce.number({ required_error: 'Quantity is required' }).positive('Quantity must be greater than zero'),
    unit: z.string().trim().optional(),
    conversionFactor: z.coerce.number().positive('Conversion factor must be positive').optional(),
    totalAmount: z.coerce.number({ required_error: 'Total amount is required' }).min(0, 'Total amount cannot be negative'),
    advanceAdjusted: z.coerce.number().min(0).optional().default(0),
    paidAmount: z.coerce.number().min(0).optional(),
    paymentMode: z.enum(['CASH', 'ONLINE', 'BANK_TRANSFER', 'UPI', 'CARD', 'CREDIT', 'ADVANCE']).optional().default('CASH'),
    notes: z.string().trim().optional().default('')
  })
});

const saleItemSchema = z.object({
  categoryId: z.string({ required_error: 'Category is required' }).regex(/^[0-9a-fA-F]{24}$/, 'Invalid category ID'),
  quantity: z.coerce.number({ required_error: 'Quantity is required' }).positive('Quantity must be greater than zero'),
  unit: z.string().trim().optional(),
  conversionFactor: z.coerce.number().positive('Conversion factor must be positive').optional(),
  sellingRate: z.coerce.number({ required_error: 'Selling rate is required' }).min(0, 'Selling rate cannot be negative')
});

const createSaleSchema = z.object({
  body: z.object({
    salesDate: z.string().optional(),
    customerId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid customer ID').optional().nullable(),
    customerName: z.string().trim().optional().default(''),
    customerMobile: z.string().trim().optional().default(''),
    // Multi-Item Cart Support
    items: z.array(saleItemSchema).optional(),
    // Fallback single item
    categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid category ID').optional(),
    quantity: z.coerce.number().positive('Quantity must be greater than zero').optional(),
    unit: z.string().trim().optional(),
    conversionFactor: z.coerce.number().positive('Conversion factor must be positive').optional(),
    sellingRate: z.coerce.number().min(0, 'Selling rate cannot be negative').optional(),
    paymentType: z.enum(['INSTANT', 'CREDIT'], { required_error: 'Payment type (INSTANT or CREDIT) is required' }),
    paymentMethod: z.enum(['ONLINE', 'CASH', 'CREDIT']).optional(),
    advanceAdjusted: z.coerce.number().min(0).optional().default(0),
    amountPaid: z.coerce.number().min(0).optional().default(0),
    dueAmount: z.coerce.number().min(0).optional().default(0),
    dueDate: z.string().optional().nullable(),
    onlineDetails: z.object({
      utrNumber: z.string().trim().optional().default(''),
      paymentStatus: z.string().optional().default('COMPLETED')
    }).optional().default({}),
    offlineDetails: z.object({
      receivedBy: z.string().trim().optional().default(''),
      signatureData: z.string().optional().default('')
    }).optional().default({}),
    creditDetails: z.object({
      paidNow: z.coerce.number().min(0).optional().default(0),
      remainingDue: z.coerce.number().min(0).optional().default(0),
      dueDate: z.string().optional().nullable()
    }).optional().default({}),
    notes: z.string().trim().optional().default('')
  })
});

const createStockAdjustmentSchema = z.object({
  body: z.object({
    date: z.string().optional(),
    categoryId: z.string({ required_error: 'Category is required' }).regex(/^[0-9a-fA-F]{24}$/, 'Invalid category ID'),
    adjustmentType: z.enum(['INCREASE', 'DECREASE'], { required_error: 'Adjustment type is required (INCREASE or DECREASE)' }),
    quantity: z.coerce.number({ required_error: 'Adjustment quantity is required' }).positive('Quantity must be positive'),
    reason: z.enum(Object.values(ADJUSTMENT_REASONS), { required_error: 'Valid adjustment reason is required' }),
    notes: z.string().trim().optional().default('')
  })
});

const cancelTransactionSchema = z.object({
  body: z.object({
    reason: z.string({ required_error: 'Cancellation reason is mandatory' }).min(3, 'Please provide an adequate reason for cancellation')
  })
});

module.exports = {
  createPurchaseSchema,
  createSaleSchema,
  createStockAdjustmentSchema,
  cancelTransactionSchema
};
