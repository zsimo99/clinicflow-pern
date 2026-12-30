import { Request, Response } from 'express';
import * as dashboardService from '../services/dashboard.service';

export async function getStats(_req: Request, res: Response): Promise<void> {
  const stats = await dashboardService.getDashboardStats();
  res.status(200).json(stats);
}

