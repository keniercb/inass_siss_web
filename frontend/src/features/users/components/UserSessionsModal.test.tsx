import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http as mswHttp, HttpResponse } from 'msw';
import { UserSessionsModal } from './UserSessionsModal';
import { server } from '@/mocks/server';

/**
 * Modal administrativo de sesiones de una cuenta (Task 95/D-9516): el triage
 * de la cuenta comprometida — listar con origen y CERRAR la comprometida.
 * El DELETE nunca lleva If-Match (D-9511) y el listado se refresca tras el
 * pateo.
 */
function TestWrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

const USER = {
  id: 2,
  name: 'Ana Pérez Directora',
  email: 'director@sgp.local',
  roles: ['director'],
  permissions: [],
};

describe('UserSessionsModal — triage administrativo de sesiones (Task 95)', () => {
  beforeEach(() => {
    server.resetHandlers();
  });

  it('lista las sesiones de la cuenta y patea la comprometida', async () => {
    const deleteCalls: string[] = [];
    let remaining = [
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
      {
        id: 9,
        started_at: '2026-12-10T16:00:00.000000Z',
        last_used_at: null,
        expires_at: '2027-01-09T16:00:00.000000Z',
        vigente: true,
        current: false,
        origin_ip: null,
        origin_device: null,
      },
    ];
    server.use(
      mswHttp.get('*/api/v1/users/2/sessions', () =>
        HttpResponse.json({ data: remaining }),
      ),
      mswHttp.delete('*/api/v1/users/2/sessions/:sessionId', ({ request, params }) => {
        deleteCalls.push(String(params.sessionId) + '|' + (request.headers.get('If-Match') ?? 'sin-header'));
        remaining = remaining.filter((s) => s.id !== Number(params.sessionId));
        return HttpResponse.json({ message: 'Sesión cerrada.' });
      }),
    );

    const user = userEvent.setup();
    render(
      <TestWrapper>
        <UserSessionsModal user={USER} onClose={() => {}} />
      </TestWrapper>,
    );

    // Las dos sesiones del triage, con su origen
    expect(await screen.findByText('Chrome comprometido')).toBeInTheDocument();

    // Cerrar la comprometida: confirmación en dos pasos
    const closeButtons = screen.getAllByRole('button', { name: /Cerrar sesión/ });
    await user.click(closeButtons[0]!);
    expect(screen.getByText(/acceso queda cortado/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Cerrar sesión$/ }));

    await waitFor(() => {
      expect(deleteCalls.length).toBe(1);
    });
    expect(deleteCalls[0]).toBe('12|sin-header');

    // El listado se refresca y la sesión pateada desaparece: queda una sola
    // fila de datos (la legada sin origen) además del encabezado
    await waitFor(() => {
      expect(screen.queryByText('Chrome comprometido')).not.toBeInTheDocument();
    });
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('row').length).toBe(2); // header + legada
  });
});
