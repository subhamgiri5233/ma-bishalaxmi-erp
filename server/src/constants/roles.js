const ROLES = {
  ADMIN: 'ADMIN',
  MEMBER: 'MEMBER',
  FISHERY_EMPLOYEE: 'FISHERY_EMPLOYEE'
};

const MODULES = {
  BUSINESS: 'BUSINESS', // Ma Bishalaxmi Enterprise (Building Materials)
  BUILDING_MATERIALS: 'BUSINESS',
  JEWELLERY: 'JEWELLERY', // Maa Bishalaxmi Jewellery Works
  FISHERY: 'FISHERY', // Fishery Management
  RICE_TRADING: 'RICE_TRADING' // Rice Trading Management
};

const PERMISSIONS = {
  // Building Materials
  CAN_RECORD_PURCHASES: 'canRecordPurchases',
  CAN_RECORD_SALES: 'canRecordSales',
  CAN_VIEW_REPORTS: 'canViewReports',
  CAN_VIEW_INVENTORY: 'canViewInventory',
  CAN_MANAGE_STOCK_ADJUSTMENTS: 'canManageStockAdjustments',
  // Rice Trading Management
  CAN_MANAGE_FARMERS: 'canManageFarmers',
  CAN_DISBURSE_ADVANCES: 'canDisburseAdvances',
  CAN_PROCURE_PADDY: 'canProcurePaddy',
  CAN_MANAGE_PADDY_SALES: 'canManagePaddySales',
  CAN_MANAGE_TRANSPORT: 'canManageTransport',
  // Jewellery Management
  CAN_MANAGE_JEWELLERY: 'canManageJewellery',
  CAN_CREATE_JEWELLERY_BILL: 'canCreateJewelleryBill'
};

const DEFAULT_MEMBER_PERMISSIONS = {
  canRecordPurchases: false,
  canRecordSales: true,
  canViewReports: false,
  canViewInventory: true,
  canManageStockAdjustments: false,
  canManageFarmers: true,
  canDisburseAdvances: false,
  canProcurePaddy: false,
  canManagePaddySales: true,
  canManageTransport: false,
  canManageJewellery: true,
  canCreateJewelleryBill: true
};

module.exports = {
  ROLES,
  MODULES,
  PERMISSIONS,
  DEFAULT_MEMBER_PERMISSIONS
};

