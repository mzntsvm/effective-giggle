const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const { prisma } = require('../src/db');

const PASSWORD = 'Password123';
let counter = 0;

async function login(email, password = PASSWORD) {
  const res = await request(app).post('/auth/login').send({ email, password });
  return {
    user: res.body.data.user,
    accessToken: res.body.data.accessToken,
    refreshToken: res.body.data.refreshToken,
    headers: { Authorization: `Bearer ${res.body.data.accessToken}` },
  };
}

// Регистрирует обычного пользователя через API и входит
async function registerAndLogin(email = `user${++counter}@example.com`) {
  await request(app).post('/auth/register').send({ email, name: 'Test User', password: PASSWORD });
  return login(email);
}

// Администратор создаётся напрямую в БД (через API регистрируются только USER)
async function createAdminAndLogin(email = 'admin@example.com') {
  await prisma.user.create({
    data: { email, name: 'Admin', role: 'ADMIN', passwordHash: await bcrypt.hash(PASSWORD, 4) },
  });
  return login(email);
}

module.exports = { app, request, PASSWORD, registerAndLogin, createAdminAndLogin };
