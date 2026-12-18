import { http, HttpResponse } from 'msw';
import type { components } from '@/types/api';
import { AUDIT_SUBJECT_TYPE_PERSON } from '@/features/audit/api/subject-types';
import type { AuditEvent } from '@/features/audit/event-meta';

type AuditLogEntry = components['schemas']['AuditLogEntry'];

/**
 * Variante de siembra del AuditLogEntry: el contrato tipa old/changes como
 * objetos libres y openapi-typescript los genera como Record<string, never>,
 * que no acepta literales con valores — el diff de siembra usa unknown.
 * El `event` viaja por el union `AuditEvent` del frontend, en paridad con el
 * enum anclado por la spec 1.53.0 (incluye fuc_consulted y session_closed).
 */
type AuditLogSeed = Omit<AuditLogEntry, 'old' | 'changes' | 'event'> & {
  old?: Record<string, unknown> | null;
  changes?: Record<string, unknown> | null;
  event: AuditEvent;
};

const API_BASE = 'http://localhost:8000/api/v1';

/**
 * FQCN de los demás modelos auditados que siembran la bitácora del mock.
 * Misma convención de ADR-11 (Modules/<M>/Infrastructure/Persistence/Models).
 */
const SUBJECT_TYPE_PENSIONER =
  'App\\Modules\\Pensioners\\Infrastructure\\Persistence\\Models\\Pensioner';
const SUBJECT_TYPE_RACE =
  'App\\Modules\\Catalogs\\Infrastructure\\Persistence\\Models\\Race';
const SUBJECT_TYPE_USER =
  'App\\Modules\\Security\\Infrastructure\\Persistence\\Models\\User';

/**
 * Etiquetas legibles del vocabulario de sujetos (Task 93/D-9303): el backend
 * resuelve la label por un mapa controlado y responde el basename de la clase
 * para los tipos no mapeados — el endpoint nunca se rompe con un tipo nuevo.
 */
const SUBJECT_LABELS: Record<string, string> = {
  [AUDIT_SUBJECT_TYPE_PERSON]: 'Persona',
  [SUBJECT_TYPE_PENSIONER]: 'Pensionado',
  [SUBJECT_TYPE_RACE]: 'Raza',
  [SUBJECT_TYPE_USER]: 'Usuario',
};

