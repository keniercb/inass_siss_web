import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { http } from '@/lib/http';
import { useToast } from '@/components/ui/Toast';
import { useApiError } from '@/lib/api-error';
import { ifMatchHeaders, resolveDeleteTarget, type IfMatchEntity } from '@/lib/if-match';
import type { components } from '@/types/api';
import type { CreateCaseInput, UpdateCaseInput, SalaryRecordInput, ServiceRecordInput, WorkCycleInput, IncomeConceptRecordInput, EntitledRelativeInput, TransitionInput } from '../schemas/pension-case.schema';
import type { CaseDetailEnvelope } from './queries';
import type { AxiosError } from 'axios';

type PensionCase = components['schemas']['PensionCase'];
type PensionCaseHistory = components['schemas']['PensionCaseHistory'];
interface ApiResponse<T> { data: T; }

export function useCreateCase() {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: CreateCaseInput) => {
      const r = await http.post<ApiResponse<PensionCase>>('/pension-cases', input);
      return r.data.data;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'list'] }); toast.success(t('create.success')); },
    onError: (err: unknown) => {
      // El formulario NO mapea 422 a campos: el toast es el único canal de los
      // mensajes de validación (promovente vivo y activo, serie ≤ 15, pares de
      // Ejército Rebelde, bloque de invalidez…). 409 → warning (ya tiene expediente abierto).
      toastApiError(err, { title: t('create.error') });
    },
  });
}

export function useUpdateCase() {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    // El PUT responde el MISMO envelope que el GET: data + warnings hermano
    // (análisis de la serie salarial resultante).
    mutationFn: async ({ id, input, pensionCase }: { id: number | string; input: UpdateCaseInput; pensionCase?: PensionCase | null }) => {
      const r = await http.put<CaseDetailEnvelope>(`/pension-cases/${id}`, input, {
        headers: ifMatchHeaders(pensionCase),
      });
      return r.data;
    },
    onSuccess: (envelope, { id }) => {
      qc.invalidateQueries({ queryKey: ['pension-cases', 'list'] });
      qc.setQueryData<CaseDetailEnvelope>(['pension-cases', 'detail', id], (old) => ({
        data: envelope.data,
        warnings: envelope.warnings ?? old?.warnings,
      }));
      toast.success(t('update.success'));
    },
    onError: (err: unknown) => {
      // El toast es el único canal: el formulario de edición no mapea 422 a campos.
      toastApiError(err, { title: t('update.error') });
    },
  });
}

export function useDeleteCase() {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: PensionCase | IfMatchEntity | number | string) => {
      const { id, source } = resolveDeleteTarget(input as PensionCase & IfMatchEntity);
      await http.delete(`/pension-cases/${id}`, { headers: ifMatchHeaders(source) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pension-cases', 'list'] });
      toast.success(t('delete.success'));
    },
    onError: (err: unknown) => {
      // 409: expediente no está en submitted. Si el backend envía `message` se usa;
      // si no, cae al fallback localizado. El helper lo muestra como warning
      // (conflicto de estado de negocio, recuperable).
      toastApiError(err, { title: t('delete.error'), fallbackDetail: t('delete.not_submitted') });
    },
  });
}

export function useAddSalaryRecord(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    // El 201 lleva el objeto `warnings` hermano de `data` con los años
    // interiores ausentes de la serie RESULTANTE — evidencia del backend,
    // nunca un bloqueo (el frontend no la recalcula).
    mutationFn: async (input: SalaryRecordInput) => {
      const r = await http.post<{ data: components['schemas']['SalaryRecord']; warnings?: { missing_salary_years?: number[] } }>(
        `/pension-cases/${caseId}/salary-records`,
        input,
        { headers: ifMatchHeaders(updatedAt) },
      );
      return r.data;
    },
    onSuccess: (payload) => {
      qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] });
      toast.success(t('salary.add_success'));
      const missing = payload.warnings?.missing_salary_years ?? [];
      if (missing.length > 0) {
        toast.warning(t('salary.missing_years_warning', { years: missing.join(', ') }));
      }
    },
    onError: (err: unknown) => {
      // 422 UNIQUE(expediente, año) y el techo año actual+1 llegan por aquí —
      // el modal no mapea campos, el toast es el único canal.
      toastApiError(err, { title: t('salary.add_error') });
    },
  });
}

