export type UserRole = 'admin' | 'staff';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

