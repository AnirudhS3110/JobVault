import morgan from 'morgan';
import type { RequestHandler } from 'express';
import { env } from '../config/env.js';

export const requestLogger: RequestHandler = morgan(
  env.NODE_ENV === 'production' ? 'combined' : 'dev',
  { skip: () => env.NODE_ENV === 'test' },
);
