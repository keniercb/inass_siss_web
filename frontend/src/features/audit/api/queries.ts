import { useQuery } from '@tanstack/react-query';
import { http } from '@/lib/http';
import type { components } from '@/types/api';

type AuditLogEntry = components['schemas']['AuditLogEntry'];

interface PaginatedResponse<T> {
  data: T[];
  meta: { current_page: number; per_page: number; total: number; last_page: number };
}

/**
 * Parámetros del contrato de GET /audit-logs (RF-AUD-003, permiso audit.view).
 * La bitácora es append-only: solo lectura desde el frontend.
 */
export interface AuditLogsListParams {
  /** Clase del sujeto auditado — ver features/audit/api/subject-types.ts */
  subject_type?: string;
  /** Id del sujeto auditado */
  subject_id?: number;
  /** Usuario autor de la acción */
  causer_id?: number;
  /** created | updated | deleted | restored */
  event?: string;
  /** Límite inferior inclusive (Y-m-d) */
  from?: string;
  /** Límite superior inclusive (Y-m-d) */
  to?: string;
  page?: number;
  per_page?: number;
}

/**
 * GET /audit-logs — bitácora de acciones paginada y filtrable.
 * Cada entrada es append-only: autor, sujeto, valores previos/nuevos y
 * request_id de correlación. Sin mutaciones desde el frontend.
 */
export function useAuditLogs(params: AuditLogsListParams = {}) {
  return useQuery({
    queryKey: ['audit-logs', 'list', params],
    queryFn: async () => {
      const response = await http.get<PaginatedResponse<AuditLogEntry>>('/audit-logs', { params });
      return response.data;
    },
    placeholderData: (prev) => prev,
    staleTime: 15_000,
  });
}

export type { AuditLogEntry };
