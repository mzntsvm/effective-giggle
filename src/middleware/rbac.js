const { AppError } = require('../utils/errors');

// requireRole('ADMIN') — пропускает только пользователей с указанными ролями
module.exports = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions'));
  }
  next();
};
