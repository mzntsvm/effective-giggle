require('dotenv').config();

const required = (name) => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};
const int = (name, def) => (process.env[name] ? parseInt(process.env[name], 10) : def);

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: int('PORT', 3000),
  databaseUrl: required('DATABASE_URL'),
  redisUrl: process.env.REDIS_URL || null,
  corsOrigin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : '*',
  bcryptRounds: int('BCRYPT_ROUNDS', 10),
  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET'),
    refreshSecret: required('JWT_REFRESH_SECRET'),
    accessExpiresIn: int('JWT_ACCESS_EXPIRES_SECONDS', 900),
    refreshExpiresIn: int('JWT_REFRESH_EXPIRES_SECONDS', 604800),
  },
};
