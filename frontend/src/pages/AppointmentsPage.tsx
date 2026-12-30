import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Filter,
  Info,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { AppointmentFormModal } from '../components/AppointmentFormModal';
import { StatusBadge } from '../components/StatusBadge';
import { ApiError, api } from '../services/api';
import type { Appointment, AppointmentStatus } from '../types';

const dateTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [modalOpen, setModalOpen] = useState(false);

  const loadAppointments = useCallback(async (date: string, status: string) => {
    setLoading(true);
    try {
      const res = await api.appointments.list({
        date: date || undefined,
        status: status || undefined,
      });
      setAppointments(res.data);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erreur lors du chargement des rendez-vous.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments(dateFilter, statusFilter);
  }, [loadAppointments, dateFilter, statusFilter]);

  const handleFilterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    loadAppointments(dateFilter, statusFilter);
  };

  const handleResetFilters = () => {
    setDateFilter('');
    setStatusFilter('');
  };

  const handleStatusChange = async (id: string, nextStatus: AppointmentStatus) => {
    setFeedback(null);
    try {
      await api.appointments.updateStatus(id, nextStatus);
      setFeedback({ type: 'success', text: `Statut mis à jour vers « ${nextStatus} ».` });
      await loadAppointments(dateFilter, statusFilter);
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
          <h1 className="page-title">Rendez-vous</h1>
          <p className="page-subtitle">
            Planification, filtres par date/statut et gestion des confirmations
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={18} aria-hidden="true" />
            Nouveau rendez-vous
          </button>
        </div>
      </header>

      <div className="alert alert-info">
        <Info size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <span>
          <strong>Règle métier active :</strong> un même patient ne peut pas avoir 2 rendez-vous{' '}
          <strong>confirmés</strong> dans une fenêtre de 30 minutes.
        </span>
      </div>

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

      <section className="card">
        <search>
          <form className="filter-bar" onSubmit={handleFilterSubmit}>
            <div className="field">
              <label htmlFor="filter-date">Filtrer par date</label>
              <input
                id="filter-date"
                name="date"
                type="date"
                className="input"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="filter-status">Filtrer par statut</label>
              <select
                id="filter-status"
                name="status"
                className="select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Tous les statuts</option>
                <option value="pending">pending</option>
                <option value="confirmed">confirmed</option>
                <option value="cancelled">cancelled</option>
              </select>
            </div>

            <button type="submit" className="btn btn-secondary">
              <Filter size={16} aria-hidden="true" />
              Appliquer
            </button>

            {(dateFilter || statusFilter) && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleResetFilters}
              >
                <RotateCcw size={16} aria-hidden="true" />
                Réinitialiser
              </button>
            )}
          </form>
        </search>

        {loading ? (
          <div className="empty-state">Chargement des rendez-vous...</div>
        ) : appointments.length === 0 ? (
          <div className="empty-state">
            <CalendarDays size={34} aria-hidden="true" style={{ opacity: 0.45 }} />
            <p>Aucun rendez-vous ne correspond aux filtres sélectionnés.</p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Liste des rendez-vous"
            className="table-wrapper"
          >
            <table className="data-table responsive-stack-table">
              <caption className="visually-hidden">Liste des rendez-vous filtrés</caption>
              <thead>
                <tr>
                  <th>Date &amp; Heure</th>
                  <th>Patient</th>
                  <th>CIN</th>
                  <th>Motif</th>
                  <th>Créé par</th>
                  <th>Statut</th>
                  <th>Mettre à jour</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appt) => (
                  <tr key={appt.id}>
                    <th scope="row" className="tabular-nums">
                      {dateTimeFormatter.format(new Date(appt.appointmentDate))}
                    </th>
                    <td data-label="Patient">
                      <Link to={`/patients/${appt.patientId}`} className="link-primary">
                        {appt.patientName}
                      </Link>
                    </td>
                    <td data-label="CIN">
                      <span className="cin-pill">{appt.patientCin}</span>
                    </td>
                    <td data-label="Motif">
                      <div>{appt.reason}</div>
                      {appt.notes && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                          {appt.notes}
                        </div>
                      )}
                    </td>
                    <td data-label="Créé par">{appt.createdByName}</td>
                    <td data-label="Statut">
                      <StatusBadge status={appt.status} />
                    </td>
                    <td data-label="Mettre à jour">
                      <select
                        className="status-select"
                        aria-label={`Statut du rendez-vous de ${appt.patientName}`}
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

      <AppointmentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => {
          setFeedback({ type: 'success', text: 'Rendez-vous créé avec succès.' });
          loadAppointments(dateFilter, statusFilter);
        }}
      />
    </div>
  );
}

