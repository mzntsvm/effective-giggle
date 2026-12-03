const app = require('./app');
const config = require('./config');
const { prisma } = require('./db');
const tokenStore = require('./utils/tokenStore');

const server = app.listen(config.port, () => console.log(`Server listening on port ${config.port}`));

async function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    await tokenStore.close();
    process.exit(0);
  });
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Последняя линия обороны для ошибок вне Express
process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  process.exit(1);
});
