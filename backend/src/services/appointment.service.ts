import { PoolClient } from 'pg';
import { query, withTransaction } from '../config/db';
import { ConflictError, NotFoundError } from '../utils/errors';
import {
  AppointmentStatus,
  CreateAppointmentInput,
  ListAppointmentsQuery,
} from '../validators/appointment.validator';
import { logAudit } from './audit.service';

interface AppointmentRow {
  id: string;
  patient_id: string;
  patient_name: string;
  patient_cin: string;
  patient_phone: string;
  appointment_date: Date;
  status: AppointmentStatus;
  reason: string;
  notes: string | null;
  created_by: string;
  created_by_name: string;
  created_at: Date;
  updated_at: Date;
}

function mapAppointment(row: AppointmentRow) {
  return {
    id: row.id,
    patientId: row.patient_id,
    patientName: row.patient_name,
    patientCin: row.patient_cin,
    patientPhone: row.patient_phone,
    appointmentDate: row.appointment_date,
    status: row.status,
    reason: row.reason,
    notes: row.notes,
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Mandatory business rule:
 * A patient cannot have 2 confirmed appointments within a 30-minute window.
 * Enforced here at the service layer (for clear error details) AND reinforced at the
 * PostgreSQL layer via GiST exclusion constraint `uq_no_confirmed_overlap_30min`.
 */
async function assertNoConfirmedOverlap30Min(
  client: PoolClient,
  patientId: string,
  appointmentDateIso: string,
  excludeAppointmentId?: string
): Promise<void> {
  const conflictRes = await client.query<{ id: string; appointment_date: Date; reason: string }>(
    `SELECT id, appointment_date, reason
     FROM appointments
     WHERE patient_id = $1
       AND status = 'confirmed'
       AND deleted_at IS NULL
       AND ($3::uuid IS NULL OR id <> $3::uuid)
       AND appointment_date > ($2::timestamptz - INTERVAL '30 minutes')
       AND appointment_date < ($2::timestamptz + INTERVAL '30 minutes')
     LIMIT 1`,
    [patientId, appointmentDateIso, excludeAppointmentId ?? null]
  );

  if (conflictRes.rows.length > 0) {
    const conflict = conflictRes.rows[0];
    throw new ConflictError(
      'Conflit de rendez-vous : ce patient possède déjà un rendez-vous confirmé dans une fenêtre de 30 minutes.',
      {
        conflictingAppointmentId: conflict.id,
        conflictingAppointmentDate: conflict.appointment_date,
      }
    );
  }
}

async function fetchHydratedAppointment(
  id: string,
  client?: PoolClient
): Promise<ReturnType<typeof mapAppointment>> {
  const sql = `
    SELECT
      a.id,
      a.patient_id,
      p.full_name AS patient_name,
      p.cin AS patient_cin,
      p.phone AS patient_phone,
      a.appointment_date,
      a.status,
      a.reason,
      a.notes,
      a.created_by,
      u.full_name AS created_by_name,
      a.created_at,
      a.updated_at
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    JOIN users u ON u.id = a.created_by
    WHERE a.id = $1 AND a.deleted_at IS NULL
  `;
  const res = client
    ? await client.query<AppointmentRow>(sql, [id])
    : await query<AppointmentRow>(sql, [id]);

  if (!res.rows[0]) {
    throw new NotFoundError('Rendez-vous introuvable.');
  }
  return mapAppointment(res.rows[0]);
}

export async function createAppointment(
  input: CreateAppointmentInput,
  actorId: string,
  ipAddress?: string
) {
  return withTransaction(async (client) => {
    const patientRes = await client.query<{ id: string }>(
      `SELECT id FROM patients WHERE id = $1 AND deleted_at IS NULL`,
      [input.patientId]
    );
    if (patientRes.rows.length === 0) {
      throw new NotFoundError('Patient introuvable.');
    }

    if (input.status === 'confirmed') {
      await assertNoConfirmedOverlap30Min(client, input.patientId, input.appointmentDate);
    }

    const insertRes = await client.query<{ id: string }>(
      `INSERT INTO appointments (patient_id, appointment_date, status, reason, notes, created_by)
       VALUES ($1, $2::timestamptz, $3::appointment_status, $4, $5, $6)
       RETURNING id`,
      [
        input.patientId,
        input.appointmentDate,
        input.status,
        input.reason,
        input.notes,
        actorId,
      ]
    );

    const appointment = await fetchHydratedAppointment(insertRes.rows[0].id, client);

    await logAudit(
      {
        userId: actorId,
        action: 'APPOINTMENT_CREATE',
        entityType: 'appointment',
        entityId: appointment.id,
        newValues: {
          patientId: appointment.patientId,
          appointmentDate: appointment.appointmentDate,
          status: appointment.status,
          reason: appointment.reason,
        },
        ipAddress,
      },
      client
    );

    return appointment;
  });
}

export async function listAppointments(params: ListAppointmentsQuery) {
  const { date, status, patientId, page, limit } = params;
  const offset = (page - 1) * limit;

  const conditions = ['a.deleted_at IS NULL', 'p.deleted_at IS NULL'];
  const values: unknown[] = [];

  if (date) {
    values.push(date);
    conditions.push(`(a.appointment_date AT TIME ZONE 'UTC')::date = $${values.length}::date`);
  }

  if (status) {
    values.push(status);
    conditions.push(`a.status = $${values.length}::appointment_status`);
  }

  if (patientId) {
    values.push(patientId);
    conditions.push(`a.patient_id = $${values.length}::uuid`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countRes = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     ${whereClause}`,
    values
  );
  const total = Number(countRes.rows[0]?.count ?? 0);

  const dataValues = [...values, limit, offset];
  const dataRes = await query<AppointmentRow>(
    `SELECT
       a.id,
       a.patient_id,
       p.full_name AS patient_name,
       p.cin AS patient_cin,
       p.phone AS patient_phone,
       a.appointment_date,
       a.status,
       a.reason,
       a.notes,
       a.created_by,
       u.full_name AS created_by_name,
       a.created_at,
       a.updated_at
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN users u ON u.id = a.created_by
     ${whereClause}
     ORDER BY a.appointment_date ASC
     LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
    dataValues
  );

  return {
    data: dataRes.rows.map(mapAppointment),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function updateAppointmentStatus(
  id: string,
  newStatus: AppointmentStatus,
  actorId: string,
  ipAddress?: string
) {
  return withTransaction(async (client) => {
    const existingRes = await client.query<{
      id: string;
      patient_id: string;
      appointment_date: Date;
      status: AppointmentStatus;
    }>(
      `SELECT id, patient_id, appointment_date, status
       FROM appointments
       WHERE id = $1 AND deleted_at IS NULL
       FOR UPDATE`,
      [id]
    );

    const existing = existingRes.rows[0];
    if (!existing) {
      throw new NotFoundError('Rendez-vous introuvable.');
    }

    if (newStatus === 'confirmed' && existing.status !== 'confirmed') {
      await assertNoConfirmedOverlap30Min(
        client,
        existing.patient_id,
        existing.appointment_date.toISOString(),
        existing.id
      );
    }

    await client.query(
      `UPDATE appointments
       SET status = $1::appointment_status
       WHERE id = $2`,
      [newStatus, id]
    );

    const updated = await fetchHydratedAppointment(id, client);

    await logAudit(
      {
        userId: actorId,
        action: 'APPOINTMENT_STATUS_UPDATE',
        entityType: 'appointment',
        entityId: id,
        oldValues: { status: existing.status },
        newValues: { status: newStatus },
        ipAddress,
      },
      client
    );

    return updated;
  });
}

