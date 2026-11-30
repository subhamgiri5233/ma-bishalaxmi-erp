const Category = require('../models/Category');

const seedSampleInventory = async () => {
  try {
    // 1. Ensure any existing categories have valid units & inventory defaults
    const existingCategories = await Category.find();
    if (existingCategories.length > 0) {
      for (const cat of existingCategories) {
        let modified = false;
        if (!cat.unit) {
          const lowerName = cat.name.toLowerCase();
          if (lowerName.includes('ciment') || lowerName.includes('cement')) {
            cat.unit = 'Bag';
          } else if (lowerName.includes('bali') || lowerName.includes('sand')) {
            cat.unit = 'CFT';
          } else if (lowerName.includes('it') || lowerName.includes('brick')) {
            cat.unit = 'Piece';
          } else if (lowerName.includes('oil') || lowerName.includes('tel')) {
            cat.unit = 'Litre';
          } else {
            cat.unit = 'Bag';
          }
          modified = true;
        }
        if (cat.minimumStockAlert === undefined || cat.minimumStockAlert === null) {
          cat.minimumStockAlert = 10;
          modified = true;
        }
        if (cat.currentStock === undefined || cat.currentStock === null) {
          cat.currentStock = 0;
          modified = true;
        }
        if (cat.averagePurchaseRate === undefined || cat.averagePurchaseRate === null) {
          cat.averagePurchaseRate = 0;
          modified = true;
        }
        if (modified) {
          await cat.save();
        }
      }
      console.log(`[Inventory Seed] Audited ${existingCategories.length} existing categories with valid units & stock defaults.`);
      return;
    }

    // 2. If no categories exist, only seed if explicitly requested via environment variable
    if (process.env.SEED_SAMPLE_INVENTORY === 'true') {
      const initialCategories = [
        {
          name: 'Cement',
          code: 'CAT-CEMENT',
          unit: 'Bag',
          minimumStockAlert: 20,
          currentStock: 0,
          averagePurchaseRate: 0,
          description: 'Construction grade cement bags (ACC, Ultratech, Nuvo)',
          status: 'ACTIVE'
        },
        {
          name: 'Bali (Sand)',
          code: 'CAT-BALI',
          unit: 'CFT',
          minimumStockAlert: 100,
          currentStock: 0,
          averagePurchaseRate: 0,
          description: 'Riverbed coarse and fine construction sand',
          status: 'ACTIVE'
        },
        {
          name: 'It (Bricks)',
          code: 'CAT-IT',
          unit: 'Piece',
          minimumStockAlert: 1000,
          currentStock: 0,
          averagePurchaseRate: 0,
          description: 'Standard red clay burnt building bricks',
          status: 'ACTIVE'
        },
        {
          name: 'Rice',
          code: 'CAT-RICE',
          unit: 'Bag',
          minimumStockAlert: 15,
          currentStock: 0,
          averagePurchaseRate: 0,
          description: 'Packaged 50kg rice sacks (Miniket, Swarna)',
          status: 'ACTIVE'
        },
        {
          name: 'Mustard Oil',
          code: 'CAT-OIL',
          unit: 'Tin',
          minimumStockAlert: 10,
          currentStock: 0,
          averagePurchaseRate: 0,
          description: '15 Litre cooking mustard oil tins',
          status: 'ACTIVE'
        },
        {
          name: 'Sugar',
          code: 'CAT-SUGAR',
          unit: 'Bag',
          minimumStockAlert: 10,
          currentStock: 0,
          averagePurchaseRate: 0,
          description: '50kg refined white sugar bags',
          status: 'ACTIVE'
        }
      ];

      await Category.insertMany(initialCategories);
      console.log('[Inventory Seed] Initial commodities seeded successfully.');
    } else {
      console.log('[Inventory Seed] Inventory is clean. Ready for real business category entries.');
    }
  } catch (error) {
    console.error('[Inventory Seed Error] Failed to seed inventory categories:', error.message);
  }
};

module.exports = seedSampleInventory;