export function useRemoveSalaryRecord(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (recordId: number | string) => {
      await http.delete(`/pension-cases/${caseId}/salary-records/${recordId}`, { headers: ifMatchHeaders(updatedAt) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] }); toast.success(t('salary.remove_success')); },
    onError: (err: unknown) => { toastApiError(err, { title: t('salary.remove_error') }); },
  });
}

export function useAddServiceRecord(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: ServiceRecordInput) => {
      await http.post(`/pension-cases/${caseId}/service-records`, input, { headers: ifMatchHeaders(updatedAt) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] }); toast.success(t('service.add_success')); },
    onError: (err: unknown) => {
      // 422: end_date obligatoria, estrictamente posterior y sin solapamiento
      // con los vínculos existentes (el backend nombra los registros cruzados).
      toastApiError(err, { title: t('service.add_error') });
    },
  });
}

export function useRemoveServiceRecord(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (recordId: number | string) => {
      await http.delete(`/pension-cases/${caseId}/service-records/${recordId}`, { headers: ifMatchHeaders(updatedAt) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] }); toast.success(t('service.remove_success')); },
    onError: (err: unknown) => { toastApiError(err, { title: t('service.remove_error') }); },
  });
}

export function useAddWorkCycle(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: WorkCycleInput) => {
      await http.post(`/pension-cases/${caseId}/work-cycles`, input, { headers: ifMatchHeaders(updatedAt) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] }); toast.success(t('cycle.add_success')); },
    onError: (err: unknown) => {
      // 422: enteros no negativos y techo de ciclos — el toast es el único canal.
      toastApiError(err, { title: t('cycle.add_error') });
    },
  });
}

export function useRemoveWorkCycle(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (recordId: number | string) => {
      await http.delete(`/pension-cases/${caseId}/work-cycles/${recordId}`, { headers: ifMatchHeaders(updatedAt) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] }); toast.success(t('cycle.remove_success')); },
    onError: (err: unknown) => { toastApiError(err, { title: t('cycle.remove_error') }); },
  });
}

export function useAddIncomeConceptRecord(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: IncomeConceptRecordInput) => {
      await http.post(`/pension-cases/${caseId}/income-concept-records`, input, { headers: ifMatchHeaders(updatedAt) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] }); toast.success(t('income_concept.add_success')); },
    onError: (err: unknown) => {
      // 422 UNIQUE(expediente, concepto) y rango del porciento — el toast es el único canal.
      toastApiError(err, { title: t('income_concept.add_error') });
    },
  });
}

export function useRemoveIncomeConceptRecord(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (recordId: number | string) => {
      await http.delete(`/pension-cases/${caseId}/income-concept-records/${recordId}`, { headers: ifMatchHeaders(updatedAt) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] }); toast.success(t('income_concept.remove_success')); },
    onError: (err: unknown) => { toastApiError(err, { title: t('income_concept.remove_error') }); },
  });
}

/**
 * POST /pension-cases/{id}/transitions — Máquina declarativa de estados (S6, RF-EXP-005..010, ADR-07).
 *
 * Respuestas de error diferenciadas:
 *  - 422 fuera de matriz / evidencia exigida ausente o corta / base legal no vigente / missing de completitud
 *  - 403 sin el rol del permiso (cases.review | cases.approve | cases.reject | cases.reopen)
 *  - 409 reapertura rompería la reservación expediente-abierto-por-persona
 *
 * El toast de error sintetiza los campos de diagnóstico que devuelve el backend
 * (status, attempted_to, missing, message) para que el usuario entienda la causa.
 */
interface TransitionResponse {
  data: PensionCase;
  transition: PensionCaseHistory;
  /** Solo con to=deceased — el expediente de sobrevivientes que la declaración engendró */
  derived_case?: PensionCase | null;
}

interface TransitionError422 {
  message?: string;
  status?: string;
  attempted_to?: string;
  case_id?: number | null;
  missing?: string[];
  errors?: Record<string, string[]>;
}

