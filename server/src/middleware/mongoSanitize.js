/**
 * Express 5 Compatible MongoDB Sanitization Middleware
 * 
 * In Express 5, req.query is a read-only getter on IncomingMessage.
 * Third-party express-mongo-sanitize package tries to execute:
 *   req[key] = target
 * where key === 'query', which throws TypeError: Cannot set property query of #<IncomingMessage> which has only a getter.
 * 
 * This middleware recursively scrubs NoSQL injection operators ($ and .) in-place
 * from req.body and nested query objects without reassigning req.query.
 */

const sanitizeObject = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;

  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      obj[i] = sanitizeObject(obj[i]);
    }
    return obj;
  }

  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else if (typeof obj[key] === 'object' && obj[key] !== null) {
      sanitizeObject(obj[key]);
    }
  }

  return obj;
};

const mongoSanitize = (options = {}) => (req, res, next) => {
  try {
    if (req.body && typeof req.body === 'object') {
      sanitizeObject(req.body);
    }

    if (req.params && typeof req.params === 'object') {
      sanitizeObject(req.params);
    }

    // Safely sanitize query parameters in-place without reassigning req.query
    if (req.query && typeof req.query === 'object') {
      sanitizeObject(req.query);
      req.sanitizedQuery = req.query;
    }

    next();
  } catch (err) {
    next(err);
  }
};

module.exports = mongoSanitize;
