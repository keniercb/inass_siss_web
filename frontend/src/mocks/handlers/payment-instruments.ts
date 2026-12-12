import { http, HttpResponse } from 'msw';
import type { AssociatedPayment, PaymentInstrument } from '@/features/payment-instruments/api/schemas';
import { paymentRows, ledgerSnapshot } from './payments';

const API_BASE = 'http://localhost:8000/api/v1';

// ─────────────────────────────────────────────────────────────────────────────
// Fixtures — 5 instrumentos cubriendo los 5 estados y los 2 tipos.
//
// Los associated_payments son proyecciones de las filas REALES del map de
// payments.ts (paymentRows), en el estado que exige el TIPO (Task 89/D-8901:
// provisional → provitional, cheque electrónico → expired). El listado de la
// ficha NO lee este payload: consulta GET /payments?pensioner_id=…&status=… —
// los snapshots solo alimentan la validación append-only del POST.
// ─────────────────────────────────────────────────────────────────────────────

type InstrumentType = PaymentInstrument['type'];
type InstrumentStatus = PaymentInstrument['status'];

function pensioner(id: number, full_name: string, amount: string) {
  return {
    id,
    person: { id: id * 10, full_name },
    status: 'active' as const,
    amount,
  };
}

/** Snapshot AssociatedPayment de una fila REAL del ledger (payments.ts). */
function linked(id: number): AssociatedPayment {
  const row = paymentRows.get(id);
  if (!row) throw new Error(`paymentRows fixture ${id} missing`);
  return ledgerSnapshot(row);
}

const instruments = new Map<number, PaymentInstrument>([
  [1, {
    id: 1,
    pensioner_id: 1,
    pensioner: pensioner(1, 'Josefa Martínez López', '3250.00'),
    beneficiary: { id: 21, full_name: 'María Elena García Suárez' },
    amount: '3250.00',
    type: 'provisional_payment',
    status: 'created',
    set_expired_at: '2026-12-20',
    paid_at: null,
    associated_payments: [linked(3)],
    created_at: '2026-11-20T10:00:00Z',
    updated_at: null,
  }],
  [2, {
    id: 2,
    pensioner_id: 2,
    pensioner: pensioner(2, 'Carlos Rodríguez Gómez', '2800.00'),
    beneficiary: { id: 22, full_name: 'Luisa Fernández Gómez' },
    amount: '2800.00',
    type: 'provisional_payment',
    status: 'pending',
    set_expired_at: '2026-12-25',
    paid_at: null,
    associated_payments: [linked(7)],
    created_at: '2026-11-18T09:00:00Z',
    updated_at: '2026-11-22T14:00:00Z',
  }],
  [3, {
    id: 3,
    pensioner_id: 3,
    pensioner: pensioner(3, 'Lázaro Pérez Rodríguez', '4100.00'),
    beneficiary: { id: 23, full_name: 'Pedro Torres Ruiz' },
    amount: '4100.00',
    type: 'electronic_check',
    status: 'paid',
    set_expired_at: null,
    paid_at: '2026-11-25',
    associated_payments: [linked(8)],
    created_at: '2026-11-10T08:00:00Z',
    updated_at: '2026-11-25T16:30:00Z',
  }],
  [4, {
    id: 4,
    pensioner_id: 4,
    pensioner: pensioner(4, 'Miguel Torres Díaz', '2900.00'),
    beneficiary: { id: 24, full_name: 'Rosa Sánchez Marín' },
    // Liberado: el vínculo persiste (append-only) pero el amount revierte a 0.00
    amount: '0.00',
    type: 'provisional_payment',
    status: 'expired',
    set_expired_at: '2026-11-15',
    paid_at: null,
    associated_payments: [linked(9)],
    created_at: '2026-10-15T08:00:00Z',
    updated_at: '2026-11-15T00:05:00Z',
  }],
  [5, {
    id: 5,
    pensioner_id: 5,
    pensioner: pensioner(5, 'Elena Castro Núñez', '3350.00'),
    beneficiary: { id: 25, full_name: 'Jorge Castro Peña' },
    amount: '0.00',
    type: 'electronic_check',
    status: 'cancelled',
    set_expired_at: null,
    paid_at: null,
    associated_payments: [linked(10)],
    created_at: '2026-11-05T12:00:00Z',
    updated_at: '2026-11-06T10:00:00Z',
  }],
]);

