const AuditLog = require('../models/AuditLog');

const logAudit = async ({
  userId = null,
  userName = 'System',
  action,
  entityType,
  entityId = null,
  details = {},
  ipAddress = '',
  userAgent = ''
}) => {
  try {
    await AuditLog.create({
      userId,
      userName,
      action,
      entityType,
      entityId,
      details,
      ipAddress,
      userAgent,
      timestamp: new Date()
    });
  } catch (error) {
    console.error(`[Audit Log Failed] Action: ${action} - Error: ${error.message}`);
  }
};

module.exports = {
  logAudit
};

