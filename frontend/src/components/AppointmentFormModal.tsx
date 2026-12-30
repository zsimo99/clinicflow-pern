import { useEffect, useId, useState, type FormEvent } from 'react';
import { AlertCircle } from 'lucide-react';
import { ApiError, api } from '../services/api';
import type { Appointment, AppointmentStatus, Patient } from '../types';
import { ModalDialog } from './ModalDialog';

interface AppointmentFormModalProps {
  open: boolean;
  defaultPatientId?: string;
  onClose: () => void;
  onCreated: (appointment: Appointment) => void;
}

function getDefaultDateTimeLocal(): string {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  now.setHours(now.getHours() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}`;
}

export function AppointmentFormModal({
  open,
  defaultPatientId,
  onClose,
  onCreated,
}: AppointmentFormModalProps) {
  const idPrefix = useId();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patientId, setPatientId] = useState(defaultPatientId || '');
  const [appointmentDate, setAppointmentDate] = useState(getDefaultDateTimeLocal);
  const [status, setStatus] = useState<AppointmentStatus>('pending');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPatientId(defaultPatientId || '');
    setAppointmentDate(getDefaultDateTimeLocal());
    setStatus('pending');
    setReason('');
    setNotes('');

    api.patients
      .list({ page: 1, limit: 100 })
      .then((res) => {
        setPatients(res.data);
        if (!defaultPatientId && res.data.length > 0) {
          setPatientId((prev) => prev || res.data[0].id);
        }
      })
      .catch(() => {
        setError('Impossible de charger la liste des patients.');
      });
  }, [open, defaultPatientId]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const isoDate = new Date(appointmentDate).toISOString();
      const res = await api.appointments.create({
        patientId,
        appointmentDate: isoDate,
        status,
        reason: reason.trim(),
        notes: notes.trim() || null,
      });
      onCreated(res.appointment);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Impossible de créer le rendez-vous.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={open} title="Nouveau rendez-vous" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        <div className="dialog-body form-stack">
          {error && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="field">
            <label htmlFor={`${idPrefix}-patient`}>
              Patient <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <select
              id={`${idPrefix}-patient`}
              name="patientId"
              className="select"
              required
              autoFocus
              value={patientId}
              disabled={Boolean(defaultPatientId)}
              onChange={(e) => setPatientId(e.target.value)}
            >
              <option value="" disabled>
                Sélectionner un patient...
              </option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.cin})
                </option>
              ))}
            </select>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor={`${idPrefix}-date`}>
                Date et heure <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id={`${idPrefix}-date`}
                name="appointmentDate"
                type="datetime-local"
                className="input"
                required
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor={`${idPrefix}-status`}>Statut initial</label>
              <select
                id={`${idPrefix}-status`}
                name="status"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
              >
                <option value="pending">Pending (En attente)</option>
                <option value="confirmed">Confirmed (Confirmé)</option>
                <option value="cancelled">Cancelled (Annulé)</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-reason`}>
              Motif de consultation <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id={`${idPrefix}-reason`}
              name="reason"
              type="text"
              className="input"
              required
              minLength={2}
              maxLength={255}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex. Consultation générale, Suivi bilan..."
            />
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-notes`}>Notes (optionnel)</label>
            <textarea
              id={`${idPrefix}-notes`}
              name="notes"
              className="textarea"
              maxLength={2000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Informations complémentaires..."
            />
          </div>
        </div>

        <div className="dialog-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Création...' : 'Créer le rendez-vous'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

