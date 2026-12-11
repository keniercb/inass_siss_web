import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { http } from '@/lib/http';
import { useToast } from '@/components/ui/Toast';
import { useApiError } from '@/lib/api-error';
import type { AuditLogsListParams } from './queries';

/**
 * GET /audit-logs/export — exportación CSV de la bitácora con los mismos
 * filtros del listado. El backend recorta a 10 000 filas; la descarga es
 * síncrona (blob), sin cola. Requiere el permiso audit.export.
 *
 * Los parámetros de paginación (page/per_page) no aplican a la exportación:
 * se excluyen del query string.
 */
export function useExportAuditLogs() {
  const { t } = useTranslation('audit');
  const toast = useToast();
  const { toastApiError } = useApiError();

  return useMutation({
    mutationFn: async (params: AuditLogsListParams = {}) => {
      const query: Record<string, string | number> = {};
      for (const [k, v] of Object.entries(params)) {
        if (v === undefined || v === null || v === '' || k === 'page' || k === 'per_page') continue;
        query[k] = v as string | number;
      }
      const response = await http.get('/audit-logs/export', {
        params: query,
        responseType: 'blob',
        headers: { Accept: 'text/csv' },
      });
      return response.data as Blob;
    },
    onSuccess: (blob) => {
      // Sello horario del nombre: bitacora-20261211-1030.csv
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bitacora-${stamp}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(t('export.success'));
    },
    onError: (err: unknown) => {
      // 403 sin audit.export — el helper parsea el Blob del body async y
      // muestra el message del backend si vino.
      toastApiError(err, {
        title: t('export.error'),
        fallbackDetail: t('export.forbidden'),
      });
    },
  });
}
