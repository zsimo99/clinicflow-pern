-- ============================================================================
-- ClinicFlow - Idempotent Seed Data
-- 1 admin, 2 staff, 5 patients, 10 appointments (mix pending/confirmed/cancelled)
-- Demo credentials:
--   Admin : admin@clinicflow.ma      / Admin@1234
--   Staff : sara.staff@clinicflow.ma / Staff@1234
--   Staff : karim.staff@clinicflow.ma / Staff@1234
-- ============================================================================

BEGIN;

-- 1. Users (1 admin + 2 staff)
INSERT INTO users (id, full_name, email, password_hash, role, is_active)
VALUES
  (
    '11111111-1111-4111-8111-111111111101',
    'Dr. Nadia Benali',
    'admin@clinicflow.ma',
    crypt('Admin@1234', gen_salt('bf', 10)),
    'admin',
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'Sara El Mansouri',
    'sara.staff@clinicflow.ma',
    crypt('Staff@1234', gen_salt('bf', 10)),
    'staff',
    TRUE
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'Karim Tazi',
    'karim.staff@clinicflow.ma',
    crypt('Staff@1234', gen_salt('bf', 10)),
    'staff',
    TRUE
  )
ON CONFLICT (id) DO NOTHING;

-- 2. Patients (5 patients)
INSERT INTO patients (id, full_name, cin, phone, birth_date, address)
VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    'Youssef Berrada',
    'AB123456',
    '+212 6 12 34 56 78',
    DATE '1988-04-12',
    '14 Rue Abou Al Alaâ Al Maari, Casablanca'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'Salma Chraibi',
    'CD789012',
    '+212 6 23 45 67 89',
    DATE '1995-09-25',
    '88 Avenue Mohammed V, Rabat'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    'Omar Fassi Fihri',
    'EF345678',
    '+212 6 34 56 78 90',
    DATE '1976-01-19',
    '5 Résidence Les Jasmins, Marrakech'
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    'Khadija Alaoui',
    'GH901234',
    '+212 6 45 67 89 01',
    DATE '2001-07-03',
    '22 Boulevard Zerktouni, Casablanca'
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    'Mehdi Idrissi',
    'JK567890',
    '+212 6 56 78 90 12',
    DATE '1964-11-30',
    NULL
  )
ON CONFLICT (id) DO NOTHING;

-- 3. Appointments (10 appointments: 4 confirmed, 4 pending, 2 cancelled)
-- Dates are anchored to CURRENT_DATE so the Dashboard always displays today's schedule.
INSERT INTO appointments (id, patient_id, appointment_date, status, reason, notes, created_by)
VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '22222222-2222-4222-8222-222222222201',
    (CURRENT_DATE::timestamp + TIME '09:00') AT TIME ZONE 'UTC',
    'confirmed',
    'Consultation générale',
    'Premier bilan annuel de santé.',
    '11111111-1111-4111-8111-111111111102'
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '22222222-2222-4222-8222-222222222202',
    (CURRENT_DATE::timestamp + TIME '10:00') AT TIME ZONE 'UTC',
    'confirmed',
    'Suivi bilan sanguin',
    'Apporter les derniers résultats du laboratoire.',
    '11111111-1111-4111-8111-111111111102'
  ),
  (
    '33333333-3333-4333-8333-333333333303',
    '22222222-2222-4222-8222-222222222203',
    (CURRENT_DATE::timestamp + TIME '11:30') AT TIME ZONE 'UTC',
    'pending',
    'Contrôle tension artérielle',
    'À confirmer par téléphone avant 11h.',
    '11111111-1111-4111-8111-111111111103'
  ),
  (
    '33333333-3333-4333-8333-333333333304',
    '22222222-2222-4222-8222-222222222204',
    (CURRENT_DATE::timestamp + TIME '14:00') AT TIME ZONE 'UTC',
    'confirmed',
    'Consultation dermatologie',
    NULL,
    '11111111-1111-4111-8111-111111111101'
  ),
  (
    '33333333-3333-4333-8333-333333333305',
    '22222222-2222-4222-8222-222222222205',
    (CURRENT_DATE::timestamp + TIME '15:30') AT TIME ZONE 'UTC',
    'pending',
    'Renouvellement ordonnance',
    'Traitement chronique trimestriel.',
    '11111111-1111-4111-8111-111111111103'
  ),
  (
    '33333333-3333-4333-8333-333333333306',
    '22222222-2222-4222-8222-222222222201',
    (CURRENT_DATE::timestamp + TIME '16:30') AT TIME ZONE 'UTC',
    'cancelled',
    'Bilan cardiologique',
    'Reporté à la semaine prochaine à la demande du patient.',
    '11111111-1111-4111-8111-111111111102'
  ),
  (
    '33333333-3333-4333-8333-333333333307',
    '22222222-2222-4222-8222-222222222202',
    ((CURRENT_DATE + 1)::timestamp + TIME '09:30') AT TIME ZONE 'UTC',
    'pending',
    'Interprétation résultats analyses',
    NULL,
    '11111111-1111-4111-8111-111111111102'
  ),
  (
    '33333333-3333-4333-8333-333333333308',
    '22222222-2222-4222-8222-222222222203',
    ((CURRENT_DATE + 1)::timestamp + TIME '11:00') AT TIME ZONE 'UTC',
    'confirmed',
    'Suivi diabétologie',
    'Glycémie à jeun demandée.',
    '11111111-1111-4111-8111-111111111101'
  ),
  (
    '33333333-3333-4333-8333-333333333309',
    '22222222-2222-4222-8222-222222222204',
    ((CURRENT_DATE + 2)::timestamp + TIME '10:00') AT TIME ZONE 'UTC',
    'pending',
    'Visite de contrôle post-traitement',
    NULL,
    '11111111-1111-4111-8111-111111111103'
  ),
  (
    '33333333-3333-4333-8333-333333333310',
    '22222222-2222-4222-8222-222222222205',
    ((CURRENT_DATE - 1)::timestamp + TIME '14:30') AT TIME ZONE 'UTC',
    'cancelled',
    'Consultation médecine interne',
    'Patient absent, annulé sans frais.',
    '11111111-1111-4111-8111-111111111103'
  )
ON CONFLICT (id) DO NOTHING;

-- 4. Initial Audit Logs
INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, new_values, ip_address)
VALUES
  (
    '44444444-4444-4444-8444-444444444401',
    '11111111-1111-4111-8111-111111111101',
    'SYSTEM_SEED',
    'system',
    NULL,
    '{"users": 3, "patients": 5, "appointments": 10}'::jsonb,
    '127.0.0.1'
  )
ON CONFLICT (id) DO NOTHING;

COMMIT;

