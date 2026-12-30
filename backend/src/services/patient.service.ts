import { query, withTransaction } from '../config/db';
import { ConflictError, NotFoundError } from '../utils/errors';
import {
  CreatePatientInput,
  ListPatientsQuery,
  UpdatePatientInput,
} from '../validators/patient.validator';
import { logAudit } from './audit.service';

interface PatientRow {
  id: string;
  full_name: string;
  cin: string;
  phone: string;
  birth_date: Date | string;
  address: string | null;
  created_at: Date;
  updated_at: Date;
}

interface PatientAppointmentRow {
  id: string;
  patient_id: string;
  appointment_date: Date;
  status: 'pending' | 'confirmed' | 'cancelled';
  reason: string;
  notes: string | null;
  created_by: string;
  created_by_name: string;
  created_at: Date;
  updated_at: Date;
}

function formatDateOnly(val: Date | string): string {
  if (typeof val === 'string') return val.slice(0, 10);
  const year = val.getFullYear();
  const month = String(val.getMonth() + 1).padStart(2, '0');
  const day = String(val.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function mapPatient(row: PatientRow) {
  return {
    id: row.id,
    fullName: row.full_name,
    cin: row.cin,
    phone: row.phone,
    birthDate: formatDateOnly(row.birth_date),
    address: row.address,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function createPatient(
  input: CreatePatientInput,
  actorId: string,
  ipAddress?: string
) {
  return withTransaction(async (client) => {
    const existing = await client.query<{ id: string }>(
      `SELECT id FROM patients WHERE UPPER(cin) = UPPER($1) AND deleted_at IS NULL`,
      [input.cin]
    );
    if (existing.rows.length > 0) {
      throw new ConflictError('Un patient avec ce numéro CIN existe déjà.');
    }

    const result = await client.query<PatientRow>(
      `INSERT INTO patients (full_name, cin, phone, birth_date, address)
       VALUES ($1, $2, $3, $4::date, $5)
       RETURNING id, full_name, cin, phone, birth_date, address, created_at, updated_at`,
      [input.fullName, input.cin, input.phone, input.birthDate, input.address]
    );

    const patient = mapPatient(result.rows[0]);

    await logAudit(
      {
        userId: actorId,
        action: 'PATIENT_CREATE',
        entityType: 'patient',
        entityId: patient.id,
        newValues: patient,
        ipAddress,
      },
      client
    );

    return patient;
  });
}

export async function listPatients(params: ListPatientsQuery) {
  const { search, page, limit } = params;
  const offset = (page - 1) * limit;

  const conditions = ['p.deleted_at IS NULL'];
  const values: unknown[] = [];

  if (search) {
    values.push(`%${search}%`);
    const idx = values.length;
    conditions.push(`(p.full_name ILIKE $${idx} OR p.cin ILIKE $${idx})`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countResult = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM patients p ${whereClause}`,
    values
  );
  const total = Number(countResult.rows[0]?.count ?? 0);

  const dataValues = [...values, limit, offset];
  const dataResult = await query<PatientRow & { appointments_count: string }>(
    `SELECT
       p.id,
       p.full_name,
       p.cin,
       p.phone,
       p.birth_date,
       p.address,
       p.created_at,
       p.updated_at,
       (
         SELECT COUNT(*)::text
         FROM appointments a
         WHERE a.patient_id = p.id AND a.deleted_at IS NULL
       ) AS appointments_count
     FROM patients p
     ${whereClause}
     ORDER BY p.created_at DESC, p.full_name ASC
     LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
    dataValues
  );

  return {
    data: dataResult.rows.map((row) => ({
      ...mapPatient(row),
      appointmentsCount: Number(row.appointments_count ?? 0),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getPatientById(id: string) {
  const patientRes = await query<PatientRow>(
    `SELECT id, full_name, cin, phone, birth_date, address, created_at, updated_at
     FROM patients
     WHERE id = $1 AND deleted_at IS NULL`,
    [id]
  );

  const row = patientRes.rows[0];
  if (!row) {
    throw new NotFoundError('Patient introuvable.');
  }

  const appointmentsRes = await query<PatientAppointmentRow>(
    `SELECT
       a.id,
       a.patient_id,
       a.appointment_date,
       a.status,
       a.reason,
       a.notes,
       a.created_by,
       u.full_name AS created_by_name,
       a.created_at,
       a.updated_at
     FROM appointments a
     JOIN users u ON u.id = a.created_by
     WHERE a.patient_id = $1 AND a.deleted_at IS NULL
     ORDER BY a.appointment_date DESC`,
    [id]
  );

  return {
    patient: mapPatient(row),
    appointments: appointmentsRes.rows.map((a) => ({
      id: a.id,
      patientId: a.patient_id,
      appointmentDate: a.appointment_date,
      status: a.status,
      reason: a.reason,
      notes: a.notes,
      createdBy: a.created_by,
      createdByName: a.created_by_name,
      createdAt: a.created_at,
      updatedAt: a.updated_at,
    })),
  };
}

export async function updatePatient(
  id: string,
  input: UpdatePatientInput,
  actorId: string,
  ipAddress?: string
) {
  return withTransaction(async (client) => {
    const existingRes = await client.query<PatientRow>(
      `SELECT id, full_name, cin, phone, birth_date, address, created_at, updated_at
       FROM patients
       WHERE id = $1 AND deleted_at IS NULL
       FOR UPDATE`,
      [id]
    );

    const existingRow = existingRes.rows[0];
    if (!existingRow) {
      throw new NotFoundError('Patient introuvable.');
    }

    const cinConflict = await client.query<{ id: string }>(
      `SELECT id FROM patients
       WHERE UPPER(cin) = UPPER($1) AND id <> $2 AND deleted_at IS NULL`,
      [input.cin, id]
    );
    if (cinConflict.rows.length > 0) {
      throw new ConflictError('Un autre patient utilise déjà ce numéro CIN.');
    }

    const updatedRes = await client.query<PatientRow>(
      `UPDATE patients
       SET full_name = $1,
           cin = $2,
           phone = $3,
           birth_date = $4::date,
           address = $5
       WHERE id = $6
       RETURNING id, full_name, cin, phone, birth_date, address, created_at, updated_at`,
      [input.fullName, input.cin, input.phone, input.birthDate, input.address, id]
    );

    const oldPatient = mapPatient(existingRow);
    const updatedPatient = mapPatient(updatedRes.rows[0]);

    await logAudit(
      {
        userId: actorId,
        action: 'PATIENT_UPDATE',
        entityType: 'patient',
        entityId: id,
        oldValues: oldPatient,
        newValues: updatedPatient,
        ipAddress,
      },
      client
    );

    return updatedPatient;
  });
}

export async function deletePatient(id: string, actorId: string, ipAddress?: string) {
  return withTransaction(async (client) => {
    const existingRes = await client.query<PatientRow>(
      `SELECT id, full_name, cin, phone, birth_date, address, created_at, updated_at
       FROM patients
       WHERE id = $1 AND deleted_at IS NULL
       FOR UPDATE`,
      [id]
    );

    const existingRow = existingRes.rows[0];
    if (!existingRow) {
      throw new NotFoundError('Patient introuvable.');
    }

    // Soft-delete patient and archive associated active appointments to preserve audit trail
    await client.query(
      `UPDATE appointments
       SET deleted_at = NOW()
       WHERE patient_id = $1 AND deleted_at IS NULL`,
      [id]
    );

    await client.query(
      `UPDATE patients
       SET deleted_at = NOW()
       WHERE id = $1`,
      [id]
    );

    await logAudit(
      {
        userId: actorId,
        action: 'PATIENT_SOFT_DELETE',
        entityType: 'patient',
        entityId: id,
        oldValues: mapPatient(existingRow),
        newValues: { deleted: true },
        ipAddress,
      },
      client
    );

    return { id, message: 'Patient archivé avec succès.' };
  });
}

