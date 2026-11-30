const User = require('../models/User');
const { ROLES } = require('../constants/roles');

const seedAdminUser = async () => {
  try {
    const adminExists = await User.findOne({ role: ROLES.ADMIN });
    if (adminExists) {
      return;
    }

    const defaultName = process.env.ADMIN_NAME || 'Pritam Maity';
    const defaultMobile = process.env.ADMIN_MOBILE || '8927797623';
    const defaultPassword = process.env.ADMIN_PASSWORD || 'Pritam@2002';

    const passwordHash = await User.hashPassword(defaultPassword);

    const admin = await User.create({
      name: defaultName,
      mobileNumber: defaultMobile,
      passwordHash,
      role: ROLES.ADMIN,
      permissions: {
        canRecordPurchases: true,
        canRecordSales: true,
        canViewReports: true,
        canViewInventory: true,
        canManageStockAdjustments: true,
        canManageFarmers: true,
        canDisburseAdvances: true,
        canProcurePaddy: true,
        canManagePaddySales: true,
        canManageTransport: true,
        canManageJewellery: true,
        canCreateJewelleryBill: true
      },
      allowedModules: ['BUSINESS', 'JEWELLERY', 'FISHERY', 'RICE_TRADING'],
      status: 'ACTIVE',
      preferredLanguage: 'en'
    });

    console.log('----------------------------------------------------');
    console.log('[System Setup] Initial Administrator Created:');
    console.log(`  Name:   ${admin.name}`);
    console.log(`  Mobile: ${admin.mobileNumber}`);
    console.log(`  Role:   ${admin.role}`);
    console.log('  Please log in and update your password immediately.');
    console.log('----------------------------------------------------');
  } catch (error) {
    console.error(`[Admin Seed Error] Could not initialize admin user: ${error.message}`);
  }
};

module.exports = seedAdminUser;

