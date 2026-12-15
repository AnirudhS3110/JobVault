import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

interface ErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

interface ParsedError {
  statusCode: number;
  code: string;
  message: string;
  details?: unknown;
}

/** Shape of errors raised by the body parser (http-errors). */
interface BodyParserError extends Error {
  type?: string;
  status?: number;
}

function toParsedError(err: unknown): ParsedError {
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    };
  }

  if (err instanceof ZodError) {
    return {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    };
  }

  if (err instanceof Error) {
    const bodyError = err as BodyParserError;
    if (bodyError.type === 'entity.parse.failed') {
      return { statusCode: 400, code: 'INVALID_JSON', message: 'Request body is not valid JSON' };
    }
    if (bodyError.type === 'entity.too.large') {
      return { statusCode: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' };
    }
  }

  return {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred',
  };
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.path}`));
};

// Express identifies error handlers by their four-argument signature.
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const parsed = toParsedError(err);

  if (parsed.statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }

  const body: ErrorBody = {
    success: false,
    error: {
      code: parsed.code,
      message: parsed.message,
      ...(parsed.details !== undefined && { details: parsed.details }),
    },
  };

  res.status(parsed.statusCode).json(body);
};
