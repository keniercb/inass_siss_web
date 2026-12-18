import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http as mswHttp, HttpResponse } from 'msw';
import { SessionsAdminPage } from './SessionsAdminPage';
import { useAuthStore } from '@/store/auth-store';
import { server } from '@/mocks/server';

/**
 * Página de administración de sesiones (Task 95/D-9516): el Administrador
 * busca una cuenta y abre su triage de sesiones activas. El contrato 1.53.0
 * no expone listado global de servidor — la administración agrega por cuenta.
 */
function TestWrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const adminUser = {
  id: 1,
  name: 'SGP Demo Admin',
  email: 'admin@sgp.local',
  roles: ['admin'],
  permissions: [],
};

describe('SessionsAdminPage — administración de sesiones (Task 95)', () => {
  beforeEach(() => {
    server.resetHandlers();
    // admin tiene todos los permisos implícitamente
    useAuthStore.setState({ token: 'tok', user: adminUser, isAuthenticated: true });
  });

  it('lista las cuentas del backend y abre el triage de sesiones de la elegida', async () => {
    const listCalls: URLSearchParams[] = [];
    server.use(
      mswHttp.get('*/api/v1/users', ({ request }) => {
        listCalls.push(new URL(request.url).searchParams);
        return HttpResponse.json({
          data: [
            {
              id: 2,
              name: 'Ana Pérez Directora',
              email: 'director@sgp.local',
              roles: ['director'],
              status: 'active',
              locked: false,
            },
          ],
          meta: { current_page: 1, per_page: 20, total: 1, last_page: 1 },
        });
      }),
      mswHttp.get('*/api/v1/users/2/sessions', () =>
        HttpResponse.json({
          data: [
            {
              id: 12,
              started_at: '2026-12-15T08:30:00.000000Z',
              last_used_at: '2026-12-16T09:45:00.000000Z',
              expires_at: null,
              vigente: true,
              current: false,
              origin_ip: '10.20.30.41',
              origin_device: 'Chrome comprometido',
            },
          ],
        }),
      ),
    );

    const user = userEvent.setup();
    render(
      <TestWrapper>
        <SessionsAdminPage />
      </TestWrapper>,
    );

    // La búsqueda viaja al backend y la cuenta aparece con sus roles
    await waitFor(() => {
      expect(screen.getByText('Ana Pérez Directora')).toBeInTheDocument();
    });
    expect(screen.getByText('director@sgp.local')).toBeInTheDocument();
    expect(screen.getByText('Director')).toBeInTheDocument();

    // Abrir el triage de sesiones de la cuenta
    await user.click(screen.getByRole('button', { name: /Ver sesiones/i }));
    expect(
      await screen.findByText(/Chrome comprometido/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('filtra por el texto tecleado con debounce', async () => {
    const listCalls: URLSearchParams[] = [];
    server.use(
      mswHttp.get('*/api/v1/users', ({ request }) => {
        listCalls.push(new URL(request.url).searchParams);
        return HttpResponse.json({
          data: [],
          meta: { current_page: 1, per_page: 20, total: 0, last_page: 1 },
        });
      }),
    );

    const user = userEvent.setup();
    render(
      <TestWrapper>
        <SessionsAdminPage />
      </TestWrapper>,
    );

    await user.type(screen.getByPlaceholderText(/Buscar cuenta/i), 'ana');

    await waitFor(() => {
      const last = listCalls[listCalls.length - 1]!;
      expect(last.get('search')).toBe('ana');
    });
    expect(await screen.findByText(/Sin cuentas que coincidan/i)).toBeInTheDocument();
  });
});
