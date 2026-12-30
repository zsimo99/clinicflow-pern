import bcrypt from 'bcrypt';
import { query } from '../config/db';
import { UnauthorizedError } from '../utils/errors';
import { signToken } from '../utils/jwt';
import { UserRole } from '../types/express';
import { logAudit } from './audit.service';

interface UserRow {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  is_active: boolean;
  created_at: Date;
}

export async function login(email: string, password: string, ipAddress?: string) {
  const result = await query<UserRow>(
    `SELECT id, full_name, email, password_hash, role, is_active, created_at
     FROM users
     WHERE LOWER(email) = LOWER($1) AND deleted_at IS NULL`,
    [email]
  );

  const user = result.rows[0];
  if (!user || !user.is_active) {
    throw new UnauthorizedError('Email ou mot de passe incorrect.');
  }

  const passwordValid = await bcrypt.compare(password, user.password_hash);
  if (!passwordValid) {
    throw new UnauthorizedError('Email ou mot de passe incorrect.');
  }

  const token = signToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    fullName: user.full_name,
  });

  await logAudit({
    userId: user.id,
    action: 'USER_LOGIN',
    entityType: 'user',
    entityId: user.id,
    newValues: { email: user.email, role: user.role },
    ipAddress,
  });

  return {
    token,
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      role: user.role,
      createdAt: user.created_at,
    },
  };
}

export async function getCurrentUser(userId: string) {
  const result = await query<Omit<UserRow, 'password_hash'>>(
    `SELECT id, full_name, email, role, is_active, created_at
     FROM users
     WHERE id = $1 AND deleted_at IS NULL`,
    [userId]
  );

  const user = result.rows[0];
  if (!user || !user.is_active) {
    throw new UnauthorizedError('Utilisateur introuvable.');
  }

  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    createdAt: user.created_at,
  };
}

