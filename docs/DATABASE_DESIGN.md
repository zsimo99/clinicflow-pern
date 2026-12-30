# ClinicFlow — Conception de la Base de Données (PostgreSQL)

## 1. Vue d'ensemble

La base de données **ClinicFlow** est conçue pour une clinique médicale gérant des **utilisateurs** (`admin` / `staff`), des **patients**, des **rendez-vous** et un **journal d'audit** (`audit_logs`).

Principes directeurs :
- **Identifiants UUID (`UUID` PK)** générés par `gen_random_uuid()` pour éviter l'énumération séquentielle des ressources dans l'API REST.
- **Intégrité référentielle stricte** (`FOREIGN KEY` avec règles `ON DELETE` explicites et justifiées).
- **Contraintes métier directement en base** : ENUM PostgreSQL (`user_role`, `appointment_status`), `CHECK` constraints, unicité insensible à la casse du `CIN` pour les patients actifs, et **contrainte d'exclusion GiST** garantissant la règle des 30 minutes même sous accès concurrents.
- **Soft Delete (`deleted_at`)** sur les tables métiers (`users`, `patients`, `appointments`) afin de préserver l'historique clinique et la traçabilité légale.
- **Audit Log (`audit_logs`)** enregistrant les actions critiques avec états avant/après (`JSONB`).
- **Performance de recherche et pagination** via index trigrammes `pg_trgm` (GIN) et index B-tree partiels (`WHERE deleted_at IS NULL`).

---

## 2. Schéma Entité-Association (ERD)

```mermaid
erDiagram
    USERS {
        uuid id PK "DEFAULT gen_random_uuid()"
        varchar full_name "NOT NULL"
        varchar email "UNIQUE (active, lowercase)"
        text password_hash "NOT NULL (bcrypt)"
        user_role role "ENUM('admin','staff')"
        boolean is_active "DEFAULT TRUE"
        timestamptz created_at "DEFAULT NOW()"
        timestamptz updated_at "DEFAULT NOW()"
        timestamptz deleted_at "NULL (soft delete)"
    }

    PATIENTS {
        uuid id PK "DEFAULT gen_random_uuid()"
        varchar full_name "NOT NULL"
        varchar cin "UNIQUE (active, uppercase)"
        varchar phone "NOT NULL"
        date birth_date "NOT NULL, <= CURRENT_DATE"
        text address "NULL (optionnel)"
        timestamptz created_at "DEFAULT NOW()"
        timestamptz updated_at "DEFAULT NOW()"
        timestamptz deleted_at "NULL (soft delete)"
    }

    APPOINTMENTS {
        uuid id PK "DEFAULT gen_random_uuid()"
        uuid patient_id FK "NOT NULL -> patients.id"
        timestamptz appointment_date "NOT NULL"
        appointment_status status "ENUM('pending','confirmed','cancelled')"
        varchar reason "NOT NULL"
        text notes "NULL (optionnel)"
        uuid created_by FK "NOT NULL -> users.id"
        timestamptz created_at "DEFAULT NOW()"
        timestamptz updated_at "DEFAULT NOW()"
        timestamptz deleted_at "NULL (soft delete)"
    }

    AUDIT_LOGS {
        uuid id PK "DEFAULT gen_random_uuid()"
        uuid user_id FK "NULL -> users.id"
        varchar action "NOT NULL"
        varchar entity_type "NOT NULL"
        uuid entity_id "NULL"
        jsonb old_values "NULL"
        jsonb new_values "NULL"
        varchar ip_address "NULL"
        timestamptz created_at "DEFAULT NOW()"
    }

    PATIENTS ||--o{ APPOINTMENTS : "possède (1-N)"
    USERS ||--o{ APPOINTMENTS : "crée (1-N)"
    USERS ||--o{ AUDIT_LOGS : "déclenche (1-N)"
```

---

## 3. Justification des Relations (1-1, 1-N, N-N)

