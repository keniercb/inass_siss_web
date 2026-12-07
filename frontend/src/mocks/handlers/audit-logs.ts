import { http, HttpResponse } from 'msw';
import type { components } from '@/types/api';
import { AUDIT_SUBJECT_TYPE_PERSON } from '@/features/audit/api/subject-types';

type AuditLogEntry = components['schemas']['AuditLogEntry'];

/**
 * Variante de siembra del AuditLogEntry: el contrato tipa old/changes como
 * objetos libres y openapi-typescript los genera como Record<string, never>,
 * que no acepta literales con valores — el diff de siembra usa unknown.
 */
type AuditLogSeed = Omit<AuditLogEntry, 'old' | 'changes'> & {
  old?: Record<string, unknown> | null;
  changes?: Record<string, unknown> | null;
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
];

export const auditLogsHandlers = [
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
];
