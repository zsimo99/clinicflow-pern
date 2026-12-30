import { Router } from 'express';
import * as dashboardController from '../controllers/dashboard.controller';
import { auth } from '../middlewares/auth.middleware';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(auth);

router.get('/stats', asyncHandler(dashboardController.getStats));

export default router;

