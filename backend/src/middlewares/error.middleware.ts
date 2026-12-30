import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

interface PgError extends Error {
  code?: string;
  constraint?: string;
  detail?: string;
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route introuvable : ${req.method} ${req.originalUrl}`,
    },
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Données invalides.',
        details: err.flatten().fieldErrors,
      },
    });
    return;
  }

  // Handle malformed JSON body from express.json()
  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Corps JSON mal formé.',
      },
    });
    return;
  }

  const pgErr = err as PgError;

  // PostgreSQL error codes mapped cleanly to HTTP status codes
  if (pgErr?.code === '23505') {
    const isCin = pgErr.constraint?.includes('cin');
    const isEmail = pgErr.constraint?.includes('email');
    res.status(409).json({
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: isCin
          ? 'Un patient avec ce numéro CIN existe déjà.'
          : isEmail
          ? 'Un utilisateur avec cet email existe déjà.'
          : 'Conflit d’unicité sur une ressource existante.',
      },
    });
    return;
  }

  if (pgErr?.code === '23P01') {
    res.status(409).json({
      error: {
        code: 'APPOINTMENT_CONFLICT_30MIN',
        message:
          'Conflit de rendez-vous : ce patient possède déjà un rendez-vous confirmé dans une fenêtre de 30 minutes.',
      },
    });
    return;
  }

  if (pgErr?.code === '22P02') {
    res.status(400).json({
      error: {
        code: 'INVALID_IDENTIFIER',
        message: 'Identifiant ou format de donnée invalide.',
      },
    });
    return;
  }

  if (pgErr?.code === '23503') {
    res.status(400).json({
      error: {
        code: 'FOREIGN_KEY_VIOLATION',
        message: 'Référence vers une ressource inexistante.',
      },
    });
    return;
  }

  if (pgErr?.code === '23514') {
    res.status(400).json({
      error: {
        code: 'CHECK_VIOLATION',
        message: 'Les données ne respectent pas les contraintes de validation.',
      },
    });
    return;
  }

  if (env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err);
  }

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Une erreur interne est survenue. Veuillez réessayer ultérieurement.',
    },
  });
}

