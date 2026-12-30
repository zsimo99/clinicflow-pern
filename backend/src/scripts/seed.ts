import bcrypt from 'bcrypt';
import { pool } from '../config/db';
import { env } from '../config/env';

const USERS = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    fullName: 'Dr. Nadia Benali',
    email: 'admin@clinicflow.ma',
    password: 'Admin@1234',
    role: 'admin',
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    fullName: 'Sara El Mansouri',
    email: 'sara.staff@clinicflow.ma',
    password: 'Staff@1234',
    role: 'staff',
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    fullName: 'Karim Tazi',
    email: 'karim.staff@clinicflow.ma',
    password: 'Staff@1234',
    role: 'staff',
  },
] as const;

const PATIENTS = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    fullName: 'Youssef Berrada',
    cin: 'AB123456',
    phone: '+212 6 12 34 56 78',
    birthDate: '1988-04-12',
    address: '14 Rue Abou Al Alaâ Al Maari, Casablanca',
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    fullName: 'Salma Chraibi',
    cin: 'CD789012',
    phone: '+212 6 23 45 67 89',
    birthDate: '1995-09-25',
    address: '88 Avenue Mohammed V, Rabat',
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    fullName: 'Omar Fassi Fihri',
    cin: 'EF345678',
    phone: '+212 6 34 56 78 90',
    birthDate: '1976-01-19',
    address: '5 Résidence Les Jasmins, Marrakech',
  },
  {
    id: '22222222-2222-4222-8222-222222222204',
    fullName: 'Khadija Alaoui',
    cin: 'GH901234',
    phone: '+212 6 45 67 89 01',
    birthDate: '2001-07-03',
    address: '22 Boulevard Zerktouni, Casablanca',
  },
  {
    id: '22222222-2222-4222-8222-222222222205',
    fullName: 'Mehdi Idrissi',
    cin: 'JK567890',
    phone: '+212 6 56 78 90 12',
    birthDate: '1964-11-30',
    address: null,
  },
] as const;

function utcAtOffset(dayOffset: number, hour: number, minute: number): string {
  const now = new Date();
  const date = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + dayOffset,
      hour,
      minute,
      0,
      0
    )
  );
  return date.toISOString();
}

