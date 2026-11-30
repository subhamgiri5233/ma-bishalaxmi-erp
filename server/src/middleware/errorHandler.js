const errorHandler = (err, req, res, next) => {
  console.error(`[Error] ${req.method} ${req.url} - ${err.stack || err.message}`);

  // Mongoose duplicate key error (11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    const value = err.keyValue ? err.keyValue[field] : '';
    return res.status(409).json({
      success: false,
      message: `A record with this ${field} ('${value}') already exists.`,
      error: 'DUPLICATE_ENTRY',
      field
    });
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.join('. '),
      error: 'VALIDATION_ERROR',
      details: messages
    });
  }

  // Mongoose invalid ObjectId (CastError)
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    return res.status(400).json({
      success: false,
      message: 'Invalid resource ID format.',
      error: 'INVALID_ID'
    });
  }

  // MongoDB Atlas / Mongoose connection errors
  if (
    err.name === 'MongooseServerSelectionError' ||
    (err.name === 'MongooseError' && err.message?.includes('buffering timed out'))
  ) {
    return res.status(503).json({
      success: false,
      message: 'MongoDB Atlas connection failed. Your current IP is not whitelisted. Please whitelist your IP in Atlas Network Access.',
      error: 'DATABASE_UNAVAILABLE',
      details: err.message
    });
  }

  // Default server error
  const statusCode = err.statusCode || 500;
  // In development, show exact error message for fast troubleshooting; in production, use friendly fallback
  const userFriendlyMessage =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'An unexpected internal server error occurred. Please try again later.'
      : err.message || 'Operation failed';

  res.status(statusCode).json({
    success: false,
    message: userFriendlyMessage,
    error: err.code || (statusCode >= 500 ? 'INTERNAL_SERVER_ERROR' : 'BAD_REQUEST'),
    ...(process.env.NODE_ENV === 'development' && { debugMessage: err.message })
  });
};

module.exports = errorHandler;

