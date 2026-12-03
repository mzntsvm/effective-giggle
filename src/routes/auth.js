const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const config = require('../config');
const { prisma, publicUserSelect } = require('../db');
const authenticate = require('../middleware/auth');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { AppError } = require('../utils/errors');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { ok, created } = require('../utils/response');
const tokenStore = require('../utils/tokenStore');

const router = express.Router();

const email = z.string().trim().toLowerCase().email().max(255);
const registerSchema = z.object({
  email,
  name: z.string().trim().min(1).max(100),
  password: z.string().min(8).max(72),
});
const loginSchema = z.object({ email, password: z.string().min(1).max(72) });
const refreshSchema = z.object({ refreshToken: z.string().min(1) });

async function issueTokens(user) {
  const { token: refreshToken, jti } = signRefreshToken(user);
  await tokenStore.save(jti, user.id, config.jwt.refreshExpiresIn);
  return {
    accessToken: signAccessToken(user),
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: config.jwt.accessExpiresIn,
  };
}

router.post('/register', validate({ body: registerSchema }), asyncHandler(async (req, res) => {
  const { email: mail, name, password } = req.body;
  if (await prisma.user.findUnique({ where: { email: mail } })) {
    throw new AppError(409, 'EMAIL_TAKEN', 'Email already registered');
  }
  // роль всегда USER: поле role из тела запроса отбрасывается схемой
  const user = await prisma.user.create({
    data: { email: mail, name, passwordHash: await bcrypt.hash(password, config.bcryptRounds) },
    select: publicUserSelect,
  });
  created(res, user);
}));

router.post('/login', validate({ body: loginSchema }), asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password');
  }
  const { passwordHash, ...publicUser } = user;
  ok(res, { user: publicUser, ...(await issueTokens(user)) });
}));

router.post('/refresh', validate({ body: refreshSchema }), asyncHandler(async (req, res) => {
  const payload = verifyRefreshToken(req.body.refreshToken);
  // токен одноразовый: consume удаляет его, повторное использование даст 401
  const userId = await tokenStore.consume(payload.jti);
  if (!userId || userId !== payload.sub) {
    throw new AppError(401, 'INVALID_TOKEN', 'Refresh token revoked or already used');
  }
  const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
  if (!user) throw new AppError(401, 'INVALID_TOKEN', 'User no longer exists');
  ok(res, await issueTokens(user));
}));

router.post('/logout', validate({ body: refreshSchema }), asyncHandler(async (req, res) => {
  try {
    await tokenStore.consume(verifyRefreshToken(req.body.refreshToken).jti);
  } catch {
    // уже недействительный токен — выход всё равно считается успешным
  }
  ok(res, { message: 'Logged out' });
}));

router.get('/me', authenticate, (req, res) => ok(res, req.user));

module.exports = router;