interface TransitionError409 {
  message?: string;
  case?: PensionCase | null;
  case_id?: number | null;
  status?: string | null;
}

export function useCaseTransition(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  return useMutation({
    mutationFn: async (input: TransitionInput) => {
      const r = await http.post<TransitionResponse>(`/pension-cases/${caseId}/transitions`, input, {
        headers: ifMatchHeaders(updatedAt),
      });
      return r.data;
    },
    onSuccess: (data) => {
      // El expediente actualizado + la fila del historial. La transición no toca
      // la serie salarial: los warnings del cache se preservan.
      qc.setQueryData<CaseDetailEnvelope>(['pension-cases', 'detail', caseId], (old) => ({
        data: data.data,
        warnings: old?.warnings,
      }));
      qc.invalidateQueries({ queryKey: ['pension-cases', 'history', caseId] });
      qc.invalidateQueries({ queryKey: ['pension-cases', 'list'] });
      // Declaración de fallecimiento: informar del expediente derivado de sobrevivientes
      if (data.derived_case) {
        const derived = data.derived_case;
        if (derived.id != null) qc.setQueryData<CaseDetailEnvelope>(['pension-cases', 'detail', derived.id], { data: derived });
        toast.success(t('transition.deceased_success', { number: derived.number ?? derived.id ?? '—' }));
      } else {
        toast.success(t('transition.success'));
      }
    },
    onError: (err: unknown) => {
      const ae = err as AxiosError<TransitionError422 & TransitionError409>;
      const status = ae.response?.status;

      // 409 — reapertura rompería la reservación expediente-abierto-por-persona
      if (status === 409) {
        const body = ae.response?.data;
        const detail = body?.message ?? t('transition.error_409');
        toast.errorDetail(t('transition.error'), detail);
        return;
      }

      // 422 — fuera de matriz / evidencia / vigencia / completitud
      if (status === 422) {
        const body = ae.response?.data;
        const parts: string[] = [];
        if (body?.status && body?.attempted_to) {
          parts.push(t('transition.out_of_matrix', { from: body.status, to: body.attempted_to }));
        }
        if (body?.missing && body.missing.length > 0) {
          parts.push(t('transition.missing_checklist', { items: body.missing.join(', ') }));
        }
        if (body?.errors) {
          const fieldErrors = Object.values(body.errors).flat();
          if (fieldErrors.length > 0) parts.push(...fieldErrors);
        }
        if (body?.message && parts.length === 0) parts.push(body.message);
        if (parts.length === 0) parts.push(t('transition.error'));
        toast.errorDetail(t('transition.error'), parts.join(' · '));
        return;
      }

      toast.error(t('transition.error'));
    },
  });
}

// === Entitled Relatives (familiares con derecho) ===

/** POST /pension-cases/{id}/entitled-relatives — añadir familiar con derecho */
export function useAddEntitledRelative(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (input: EntitledRelativeInput) => {
      await http.post(`/pension-cases/${caseId}/entitled-relatives`, input, { headers: ifMatchHeaders(updatedAt) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] }); toast.success(t('entitled_relative.add_success')); },
    onError: (err: unknown) => {
      // El toast es el único canal: el modal de familiar no mapea 422 a campos.
      toastApiError(err, { title: t('entitled_relative.add_error') });
    },
  });
}

/** DELETE /pension-cases/{id}/entitled-relatives/{record} — eliminar familiar con derecho */
export function useRemoveEntitledRelative(caseId: number | string, updatedAt?: string | null) {
  const qc = useQueryClient();
  const { t } = useTranslation('pension-cases');
  const toast = useToast();
  const { toastApiError } = useApiError();
  return useMutation({
    mutationFn: async (recordId: number | string) => {
      await http.delete(`/pension-cases/${caseId}/entitled-relatives/${recordId}`, { headers: ifMatchHeaders(updatedAt) });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['pension-cases', 'detail', caseId] }); toast.success(t('entitled_relative.remove_success')); },
    onError: (err: unknown) => { toastApiError(err, { title: t('entitled_relative.remove_error') }); },
  });
}
