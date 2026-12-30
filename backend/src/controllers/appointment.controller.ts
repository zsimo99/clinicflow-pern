import { Request, Response } from 'express';
import * as appointmentService from '../services/appointment.service';
import {
  CreateAppointmentInput,
  ListAppointmentsQuery,
  UpdateAppointmentStatusInput,
} from '../validators/appointment.validator';

export async function createAppointment(req: Request, res: Response): Promise<void> {
  const input = req.body as CreateAppointmentInput;
  const appointment = await appointmentService.createAppointment(input, req.user!.id, req.ip);
  res.status(201).json({ appointment });
}

export async function listAppointments(req: Request, res: Response): Promise<void> {
  const queryParams = req.query as unknown as ListAppointmentsQuery;
  const result = await appointmentService.listAppointments(queryParams);
  res.status(200).json(result);
}

export async function updateAppointmentStatus(req: Request, res: Response): Promise<void> {
  const { status } = req.body as UpdateAppointmentStatusInput;
  const appointment = await appointmentService.updateAppointmentStatus(
    String(req.params.id),
    status,
    req.user!.id,
    req.ip
  );
  res.status(200).json({ appointment });
}
