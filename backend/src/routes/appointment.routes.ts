import { Router } from 'express';
import * as appointmentController from '../controllers/appointment.controller';
import { auth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import {
  appointmentIdParamsSchema,
  createAppointmentSchema,
  listAppointmentsQuerySchema,
  updateAppointmentStatusSchema,
} from '../validators/appointment.validator';

const router = Router();

router.use(auth);

router.post(
  '/',
  validate({ body: createAppointmentSchema }),
  asyncHandler(appointmentController.createAppointment)
);

router.get(
  '/',
  validate({ query: listAppointmentsQuerySchema }),
  asyncHandler(appointmentController.listAppointments)
);

router.patch(
  '/:id/status',
  validate({ params: appointmentIdParamsSchema, body: updateAppointmentStatusSchema }),
  asyncHandler(appointmentController.updateAppointmentStatus)
);

export default router;

