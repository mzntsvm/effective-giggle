FROM node:20-alpine

# Prisma на Alpine требует openssl
RUN apk add --no-cache openssl

WORKDIR /app

# 1. Манифесты и схема Prisma — слой с зависимостями кэшируется
#    (prisma/ нужен для postinstall: prisma generate)
COPY package*.json ./
COPY prisma ./prisma
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

# 2. Исходный код — меняется чаще всего
COPY . .

EXPOSE 3000
# миграции -> сид администратора -> запуск (Railway передаёт PORT)
CMD ["sh", "-c", "npx prisma migrate deploy && node prisma/seed.js && node src/server.js"]
