import { query } from '../config/db';
import { AppointmentStatus } from '../validators/appointment.validator';

interface StatsRow {
  total_patients: string;
  today_appointments: string;
  pending_count: string;
  confirmed_count: string;
  cancelled_count: string;
}

interface TodayScheduleRow {
  id: string;
  patient_id: string;
  patient_name: string;
  patient_cin: string;
  appointment_date: Date;
  status: AppointmentStatus;
  reason: string;
  notes: string | null;
}

export async function getDashboardStats() {
  const [statsRes, scheduleRes] = await Promise.all([
    query<StatsRow>(
      `SELECT
         (SELECT COUNT(*)::text FROM patients WHERE deleted_at IS NULL) AS total_patients,
         (SELECT COUNT(*)::text
          FROM appointments a
          JOIN patients p ON p.id = a.patient_id
          WHERE a.deleted_at IS NULL
            AND p.deleted_at IS NULL
            AND (a.appointment_date AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date
         ) AS today_appointments,
         (SELECT COUNT(*)::text
          FROM appointments a
          JOIN patients p ON p.id = a.patient_id
          WHERE a.deleted_at IS NULL AND p.deleted_at IS NULL AND a.status = 'pending'
         ) AS pending_count,
         (SELECT COUNT(*)::text
          FROM appointments a
          JOIN patients p ON p.id = a.patient_id
          WHERE a.deleted_at IS NULL AND p.deleted_at IS NULL AND a.status = 'confirmed'
         ) AS confirmed_count,
         (SELECT COUNT(*)::text
          FROM appointments a
          JOIN patients p ON p.id = a.patient_id
          WHERE a.deleted_at IS NULL AND p.deleted_at IS NULL AND a.status = 'cancelled'
         ) AS cancelled_count`
    ),
    query<TodayScheduleRow>(
      `SELECT
         a.id,
         a.patient_id,
         p.full_name AS patient_name,
         p.cin AS patient_cin,
         a.appointment_date,
         a.status,
         a.reason,
         a.notes
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       WHERE a.deleted_at IS NULL
         AND p.deleted_at IS NULL
         AND (a.appointment_date AT TIME ZONE 'UTC')::date = (NOW() AT TIME ZONE 'UTC')::date
       ORDER BY a.appointment_date ASC`
    ),
  ]);

  const stats = statsRes.rows[0];

  return {
    totalPatients: Number(stats?.total_patients ?? 0),
    todayAppointments: Number(stats?.today_appointments ?? 0),
    pendingCount: Number(stats?.pending_count ?? 0),
    confirmedCount: Number(stats?.confirmed_count ?? 0),
    cancelledCount: Number(stats?.cancelled_count ?? 0),
    todaySchedule: scheduleRes.rows.map((row) => ({
      id: row.id,
      patientId: row.patient_id,
      patientName: row.patient_name,
      patientCin: row.patient_cin,
      appointmentDate: row.appointment_date,
      status: row.status,
      reason: row.reason,
      notes: row.notes,
    })),
  };
}

