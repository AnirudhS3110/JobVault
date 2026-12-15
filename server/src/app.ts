import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import passport from 'passport';
import { env } from './config/env.js';
import { createSessionMiddleware } from './config/session.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { requestLogger } from './middlewares/request-logger.middleware.js';
import { applicationsRouter } from './modules/applications/applications.routes.js';
import { configurePassport } from './modules/auth/auth.passport.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { createExtractionRouter, type ExtractionRouterOptions } from './modules/extraction/extraction.routes.js';
import { jobsRouter } from './modules/jobs/jobs.routes.js';

export interface AppOptions {
  extraction?: ExtractionRouterOptions;
}

/** Builds the Express app. Requires an established Mongoose connection (session store). */
export function createApp(options: AppOptions = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  if (env.NODE_ENV === 'production') {
    // Required so `secure` cookies work behind the host's reverse proxy.
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  app.use(requestLogger);
  app.use(express.json({ limit: '1mb' }));
  app.use(createSessionMiddleware());

  configurePassport();
  app.use(passport.initialize());
  app.use(passport.session());

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/jobs', jobsRouter);
  app.use('/api/applications', applicationsRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/extractions', createExtractionRouter(options.extraction));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