| Relation | Cardinalité | Clé étrangère | Règle `ON DELETE` | Justification métier |
| --- | --- | --- | --- | --- |
| `patients` → `appointments` | **1-N** | `appointments.patient_id → patients.id` | `ON DELETE RESTRICT` | Un patient peut prendre plusieurs rendez-vous au fil du temps, mais un rendez-vous concerne toujours un seul patient. `RESTRICT` empêche la destruction silencieuse de l'historique des consultations en cas de suppression physique accidentelle ; la suppression métier passe par le soft delete (`deleted_at`). |
| `users` → `appointments` | **1-N** | `appointments.created_by → users.id` | `ON DELETE RESTRICT` | Un membre du personnel (`admin` ou `staff`) crée plusieurs rendez-vous, et chaque rendez-vous trace son créateur unique. `RESTRICT` préserve la responsabilité administrative ; un compte utilisateur désactivé utilise `is_active = false` / `deleted_at`. |
| `users` → `audit_logs` | **1-N** | `audit_logs.user_id → users.id` | `ON DELETE SET NULL` | Un utilisateur génère de nombreuses entrées de journal. `SET NULL` garantit que les traces d'audit restent intactes et consultables même si une purge RGPD supprimait physiquement un utilisateur. |
| **Relations 1-1** | *Non retenue en V1* | — | — | Toutes les informations d'un patient (`full_name`, `cin`, `phone`, `birth_date`, `address`) sont consultées ensemble. Une table 1-1 (ex. `patient_medical_records` pour dossier médical sensible) pourra être ajoutée en V2 sans altérer `patients`. |
| **Relations N-N** | *Non retenue en V1* | — | — | Le périmètre clinique MVP associe un rendez-vous à un motif (`reason`). En V2, une table de jonction `appointment_services (appointment_id, service_id)` ou `patient_tags` s'intégrerait naturellement en N-N. |

---

## 4. Contraintes et Règles Métier

### 4.1 Types ENUM PostgreSQL
- `user_role` : `'admin'`, `'staff'`
- `appointment_status` : `'pending'`, `'confirmed'`, `'cancelled'`

L'utilisation d'ENUM natifs garantit un stockage compact et interdit toute valeur hors domaine au niveau du moteur SQL.

### 4.2 Unicité du CIN avec Soft Delete
- Index unique partiel : `uq_patients_cin_active ON patients (UPPER(cin)) WHERE deleted_at IS NULL`
- **Justification** :
  1. Empêche les doublons de casse (`ab123456` vs `AB123456`).
  2. Reste compatible avec le **soft delete** : si un administrateur archive par erreur un dossier patient, le CIN peut être réutilisé lors d'une recréation tout en maintenant une unicité absolue sur tous les dossiers actifs.
  3. L'API normalise également le `cin` (trim + majuscules) avant persistance.

### 4.3 Règle métier obligatoire : Fenêtre de 30 minutes entre 2 rendez-vous confirmés
> *« Un patient ne peut pas avoir 2 rendez-vous confirmés dans une fenêtre de 30 minutes. »*

Cette règle est appliquée **à deux niveaux** (défense en profondeur) :

1. **Niveau applicatif (Service layer)** : avant toute création en statut `confirmed` ou toute transition vers `confirmed`, le service vérifie qu'aucun autre rendez-vous actif (`deleted_at IS NULL`) et `confirmed` du même patient n'existe dans l'intervalle strict `]appointment_date - 30 min, appointment_date + 30 min[` (en excluant le rendez-vous courant lors d'une mise à jour). En cas de conflit, l'API renvoie `409 Conflict` avec un message explicite.
2. **Niveau base de données (PostgreSQL Exclusion Constraint avec `btree_gist`)** :
   - Fonction `IMMUTABLE` `clinicflow_confirmed_window(ts TIMESTAMPTZ)` retournant l'intervalle semi-ouvert `[ts, ts + 30 min)` calculé en UTC sans ambiguïté DST.
   - Contrainte :
     ```sql
     CONSTRAINT uq_no_confirmed_overlap_30min
       EXCLUDE USING gist (
         patient_id WITH =,
         clinicflow_confirmed_window(appointment_date) WITH &&
       )
       WHERE (status = 'confirmed' AND deleted_at IS NULL)
     ```
   - **Propriété mathématique** : deux intervalles `[t1, t1 + 30m)` et `[t2, t2 + 30m)` se chevauchent si et seulement si `|t1 - t2| < 30 minutes`. Ainsi :
     - `10:00` et `10:25` → chevauchement → **REFUSÉ** (même sous 2 requêtes HTTP simultanées).
     - `10:00` et `10:30` → créneaux consécutifs adjacents → **AUTORISÉ**.
     - `10:00 (confirmed)` et `10:15 (pending)` → **AUTORISÉ** tant que le second reste `pending`, mais sa confirmation ultérieure sera **REFUSÉE**.
     - Si le premier passe à `cancelled`, le second peut alors être confirmé.

