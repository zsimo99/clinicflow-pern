import request from 'supertest';
import { app } from '../src/app';
import { pool } from '../src/config/db';
import { runMigrations } from '../src/scripts/migrate';
import { runSeed } from '../src/scripts/seed';

describe('ClinicFlow REST API Integration Suite', () => {
  let adminToken: string;
  let staffToken: string;

  beforeAll(async () => {
    await runMigrations();
    // Clean existing rows before deterministic seeding
    await pool.query('TRUNCATE TABLE audit_logs, appointments, patients, users RESTART IDENTITY CASCADE');
    await runSeed();

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@clinicflow.ma', password: 'Admin@1234' });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;

    const staffLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'sara.staff@clinicflow.ma', password: 'Staff@1234' });
    expect(staffLogin.status).toBe(200);
    staffToken = staffLogin.body.token;
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('System & Swagger', () => {
    it('GET /api/health returns database connected', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.database).toBe('connected');
    });

    it('GET /api/docs.json serves valid OpenAPI 3.0 spec', async () => {
      const res = await request(app).get('/api/docs.json');
      expect(res.status).toBe(200);
      expect(res.body.openapi).toBe('3.0.3');
      expect(res.body.paths['/api/patients']).toBeDefined();
    });

    it('returns 404 for unknown routes', async () => {
      const res = await request(app).get('/api/non-existent');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  describe('Auth & Roles', () => {
    it('rejects invalid credentials with 401', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@clinicflow.ma', password: 'WrongPassword!' });
      expect(res.status).toBe(401);
    });

    it('validates login input with 400 on malformed email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: '' });
      expect(res.status).toBe(400);
    });

    it('rejects missing JWT with 401 on protected routes', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('returns current authenticated user on GET /api/auth/me', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('admin@clinicflow.ma');
      expect(res.body.user.role).toBe('admin');
    });
  });

  describe('Patients CRUD, Search, Pagination & RBAC', () => {
    let createdPatientId: string;

    it('lists seeded patients with pagination and search', async () => {
      const res = await request(app)
        .get('/api/patients?search=&page=1&limit=3')
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(3);
      expect(res.body.pagination.total).toBe(5);
      expect(res.body.pagination.totalPages).toBe(2);

      // Search by CIN
      const searchCin = await request(app)
        .get('/api/patients?search=AB123')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(searchCin.status).toBe(200);
      expect(searchCin.body.data).toHaveLength(1);
      expect(searchCin.body.data[0].fullName).toBe('Youssef Berrada');

      // Search by fullName
      const searchName = await request(app)
        .get('/api/patients?search=chraibi')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(searchName.status).toBe(200);
      expect(searchName.body.data).toHaveLength(1);
      expect(searchName.body.data[0].cin).toBe('CD789012');
    });

    it('creates a new patient and enforces unique CIN (case-insensitive)', async () => {
      const createRes = await request(app)
        .post('/api/patients')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          fullName: 'Amina Bennani',
          cin: 'bk998877',
          phone: '+212 6 77 88 99 00',
          birthDate: '1993-05-10',
          address: '42 Rue de la Liberté, Casablanca',
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.patient.cin).toBe('BK998877');
      createdPatientId = createRes.body.patient.id;

      // Duplicate CIN (different casing) -> 409 Conflict
      const dupRes = await request(app)
        .post('/api/patients')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          fullName: 'Autre Patient',
          CIN: 'BK998877',
          phone: '+212 6 00 11 22 33',
          birthDate: '1990-01-01',
        });
      expect(dupRes.status).toBe(409);
    });

    it('returns patient details with appointments and handles invalid/missing UUIDs', async () => {
      const badUuid = await request(app)
        .get('/api/patients/not-a-uuid')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(badUuid.status).toBe(400);

      const missing = await request(app)
        .get('/api/patients/99999999-9999-4999-8999-999999999999')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(missing.status).toBe(404);

      const detail = await request(app)
        .get('/api/patients/22222222-2222-4222-8222-222222222201')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(detail.status).toBe(200);
      expect(detail.body.patient.cin).toBe('AB123456');
      expect(Array.isArray(detail.body.appointments)).toBe(true);
      expect(detail.body.appointments.length).toBeGreaterThanOrEqual(2);
    });

    it('updates a patient', async () => {
      const res = await request(app)
        .put(`/api/patients/${createdPatientId}`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          fullName: 'Amina Bennani-Alami',
          cin: 'BK998877',
          phone: '+212 6 77 88 99 11',
          birthDate: '1993-05-10',
          address: '',
        });

      expect(res.status).toBe(200);
      expect(res.body.patient.fullName).toBe('Amina Bennani-Alami');
      expect(res.body.patient.address).toBeNull();
    });

    it('forbids staff from deleting a patient (403) and allows admin soft delete (200)', async () => {
      const staffDelete = await request(app)
        .delete(`/api/patients/${createdPatientId}`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(staffDelete.status).toBe(403);

      const adminDelete = await request(app)
        .delete(`/api/patients/${createdPatientId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDelete.status).toBe(200);

      // Soft-deleted patient is no longer returned
      const afterDelete = await request(app)
        .get(`/api/patients/${createdPatientId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(afterDelete.status).toBe(404);
    });
  });

  describe('Appointments & 30-Minute Confirmed Overlap Business Rule', () => {
    const patientA = '22222222-2222-4222-8222-222222222201';
    const patientB = '22222222-2222-4222-8222-222222222202';
    const baseDate = '2027-06-15';
    let firstConfirmedId: string;
    let conflictingPendingId: string;

    it('allows creating a confirmed appointment and rejects another confirmed appointment within ±30 minutes', async () => {
      // Base confirmed appointment at 10:00Z
      const first = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patientA,
          appointmentDate: `${baseDate}T10:00:00.000Z`,
          status: 'confirmed',
          reason: 'Consultation initiale',
        });
      expect(first.status).toBe(201);
      firstConfirmedId = first.body.appointment.id;

      // 15 minutes AFTER -> MUST FAIL with 409
      const after15 = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patientA,
          appointmentDate: `${baseDate}T10:15:00.000Z`,
          status: 'confirmed',
          reason: 'Conflit +15 min',
        });
      expect(after15.status).toBe(409);

      // 29 minutes BEFORE -> MUST FAIL with 409
      const before29 = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patientA,
          appointmentDate: `${baseDate}T09:31:00.000Z`,
          status: 'confirmed',
          reason: 'Conflit -29 min',
        });
      expect(before29.status).toBe(409);

      // Exact 30 minutes AFTER (adjacent slot) -> MUST SUCCEED
      const after30 = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patientA,
          appointmentDate: `${baseDate}T10:30:00.000Z`,
          status: 'confirmed',
          reason: 'Créneau adjacent +30 min',
        });
      expect(after30.status).toBe(201);

      // Different patient at exact same time (10:00Z) -> MUST SUCCEED
      const otherPatient = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patientB,
          appointmentDate: `${baseDate}T10:00:00.000Z`,
          status: 'confirmed',
          reason: 'Autre patient même créneau',
        });
      expect(otherPatient.status).toBe(201);
    });

    it('allows pending appointment inside 30-min window, blocks confirming it, and allows confirming after original is cancelled', async () => {
      // Pending appointment 10 minutes after confirmed 10:00Z -> ALLOWED
      const pending = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patientA,
          appointmentDate: `${baseDate}T10:10:00.000Z`,
          status: 'pending',
          reason: 'En attente de confirmation',
        });
      expect(pending.status).toBe(201);
      conflictingPendingId = pending.body.appointment.id;

      // Attempting to confirm while 10:00Z and 10:30Z are confirmed -> REJECTED (409)
      const tryConfirm = await request(app)
        .patch(`/api/appointments/${conflictingPendingId}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'confirmed' });
      expect(tryConfirm.status).toBe(409);

      // Create another pending appointment at 09:45Z (only conflicts with 10:00Z, NOT 10:30Z)
      const pendingEarly = await request(app)
        .post('/api/appointments')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          patientId: patientA,
          appointmentDate: `${baseDate}T09:45:00.000Z`,
          status: 'pending',
          reason: 'RDV 09:45',
        });
      expect(pendingEarly.status).toBe(201);

      // Confirming 09:45Z fails while 10:00Z is confirmed
      const blockedEarly = await request(app)
        .patch(`/api/appointments/${pendingEarly.body.appointment.id}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'confirmed' });
      expect(blockedEarly.status).toBe(409);

      // Cancel 10:00Z first
      const cancelFirst = await request(app)
        .patch(`/api/appointments/${firstConfirmedId}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'cancelled' });
      expect(cancelFirst.status).toBe(200);
      expect(cancelFirst.body.appointment.status).toBe('cancelled');

      // Now confirming 09:45Z succeeds (45 minutes before 10:30Z!)
      const confirmEarly = await request(app)
        .patch(`/api/appointments/${pendingEarly.body.appointment.id}/status`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ status: 'confirmed' });
      expect(confirmEarly.status).toBe(200);
      expect(confirmEarly.body.appointment.status).toBe('confirmed');
    });

    it('enforces the 30-minute confirmed overlap rule at the PostgreSQL database level (GiST exclusion constraint)', async () => {
      // Directly attempt an overlapping confirmed INSERT bypassing the service layer -> PG must reject with 23P01
      await expect(
        pool.query(
          `INSERT INTO appointments (patient_id, appointment_date, status, reason, created_by)
           VALUES ($1, $2::timestamptz, 'confirmed', 'Direct SQL conflict test', $3)`,
          [
            patientA,
            `${baseDate}T10:40:00.000Z`, // 10 min after confirmed 10:30Z
            '11111111-1111-4111-8111-111111111101',
          ]
        )
      ).rejects.toMatchObject({ code: '23P01' });
    });

    it('filters appointments by date and status cleanly (including empty query params)', async () => {
      const all = await request(app)
        .get('/api/appointments?date=&status=')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(all.status).toBe(200);
      expect(all.body.data.length).toBeGreaterThanOrEqual(10);

      const filtered = await request(app)
        .get(`/api/appointments?date=${baseDate}&status=confirmed`)
        .set('Authorization', `Bearer ${staffToken}`);
      expect(filtered.status).toBe(200);
      expect(filtered.body.data.length).toBe(3);
      for (const appt of filtered.body.data) {
        expect(appt.status).toBe('confirmed');
        expect(appt.appointmentDate.startsWith(baseDate)).toBe(true);
      }
    });
  });

  describe('Dashboard Stats & Admin Audit Logs', () => {
    it('returns accurate dashboard statistics', async () => {
      const res = await request(app)
        .get('/api/dashboard/stats')
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      expect(typeof res.body.totalPatients).toBe('number');
      expect(res.body.totalPatients).toBe(5);
      expect(res.body.todayAppointments).toBeGreaterThanOrEqual(6);
      expect(res.body.pendingCount).toBeGreaterThanOrEqual(4);
      expect(res.body.confirmedCount).toBeGreaterThanOrEqual(4);
      expect(Array.isArray(res.body.todaySchedule)).toBe(true);
    });

    it('restricts audit logs to admin role and returns recorded events', async () => {
      const staffRes = await request(app)
        .get('/api/audit-logs')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(staffRes.status).toBe(403);

      const adminRes = await request(app)
        .get('/api/audit-logs?limit=10')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.data.length).toBeGreaterThan(0);
    });
  });
});

