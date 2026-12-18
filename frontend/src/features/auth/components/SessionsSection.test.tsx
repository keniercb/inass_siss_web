import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http as mswHttp, HttpResponse } from 'msw';
import { SessionsSection } from './SessionsSection';
import { useAuthStore } from '@/store/auth-store';
import { server } from '@/mocks/server';

/**
 * Sección «Sesiones activas» del perfil (Task 95/D-9508): cierra una sesión
 * ajena (se quita del listado) y cerrar la ACTUAL equivale al logout —
 * el store se limpia y el usuario termina en el login.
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

const SESSIONS = [
  {
    id: 7,
    started_at: '2026-12-16T08:00:00.000000Z',
    last_used_at: '2026-12-16T10:30:00.000000Z',
    expires_at: null,
    vigente: true,
    current: true,
    origin_ip: '10.20.30.40',
    origin_device: 'Navegador actual',
  },
  {
    id: 5,
    started_at: '2026-12-12T09:00:00.000000Z',
    last_used_at: '2026-12-15T18:12:00.000000Z',
    expires_at: '2027-01-11T09:00:00.000000Z',
    vigente: true,
    current: false,
    origin_ip: '192.168.5.10',
    origin_device: 'Firefox en otro equipo',
  },
];

describe('SessionsSection — sesiones activas propias (Task 95)', () => {
  beforeEach(() => {
    server.resetHandlers();
    useAuthStore.setState({ token: 'tok', user: null, isAuthenticated: true });
  });

  it('cierra una sesión ajena y la quita del listado al refrescar', async () => {
    const deleteCalls: string[] = [];
    let remaining = [...SESSIONS];
    server.use(
      mswHttp.get('*/api/v1/auth/sessions', () =>
        HttpResponse.json({ data: remaining }),
      ),
      mswHttp.delete('*/api/v1/auth/sessions/:sessionId', ({ request, params }) => {
        deleteCalls.push(request.headers.get('If-Match') ?? 'sin-header');
        remaining = remaining.filter((s) => s.id !== Number(params.sessionId));
        return HttpResponse.json({ message: 'Sesión cerrada.' });
      }),
    );

    const user = userEvent.setup();
    render(
      <TestWrapper>
        <SessionsSection />
      </TestWrapper>,
    );

    // El badge «Esta sesión» marca la del request actual
    expect(await screen.findByText('Esta sesión')).toBeInTheDocument();

    // Cerrar la sesión ajena (id 5)
    const rows = screen.getAllByRole('button', { name: /Cerrar/ });
    const otherRowButton = rows[1]!;
    await user.click(otherRowButton);

    // El confirm vive dentro del diálogo; la X del header comparte el nombre
    // accesible «Cerrar», así que se elige el botón CON texto visible
    const dialog = screen.getByRole('dialog');
    const confirmButton = within(dialog)
      .getAllByRole('button', { name: /^Cerrar$/ })
      .find((b) => b.textContent === 'Cerrar');
    expect(confirmButton).toBeDefined();
    await user.click(confirmButton!);

    await waitFor(() => {
      expect(deleteCalls.length).toBe(1);
    });
    // Sin If-Match: el cierre de sesiones no lo exige (D-9511)
    expect(deleteCalls[0]).toBe('sin-header');

    // La sesión cerrada desaparece del listado refrescado
    await waitFor(() => {
      expect(screen.queryByText('Firefox en otro equipo')).not.toBeInTheDocument();
    });
    // El usuario sigue autenticado (no era la sesión actual)
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('cerrar la sesión ACTUAL equivale al logout', async () => {
    server.use(
      mswHttp.get('*/api/v1/auth/sessions', () =>
        HttpResponse.json({ data: SESSIONS }),
      ),
      mswHttp.delete('*/api/v1/auth/sessions/:sessionId', () =>
        HttpResponse.json({ message: 'Sesión cerrada.' }),
      ),
    );

    const user = userEvent.setup();
    render(
      <TestWrapper>
        <SessionsSection />
      </TestWrapper>,
    );

    // Cerrar la fila actual (la primera)
    const rows = await screen.findAllByRole('button', { name: /Cerrar/ });
    await user.click(rows[0]!);

    // El diálogo advierte que es la sesión actual
    expect(screen.getByText(/sesión ACTUAL/i)).toBeInTheDocument();
    const dialog = screen.getByRole('dialog');
    const confirmButton = within(dialog)
      .getAllByRole('button', { name: /^Cerrar$/ })
      .find((b) => b.textContent === 'Cerrar');
    expect(confirmButton).toBeDefined();
    await user.click(confirmButton!);

    // El store se limpia: equivalente al logout
    await waitFor(() => {
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
      expect(useAuthStore.getState().token).toBeNull();
    });
  });
});
