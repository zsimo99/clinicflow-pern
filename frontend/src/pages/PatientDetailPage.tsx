import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  Pencil,
  Trash2,
} from 'lucide-react';
import { AppointmentFormModal } from '../components/AppointmentFormModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PatientFormModal } from '../components/PatientFormModal';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../services/api';
import type { Appointment, AppointmentStatus, Patient } from '../types';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' });
const dateTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function calculateAge(birthDate: string): number {
  const dob = new Date(`${birthDate}T00:00:00`);
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

export function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [editOpen, setEditOpen] = useState(false);
  const [apptOpen, setApptOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadPatient = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.patients.getById(id);
      setPatient(res.patient);
      setAppointments(res.appointments);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Patient introuvable.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadPatient();
  }, [loadPatient]);

  const handleStatusChange = async (apptId: string, status: AppointmentStatus) => {
    setFeedback(null);
    try {
      await api.appointments.updateStatus(apptId, status);
      setFeedback({ type: 'success', text: 'Statut du rendez-vous mis à jour.' });
      await loadPatient();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Mise à jour impossible.',
      });
    }
  };

  const handleDelete = async () => {
    if (!patient) return;
    setDeleting(true);
    try {
      await api.patients.remove(patient.id);
      navigate('/patients', { replace: true });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Suppression impossible.',
      });
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <div className="empty-state">Chargement de la fiche patient...</div>;
  }

  if (error || !patient) {
    return (
      <div>
        <Link to="/patients" className="btn btn-secondary" style={{ marginBottom: '1rem' }}>
          <ArrowLeft size={16} aria-hidden="true" />
          Retour aux patients
        </Link>
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error || 'Patient introuvable.'}</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <Link to="/patients" className="link-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.9rem' }}>
          <ArrowLeft size={16} aria-hidden="true" />
          Retour à la liste des patients
        </Link>
      </div>

      <header className="page-header">
        <div>
          <h1 className="page-title">{patient.fullName}</h1>
          <p className="page-subtitle">
            CIN : <span className="cin-pill">{patient.cin}</span>
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setEditOpen(true)}>
            <Pencil size={16} aria-hidden="true" />
            Modifier
          </button>
          <button type="button" className="btn btn-primary" onClick={() => setApptOpen(true)}>
            <CalendarPlus size={16} aria-hidden="true" />
            Nouveau rendez-vous
          </button>
          {isAdmin && (
            <button type="button" className="btn btn-danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 size={16} aria-hidden="true" />
              Supprimer
            </button>
          )}
        </div>
      </header>

      <div aria-live="polite">
        {feedback && (
          <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            {feedback.type === 'error' ? (
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      <section className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-header">
          <h2 className="card-title">Informations du patient</h2>
        </div>
        <div className="card-body">
          <dl className="detail-grid" style={{ margin: 0 }}>
            <div>
              <dt className="detail-item-label">Nom complet</dt>
              <dd className="detail-item-value" style={{ margin: 0 }}>
                {patient.fullName}
              </dd>
            </div>
            <div>
              <dt className="detail-item-label">CIN</dt>
              <dd className="detail-item-value" style={{ margin: 0 }}>
                <span className="cin-pill">{patient.cin}</span>
              </dd>
            </div>
            <div>
              <dt className="detail-item-label">Téléphone</dt>
              <dd className="detail-item-value tabular-nums" style={{ margin: 0 }}>
                {patient.phone}
              </dd>
            </div>
            <div>
              <dt className="detail-item-label">Date de naissance</dt>
              <dd className="detail-item-value tabular-nums" style={{ margin: 0 }}>
                {dateFormatter.format(new Date(`${patient.birthDate}T00:00:00`))} (
                {calculateAge(patient.birthDate)} ans)
              </dd>
            </div>
            <div>
              <dt className="detail-item-label">Adresse</dt>
              <dd className="detail-item-value" style={{ margin: 0 }}>
                {patient.address || <span style={{ color: 'var(--text-muted)' }}>Non renseignée</span>}
              </dd>
            </div>
            <div>
              <dt className="detail-item-label">Dossier créé le</dt>
              <dd className="detail-item-value tabular-nums" style={{ margin: 0 }}>
                {dateTimeFormatter.format(new Date(patient.createdAt))}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 id="patient-appts-heading" className="card-title">
            Historique des rendez-vous ({appointments.length})
          </h2>
        </div>

        {appointments.length === 0 ? (
          <div className="empty-state">
            <CalendarDays size={32} aria-hidden="true" style={{ opacity: 0.45 }} />
            <p>Aucun rendez-vous enregistré pour ce patient.</p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="patient-appts-heading"
            className="table-wrapper"
          >
            <table className="data-table responsive-stack-table">
              <caption className="visually-hidden">Liste des rendez-vous du patient</caption>
              <thead>
                <tr>
                  <th>Date &amp; Heure</th>
                  <th>Motif</th>
                  <th>Notes</th>
                  <th>Créé par</th>
                  <th>Statut</th>
                  <th>Changer statut</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => (
                  <tr key={appt.id}>
                    <th scope="row" className="tabular-nums">
                      {dateTimeFormatter.format(new Date(appt.appointmentDate))}
                    </th>
                    <td data-label="Motif">{appt.reason}</td>
                    <td data-label="Notes">
                      {appt.notes || <span style={{ color: 'var(--text-muted)' }}>—</span>}
                    </td>
                    <td data-label="Créé par">{appt.createdByName}</td>
                    <td data-label="Statut">
                      <StatusBadge status={appt.status} />
                    </td>
                    <td data-label="Changer statut">
                      <select
                        className="status-select"
                        aria-label={`Statut du rendez-vous du ${dateTimeFormatter.format(
                          new Date(appt.appointmentDate)
                        )}`}
                        value={appt.status}
                        onChange={(e) =>
                          handleStatusChange(appt.id, e.target.value as AppointmentStatus)
                        }
                      >
                        <option value="pending">pending</option>
                        <option value="confirmed">confirmed</option>
                        <option value="cancelled">cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <PatientFormModal
        open={editOpen}
        patient={patient}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setFeedback({ type: 'success', text: 'Informations patient mises à jour.' });
          loadPatient();
        }}
      />

      <AppointmentFormModal
        open={apptOpen}
        defaultPatientId={patient.id}
        onClose={() => setApptOpen(false)}
        onCreated={() => {
          setFeedback({ type: 'success', text: 'Nouveau rendez-vous ajouté.' });
          loadPatient();
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Archiver ce patient ?"
        description={`Voulez-vous vraiment archiver ${patient.fullName} (${patient.cin}) ainsi que ses rendez-vous actifs ?`}
        confirmLabel="Archiver"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}

