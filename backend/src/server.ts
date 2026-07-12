import app from './app';
import { env } from './config/env';
import { prisma } from './config/db';
import { logger } from './config/logger';
import { ensureBootstrapData } from './config/bootstrap';

const startServer = async (): Promise<void> => {
  await ensureBootstrapData();

  const server = app.listen(env.PORT, () => {
    logger.info(`Server is running on port ${env.PORT} in ${env.NODE_ENV} mode.`);
    logger.info(`Swagger docs available at http://localhost:${env.PORT}/api-docs`);
  });

  const gracefulShutdown = async (signal: string) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      logger.info('HTTP server closed.');
      await prisma.$disconnect();
      logger.info('Database connections disconnected.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
};

startServer().catch(async (err) => {
  logger.error('Failed to start server:', err);
  await prisma.$disconnect();
  process.exit(1);
});
