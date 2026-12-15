import type { Server } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { Application } from './modules/applications/application.model.js';
import { Job } from './modules/jobs/job.model.js';

let server: Server | undefined;

async function start(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  console.log('Connected to MongoDB');

  // Build indexes before serving traffic so the first requests never run unindexed.
  await Promise.all([Job.init(), Application.init()]);

  const app = createApp();
  server = app.listen(env.PORT, () => {
    console.log(`JobVault API listening on port ${env.PORT} (${env.NODE_ENV})`);
  });
}

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received, shutting down...`);
  // Force exit if open connections keep the process alive.
  setTimeout(() => process.exit(1), 10_000).unref();

  try {
    if (server) {
      const httpServer = server;
      await new Promise<void>((resolve, reject) => {
        httpServer.close((err) => (err ? reject(err) : resolve()));
      });
    }
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown:', err);
    process.exit(1);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

start().catch((err: unknown) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
