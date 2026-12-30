import type {
  Appointment,
  AppointmentStatus,
  AuditLog,
  CreateAppointmentPayload,
  DashboardStats,
  Pagination,
  Patient,
  PatientPayload,
  User,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'clinicflow_token';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    code?: string,
    details?: Record<string, string[]>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const errObj = data?.error;
    throw new ApiError(
      response.status,
      errObj?.message || 'Une erreur est survenue lors de la requête.',
      errObj?.code,
      errObj?.details
    );
  }

  return data as T;
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<{ token: string; user: User }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    me: () => request<{ user: User }>('/auth/me'),
  },

  dashboard: {
    getStats: () => request<DashboardStats>('/dashboard/stats'),
  },

  patients: {
    list: (params: { search?: string; page?: number; limit?: number } = {}) => {
      const sp = new URLSearchParams();
      if (params.search !== undefined) sp.set('search', params.search);
      if (params.page !== undefined) sp.set('page', String(params.page));
      if (params.limit !== undefined) sp.set('limit', String(params.limit));
      return request<{ data: Patient[]; pagination: Pagination }>(
        `/patients?${sp.toString()}`
      );
    },
    getById: (id: string) =>
      request<{ patient: Patient; appointments: Appointment[] }>(`/patients/${id}`),
    create: (payload: PatientPayload) =>
      request<{ patient: Patient }>('/patients', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    update: (id: string, payload: PatientPayload) =>
      request<{ patient: Patient }>(`/patients/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) =>
      request<{ id: string; message: string }>(`/patients/${id}`, {
        method: 'DELETE',
      }),
  },

  appointments: {
    list: (params: { date?: string; status?: string; patientId?: string } = {}) => {
      const sp = new URLSearchParams();
      if (params.date) sp.set('date', params.date);
      if (params.status) sp.set('status', params.status);
      if (params.patientId) sp.set('patientId', params.patientId);
      const qs = sp.toString();
      return request<{ data: Appointment[]; pagination: Pagination }>(
        `/appointments${qs ? `?${qs}` : ''}`
      );
    },
    create: (payload: CreateAppointmentPayload) =>
      request<{ appointment: Appointment }>('/appointments', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    updateStatus: (id: string, status: AppointmentStatus) =>
      request<{ appointment: Appointment }>(`/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
  },

  auditLogs: {
    list: (params: { page?: number; limit?: number; entityType?: string } = {}) => {
      const sp = new URLSearchParams();
      if (params.page) sp.set('page', String(params.page));
      if (params.limit) sp.set('limit', String(params.limit));
      if (params.entityType) sp.set('entityType', params.entityType);
      return request<{ data: AuditLog[]; pagination: Pagination }>(
        `/audit-logs?${sp.toString()}`
      );
    },
  },
};

