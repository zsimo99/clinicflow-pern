export type UserRole = 'admin' | 'staff';

export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface Patient {
  id: string;
  fullName: string;
  cin: string;
  phone: string;
  birthDate: string;
  address: string | null;
  createdAt: string;
  updatedAt: string;
  appointmentsCount?: number;
}

export interface PatientPayload {
  fullName: string;
  cin: string;
  phone: string;
  birthDate: string;
  address?: string | null;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName?: string;
  patientCin?: string;
  patientPhone?: string;
  appointmentDate: string;
  status: AppointmentStatus;
  reason: string;
  notes: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAppointmentPayload {
  patientId: string;
  appointmentDate: string;
  status?: AppointmentStatus;
  reason: string;
  notes?: string | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface DashboardStats {
  totalPatients: number;
  todayAppointments: number;
  pendingCount: number;
  confirmedCount: number;
  cancelledCount: number;
  todaySchedule: Array<{
    id: string;
    patientId: string;
    patientName: string;
    patientCin: string;
    appointmentDate: string;
    status: AppointmentStatus;
    reason: string;
    notes: string | null;
  }>;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

