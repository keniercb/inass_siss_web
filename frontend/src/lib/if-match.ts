/**
 * If-Match — validador débil de concurrencia (Task 88, spec 1.46.0 / D-8802).
 *
 * El contrato exige la cabecera `If-Match` en todas las escrituras sobre
 * recursos existentes. El valor es el `updated_at` del recurso tal cual lo
 * sirve el GET (entrecomillado opcional) o `*` cuando no hay validador
 * disponible (RFC 9110 §13.1.1: cualquier representación actual).
 *
 * Semántica del backend:
 *  - Sin cabecera → 428 `if_match_required`.
 *  - Validador vencido → 409 `stale_resource` con `current_updated_at`.
 */

/** Recurso (o `updated_at` directo) del que se toma el validador. */
export type IfMatchSource =
  | string
  | null
  | undefined
  | { updated_at?: string | null };

/**
 * Normaliza el validador a un valor de cabecera `If-Match`.
 * Cae a `*` si no hay `updated_at` (forma de existencia, RFC 9110).
 */
export function ifMatchValue(source?: IfMatchSource): string {
  if (typeof source === 'string') {
    return source.trim() !== '' ? source : '*';
  }
  const updatedAt = source?.updated_at;
  return updatedAt && updatedAt.trim() !== '' ? updatedAt : '*';
}

/** Construye las cabeceras de una escritura incluyendo siempre `If-Match`. */
export function ifMatchHeaders(source?: IfMatchSource): Record<string, string> {
  return { 'If-Match': ifMatchValue(source) };
}

/** Forma mínima de un recurso con identidad y validador (para deletes). */
export interface IfMatchEntity {
  id: number | string;
  updated_at?: string | null;
}

/**
 * Normaliza el argumento de un delete a `{ id, source }`.
 * Acepta el recurso completo, `{ id, updated_at }` o un id suelto (→ `*`).
 */
export function resolveDeleteTarget<T extends IfMatchEntity>(
  input: T | IfMatchEntity | number | string,
): { id: number | string; source?: IfMatchSource } {
  if (typeof input === 'number' || typeof input === 'string') {
    return { id: input };
  }
  return { id: input.id, source: input };
}
