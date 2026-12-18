/**
 * Metadatos de UI para las literales del enum `event` de la bitácora
 * (RF-AUD-001: created | updated | deleted | restored; ajuste de usuario
 * 2026-12-12: + `fuc_consulted` — la consulta del Formulario Único que el
 * FucQueryAuditLogger del módulo CitizenFuc registra como entrada vendor
 * SIN sujeto; Task 95/1.53.0: + `session_closed` — el cierre de sesiones
 * propia (self_revoked) o administrativo (admin_revoked)).
 *
 * Clase de badge por evento — la misma convención visual del resto del
 * sistema (aprobado verde, en revisión ámbar, rechazado rojo, enviado azul;
 * la consulta FUC y el cierre de sesión usan el azul informativo).
 */
export const AUDIT_EVENT_META: Record<string, { badgeClass: string }> = {
  created: { badgeClass: 'badge-approved' },
  updated: { badgeClass: 'badge-under_review' },
  deleted: { badgeClass: 'badge-rejected' },
  restored: { badgeClass: 'badge-submitted' },
  fuc_consulted: { badgeClass: 'badge-info' },
  session_closed: { badgeClass: 'badge-info' },
};

/** Literales del filtro `event` (RF-AUD-003; ancladas en la spec 1.53.0). */
export const AUDIT_EVENTS = [
  'created',
  'updated',
  'deleted',
  'restored',
  'fuc_consulted',
  'session_closed',
] as const;

export type AuditEvent = (typeof AUDIT_EVENTS)[number];
