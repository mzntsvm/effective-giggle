const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Поля пользователя, безопасные для отдачи клиенту (без passwordHash)
const publicUserSelect = { id: true, email: true, name: true, role: true, createdAt: true };

module.exports = { prisma, publicUserSelect };
