import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../services/api';
import type { AuditLog, Pagination } from '../types';

const dateTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'medium',
});

export function AuditLogsPage() {
  const { isAdmin } = useAuth();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.auditLogs.list({
        page,
        limit: 15,
        entityType: entityType || undefined,
      });
      setLogs(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors du chargement du journal d'audit.");
    } finally {
      setLoading(false);
    }
  }, [page, entityType]);

  useEffect(() => {
    if (isAdmin) {
      loadLogs();
    }
  }, [isAdmin, loadLogs]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <div>
      <header className="page-header">
        <div>
          <h1 className="page-title">Journal d&apos;audit</h1>
          <p className="page-subtitle">
            Traçabilité des actions sensibles (accès réservé aux administrateurs)
          </p>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <section className="card">
        <div className="filter-bar">
          <div className="field" style={{ maxWidth: 260 }}>
            <label htmlFor="audit-entity">Type d&apos;entité</label>
            <select
              id="audit-entity"
              className="select"
              value={entityType}
              onChange={(e) => {
                setEntityType(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Toutes les entités</option>
              <option value="user">user</option>
              <option value="patient">patient</option>
              <option value="appointment">appointment</option>
              <option value="system">system</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="empty-state">Chargement du journal...</div>
        ) : logs.length === 0 ? (
          <div className="empty-state">
            <ShieldCheck size={32} aria-hidden="true" style={{ opacity: 0.45 }} />
            <p>Aucune entrée dans le journal d&apos;audit.</p>
          </div>
        ) : (
          <div tabIndex={0} role="region" aria-label="Journal d'audit" className="table-wrapper">
            <table className="data-table responsive-stack-table">
              <caption className="visually-hidden">Historique des actions auditées</caption>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Acteur</th>
                  <th>Action</th>
                  <th>Entité</th>
                  <th>Détails</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((entry) => (
                  <tr key={entry.id}>
                    <th scope="row" className="tabular-nums">
                      {dateTimeFormatter.format(new Date(entry.createdAt))}
                    </th>
                    <td data-label="Acteur">
                      {entry.actorName || 'Système'}
                      {entry.actorRole && (
                        <span
                          style={{
                            marginInlineStart: '0.4rem',
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                          }}
                        >
                          ({entry.actorRole})
                        </span>
                      )}
                    </td>
                    <td data-label="Action">
                      <span className="cin-pill">{entry.action}</span>
                    </td>
                    <td data-label="Entité">{entry.entityType}</td>
                    <td
                      data-label="Détails"
                      style={{
                        maxWidth: 320,
                        fontSize: '0.8rem',
                        color: 'var(--text-secondary)',
                        wordBreak: 'break-word',
                      }}
                    >
                      {entry.newValues ? JSON.stringify(entry.newValues) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination">
          <span className="tabular-nums">
            Total : <strong>{pagination.total}</strong> événement(s) — Page {pagination.page} /{' '}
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
    </div>
  );
}

