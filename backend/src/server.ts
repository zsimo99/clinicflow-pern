import { app } from './app';
import { checkDatabaseConnection, pool } from './config/db';
import { env } from './config/env';

async function start() {
  try {
    await checkDatabaseConnection();
    console.log('[ClinicFlow] Connected to PostgreSQL.');

    const server = app.listen(env.PORT, () => {
      console.log(`[ClinicFlow] API listening on http://localhost:${env.PORT}`);
      console.log(`[ClinicFlow] Swagger docs available at http://localhost:${env.PORT}/api/docs`);
    });

    const shutdown = async (signal: string) => {
      console.log(`[ClinicFlow] Received ${signal}, shutting down gracefully...`);
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    console.error('[ClinicFlow] Failed to start server:', error);
    process.exit(1);
  }
}

start();

