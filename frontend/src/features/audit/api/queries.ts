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

/** Ítem del vocabulario de objetos auditados (Task 93/D-9303). */
export interface AuditSubjectType {
  /** FQCN del sujeto — valor exacto que viaja en el filtro subject_type */
  value: string;
  /** Nombre legible resuelto por el mapa controlado del backend */
  label: string;
  /** Entradas que el tipo acumula en la bitácora */
  total: number;
}

/**
 * GET /audit-logs/subject-types — vocabulario del filtro subject_type
 * (Task 93/D-9303): los DISTINCT subject_type de la bitácora con su volumen,
 * ascendente por FQCN. Bajo el mismo permiso audit.view del listado.
 */
export function useAuditSubjectTypes() {
  return useQuery({
    queryKey: ['audit-logs', 'subject-types'],
    queryFn: async () => {
      const response = await http.get<{ data: AuditSubjectType[] }>(
        '/audit-logs/subject-types',
      );
      return response.data.data;
    },
    staleTime: 60_000,
  });
}

/**
 * GET /users — nombres para la columna «Autor» de la bitácora
 * (ajuste de usuario 2026-12-12). Resolución best-effort: si el actor no
 * puede listar usuarios (sin `users.view`), la consulta falla en silencio y
 * la columna cae al `ID {causer_id}` contractual.
 */
export function useAuditCausers() {
  return useQuery({
    queryKey: ['users', 'options', 'audit'],
    queryFn: async () => {
      const response = await http.get<
        PaginatedResponse<{ id: number; name: string }>
      >('/users', { params: { per_page: 200 } });
      return response.data.data;
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export type { AuditLogEntry };
