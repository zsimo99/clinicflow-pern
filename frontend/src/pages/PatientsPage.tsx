import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  Pencil,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PatientFormModal } from '../components/PatientFormModal';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../services/api';
import type { Pagination, Patient } from '../types';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });

export function PatientsPage() {
  const { isAdmin } = useAuth();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 5,
    total: 0,
    totalPages: 1,
  });
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [deletingPatient, setDeletingPatient] = useState<Patient | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.patients.list({
        search: activeSearch,
        page,
        limit,
      });
      setPatients(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erreur lors du chargement des patients.',
      });
    } finally {
      setLoading(false);
    }
  }, [activeSearch, page, limit]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  // Debounced live search while typing
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput.trim() !== activeSearch) {
        setPage(1);
        setActiveSearch(searchInput.trim());
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, activeSearch]);

  const handleSearchSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPage(1);
    setActiveSearch(searchInput.trim());
  };

  const handleDeleteConfirm = async () => {
    if (!deletingPatient) return;
    setDeleting(true);
    setFeedback(null);
    try {
      await api.patients.remove(deletingPatient.id);
      setFeedback({
        type: 'success',
        text: `Patient ${deletingPatient.fullName} archivé avec succès.`,
      });
      setDeletingPatient(null);
      await fetchPatients();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Suppression impossible.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Patients</h1>
          <p className="page-subtitle">
            Annuaire des patients avec recherche par nom complet ou CIN
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingPatient(null);
              setFormModalOpen(true);
            }}
          >
            <UserPlus size={18} aria-hidden="true" />
            Ajouter un patient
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

      <section className="card">
        <search>
          <form className="filter-bar" onSubmit={handleSearchSubmit}>
            <div className="field" style={{ flex: 2 }}>
              <label htmlFor="patient-search">Rechercher (Nom complet ou CIN)</label>
              <input
                id="patient-search"
                name="search"
                type="search"
                className="input"
                enterKeyHint="search"
                spellCheck={false}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Ex. Youssef ou AB123456..."
              />
            </div>

            <div className="field" style={{ flex: '0 1 140px' }}>
              <label htmlFor="patients-limit">Par page</label>
              <select
                id="patients-limit"
                name="limit"
                className="select"
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
              </select>
            </div>

            <button type="submit" className="btn btn-secondary">
              <Search size={16} aria-hidden="true" />
              Rechercher
            </button>
          </form>
        </search>

        {loading ? (
          <div className="empty-state">Chargement des patients...</div>
        ) : patients.length === 0 ? (
          <div className="empty-state">
            <Users size={34} aria-hidden="true" style={{ opacity: 0.45 }} />
            <p>
              {activeSearch
                ? `Aucun patient trouvé pour « ${activeSearch} ».`
                : 'Aucun patient enregistré pour le moment.'}
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Tableau des patients"
            className="table-wrapper"
          >
            <table className="data-table responsive-stack-table">
              <caption className="visually-hidden">Liste paginée des patients</caption>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>CIN</th>
                  <th>Téléphone</th>
                  <th>Date de naissance</th>
                  <th>Rendez-vous</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((patient) => (
                  <tr key={patient.id}>
                    <th scope="row">
                      <Link to={`/patients/${patient.id}`} className="link-primary">
                        {patient.fullName}
                      </Link>
                    </th>
                    <td data-label="CIN">
                      <span className="cin-pill">{patient.cin}</span>
                    </td>
                    <td data-label="Téléphone" className="tabular-nums">
                      {patient.phone}
                    </td>
                    <td data-label="Naissance" className="tabular-nums">
                      {dateFormatter.format(new Date(`${patient.birthDate}T00:00:00`))}
                    </td>
                    <td data-label="RDV" className="tabular-nums">
                      {patient.appointmentsCount ?? 0}
                    </td>
                    <td data-label="Actions">
                      <div className="row-actions">
                        <Link
                          to={`/patients/${patient.id}`}
                          className="icon-btn"
                          title="Voir la fiche patient"
                          aria-label={`Voir la fiche de ${patient.fullName}`}
                        >
                          <Eye size={16} aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          className="icon-btn"
                          title="Modifier"
                          aria-label={`Modifier ${patient.fullName}`}
                          onClick={() => {
                            setEditingPatient(patient);
                            setFormModalOpen(true);
                          }}
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            className="icon-btn danger"
                            title="Supprimer (Admin)"
                            aria-label={`Supprimer ${patient.fullName}`}
                            onClick={() => setDeletingPatient(patient)}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination">
          <span className="tabular-nums">
            Total : <strong>{pagination.total}</strong> patient(s) — Page {pagination.page} /{' '}
            {pagination.totalPages}
          </span>
          <div className="pagination-controls">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Précédent
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Suivant
            </button>
          </div>
        </div>
      </section>

      <PatientFormModal
        open={formModalOpen}
        patient={editingPatient}
        onClose={() => setFormModalOpen(false)}
        onSaved={(saved) => {
          setFeedback({
            type: 'success',
            text: editingPatient
              ? `Fiche de ${saved.fullName} mise à jour.`
              : `Patient ${saved.fullName} créé avec succès.`,
          });
          fetchPatients();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingPatient)}
        title="Archiver ce patient ?"
        description={`Le patient ${deletingPatient?.fullName} (${deletingPatient?.cin}) et ses rendez-vous actifs seront archivés (soft delete). Cette action est réservée aux administrateurs.`}
        confirmLabel="Archiver le patient"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingPatient(null)}
      />
    </div>
  );
}

