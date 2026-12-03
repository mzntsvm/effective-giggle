const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');

function signAccessToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role, typ: 'access' }, config.jwt.accessSecret, {
    expiresIn: config.jwt.accessExpiresIn,
  });
}

function signRefreshToken(user) {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: String(user.id), typ: 'refresh' }, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshExpiresIn,
    jwtid: jti,
  });
  return { token, jti };
}

function verify(token, secret, type) {
  const payload = jwt.verify(token, secret);
  if (payload.typ !== type) throw new jwt.JsonWebTokenError('Wrong token type');
  return payload;
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken: (t) => verify(t, config.jwt.accessSecret, 'access'),
  verifyRefreshToken: (t) => verify(t, config.jwt.refreshSecret, 'refresh'),
};
