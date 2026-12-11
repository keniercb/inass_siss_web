/**
 * Metadatos de UI para las literales del enum `event` de la bitácora
 * (RF-AUD-001: created | updated | deleted | restored).
 *
 * Clase de badge por evento — la misma convención visual del resto del
 * sistema (aprobado verde, en revisión ámbar, rechazado rojo, enviado azul).
 */
export const AUDIT_EVENT_META: Record<string, { badgeClass: string }> = {
  created: { badgeClass: 'badge-approved' },
  updated: { badgeClass: 'badge-under_review' },
  deleted: { badgeClass: 'badge-rejected' },
  restored: { badgeClass: 'badge-submitted' },
};

/** Literales del enum contractual del filtro `event` (RF-AUD-003). */
export const AUDIT_EVENTS = ['created', 'updated', 'deleted', 'restored'] as const;

export type AuditEvent = (typeof AUDIT_EVENTS)[number];
