import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { AssociatePaymentModal } from './AssociatePaymentModal';
import { server } from '@/mocks/server';

/**
 * Regresión: las opciones del select de pago a asociar mostraban el id del
 * pago como secundario («provitional · #3»). Igual que el select de pensionado
 * del formulario, ahora muestran solo datos de negocio (período e importe) —
 * la consulta sigue siendo GET /payments filtrada por el BACKEND con el
 * pensionado del instrumento y el estado que exige su tipo.
 */

function TestWrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

/** Localiza el input del SearchSelect a partir del texto del label exterior. */
function selectInputByLabel(labelText: string): HTMLInputElement {
  const label = screen.getByText(labelText);
  const container = label.closest('div');
  const input = container?.querySelector('input[type="text"]');
  if (!input) throw new Error(`input for label "${labelText}" not found`);
  return input as HTMLInputElement;
}

describe('AssociatePaymentModal — If-Match (Task 88)', () => {
  beforeEach(() => {
    server.resetHandlers();
  });

  it('envía If-Match con el updated_at del instrumento al asociar el pago', async () => {
    const user = userEvent.setup();
    let ifMatch: string | null = null;
    server.use(
      http.get('*/api/v1/payments', () =>
        HttpResponse.json({
          data: [
            {
              id: 3,
              pensioner_id: 1,
              payment: { id: 103, payment_form: 'nomina electronica', period: '2026-09', year: 2026, month: 9 },
              amount: '3250.00',
              status: 'provitional',
              created_at: '2026-09-01T00:00:00Z',
              updated_at: null,
            },
          ],
          meta: { current_page: 1, per_page: 100, total: 1, last_page: 1 },
        }),
      ),
      http.post('*/api/v1/payment-instruments/:id/payments', ({ request }) => {
        ifMatch = request.headers.get('If-Match');
        return HttpResponse.json({ data: { id: 1 } });
      }),
    );

    render(
      <TestWrapper>
        <AssociatePaymentModal
          instrumentId={1}
          pensionerId={1}
          type="provisional_payment"
          updatedAt="2026-11-27T10:00:00.000000Z"
          onClose={() => {}}
        />
      </TestWrapper>,
    );

    const paymentInput = selectInputByLabel('Pago a asociar *');
    await user.click(paymentInput);
    const option = await screen.findByText('2026-09 · 3250.00');
    await user.click(option);
    await user.click(screen.getByRole('button', { name: 'Asociar' }));

    await waitFor(() => {
      expect(ifMatch).toBe('2026-11-27T10:00:00.000000Z');
    });
  });
});

describe('AssociatePaymentModal — opciones sin el id del pago', () => {
  beforeEach(() => {
    server.resetHandlers();
  });

  it('lista período e importe sin #id y consulta con pensioner_id + status del tipo', async () => {
    const user = userEvent.setup();
    let query = '';
    server.use(
      http.get('*/api/v1/payments', ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json({
          data: [
            {
              id: 3,
              pensioner_id: 1,
              payment: { id: 103, payment_form: 'nomina electronica', period: '2026-09', year: 2026, month: 9 },
              amount: '3250.00',
              status: 'provitional',
              created_at: '2026-09-01T00:00:00Z',
              updated_at: null,
            },
          ],
          meta: { current_page: 1, per_page: 100, total: 1, last_page: 1 },
        });
      }),
    );

    render(
      <TestWrapper>
        <AssociatePaymentModal
          instrumentId={1}
          pensionerId={1}
          type="provisional_payment"
          onClose={() => {}}
        />
      </TestWrapper>,
    );

    const paymentInput = selectInputByLabel('Pago a asociar *');
    await user.click(paymentInput);

    // La opción muestra período · importe — sin el id del pago
    await waitFor(() => {
      expect(screen.getByText('2026-09 · 3250.00')).toBeInTheDocument();
    }, { timeout: 3000 });
    expect(screen.queryByText('#3')).not.toBeInTheDocument();
    expect(screen.queryByText('provitional')).not.toBeInTheDocument();

    // El backend recibe los filtros: pensionado del instrumento + estado del tipo
    await waitFor(() => {
      expect(query).toContain('pensioner_id=1');
      expect(query).toContain('status=provitional');
    });
  });
});
