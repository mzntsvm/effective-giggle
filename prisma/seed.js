// Создаёт администратора из ADMIN_EMAIL / ADMIN_PASSWORD (идемпотентно)
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

async function main() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.log('ADMIN_EMAIL/ADMIN_PASSWORD not set, skipping seed');
    return;
  }
  const prisma = new PrismaClient();
  try {
    const email = ADMIN_EMAIL.toLowerCase();
    if (await prisma.user.findUnique({ where: { email } })) {
      console.log('Admin already exists');
      return;
    }
    const rounds = parseInt(process.env.BCRYPT_ROUNDS || '10', 10);
    await prisma.user.create({
      data: { email, name: 'Admin', role: 'ADMIN', passwordHash: await bcrypt.hash(ADMIN_PASSWORD, rounds) },
    });
    console.log(`Admin ${email} created`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
