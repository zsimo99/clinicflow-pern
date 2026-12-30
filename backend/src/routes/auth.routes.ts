import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { auth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import { loginSchema } from '../validators/auth.validator';

const router = Router();

router.post('/login', validate({ body: loginSchema }), asyncHandler(authController.login));
router.get('/me', auth, asyncHandler(authController.me));

export default router;