// Bitácora append-only (RF-AUD-001): cada entrada replica el AuditLogEntry del
// contrato — autor (causer_id), sujeto (subject_type/subject_id), diff
// old/changes y request_id de correlación. Las entradas de Person usan el MISMO
// FQCN que envía el frontend al filtrar, así el tab de Auditoría de la ficha
// encuentra sus entradas.
const auditEntries: AuditLogSeed[] = [
  {
    id: 301,
    event: 'created',
    description: 'created',
    causer_id: 1,
    subject_type: AUDIT_SUBJECT_TYPE_PERSON,
    subject_id: 1,
    old: null,
    changes: { identity_number: '85061547812', first_name: 'Ana', first_surname: 'Pérez' },
    request_id: '9d5b1c2e-6f4a-4c1e-8f3b-2a7d9e0c5b41',
    created_at: '2026-08-02T09:15:00.000000Z',
  },
  {
    id: 302,
    event: 'updated',
    description: 'updated',
    causer_id: 1,
    subject_type: AUDIT_SUBJECT_TYPE_PERSON,
    subject_id: 1,
    session_id: 7,
    old: { address: 'Calle 23 #45, Vedado, La Habana' },
    changes: { address: 'Calle 41 #1503, e/ 41 y 43, Playa, La Habana' },
    request_id: '1c7f8a44-2b9e-4d31-a5c8-6e0d4f2b9a77',
    created_at: '2026-09-10T14:30:00.000000Z',
  },
  {
    id: 303,
    event: 'created',
    description: 'created',
    causer_id: 1,
    subject_type: AUDIT_SUBJECT_TYPE_PERSON,
    subject_id: 2,
    old: null,
    changes: { identity_number: '78092145678', first_name: 'Carlos', first_surname: 'Rodríguez' },
    request_id: '4a2e8d10-9c3b-4f57-b1d6-8a5c2e7f0b93',
    created_at: '2026-08-05T10:00:00.000000Z',
  },
  {
    id: 304,
    event: 'updated',
    description: 'updated',
    causer_id: 3,
    subject_type: AUDIT_SUBJECT_TYPE_PERSON,
    subject_id: 2,
    old: { citizen_card_id: null },
    changes: { citizen_card_id: 'A1B2C3D4E5F6A7B8C9D0E1F2A3B4C5D6' },
    request_id: '7e1b3c95-0d4a-4e62-9f28-c3b7a1d5e842',
    created_at: '2026-09-22T11:45:00.000000Z',
  },
  {
    id: 305,
    event: 'updated',
    description: 'updated',
    causer_id: 2,
    subject_type: AUDIT_SUBJECT_TYPE_PERSON,
    subject_id: 3,
    session_id: 5,
    old: { death_date: null, deceased: false },
    changes: { death_date: '2024-03-12', deceased: true },
    request_id: 'b8d2f6a1-3e7c-4b09-8a54-2f6d1c9e3b70',
    created_at: '2024-03-12T10:20:00.000000Z',
  },
  {
    id: 306,
    event: 'updated',
    description: 'updated',
    causer_id: 3,
    subject_type: AUDIT_SUBJECT_TYPE_PERSON,
    subject_id: 7,
    old: { address: 'Calle 8 #10, Playa' },
    changes: { address: 'Calle 8 #10, apto 4, entre 1ra y 3ra, Playa' },
    request_id: '5c9a1e77-8d2b-4c46-a0f1-9b4e3d7c2a58',
    created_at: '2026-09-25T09:00:00.000000Z',
  },
  // Pensionados: la aprobación del expediente da de alta el pensionado y el
  // PATCH de estado queda auditado (ADR-42) — alimenta el historial de estados.
  {
    id: 311,
    event: 'created',
    description: 'created',
    causer_id: 2,
    subject_type: SUBJECT_TYPE_PENSIONER,
    subject_id: 1,
    old: null,
    changes: { person_id: 3, origin_case_id: 3, amount: '3250.00', status: 'active' },
    request_id: '2f4d6b08-7a1c-4e39-b852-0c7e9a3d1f64',
    created_at: '2026-09-20T10:00:00.000000Z',
  },
  {
    id: 312,
    event: 'created',
    description: 'created',
    causer_id: 2,
    subject_type: SUBJECT_TYPE_PENSIONER,
    subject_id: 2,
    old: null,
    changes: { person_id: 7, origin_case_id: 5, amount: '2800.00', status: 'active' },
    request_id: '6b8c0d92-1f3a-4a75-9e24-3d5b8c0a7e16',
    created_at: '2026-08-15T12:00:00.000000Z',
  },
  {
    id: 313,
    event: 'updated',
    description: 'updated',
    causer_id: 1,
    subject_type: SUBJECT_TYPE_PENSIONER,
    subject_id: 2,
    old: { status: 'active' },
    changes: { status: 'suspended', status_reason: 'Suspendido por verificación documental' },
    request_id: '8a0e2f64-9b3d-4c18-8f75-4e2a6b9c1d30',
    created_at: '2026-09-01T09:00:00.000000Z',
  },
  // Catálogos: el ejemplo de subject_type del contrato (Race) — sirve para
  // demostrar que el filtro por sujeto excluye entradas de otros modelos.
  {
    id: 321,
    event: 'updated',
    description: 'updated',
    causer_id: 1,
    subject_type: SUBJECT_TYPE_RACE,
    subject_id: 3,
    old: { name: 'Otra' },
    changes: { name: 'Mestiza' },
    request_id: '3d7b9c15-4e8f-4a02-9b61-7c0a5e3f8d24',
    created_at: '2026-07-20T08:00:00.000000Z',
  },
  // FUC (Task 85): la consulta del Formulario Único registra una entrada
  // vendor SIN sujeto (FucQueryAuditLogger, event `fuc_consulted`) — alimenta
  // el filtro de eventos y la columna «Tipo de objeto» con su caso «—».
  {
    id: 330,
    event: 'fuc_consulted',
    description: 'fuc_consulted',
    causer_id: 1,
    subject_type: null,
    subject_id: null,
    session_id: 7,
    old: null,
    changes: { query: '85061547812', matched: true },
    request_id: 'c1f4a9d2-8b3e-4d7a-9f06-2e5c7b8a1d43',
    created_at: '2026-12-01T15:30:00.000000Z',
  },
  // Task 95 (D-9505/D-9506): el cierre de una sesión propia queda en la
  // bitácora ANTES de borrar la fila — inicio, motivo y la sesión (D-9502).
  {
    id: 331,
    event: 'session_closed',
    description: 'session_closed',
    causer_id: 1,
    subject_type: SUBJECT_TYPE_USER,
    subject_id: 1,
    session_id: 5,
    old: null,
    changes: { reason: 'self_revoked', started_at: '2026-12-12T09:00:00.000000Z' },
    request_id: 'd2c6b0f1-4a7e-4c93-8b51-9f0a3d6e2c74',
    created_at: '2026-12-16T09:12:00.000000Z',
  },
  ...Array.from({ length: 15 }, (_, i): AuditLogSeed => {
    const id = 400 + i;
    const day = String(1 + (i % 27)).padStart(2, '0');
    const hour = String(8 + (i % 10)).padStart(2, '0');
    const minute = String(5 + ((i * 7) % 54)).padStart(2, '0');
    // Alterna sujeto (Person/Pensioner/Race), evento y autor para que la
    // página ejercite filtros y paginación con variedad realista.
    const subject = i % 3 === 0 ? AUDIT_SUBJECT_TYPE_PERSON : i % 3 === 1 ? SUBJECT_TYPE_PENSIONER : SUBJECT_TYPE_RACE;
    const subjectId = subject === AUDIT_SUBJECT_TYPE_PERSON ? 1 + (i % 10) : 1 + (i % 2);
    const event = (['updated', 'created', 'deleted', 'restored'] as const)[i % 4] ?? 'updated';
    const base: AuditLogSeed = {
      id,
      event,
      description: event,
      causer_id: 1 + (i % 3),
      subject_type: subject,
      subject_id: subjectId,
      old: event === 'created' || event === 'restored' ? null : { status: i % 2 === 0 ? 'active' : 'pending' },
      changes: event === 'deleted' ? null : { status: i % 2 === 0 ? 'suspended' : 'done' },
      request_id: `a0e${String(id).padStart(4, '0')}-b21c-4d7e-9f8a-${String(id * 137).padStart(12, '0')}`.slice(0, 36),
      created_at: `2026-06-${day}T${hour}:${minute}:00.000000Z`,
    };
    return base;
  }),
];

