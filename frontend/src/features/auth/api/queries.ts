import { useQuery } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { http } from '@/lib/http';
import type { components } from '@/types/api';

type HealthStatus = components['schemas']['HealthStatus'];

/**
 * GET /health — estado del servidor consultable ANTES del login
 * (Task 94/D-9401..D-9404, endpoint público).
 *
 * `ok` (app + BD de negocio + BD de auditoría arriba), `degraded` (la de
 * auditoría caída — el fail-open D-9110 mantiene la misión viva) y `down`
 * (la de negocio abajo, el backend responde 503 con el mismo envelope).
 * El backend cachea 5 segundos con SELECT 1 de costo mínimo.
 *
 * El 503 llega como AxiosError: se rescata el cuerpo (`data.status = down`)
 * para que la UI pueda mostrar el banner de caída en lugar de un error opaco.
 */
export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: async (): Promise<HealthStatus> => {
      try {
        const response = await http.get<{ data: HealthStatus }>('/health');
        return response.data.data;
      } catch (err) {
        const axiosError = err as AxiosError<{ data?: HealthStatus }>;
        const body = axiosError.response?.data?.data;
        if (axiosError.response?.status === 503 && body) {
          return body;
        }
        throw err;
      }
    },
    staleTime: 10_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export type { HealthStatus };
