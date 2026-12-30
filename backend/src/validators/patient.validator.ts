import { z } from 'zod';

const emptyToUndefined = (val: unknown) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const isValidBirthDate = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return false;
  }
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const minUtc = Date.UTC(1900, 0, 1);
  return date.getTime() <= todayUtc && date.getTime() >= minUtc;
};

const patientFieldsSchema = z.object({
  fullName: z
    .string({ required_error: 'Le nom complet est requis.' })
    .trim()
    .min(2, 'Le nom complet doit contenir au moins 2 caractères.')
    .max(150, 'Le nom complet ne peut pas dépasser 150 caractères.'),
  cin: z
    .string({ required_error: 'Le numéro CIN est requis.' })
    .trim()
    .min(3, 'Le numéro CIN doit contenir au moins 3 caractères.')
    .max(30, 'Le numéro CIN ne peut pas dépasser 30 caractères.')
    .regex(/^[A-Za-z0-9-]+$/, 'Le CIN ne doit contenir que des lettres, chiffres ou tirets.')
    .transform((v) => v.toUpperCase()),
  phone: z
    .string({ required_error: 'Le numéro de téléphone est requis.' })
    .trim()
    .min(6, 'Le numéro de téléphone doit contenir au moins 6 caractères.')
    .max(30, 'Le numéro de téléphone ne peut pas dépasser 30 caractères.')
    .regex(/^[0-9+\-\s().]+$/, 'Format de téléphone invalide.'),
  birthDate: z
    .string({ required_error: 'La date de naissance est requise.' })
    .trim()
    .refine(isValidBirthDate, 'Date de naissance invalide (format YYYY-MM-DD, non future).'),
  address: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === undefined || val === null) return null;
      const trimmed = val.trim();
      return trimmed.length === 0 ? null : trimmed;
    })
    .refine((val) => val === null || val.length <= 300, "L'adresse ne peut pas dépasser 300 caractères."),
});

// Normalize optional uppercase `CIN` key to `cin` for full spec compatibility
const normalizeCinKey = (raw: unknown) => {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (obj.cin === undefined && obj.CIN !== undefined) {
      return { ...obj, cin: obj.CIN };
    }
  }
  return raw;
};

export const createPatientSchema = z.preprocess(normalizeCinKey, patientFieldsSchema);
export const updatePatientSchema = z.preprocess(normalizeCinKey, patientFieldsSchema);

export const patientIdParamsSchema = z.object({
  id: z.string().uuid('Identifiant patient invalide (UUID attendu).'),
});

export const listPatientsQuerySchema = z.object({
  search: z.preprocess(emptyToUndefined, z.string().trim().max(100).optional()),
  page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).default(10)),
});

export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
export type ListPatientsQuery = z.infer<typeof listPatientsQuerySchema>;

