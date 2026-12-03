const { prisma, publicUserSelect } = require('../db');
const { AppError } = require('../utils/errors');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/jwt');

module.exports = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing or malformed Authorization header');
  }
  const payload = verifyAccessToken(token); // ошибки jwt превращаются в 401 в errorHandler
  const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) }, select: publicUserSelect });
  if (!user) throw new AppError(401, 'UNAUTHORIZED', 'User no longer exists');
  req.user = user;
  next();
});
