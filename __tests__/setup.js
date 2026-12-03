// Выполняется до каждого тестового файла: тестовое окружение и очистка БД
require('dotenv').config();

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access-secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret';
process.env.BCRYPT_ROUNDS = '4'; // быстрее хеширование в тестах
process.env.REDIS_URL = ''; // в тестах refresh-токены хранятся в памяти, Redis не нужен

// Защита: тесты очищают таблицы, поэтому работают только с БД, имя которой оканчивается на _test
const dbUrl = process.env.DATABASE_URL;
if (!dbUrl || !/_test$/.test(new URL(dbUrl).pathname)) {
  throw new Error(
    'Tests need DATABASE_URL pointing to a database whose name ends with "_test", ' +
      'e.g. postgresql://postgres:postgres@localhost:5432/app_test',
  );
}

const { prisma } = require('../src/db');

beforeEach(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "Task", "Project", "User" RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await prisma.$disconnect();
});