### 4.4 Autres contraintes `CHECK`
- `patients.birth_date <= CURRENT_DATE AND patients.birth_date >= DATE '1900-01-01'`
- Chaînes obligatoires non vides après `btrim(...)` (`full_name`, `cin`, `phone`, `reason`).
- Validation de format d'email sur `users.email`.

---

## 5. Stratégie d'Indexation & Performance

| Table | Index | Type | Colonnes / Prédicat | Cas d'usage optimisé |
| --- | --- | --- | --- | --- |
| `users` | `uq_users_email_active` | B-tree Unique Partiel | `(LOWER(email)) WHERE deleted_at IS NULL` | `POST /api/auth/login` (lookup O(log n)) |
| `patients` | `uq_patients_cin_active` | B-tree Unique Partiel | `(UPPER(cin)) WHERE deleted_at IS NULL` | Unicité CIN + recherche exacte |
| `patients` | `idx_patients_full_name_trgm` | GIN (`pg_trgm`) | `(full_name gin_trgm_ops) WHERE deleted_at IS NULL` | `GET /api/patients?search=...` (`ILIKE '%...%'`) |
| `patients` | `idx_patients_cin_trgm` | GIN (`pg_trgm`) | `(cin gin_trgm_ops) WHERE deleted_at IS NULL` | `GET /api/patients?search=...` par préfixe ou sous-chaîne CIN |
| `patients` | `idx_patients_created_at_active` | B-tree Partiel | `(created_at DESC) WHERE deleted_at IS NULL` | Liste paginée triée par date de création |
| `appointments` | `idx_appointments_date_status` | B-tree Partiel | `(appointment_date, status) WHERE deleted_at IS NULL` | `GET /api/appointments?date=&status=` & stats du jour |
| `appointments` | `idx_appointments_patient_date` | B-tree Partiel | `(patient_id, appointment_date DESC) WHERE deleted_at IS NULL` | Page détails patient + historique RDV |
| `appointments` | `idx_appointments_status_active` | B-tree Partiel | `(status) WHERE deleted_at IS NULL` | Agrégats Dashboard (`pending`, `confirmed`) |
| `appointments` | `uq_no_confirmed_overlap_30min` | GiST Exclusion | `(patient_id, clinicflow_confirmed_window(appointment_date))` | Détection instantanée des conflits 30 min |
| `audit_logs` | `idx_audit_logs_entity` | B-tree | `(entity_type, entity_id)` | Historique d'un patient / rendez-vous |
| `audit_logs` | `idx_audit_logs_created_at` | B-tree | `(created_at DESC)` | Flux chronologique d'audit admin |

---

## 6. Stratégie de Soft Delete & Triggers

- Un trigger `BEFORE UPDATE` (`clinicflow_set_updated_at`) met automatiquement à jour `updated_at = NOW()` sur `users`, `patients` et `appointments`.
- Lorsqu'un administrateur supprime un patient (`DELETE /api/patients/:id`), la transaction :
  1. Marque `patients.deleted_at = NOW()`.
  2. Annule / soft-delete les rendez-vous futurs ou associés du patient si nécessaire (ici nous marquons `appointments.deleted_at = NOW()` pour les rendez-vous du patient supprimé afin d'éviter des rendez-vous orphelins sur le dashboard tout en conservant les enregistrements intacts en base pour audit).
  3. Insère une entrée dans `audit_logs` avec l'état complet du patient avant archivage.

