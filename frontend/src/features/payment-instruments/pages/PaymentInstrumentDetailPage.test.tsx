import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { PaymentInstrumentDetailPage } from './PaymentInstrumentDetailPage';
import { server } from '@/mocks/server';

/**
 * Regresión: el listado de «Pagos vinculados» de la ficha del instrumento
 * leía el payload embebido del instrumento. Ahora consulta GET /payments
 * con pensioner_id del instrumento y el ESTADO que exige su TIPO
 * (Task 89/D-8901: «Pago provisional» → provitional, «Cheque electrónico»
 * → expired) — el backend filtra, el frontend no replica la consulta.
 */

function TestWrapper({ initialPath, children }: { initialPath: string; children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

interface CapturedQuery { params: URLSearchParams | undefined }
function useCapturedQuery() {
  const ref: CapturedQuery = { params: undefined };
  return ref;
}

function interceptPayments(captured: CapturedQuery, rows: unknown[]) {
  server.use(
    http.get('*/api/v1/payments', ({ request }) => {
      captured.params = new URL(request.url).searchParams;
      return HttpResponse.json({
        data: rows,
        meta: { current_page: 1, per_page: 100, total: rows.length, last_page: 1 },
      });
    }),
  );
}

describe('PaymentInstrumentDetailPage — pagos vinculados via GET /payments', () => {
  beforeEach(() => {
    server.resetHandlers();
  });

  it('instrumento de pago provisional consulta pensioner_id=1 con status=provitional', async () => {
    const captured = useCapturedQuery();
    interceptPayments(captured, [
      {
        id: 3,
        pensioner_id: 1,
        payment: { id: 103, payment_form: 'nomina electronica', period: '2026-09', year: 2026, month: 9 },
        amount: '3250.00',
        status: 'provitional',
        created_at: '2026-09-01T00:00:00Z',
        updated_at: null,
      },
    ]);

    render(
      <TestWrapper initialPath="/instrumentos/1">
        <Routes>
          <Route path="/instrumentos/:id" element={<PaymentInstrumentDetailPage />} />
        </Routes>
      </TestWrapper>,
    );

    // La ficha carga (instrumento #1 del mock)
    await waitFor(() => {
      expect(screen.getByText('#1')).toBeInTheDocument();
    }, { timeout: 3000 });

    // La consulta llevaba pensioner_id + status=provitional (tipo provisional)
    await waitFor(() => {
      expect(captured.params).toBeDefined();
      expect(captured.params!.get('pensioner_id')).toBe('1');
      expect(captured.params!.get('status')).toBe('provitional');
    });

    // La fila listada viene del endpoint de pagos
    expect(screen.getByText('#3')).toBeInTheDocument();
    expect(screen.getByText('2026-09')).toBeInTheDocument();
    expect(screen.getByText('Provisional')).toBeInTheDocument();
  });

  it('cheque electrónico consulta pensioner_id=3 con status=expired', async () => {
    const captured = useCapturedQuery();
    interceptPayments(captured, [
      {
        id: 8,
        pensioner_id: 3,
        payment: { id: 108, payment_form: 'tarjeta magnetica', period: '2026-08', year: 2026, month: 8 },
        amount: '4100.00',
        status: 'expired',
        created_at: '2026-08-01T00:00:00Z',
        updated_at: null,
      },
    ]);

    render(
      <TestWrapper initialPath="/instrumentos/3">
        <Routes>
          <Route path="/instrumentos/:id" element={<PaymentInstrumentDetailPage />} />
        </Routes>
      </TestWrapper>,
    );

    await waitFor(() => {
      expect(captured.params).toBeDefined();
      expect(captured.params!.get('pensioner_id')).toBe('3');
      expect(captured.params!.get('status')).toBe('expired');
    }, { timeout: 3000 });

    expect(screen.getByText('#8')).toBeInTheDocument();
    expect(screen.getByText('2026-08')).toBeInTheDocument();
    expect(screen.getByText('Vencido')).toBeInTheDocument();
  });

  it('sin pagos en el estado del tipo muestra el vacío del endpoint', async () => {
    const captured = useCapturedQuery();
    // Instrumento 2 (pensionado 2, provisional): el interceptor responde sin filas
    interceptPayments(captured, []);

    render(
      <TestWrapper initialPath="/instrumentos/2">
        <Routes>
          <Route path="/instrumentos/:id" element={<PaymentInstrumentDetailPage />} />
        </Routes>
      </TestWrapper>,
    );

    await waitFor(() => {
      expect(captured.params).toBeDefined();
      expect(captured.params!.get('pensioner_id')).toBe('2');
      expect(captured.params!.get('status')).toBe('provitional');
    }, { timeout: 3000 });

    expect(screen.getByText('Sin pagos vinculados')).toBeInTheDocument();
  });
});
