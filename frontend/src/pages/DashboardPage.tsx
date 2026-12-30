import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Plus,
  UserPlus,
  Users,
} from 'lucide-react';
import { AppointmentFormModal } from '../components/AppointmentFormModal';
import { PatientFormModal } from '../components/PatientFormModal';
import { StatusBadge } from '../components/StatusBadge';
import { ApiError, api } from '../services/api';
import type { AppointmentStatus, DashboardStats } from '../types';

const timeFormatter = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
});

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [showNewAppointment, setShowNewAppointment] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      setError(null);
      const data = await api.dashboard.getStats();
      setStats(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erreur lors du chargement du dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleStatusChange = async (id: string, status: AppointmentStatus) => {
    setFeedback(null);
    try {
      await api.appointments.updateStatus(id, status);
      setFeedback({ type: 'success', text: 'Statut du rendez-vous mis à jour.' });
      await loadStats();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Impossible de mettre à jour le statut.',
      });
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Tableau de bord</h1>
          <p className="page-subtitle">Vue globale de la clinique et agenda du jour</p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowNewPatient(true)}
          >
            <UserPlus size={18} aria-hidden="true" />
            Nouveau patient
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowNewAppointment(true)}
          >
            <Plus size={18} aria-hidden="true" />
            Nouveau rendez-vous
          </button>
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

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <section className="kpi-grid" aria-label="Indicateurs clés de la clinique">
        <article className="kpi-card">
          <div>
            <p className="kpi-label">Total patients</p>
            <div className="kpi-value tabular-nums">{loading ? '—' : stats?.totalPatients ?? 0}</div>
            <div className="kpi-hint">Dossiers actifs</div>
          </div>
          <div className="kpi-icon teal" aria-hidden="true">
            <Users size={22} />
          </div>
        </article>

        <article className="kpi-card">
          <div>
            <p className="kpi-label">Rendez-vous du jour</p>
            <div className="kpi-value tabular-nums">
              {loading ? '—' : stats?.todayAppointments ?? 0}
            </div>
            <div className="kpi-hint">Planifiés aujourd&apos;hui</div>
          </div>
          <div className="kpi-icon blue" aria-hidden="true">
            <CalendarDays size={22} />
          </div>
        </article>

        <article className="kpi-card">
          <div>
            <p className="kpi-label">Nombre pending</p>
            <div className="kpi-value tabular-nums">{loading ? '—' : stats?.pendingCount ?? 0}</div>
            <div className="kpi-hint">En attente de confirmation</div>
          </div>
          <div className="kpi-icon amber" aria-hidden="true">
            <CalendarClock size={22} />
          </div>
        </article>

        <article className="kpi-card">
          <div>
            <p className="kpi-label">Nombre confirmed</p>
            <div className="kpi-value tabular-nums">
              {loading ? '—' : stats?.confirmedCount ?? 0}
            </div>
            <div className="kpi-hint">Rendez-vous confirmés</div>
          </div>
          <div className="kpi-icon green" aria-hidden="true">
            <CalendarCheck2 size={22} />
          </div>
        </article>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 id="today-schedule-heading" className="card-title">
            Agenda du jour
          </h2>
          <Link to="/appointments" className="link-primary" style={{ fontSize: '0.88rem' }}>
            Voir tous les rendez-vous →
          </Link>
        </div>

        {loading ? (
          <div className="empty-state">Chargement des statistiques...</div>
        ) : !stats || stats.todaySchedule.length === 0 ? (
          <div className="empty-state">
            <CalendarDays size={32} aria-hidden="true" style={{ opacity: 0.45 }} />
            <p>Aucun rendez-vous prévu aujourd&apos;hui.</p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="today-schedule-heading"
            className="table-wrapper"
          >
            <table className="data-table responsive-stack-table">
              <caption className="visually-hidden">Liste des rendez-vous du jour</caption>
              <thead>
                <tr>
                  <th>Heure</th>
                  <th>Patient</th>
                  <th>CIN</th>
                  <th>Motif</th>
                  <th>Statut</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {stats.todaySchedule.map((item) => (
                  <tr key={item.id}>
                    <th scope="row" className="tabular-nums">
                      {timeFormatter.format(new Date(item.appointmentDate))}
                    </th>
                    <td data-label="Patient">
                      <Link to={`/patients/${item.patientId}`} className="link-primary">
                        {item.patientName}
                      </Link>
                    </td>
                    <td data-label="CIN">
                      <span className="cin-pill">{item.patientCin}</span>
                    </td>
                    <td data-label="Motif">{item.reason}</td>
                    <td data-label="Statut">
                      <StatusBadge status={item.status} />
                    </td>
                    <td data-label="Action">
                      <select
                        className="status-select"
                        aria-label={`Changer le statut pour ${item.patientName}`}
                        value={item.status}
                        onChange={(e) =>
                          handleStatusChange(item.id, e.target.value as AppointmentStatus)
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
        open={showNewPatient}
        onClose={() => setShowNewPatient(false)}
        onSaved={() => {
          setFeedback({ type: 'success', text: 'Nouveau patient ajouté avec succès.' });
          loadStats();
        }}
      />

      <AppointmentFormModal
        open={showNewAppointment}
        onClose={() => setShowNewAppointment(false)}
        onCreated={() => {
          setFeedback({ type: 'success', text: 'Rendez-vous créé avec succès.' });
          loadStats();
        }}
      />
    </div>
  );
}

