import { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { LoginInput } from '../validators/auth.validator';

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as LoginInput;
  const result = await authService.login(email, password, req.ip);
  res.status(200).json(result);
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await authService.getCurrentUser(req.user!.id);
  res.status(200).json({ user });
}

