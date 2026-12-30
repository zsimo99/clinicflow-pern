import { z } from 'zod';

const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

export const appointmentStatusEnum = z.enum(['pending', 'confirmed', 'cancelled']);
export type AppointmentStatus = z.infer<typeof appointmentStatusEnum>;

export const createAppointmentSchema = z.object({
  patientId: z
    .string({ required_error: 'Le patient est requis.' })
    .uuid('Identifiant patient invalide (UUID attendu).'),
  appointmentDate: z
    .string({ required_error: 'La date et heure du rendez-vous sont requises.' })
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Date de rendez-vous invalide (format ISO 8601 attendu).')
    .transform((val) => new Date(val).toISOString()),
  status: appointmentStatusEnum.optional().default('pending'),
  reason: z
    .string({ required_error: 'Le motif du rendez-vous est requis.' })
    .trim()
    .min(2, 'Le motif doit contenir au moins 2 caractères.')
    .max(255, 'Le motif ne peut pas dépasser 255 caractères.'),
  notes: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === null) return null;
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((val) => val === null || val.length <= 2000, 'Les notes ne peuvent pas dépasser 2000 caractères.'),
});

export const updateAppointmentStatusSchema = z.object({
  status: appointmentStatusEnum,
});

export const appointmentIdParamsSchema = z.object({
  id: z.string().uuid('Identifiant de rendez-vous invalide (UUID attendu).'),
});

export const listAppointmentsQuerySchema = z.object({
  date: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date invalide (YYYY-MM-DD attendu).')
      .optional()
  ),
  status: z.preprocess(emptyToUndefined, appointmentStatusEnum.optional()),
  patientId: z.preprocess(
    emptyToUndefined,
    z.string().uuid('Identifiant patient invalide (UUID attendu).').optional()
  ),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(50)),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentStatusInput = z.infer<typeof updateAppointmentStatusSchema>;
export type ListAppointmentsQuery = z.infer<typeof listAppointmentsQuerySchema>;

