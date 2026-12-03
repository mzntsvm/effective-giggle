// validate({ params, query, body }) — разбирает и очищает входные данные через zod-схемы
module.exports = (schemas) => (req, res, next) => {
  try {
    for (const part of ['params', 'query', 'body']) {
      if (schemas[part]) req[part] = schemas[part].parse(req[part]);
    }
    next();
  } catch (err) {
    next(err); // ZodError превращается в 400 в errorHandler
  }
};
