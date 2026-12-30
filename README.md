# ClinicFlow — Gestion Patients & Rendez-vous (PERN)

Application web full-stack **PERN** (**PostgreSQL, Express, React, Node.js**) en TypeScript conçue pour gérer les **patients**, les **rendez-vous**, les **utilisateurs** (RBAC `admin` / `staff`), un **tableau de bord statistique** et un **journal d'audit**.

---

## Architecture & Livrables

```text
.
├── docs/
│   └── DATABASE_DESIGN.md         # Schéma ERD (Mermaid), contraintes, règles ON DELETE & indexation
├── database/
│   ├── migrations/
│   │   └── 001_initial_schema.sql # Extensions, ENUMs, tables, exclusion GiST 30 min, index & triggers
│   └── seed.sql                   # Jeu de données SQL idempotent (1 admin, 2 staff, 5 patients, 10 RDV)
├── backend/                       # API REST Express + TypeScript + PostgreSQL + Zod + JWT + Swagger
│   ├── src/
│   │   ├── config/                # env, db pool, OpenAPI/Swagger
│   │   ├── middlewares/           # auth (JWT), role (RBAC), validate (Zod), errorHandler
│   │   ├── validators/            # Schémas Zod (auth, patients, appointments)
│   │   ├── services/              # Logique métier + transactions + audit log
│   │   ├── controllers/           # Contrôleurs HTTP
│   │   ├── routes/                # Définition des routes REST
│   │   └── scripts/               # migrate.ts & seed.ts
│   └── tests/
│       └── api.test.ts            # Suite d'intégration Jest + Supertest
├── frontend/                      # SPA React 19 + Vite + TypeScript
│   └── src/
│       ├── context/               # AuthContext (JWT + /api/auth/me)
│       ├── services/              # Client API typé
│       ├── components/            # Layout, ModalDialog (<dialog>), ConfirmDialog, formulaires
│       └── pages/                 # Login, Dashboard, Patients, PatientDetail, Appointments, AuditLogs
└── docker-compose.yml             # Stack complète : postgres + backend + frontend (Nginx)
```

---

## Conception Base de Données & Fonctionnalités

Consultez le document complet dans [docs/DATABASE_DESIGN.md](./docs/DATABASE_DESIGN.md).

### Points clés implémentés
- **Conception DB solide** : UUID PK, ENUM PostgreSQL (`user_role`, `appointment_status`), `CHECK` constraints, unicité `patients.cin` insensible à la casse (`WHERE deleted_at IS NULL`), `ON DELETE RESTRICT` / `SET NULL` justifiés, index GIN `pg_trgm` pour la recherche `ILIKE`, **soft delete (`deleted_at`)** et table **`audit_logs`**.
- **Règle métier des 30 minutes (défense en profondeur)** : un patient ne peut pas avoir **2 rendez-vous confirmés dans une fenêtre de 30 minutes**. Vérifiée dans le service transactionnel (`409 Conflict`) **et** garantie au niveau PostgreSQL par une contrainte d'exclusion GiST (`btree_gist`) pour bloquer toute condition de course concurrente.
- **Authentification & RBAC** : hash `bcrypt`, JWT signé, middlewares `auth` et `role('admin')` (suppression/archivage patient et consultation du journal d'audit réservés aux admins).
- **Documentation OpenAPI / Swagger** : disponible sur `http://localhost:4000/api/docs` (spec JSON : `/api/docs.json`).
- **Tests d'intégration (Jest + Supertest)** : couverture complète de l'authentification, des rôles, du CRUD patients, pagination/recherche, dashboard, audit logs et de tous les cas limites de la fenêtre de 30 minutes.

---

## Comptes de démonstration (Seed)

Le seed insère **1 admin**, **2 staff**, **5 patients** et **10 rendez-vous** (`confirmed`, `pending`, `cancelled`) :

| Rôle | Nom | Email | Mot de passe |
| --- | --- | --- | --- |
| `admin` | Dr. Nadia Benali | `admin@clinicflow.ma` | `Admin@1234` |
| `staff` | Sara El Mansouri | `sara.staff@clinicflow.ma` | `Staff@1234` |
| `staff` | Karim Tazi | `karim.staff@clinicflow.ma` | `Staff@1234` |

---

## Démarrage rapide avec Docker Compose (recommandé)

```bash
cp .env.example .env
docker compose up --build -d
```

Le backend exécute automatiquement les migrations et le seed idempotent au démarrage :
- **Frontend React** : http://localhost:5173
- **API Backend** : http://localhost:4000/api/health
- **Swagger / OpenAPI** : http://localhost:4000/api/docs
- **PostgreSQL** : `localhost:5432` (`clinicflow` / `clinicflow_secret`)

Arrêter la stack :
```bash
docker compose down
# Ajouter -v pour réinitialiser le volume PostgreSQL
```

---

## Installation locale (sans Docker pour Node)

### Prérequis
- Node.js 20+ (testé sur Node 24)
- PostgreSQL 15+ (ou le service `postgres` via `docker compose up -d postgres`)

### 1. Variables d'environnement
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Variables principales (`backend/.env`) :
```env
NODE_ENV=development
PORT=4000
DATABASE_URL=postgresql://clinicflow:clinicflow_secret@localhost:5432/clinicflow
JWT_SECRET=clinicflow_super_secret_jwt_key_change_in_production_2026
JWT_EXPIRES_IN=8h
CORS_ORIGIN=http://localhost:5173,http://localhost:8080
BCRYPT_ROUNDS=10
```

### 2. Migrations & Seed PostgreSQL
```bash
cd backend
npm install
npm run migrate
npm run seed
```
*(Alternativement en SQL pur via `psql` : `psql "$DATABASE_URL" -f database/migrations/001_initial_schema.sql -f database/seed.sql`.)*

### 3. Lancer le Backend & le Frontend
```bash
# Terminal 1 — Backend (port 4000)
cd backend
npm run dev

# Terminal 2 — Frontend (port 5173)
cd frontend
npm install
npm run dev
```

---

## Exécuter les tests (Jest + Supertest)

Assurez-vous que PostgreSQL est démarré (ex. `docker compose up -d postgres`), puis :

```bash
cd backend
npm test
```

---

## Endpoints API REST

| Méthode | Endpoint | Accès | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Santé API + connexion PostgreSQL |
| `GET` | `/api/docs` | Public | Documentation interactive Swagger UI |
| `POST` | `/api/auth/login` | Public | Connexion email + mot de passe (JWT) |
| `GET` | `/api/auth/me` | Auth | Profil utilisateur courant |
| `GET` | `/api/dashboard/stats` | Auth | Total patients, RDV du jour, pending, confirmed + agenda |
| `POST` | `/api/patients` | Auth | Créer un patient (CIN unique) |
| `GET` | `/api/patients?search=&page=&limit=` | Auth | Liste paginée + recherche `fullName` / `CIN` |
| `GET` | `/api/patients/:id` | Auth | Détails patient + liste de ses rendez-vous |
| `PUT` | `/api/patients/:id` | Auth | Modifier un patient |
| `DELETE` | `/api/patients/:id` | **Admin** | Archiver un patient (soft delete) |
| `POST` | `/api/appointments` | Auth | Créer un rendez-vous (règle 30 min si confirmé) |
| `GET` | `/api/appointments?date=&status=` | Auth | Liste filtrée par date (`YYYY-MM-DD`) et statut |
| `PATCH` | `/api/appointments/:id/status` | Auth | Changer statut (`pending`/`confirmed`/`cancelled`) + règle 30 min |
| `GET` | `/api/audit-logs` | **Admin** | Journal d'audit paginé (Bonus) |

