// Express 4 не ловит ошибки async-обработчиков сам — передаём их в errorHandler
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
