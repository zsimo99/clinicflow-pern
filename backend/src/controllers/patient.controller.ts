import { Request, Response } from 'express';
import * as patientService from '../services/patient.service';
import {
  CreatePatientInput,
  ListPatientsQuery,
  UpdatePatientInput,
} from '../validators/patient.validator';

export async function createPatient(req: Request, res: Response): Promise<void> {
  const input = req.body as CreatePatientInput;
  const patient = await patientService.createPatient(input, req.user!.id, req.ip);
  res.status(201).json({ patient });
}

export async function listPatients(req: Request, res: Response): Promise<void> {
  const queryParams = req.query as unknown as ListPatientsQuery;
  const result = await patientService.listPatients(queryParams);
  res.status(200).json(result);
}

export async function getPatientById(req: Request, res: Response): Promise<void> {
  const result = await patientService.getPatientById(String(req.params.id));
  res.status(200).json(result);
}

export async function updatePatient(req: Request, res: Response): Promise<void> {
  const input = req.body as UpdatePatientInput;
  const patient = await patientService.updatePatient(
    String(req.params.id),
    input,
    req.user!.id,
    req.ip
  );
  res.status(200).json({ patient });
}

export async function deletePatient(req: Request, res: Response): Promise<void> {
  const result = await patientService.deletePatient(String(req.params.id), req.user!.id, req.ip);
  res.status(200).json(result);
}
