import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { AppointmentStatus } from '../types';

const STATUS_CONFIG: Record<
  AppointmentStatus,
  { label: string; Icon: typeof CheckCircle2 }
> = {
  confirmed: { label: 'Confirmed', Icon: CheckCircle2 },
  pending: { label: 'Pending', Icon: Clock },
  cancelled: { label: 'Cancelled', Icon: XCircle },
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  const { label, Icon } = STATUS_CONFIG[status];
  return (
    <span className={`status-badge ${status}`}>
      <Icon size={14} aria-hidden="true" />
      {label}
    </span>
  );
}

