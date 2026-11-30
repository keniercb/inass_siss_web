import { useQuery } from '@tanstack/react-query';
import { http } from '@/lib/http';
import type { components } from '@/types/api';
import type { PaymentInstrument, InstrumentListParams } from './schemas';

interface PaginatedEnvelope<T> {
  data: T[];
  meta: { current_page: number; per_page: number; total: number; last_page: number };
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/payment-instruments — listado paginado con filtros
// ─────────────────────────────────────────────────────────────────────────────

export function usePaymentInstruments(params: InstrumentListParams = {}) {
  return useQuery({
    queryKey: ['payment-instruments', 'list', params],
    queryFn: async () => {
      const r = await http.get<PaginatedEnvelope<PaymentInstrument>>('/payment-instruments', { params });
      return r.data;
    },
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/payment-instruments/{id} — ficha completa con associated_payments
// ─────────────────────────────────────────────────────────────────────────────

export function usePaymentInstrument(id?: number | string) {
  return useQuery({
    queryKey: ['payment-instruments', 'detail', id],
    queryFn: async () => {
      const r = await http.get<{ data: PaymentInstrument }>(`/payment-instruments/${id}`);
      return r.data.data;
    },
    enabled: !!id,
    staleTime: 30_000,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/v1/payments — pagos del ledger vinculables al instrumento.
//
// El listado de pagos asociados (ficha) y los candidatos de asociación salen
// del endpoint público de pagos — NO del payload del instrumento — filtrando
// por el pensionado del instrumento y por el ESTADO que el TIPO exige
// (Task 89/D-8901/D-8905): «Pago provisional» solo toma pagos `provitional`,
// «Cheque electrónico» solo pagos `expired`.
// ─────────────────────────────────────────────────────────────────────────────

export type LedgerPayment = components['schemas']['PensionerPayment'];

/** Estado del ledger exigido por cada tipo de instrumento. */
export function ledgerStatusForType(type: PaymentInstrument['type']): 'provitional' | 'expired' {
  return type === 'electronic_check' ? 'expired' : 'provitional';
}

export function useInstrumentPayments(pensionerId?: number, type?: PaymentInstrument['type']) {
  const status = type ? ledgerStatusForType(type) : undefined;
  return useQuery({
    queryKey: ['payments', 'list', { pensioner_id: pensionerId, status, per_page: 100 }],
    queryFn: async () => {
      const r = await http.get<PaginatedEnvelope<LedgerPayment>>('/payments', {
        params: { pensioner_id: pensionerId, status, per_page: 100 },
      });
      return r.data;
    },
    enabled: pensionerId != null && !!type,
    staleTime: 30_000,
  });
}
