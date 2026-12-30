import { PoolClient } from 'pg';
import { query } from '../config/db';

export interface AuditEntryInput {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

interface AuditLogRow {
  id: string;
  user_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  created_at: Date;
}

export async function logAudit(
  entry: AuditEntryInput,
  client?: PoolClient
): Promise<void> {
  const sql = `
    INSERT INTO audit_logs (
      user_id, action, entity_type, entity_id, old_values, new_values, ip_address
    )
    VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)
  `;
  const params = [
    entry.userId ?? null,
    entry.action,
    entry.entityType,
    entry.entityId ?? null,
    entry.oldValues ? JSON.stringify(entry.oldValues) : null,
    entry.newValues ? JSON.stringify(entry.newValues) : null,
    entry.ipAddress ?? null,
  ];

  if (client) {
    await client.query(sql, params);
  } else {
    await query(sql, params);
  }
}

export async function listAuditLogs(params: {
  page: number;
  limit: number;
  entityType?: string;
}) {
  const { page, limit, entityType } = params;
  const offset = (page - 1) * limit;
  const values: unknown[] = [];
  const conditions: string[] = [];

  if (entityType) {
    values.push(entityType);
    conditions.push(`a.entity_type = $${values.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countRes = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM audit_logs a ${whereClause}`,
    values
  );
  const total = Number(countRes.rows[0]?.count ?? 0);

  values.push(limit, offset);
  const dataRes = await query<AuditLogRow>(
    `SELECT
       a.id,
       a.user_id,
       u.full_name AS actor_name,
       u.email AS actor_email,
       u.role AS actor_role,
       a.action,
       a.entity_type,
       a.entity_id,
       a.old_values,
       a.new_values,
       a.ip_address,
       a.created_at
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.user_id
     ${whereClause}
     ORDER BY a.created_at DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  return {
    data: dataRes.rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      actorName: row.actor_name,
      actorEmail: row.actor_email,
      actorRole: row.actor_role,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      oldValues: row.old_values,
      newValues: row.new_values,
      ipAddress: row.ip_address,
      createdAt: row.created_at,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

