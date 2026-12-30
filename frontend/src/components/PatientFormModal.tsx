import { useEffect, useId, useState, type FormEvent } from 'react';
import { AlertCircle } from 'lucide-react';
import { ApiError, api } from '../services/api';
import type { Patient } from '../types';
import { ModalDialog } from './ModalDialog';

interface PatientFormModalProps {
  open: boolean;
  patient?: Patient | null;
  onClose: () => void;
  onSaved: (patient: Patient) => void;
}

export function PatientFormModal({
  open,
  patient,
  onClose,
  onSaved,
}: PatientFormModalProps) {
  const isEdit = Boolean(patient);
  const idPrefix = useId();

  const [fullName, setFullName] = useState('');
  const [cin, setCin] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (patient) {
      setFullName(patient.fullName);
      setCin(patient.cin);
      setPhone(patient.phone);
      setBirthDate(patient.birthDate);
      setAddress(patient.address ?? '');
    } else {
      setFullName('');
      setCin('');
      setPhone('');
      setBirthDate('');
      setAddress('');
    }
  }, [open, patient]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        fullName: fullName.trim(),
        cin: cin.trim().toUpperCase(),
        phone: phone.trim(),
        birthDate,
        address: address.trim() || null,
      };

      const res = isEdit
        ? await api.patients.update(patient!.id, payload)
        : await api.patients.create(payload);

      onSaved(res.patient);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Impossible d'enregistrer le patient.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      title={isEdit ? 'Modifier le patient' : 'Nouveau patient'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="form-stack">
        <div className="dialog-body form-stack">
          {error && (
            <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <div className="field">
            <label htmlFor={`${idPrefix}-fullName`}>
              Nom complet <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id={`${idPrefix}-fullName`}
              name="fullName"
              type="text"
              className="input"
              required
              minLength={2}
              maxLength={150}
              autoComplete="name"
              autoFocus
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex. Youssef Berrada"
            />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor={`${idPrefix}-cin`}>
                CIN (unique) <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id={`${idPrefix}-cin`}
                name="cin"
                type="text"
                className="input"
                required
                minLength={3}
                maxLength={30}
                pattern="[A-Za-z0-9\-]+"
                autoCapitalize="characters"
                spellCheck={false}
                value={cin}
                onChange={(e) => setCin(e.target.value.toUpperCase())}
                placeholder="Ex. AB123456"
              />
              <span className="field-hint">Lettres et chiffres uniquement</span>
            </div>

            <div className="field">
              <label htmlFor={`${idPrefix}-phone`}>
                Téléphone <span className="required-mark" aria-hidden="true">*</span>
              </label>
              <input
                id={`${idPrefix}-phone`}
                name="phone"
                type="tel"
                className="input"
                required
                minLength={6}
                maxLength={30}
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+212 6 12 34 56 78"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-birthDate`}>
              Date de naissance <span className="required-mark" aria-hidden="true">*</span>
            </label>
            <input
              id={`${idPrefix}-birthDate`}
              name="birthDate"
              type="date"
              className="input"
              required
              min="1900-01-01"
              max={todayIso}
              autoComplete="bday"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-address`}>Adresse (optionnel)</label>
            <textarea
              id={`${idPrefix}-address`}
              name="address"
              className="textarea"
              maxLength={300}
              autoComplete="street-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Rue, ville..."
            />
          </div>
        </div>

        <div className="dialog-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Annuler
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? 'Enregistrement...'
              : isEdit
              ? 'Enregistrer les modifications'
              : 'Créer le patient'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