export async function runSeed(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Seed Users (1 admin + 2 staff) using real bcrypt hashing
    for (const user of USERS) {
      const passwordHash = await bcrypt.hash(user.password, env.BCRYPT_ROUNDS);
      await client.query(
        `INSERT INTO users (id, full_name, email, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, $5::user_role, TRUE)
         ON CONFLICT (id) DO NOTHING`,
        [user.id, user.fullName, user.email, passwordHash, user.role]
      );
    }

    // 2. Seed Patients (5 patients)
    for (const patient of PATIENTS) {
      await client.query(
        `INSERT INTO patients (id, full_name, cin, phone, birth_date, address)
         VALUES ($1, $2, $3, $4, $5::date, $6)
         ON CONFLICT (id) DO NOTHING`,
        [
          patient.id,
          patient.fullName,
          patient.cin,
          patient.phone,
          patient.birthDate,
          patient.address,
        ]
      );
    }

    // 3. Seed Appointments (10 appointments: 4 confirmed, 4 pending, 2 cancelled)
    const appointments = [
      {
        id: '33333333-3333-4333-8333-333333333301',
        patientId: PATIENTS[0].id,
        appointmentDate: utcAtOffset(0, 9, 0),
        status: 'confirmed',
        reason: 'Consultation générale',
        notes: 'Premier bilan annuel de santé.',
        createdBy: USERS[1].id,
      },
      {
        id: '33333333-3333-4333-8333-333333333302',
        patientId: PATIENTS[1].id,
        appointmentDate: utcAtOffset(0, 10, 0),
        status: 'confirmed',
        reason: 'Suivi bilan sanguin',
        notes: 'Apporter les derniers résultats du laboratoire.',
        createdBy: USERS[1].id,
      },
      {
        id: '33333333-3333-4333-8333-333333333303',
        patientId: PATIENTS[2].id,
        appointmentDate: utcAtOffset(0, 11, 30),
        status: 'pending',
        reason: 'Contrôle tension artérielle',
        notes: 'À confirmer par téléphone avant 11h.',
        createdBy: USERS[2].id,
      },
      {
        id: '33333333-3333-4333-8333-333333333304',
        patientId: PATIENTS[3].id,
        appointmentDate: utcAtOffset(0, 14, 0),
        status: 'confirmed',
        reason: 'Consultation dermatologie',
        notes: null,
        createdBy: USERS[0].id,
      },
      {
        id: '33333333-3333-4333-8333-333333333305',
        patientId: PATIENTS[4].id,
        appointmentDate: utcAtOffset(0, 15, 30),
        status: 'pending',
        reason: 'Renouvellement ordonnance',
        notes: 'Traitement chronique trimestriel.',
        createdBy: USERS[2].id,
      },
      {
        id: '33333333-3333-4333-8333-333333333306',
        patientId: PATIENTS[0].id,
        appointmentDate: utcAtOffset(0, 16, 30),
        status: 'cancelled',
        reason: 'Bilan cardiologique',
        notes: 'Reporté à la semaine prochaine à la demande du patient.',
        createdBy: USERS[1].id,
      },
      {
        id: '33333333-3333-4333-8333-333333333307',
        patientId: PATIENTS[1].id,
        appointmentDate: utcAtOffset(1, 9, 30),
        status: 'pending',
        reason: 'Interprétation résultats analyses',
        notes: null,
        createdBy: USERS[1].id,
      },
      {
        id: '33333333-3333-4333-8333-333333333308',
        patientId: PATIENTS[2].id,
        appointmentDate: utcAtOffset(1, 11, 0),
        status: 'confirmed',
        reason: 'Suivi diabétologie',
        notes: 'Glycémie à jeun demandée.',
        createdBy: USERS[0].id,
      },
      {
        id: '33333333-3333-4333-8333-333333333309',
        patientId: PATIENTS[3].id,
        appointmentDate: utcAtOffset(2, 10, 0),
        status: 'pending',
        reason: 'Visite de contrôle post-traitement',
        notes: null,
        createdBy: USERS[2].id,
      },
      {
        id: '33333333-3333-4333-8333-333333333310',
        patientId: PATIENTS[4].id,
        appointmentDate: utcAtOffset(-1, 14, 30),
        status: 'cancelled',
        reason: 'Consultation médecine interne',
        notes: 'Patient absent, annulé sans frais.',
        createdBy: USERS[2].id,
      },
    ];

    for (const appt of appointments) {
      await client.query(
        `INSERT INTO appointments (id, patient_id, appointment_date, status, reason, notes, created_by)
         VALUES ($1, $2, $3::timestamptz, $4::appointment_status, $5, $6, $7)
         ON CONFLICT (id) DO NOTHING`,
        [
          appt.id,
          appt.patientId,
          appt.appointmentDate,
          appt.status,
          appt.reason,
          appt.notes,
          appt.createdBy,
        ]
      );
    }

    // 4. Initial audit log entry
    await client.query(
      `INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, new_values, ip_address)
       VALUES (
         '44444444-4444-4444-8444-444444444401',
         $1,
         'SYSTEM_SEED',
         'system',
         NULL,
         '{"users": 3, "patients": 5, "appointments": 10}'::jsonb,
         '127.0.0.1'
       )
       ON CONFLICT (id) DO NOTHING`,
      [USERS[0].id]
    );

    await client.query('COMMIT');
    console.log('[Seed] Seeded 1 admin, 2 staff, 5 patients, and 10 appointments successfully.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  runSeed()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Seed] Seed failed:', err);
      await pool.end();
      process.exit(1);
    });
}