export const auditLogsHandlers = [
  // GET /audit-logs/subject-types (Task 93/D-9303): vocabulario del filtro
  // subject_type — DISTINCT de la bitácora sembrada con su volumen, ascendente
  // por FQCN, bajo el mismo permiso audit.view del listado (el mock no lo
  // replica; lo cubre el backend contra el actor real).
  http.get(`${API_BASE}/audit-logs/subject-types`, () => {
    const counts = new Map<string, number>();
    for (const entry of auditEntries) {
      const fqcn = entry.subject_type ?? '';
      if (!fqcn) continue;
      counts.set(fqcn, (counts.get(fqcn) ?? 0) + 1);
    }
    const data = Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, total]) => ({
        value,
        label: SUBJECT_LABELS[value] ?? value.split('\\').pop() ?? value,
        total,
      }));
    return HttpResponse.json({ data });
  }),

  // GET /audit-logs — bitácora paginada y filtrable (RF-AUD-003). El permiso
  // audit.view lo cubre el backend contra el actor real; el mock no lo replica.
  http.get(`${API_BASE}/audit-logs`, ({ request }) => {
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') ?? '1', 10);
    const perPage = parseInt(url.searchParams.get('per_page') ?? '15', 10);
    const subjectType = url.searchParams.get('subject_type') ?? '';
    const subjectId = url.searchParams.get('subject_id') ?? '';
    const causerId = url.searchParams.get('causer_id') ?? '';
    const event = url.searchParams.get('event') ?? '';
    const from = url.searchParams.get('from') ?? '';
    const to = url.searchParams.get('to') ?? '';

    let items = [...auditEntries];
    if (subjectType) items = items.filter((e) => e.subject_type === subjectType);
    if (subjectId) items = items.filter((e) => String(e.subject_id ?? '') === subjectId);
    if (causerId) items = items.filter((e) => String(e.causer_id ?? '') === causerId);
    if (event) items = items.filter((e) => e.event === event);
    if (from) items = items.filter((e) => (e.created_at ?? '').slice(0, 10) >= from);
    if (to) items = items.filter((e) => (e.created_at ?? '').slice(0, 10) <= to);

    // Append-only: la lectura más natural es la más reciente primero.
    items.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));

    const total = items.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const start = (page - 1) * perPage;

    return HttpResponse.json({
      data: items.slice(start, start + perPage),
      meta: { current_page: page, per_page: perPage, total, last_page: lastPage },
    });
  }),

  // GET /audit-logs/export — exportación CSV con los mismos filtros del
  // listado (RF-AUD-003, permiso audit.export; tope contractual de 10 000
  // filas). BOM UTF-8 como el resto de los CSV del sistema.
  http.get(`${API_BASE}/audit-logs/export`, ({ request }) => {
    const url = new URL(request.url);
    const subjectType = url.searchParams.get('subject_type') ?? '';
    const subjectId = url.searchParams.get('subject_id') ?? '';
    const causerId = url.searchParams.get('causer_id') ?? '';
    const event = url.searchParams.get('event') ?? '';
    const from = url.searchParams.get('from') ?? '';
    const to = url.searchParams.get('to') ?? '';

    let rows = [...auditEntries];
    if (subjectType) rows = rows.filter((e) => e.subject_type === subjectType);
    if (subjectId) rows = rows.filter((e) => String(e.subject_id ?? '') === subjectId);
    if (causerId) rows = rows.filter((e) => String(e.causer_id ?? '') === causerId);
    if (event) rows = rows.filter((e) => e.event === event);
    if (from) rows = rows.filter((e) => (e.created_at ?? '').slice(0, 10) >= from);
    if (to) rows = rows.filter((e) => (e.created_at ?? '').slice(0, 10) <= to);

    rows.sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));
    rows = rows.slice(0, 10000);

    const esc = (v: unknown): string => {
      const s = v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v);
      return `"${s.replace(/"/g, '""')}"`;
    };

    const header = 'id;fecha;evento;descripcion;autor_id;sujeto_tipo;sujeto_id;request_id;valores_previos;valores_nuevos';
    const body = rows
      .map((e) => [e.id, e.created_at, e.event, e.description, e.causer_id, e.subject_type, e.subject_id, e.request_id, e.old, e.changes].map(esc).join(';'))
      .join('\r\n');

    return HttpResponse.text(`\uFEFF${header}\r\n${body}`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="bitacora.csv"',
      },
    });
  }),
];
