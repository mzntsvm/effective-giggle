// Хранилище активных refresh-токенов: Redis (если задан REDIS_URL), иначе память процесса
const config = require('../config');

let redis = null;
if (config.redisUrl) {
  const Redis = require('ioredis');
  redis = new Redis(config.redisUrl, { maxRetriesPerRequest: 2 });
  redis.on('error', (e) => console.error('Redis error:', e.message));
}

const memory = new Map();
const key = (jti) => `refresh:${jti}`;

async function save(jti, userId, ttlSeconds) {
  if (redis) return redis.set(key(jti), String(userId), 'EX', ttlSeconds);
  memory.set(jti, { userId: String(userId), expires: Date.now() + ttlSeconds * 1000 });
}

// Возвращает id пользователя и сразу удаляет токен (одноразовый)
async function consume(jti) {
  if (redis) return redis.getdel(key(jti));
  const entry = memory.get(jti);
  memory.delete(jti);
  return entry && entry.expires > Date.now() ? entry.userId : null;
}

const close = async () => {
  if (redis) await redis.quit();
};

module.exports = { save, consume, close };
