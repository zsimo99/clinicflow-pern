import { env } from './env';

export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ClinicFlow API',
    version: '1.0.0',
    description:
      'API REST PERN pour la gestion des patients, rendez-vous, utilisateurs et statistiques de la clinique ClinicFlow.',
  },
  servers: [
    {
      url: `http://localhost:${env.PORT}`,
      description: 'Serveur local',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'CONFLICT' },
              message: { type: 'string' },
              details: { type: 'object', nullable: true },
            },
          },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          fullName: { type: 'string', example: 'Dr. Nadia Benali' },
          email: { type: 'string', format: 'email', example: 'admin@clinicflow.ma' },
          role: { type: 'string', enum: ['admin', 'staff'] },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Patient: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          fullName: { type: 'string', example: 'Youssef Berrada' },
          cin: { type: 'string', example: 'AB123456' },
          phone: { type: 'string', example: '+212 6 12 34 56 78' },
          birthDate: { type: 'string', format: 'date', example: '1988-04-12' },
          address: { type: 'string', nullable: true, example: '14 Rue Abou Al Alaâ Al Maari, Casablanca' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      PatientInput: {
        type: 'object',
        required: ['fullName', 'cin', 'phone', 'birthDate'],
        properties: {
          fullName: { type: 'string', example: 'Amina Bennani' },
          cin: { type: 'string', example: 'BK445566' },
          phone: { type: 'string', example: '+212 6 61 22 33 44' },
          birthDate: { type: 'string', format: 'date', example: '1992-06-15' },
          address: { type: 'string', nullable: true, example: 'Casablanca' },
        },
      },
      Appointment: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          patientId: { type: 'string', format: 'uuid' },
          patientName: { type: 'string' },
          patientCin: { type: 'string' },
          patientPhone: { type: 'string' },
          appointmentDate: { type: 'string', format: 'date-time' },
          status: { type: 'string', enum: ['pending', 'confirmed', 'cancelled'] },
          reason: { type: 'string', example: 'Consultation générale' },
          notes: { type: 'string', nullable: true },
          createdBy: { type: 'string', format: 'uuid' },
          createdByName: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AppointmentInput: {
        type: 'object',
        required: ['patientId', 'appointmentDate', 'reason'],
        properties: {
          patientId: { type: 'string', format: 'uuid' },
          appointmentDate: { type: 'string', format: 'date-time', example: '2026-12-31T10:00:00Z' },
          status: { type: 'string', enum: ['pending', 'confirmed', 'cancelled'], default: 'pending' },
          reason: { type: 'string', example: 'Suivi médical' },
          notes: { type: 'string', nullable: true },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 10 },
          total: { type: 'integer', example: 5 },
          totalPages: { type: 'integer', example: 1 },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'Vérifier la santé du serveur et de PostgreSQL',
        responses: {
          200: { description: 'Serveur et base de données opérationnels' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Connexion utilisateur (email + mot de passe)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'admin@clinicflow.ma' },
                  password: { type: 'string', example: 'Admin@1234' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Authentification réussie',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    token: { type: 'string' },
                    user: { $ref: '#/components/schemas/User' },
                  },
                },
              },
            },
          },
          400: { description: 'Données invalides' },
          401: { description: 'Identifiants invalides' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: "Récupérer le profil de l'utilisateur authentifié",
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Profil utilisateur',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { user: { $ref: '#/components/schemas/User' } },
                },
              },
            },
          },
          401: { description: 'Non authentifié' },
        },
      },
    },
    '/api/dashboard/stats': {
      get: {
        tags: ['Dashboard'],
        summary: 'Statistiques globales de la clinique et agenda du jour',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Indicateurs clés (patients, RDV du jour, pending, confirmed)',
          },
          401: { description: 'Non authentifié' },
        },
      },
    },
    '/api/patients': {
      get: {
        tags: ['Patients'],
        summary: 'Lister les patients avec recherche (fullName / CIN) et pagination',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Recherche sur nom complet ou CIN' },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
        ],
        responses: {
          200: { description: 'Liste paginée des patients' },
          401: { description: 'Non authentifié' },
        },
      },
      post: {
        tags: ['Patients'],
        summary: 'Créer un nouveau patient',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PatientInput' },
            },
          },
        },
        responses: {
          201: { description: 'Patient créé' },
          400: { description: 'Erreur de validation' },
          409: { description: 'CIN déjà utilisé' },
        },
      },
    },
    '/api/patients/{id}': {
      get: {
        tags: ['Patients'],
        summary: "Détails d'un patient et liste de ses rendez-vous",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Détails du patient et rendez-vous associés' },
          400: { description: 'UUID invalide' },
          404: { description: 'Patient introuvable' },
        },
      },
      put: {
        tags: ['Patients'],
        summary: 'Modifier un patient existant',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PatientInput' },
            },
          },
        },
        responses: {
          200: { description: 'Patient mis à jour' },
          400: { description: 'Données invalides' },
          404: { description: 'Patient introuvable' },
          409: { description: 'CIN déjà utilisé par un autre patient' },
        },
      },
      delete: {
        tags: ['Patients'],
        summary: 'Archiver (soft delete) un patient (admin uniquement)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Patient archivé' },
          403: { description: 'Réservé aux administrateurs' },
          404: { description: 'Patient introuvable' },
        },
      },
    },
    '/api/appointments': {
      get: {
        tags: ['Appointments'],
        summary: 'Lister les rendez-vous avec filtres date et statut',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'date', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Date YYYY-MM-DD' },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['pending', 'confirmed', 'cancelled'] } },
          { name: 'patientId', in: 'query', schema: { type: 'string', format: 'uuid' } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 50 } },
        ],
        responses: {
          200: { description: 'Liste des rendez-vous' },
        },
      },
      post: {
        tags: ['Appointments'],
        summary: 'Créer un rendez-vous (vérifie la règle des 30 min si confirmé)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/AppointmentInput' },
            },
          },
        },
        responses: {
          201: { description: 'Rendez-vous créé' },
          400: { description: 'Données invalides' },
          404: { description: 'Patient introuvable' },
          409: { description: 'Conflit : 2 rendez-vous confirmés dans une fenêtre de 30 minutes' },
        },
      },
    },
    '/api/appointments/{id}/status': {
      patch: {
        tags: ['Appointments'],
        summary: "Mettre à jour le statut d'un rendez-vous (vérifie la règle des 30 min si passage à confirmed)",
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['pending', 'confirmed', 'cancelled'] },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Statut mis à jour' },
          400: { description: 'Statut invalide' },
          404: { description: 'Rendez-vous introuvable' },
          409: { description: 'Conflit : 2 rendez-vous confirmés dans une fenêtre de 30 minutes' },
        },
      },
    },
    '/api/audit-logs': {
      get: {
        tags: ['Audit (Bonus)'],
        summary: "Consulter le journal d'audit (admin uniquement)",
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'entityType', in: 'query', schema: { type: 'string', enum: ['user', 'patient', 'appointment', 'system'] } },
        ],
        responses: {
          200: { description: "Entrées du journal d'audit" },
          403: { description: 'Réservé aux administrateurs' },
        },
      },
    },
  },
};

