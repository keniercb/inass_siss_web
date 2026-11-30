import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { PensionerDetailPage } from './PensionerDetailPage';
import { server } from '@/mocks/server';

/**
 * Regresión: la solapa «Pagos» de la ficha del pensionado cargaba TODOS los
 * pagos y filtraba por pensioner_id en el cliente. Ahora delega el filtrado
 * en el backend: GET /payments?pensioner_id=…
 */

function TestWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/pensionados/1']}>
        <Routes>
          <Route path="/pensionados/:id" element={<PensionerDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PensionerDetailPage — solapa Pagos via GET /payments?pensioner_id', () => {
  beforeEach(() => {
    server.resetHandlers();
  });

  it('consulta el endpoint con pensioner_id=1 y lista las filas del backend', async () => {
    const user = userEvent.setup();
    let captured: URLSearchParams | undefined;
    server.use(
      http.get('*/api/v1/payments', ({ request }) => {
        captured = new URL(request.url).searchParams;
        return HttpResponse.json({
          data: [
            {
              id: 3,
              pensioner_id: 1,
              payment: { id: 103, payment_form: 'nomina electronica', period: '2026-09', year: 2026, month: 9 },
              amount: '3250.00',
              status: 'provitional',
              bank_control: null,
              created_at: '2026-09-01T00:00:00Z',
              updated_at: null,
            },
          ],
          meta: { current_page: 1, per_page: 100, total: 1, last_page: 1 },
        });
      }),
    );

    render(<TestWrapper />);

    // La ficha del pensionado carga
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Pagos/ })).toBeInTheDocument();
    }, { timeout: 3000 });

    // Abrir la solapa Pagos
    await user.click(screen.getByRole('button', { name: /Pagos/ }));

    // El filtro por pensionado viaja al BACKEND
    await waitFor(() => {
      expect(captured).toBeDefined();
      expect(captured!.get('pensioner_id')).toBe('1');
    });

    // La fila viene del endpoint (period 2026-09, estado Provisional)
    await waitFor(() => {
      expect(screen.getByText('2026-09')).toBeInTheDocument();
    });
    expect(screen.getByText('Provisional')).toBeInTheDocument();
  });
});
