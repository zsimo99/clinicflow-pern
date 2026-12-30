import { Router } from 'express';
import * as patientController from '../controllers/patient.controller';
import { auth } from '../middlewares/auth.middleware';
import { role } from '../middlewares/role.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import {
  createPatientSchema,
  listPatientsQuerySchema,
  patientIdParamsSchema,
  updatePatientSchema,
} from '../validators/patient.validator';

const router = Router();

router.use(auth);

router.post(
  '/',
  validate({ body: createPatientSchema }),
  asyncHandler(patientController.createPatient)
);

router.get(
  '/',
  validate({ query: listPatientsQuerySchema }),
  asyncHandler(patientController.listPatients)
);

router.get(
  '/:id',
  validate({ params: patientIdParamsSchema }),
  asyncHandler(patientController.getPatientById)
);

router.put(
  '/:id',
  validate({ params: patientIdParamsSchema, body: updatePatientSchema }),
  asyncHandler(patientController.updatePatient)
);

router.delete(
  '/:id',
  role('admin'),
  validate({ params: patientIdParamsSchema }),
  asyncHandler(patientController.deletePatient)
);

export default router;

