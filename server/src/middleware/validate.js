const validate = (schema) => (req, res, next) => {
  try {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params
    });

    if (parsed.body) {
      req.body = parsed.body;
      req.validatedBody = parsed.body;
    }
    if (parsed.query) {
      req.validatedQuery = parsed.query;
    }
    if (parsed.params) {
      req.validatedParams = parsed.params;
    }

    next();
  } catch (error) {
    const errorList = error.issues || error.errors;
    if (errorList && Array.isArray(errorList) && errorList.length > 0) {
      const formattedErrors = errorList.map((err) => ({
        field: err.path ? err.path.slice(1).join('.') : '',
        message: err.message
      }));

      return res.status(400).json({
        success: false,
        message: formattedErrors[0]?.message || 'Input validation failed',
        error: 'VALIDATION_ERROR',
        details: formattedErrors
      });
    }

    return res.status(400).json({
      success: false,
      message: error.message || 'Invalid request data',
      error: 'VALIDATION_ERROR'
    });
  }
};

module.exports = validate;

