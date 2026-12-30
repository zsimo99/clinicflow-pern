import { Router } from 'express';
import * as auditController from '../controllers/audit.controller';
import { auth } from '../middlewares/auth.middleware';
import { role } from '../middlewares/role.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(auth, role('admin'));

router.get(
  '/',
  validate({ query: auditController.listAuditLogsQuerySchema }),
  asyncHandler(auditController.listAuditLogs)
);

export default router;

