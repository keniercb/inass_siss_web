import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { PensionCasesListPage } from './PensionCasesListPage';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/store/auth-store';
import { MOCK_USERS } from '@/test/fixtures/users';

/**
 * Regresión FE-S5 (listado de expedientes):
 *  1. La búsqueda afinada viaja con el parámetro `q` del contrato — la página
 *     enviaba `search`, que el backend ignora, así que el filtro no funcionaba.
 *  2. Filtros del contrato ausentes en la UI: número, promovente exacto
 *     (applicant_person_id) y rango de la fecha de solicitud.
 *  3. Botón Exportar solo con el permiso reports.export (corrida case-listing
 *     con la bolsa de filtros vigente congelada).
 */

const API_BASE = 'http://localhost:8000/api/v1';

function TestWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/expedientes']}>
        <Routes>
          <Route path="/expedientes" element={<PensionCasesListPage />} />
          <Route path="/expedientes/:id" element={<div>detalle</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

/** Sustituye el GET del listado capturando los query params reales enviados. */
function captureListRequest() {
  let captured = new URLSearchParams();
  server.use(
    http.get(`${API_BASE}/pension-cases`, ({ request }) => {
      captured = new URL(request.url).searchParams;
      return HttpResponse.json({
        data: [],
        meta: { current_page: 1, per_page: 15, total: 0, last_page: 1 },
      });
    }),
  );
  return {
    get params() { return captured; },
  };
}

describe('PensionCasesListPage — filtros según contrato y exportación', () => {
  beforeEach(() => {
    server.resetHandlers();
    useAuthStore.getState().login('test-token', MOCK_USERS.admin!);
  });

  it('la búsqueda afinada viaja como q (no como search)', async () => {
    const user = userEvent.setup();
    const listRequest = captureListRequest();
    render(<TestWrapper />);

    const searchInput = screen.getByPlaceholderText('Buscar por número o promovente…');
    await user.type(searchInput, 'Carlos');

    await waitFor(() => {
      expect(listRequest.params.get('q')).toBe('Carlos');
    }, { timeout: 3000 });
    // El parámetro viejo jamás viaja
    expect(listRequest.params.get('search')).toBeNull();
  });

  // Obs-6: la escritura + debounce 300ms + MSW puede superar los 5s por
  // defecto cuando la suite corre en paralelo — se estabiliza a 10s.
  it('envía number y el rango de la fecha de solicitud', { timeout: 10_000 }, async () => {
    const user = userEvent.setup();
    const listRequest = captureListRequest();
    render(<TestWrapper />);

    // Número (prefijo)
    const numberInput = screen.getByPlaceholderText('Número del expediente…');
    await user.type(numberInput, '11-2026-00002');

    // Rango de fechas con el DatePickerField (nativo react-datepicker: escribir + Enter)
    const fromInput = screen.getByPlaceholderText('Solicitud desde');
    await user.click(fromInput);
    await user.type(fromInput, '2026-09-01');
    await user.keyboard('{Enter}');

    const toInput = screen.getByPlaceholderText('Solicitud hasta');
    await user.click(toInput);
    await user.type(toInput, '2026-09-30');
    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(listRequest.params.get('number')).toBe('11-2026-00002');
      expect(listRequest.params.get('requested_from')).toBe('2026-09-01');
      expect(listRequest.params.get('requested_to')).toBe('2026-09-30');
    }, { timeout: 3000 });
  });

  it('el filtro de promovente envía applicant_person_id', async () => {
    const user = userEvent.setup();
    const listRequest = captureListRequest();
    render(<TestWrapper />);

    const personInput = screen.getByPlaceholderText('Todos los promoventes');
    await user.click(personInput);
    await user.type(personInput, 'Ana');
    const personOption = await screen.findByText('85061547812', {}, { timeout: 3000 });
    await user.click(personOption);

    await waitFor(() => {
      expect(listRequest.params.get('applicant_person_id')).toBe('1');
    }, { timeout: 3000 });
  });

  it('Exportar solo aparece con el permiso reports.export', async () => {
    // Operador: NO tiene reports.export
    useAuthStore.getState().login('test-token', MOCK_USERS.operator!);
    const { unmount } = render(<TestWrapper />);
    await waitFor(() => {
      expect(screen.getByPlaceholderText('Buscar por número o promovente…')).toBeInTheDocument();
    }, { timeout: 3000 });
    expect(screen.queryByText('Exportar')).not.toBeInTheDocument();
    unmount();

    // Admin: todos los permisos implícitos
    useAuthStore.getState().login('test-token', MOCK_USERS.admin!);
    render(<TestWrapper />);
    await waitFor(() => {
      expect(screen.getByText('Exportar')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('Limpiar filtros resetea la bolsa de la URL', async () => {
    const user = userEvent.setup();
    const listRequest = captureListRequest();
    render(<TestWrapper />);

    const numberInput = screen.getByPlaceholderText('Número del expediente…');
    await user.type(numberInput, '11-2026-00002');
    await waitFor(() => {
      expect(listRequest.params.get('number')).toBe('11-2026-00002');
    }, { timeout: 3000 });

    await user.click(screen.getByText('Limpiar filtros'));
    // Al no haber filtros activos el botón desaparece y los inputs se vacían.
    // (El GET sin filtros ya está en caché y fresco — no hay nueva petición
    // que capturar; la bolsa de la URL es la que se resetea.)
    await waitFor(() => {
      expect(screen.queryByText('Limpiar filtros')).not.toBeInTheDocument();
      expect(screen.queryByPlaceholderText('Número del expediente…')).not.toHaveValue();
    }, { timeout: 3000 });
  });
});
