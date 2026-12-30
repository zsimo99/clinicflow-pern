import { NextFunction, Request, Response } from 'express';
import { query } from '../config/db';
import { UnauthorizedError } from '../utils/errors';
import { verifyToken } from '../utils/jwt';
import { UserRole } from '../types/express';

interface UserRow {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
}

export async function auth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Token JWT manquant ou format invalide.');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedError('Token JWT manquant.');
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      throw new UnauthorizedError('Token JWT invalide ou expiré.');
    }

    const result = await query<UserRow>(
      `SELECT id, full_name, email, role, is_active
       FROM users
       WHERE id = $1 AND deleted_at IS NULL`,
      [decoded.sub]
    );

    const user = result.rows[0];
    if (!user || !user.is_active) {
      throw new UnauthorizedError('Compte utilisateur introuvable ou désactivé.');
    }

    req.user = {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    next(error);
  }
}

