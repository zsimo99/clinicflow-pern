import { Request, Response } from 'express';
import { z } from 'zod';
import * as auditService from '../services/audit.service';

const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

export const listAuditLogsQuerySchema = z.object({
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(20)),
  entityType: z.preprocess(
    emptyToUndefined,
    z.enum(['user', 'patient', 'appointment', 'system']).optional()
  ),
});

export async function listAuditLogs(req: Request, res: Response): Promise<void> {
  const { page, limit, entityType } = req.query as unknown as z.infer<
    typeof listAuditLogsQuerySchema
  >;
  const result = await auditService.listAuditLogs({ page, limit, entityType });
  res.status(200).json(result);
}

