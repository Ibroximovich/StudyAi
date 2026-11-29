import type { Server } from 'node:http';
import { createApp } from './app.js';
import { bot } from './bot/index.js';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';

let httpServer: Server | null = null;
let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);

  try {
    await bot.stop();
    console.log('✅ Telegram bot stopped.');
  } catch (error) {
    console.error('Error stopping Telegram bot:', error);
  }

  if (httpServer) {
    await new Promise<void>((resolve) => {
      httpServer!.close(() => {
        console.log('✅ HTTP server closed.');
        resolve();
      });
    });
  }

  try {
    await prisma.$disconnect();
    console.log('✅ Prisma disconnected.');
  } catch (error) {
    console.error('Error disconnecting Prisma:', error);
  }

  process.exit(0);
}

async function bootstrap(): Promise<void> {
  try {
    await prisma.$connect();
    console.log('✅ Connected to PostgreSQL via Prisma.');

    const app = createApp();
    httpServer = app.listen(env.PORT, () => {
      console.log(`🚀 StudyAI API server listening on port ${env.PORT} (${env.NODE_ENV})`);
    });

    bot.start({
      onStart: (botInfo) => {
        console.log(`🤖 Telegram bot @${botInfo.username} started.`);
      },
    }).catch((error) => {
      console.error('❌ Telegram bot crashed:', error);
    });
  } catch (error) {
    console.error('❌ Failed to start StudyAI server:', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

void bootstrap();