let nextId = 6;

// Matriz del operador (spec): created→pending|cancelled; pending→paid|expired
const TRANSITIONS: Record<InstrumentStatus, InstrumentStatus[]> = {
  created: ['pending', 'cancelled'],
  pending: ['paid', 'expired'],
  paid: [],
  expired: [],
  cancelled: [],
};

function filterParams(url: URL) {
  const status = url.searchParams.get('status') as InstrumentStatus | null;
  const type = url.searchParams.get('type') as InstrumentType | null;
  const pensionerId = url.searchParams.get('pensioner_id');
  return { status, type, pensionerId };
}

function applyFilters(items: PaymentInstrument[], f: { status: InstrumentStatus | null; type: InstrumentType | null; pensionerId: string | null }) {
  return items.filter((i) => {
    if (f.status && i.status !== f.status) return false;
    if (f.type && i.type !== f.type) return false;
    if (f.pensionerId && String(i.pensioner_id) !== f.pensionerId) return false;
    return true;
  });
}

export const paymentInstrumentHandlers = [
  // GET /payment-instruments — listado paginado
  http.get(`${API_BASE}/payment-instruments`, ({ request }) => {
    const url = new URL(request.url);
    const { status, type, pensionerId } = filterParams(url);
    const page = parseInt(url.searchParams.get('page') ?? '1', 10);
    const perPage = parseInt(url.searchParams.get('per_page') ?? '15', 10);
    const items = applyFilters(Array.from(instruments.values()), { status, type, pensionerId })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const total = items.length;
    const paged = items.slice((page - 1) * perPage, page * perPage);
    return HttpResponse.json({
      data: paged,
      meta: { current_page: page, per_page: perPage, total, last_page: Math.max(1, Math.ceil(total / perPage)) },
    });
  }),

  // POST /payment-instruments — creación (nace created)
  http.post(`${API_BASE}/payment-instruments`, async ({ request }) => {
    const body = (await request.json()) as { pensioner_id?: number; beneficiary_person_id?: number; type?: string };
    if (!body.pensioner_id || !body.beneficiary_person_id || !body.type) {
      return HttpResponse.json(
        { message: 'Error de validación.', errors: { pensioner_id: ['El pensionado es obligatorio.'] } },
        { status: 422 },
      );
    }
    // Validación de dominio de ejemplo: pensionado 99 no existe
    if (body.pensioner_id > 100) {
      return HttpResponse.json({ message: 'El pensionado indicado no existe.' }, { status: 422 });
    }
    const id = nextId++;
    const inst: PaymentInstrument = {
      id,
      pensioner_id: body.pensioner_id,
      pensioner: pensioner(body.pensioner_id, `Pensionado ${body.pensioner_id}`, '3000.00'),
      beneficiary: { id: body.beneficiary_person_id, full_name: `Persona ${body.beneficiary_person_id}` },
      amount: '0.00',
      type: body.type as InstrumentType,
      status: 'created',
      // Task 93/D-9304 (mock): vigencia fija de 30 días para el provisional —
      // el backend compone el vencimiento desde payment_instrument_validity_days
      // de la configuración activa (sin configuración → 422 tipado, D-102).
      set_expired_at:
        body.type === 'provisional_payment'
          ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
          : null,
      paid_at: null,
      associated_payments: [],
      created_at: new Date().toISOString(),
      updated_at: null,
    };
    instruments.set(id, inst);
    return HttpResponse.json({ data: inst }, { status: 201 });
  }),

  // GET /payment-instruments/{id} — ficha completa
  http.get(`${API_BASE}/payment-instruments/:id`, ({ params }) => {
    const id = parseInt(params.id as string, 10);
    const inst = instruments.get(id);
    if (!inst) return HttpResponse.json({ message: 'Instrumento inexistente.' }, { status: 404 });
    return HttpResponse.json({ data: inst });
  }),

  // POST /payment-instruments/{id}/payments — asociar pago del ledger
  // Valida contra las filas REALES de payments.ts (D-8901/D-8905): ownership
  // (el pago pertenece al pensionado del instrumento → 422), estado exigido
  // por el TIPO (provisional → provitional, cheque → expired → 428) y
  // append-only (ya vinculado → 409). El estado del ledger NO se muta en el
  // mock: el listado de la ficha lee GET /payments con provitional|expired y
  // debe seguir mostrando el pago asociado.
  http.post(`${API_BASE}/payment-instruments/:id/payments`, async ({ params, request }) => {
    const id = parseInt(params.id as string, 10);
    const inst = instruments.get(id);
    if (!inst) return HttpResponse.json({ message: 'Instrumento inexistente.' }, { status: 404 });
    if (inst.status !== 'created') {
      return HttpResponse.json({ message: 'El instrumento debe estar en estado creado para asociar pagos.' }, { status: 422 });
    }
    const body = (await request.json()) as { payment_id?: number };
    const row = paymentRows.get(body.payment_id as number);
    if (!row) return HttpResponse.json({ message: 'El pago indicado no existe.' }, { status: 404 });
    if (row.pensioner_id !== inst.pensioner_id) {
      return HttpResponse.json({ message: 'El pago indicado no pertenece al pensionado del instrumento.' }, { status: 422 });
    }
    const already = inst.associated_payments.some((p) => p.id === row.id);
    if (already) {
      return HttpResponse.json({ message: 'El pago ya está vinculado a este instrumento.' }, { status: 409 });
    }
    const requiredStatus = inst.type === 'electronic_check' ? 'expired' : 'provitional';
    if ((row.status ?? '') !== requiredStatus) {
      return HttpResponse.json({ message: 'El estado del pago no es compatible con el tipo del instrumento.' }, { status: 428 });
    }
    const updated: PaymentInstrument = {
      ...inst,
      amount: (Number(inst.amount) + Number(row.amount ?? 0)).toFixed(2),
      associated_payments: [...inst.associated_payments, ledgerSnapshot(row)],
      updated_at: new Date().toISOString(),
    };
    instruments.set(id, updated);
    return HttpResponse.json({ data: updated });
  }),

  // POST /payment-instruments/{id}/status — transición de estado
  http.post(`${API_BASE}/payment-instruments/:id/status`, async ({ params, request }) => {
    const id = parseInt(params.id as string, 10);
    const inst = instruments.get(id);
    if (!inst) return HttpResponse.json({ message: 'Instrumento inexistente.' }, { status: 404 });
    const body = (await request.json()) as { status?: string };
    const target = body.status as InstrumentStatus;
    const allowed = TRANSITIONS[inst.status] ?? [];
    if (!target || !allowed.includes(target)) {
      return HttpResponse.json(
        { message: `Movimiento fuera de la matriz: ${inst.status} → ${target ?? '?'}.` },
        { status: 422 },
      );
    }
    const updated: PaymentInstrument = {
      ...inst,
      status: target,
      paid_at: target === 'paid' ? new Date().toISOString().slice(0, 10) : inst.paid_at,
      // Liberación: expired/cancelled revierte el acumulado a 0.00
      amount: target === 'expired' || target === 'cancelled' ? '0.00' : inst.amount,
      updated_at: new Date().toISOString(),
    };
    instruments.set(id, updated);
    return HttpResponse.json({ data: updated });
  }),
];
