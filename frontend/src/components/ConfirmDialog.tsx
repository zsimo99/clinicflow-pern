import { AlertTriangle } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmer',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <ModalDialog open={open} title={title} onClose={onCancel} lightDismiss={false}>
      <div className="dialog-body">
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          <AlertTriangle size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>{description}</div>
        </div>
      </div>
      <div className="dialog-footer">
        {/* Safe action receives initial autofocus for destructive confirmations */}
        <button
          type="button"
          className="btn btn-secondary"
          autoFocus
          onClick={onCancel}
          disabled={loading}
        >
          Annuler
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={onConfirm}
          disabled={loading}
        >
          {loading ? 'Traitement...' : confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}

