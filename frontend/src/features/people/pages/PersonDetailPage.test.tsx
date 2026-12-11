import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { PersonDetailPage } from './PersonDetailPage';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/store/auth-store';
import { MOCK_USERS } from '@/test/fixtures/users';
import { AUDIT_SUBJECT_TYPE_PERSON } from '@/features/audit/api/subject-types';
import { formatCUP } from '@/lib/utils';

/**
 * Ficha de personas — tabs Expedientes / Pensionado / Auditoría (RF-FE-PER-006):
 *  1. Expedientes consulta GET /pension-cases con el filtro exacto del contrato
 *     (applicant_person_id) y muestra el expediente del promovente.
 *  2. Pensionado localiza el registro de la persona dentro de GET /pensioners
 *     por el person_id embebido (el contrato no ofrece filtro por persona);
 *     sin coincidencia con cobertura completa muestra el vacío, nunca una
 *     conclusión incompleta.
 *  3. Auditoría consulta GET /audit-logs con subject_type + subject_id y el
 *     tab solo se muestra con el permiso audit.view.
 */

const API_BASE = 'http://localhost:8000/api/v1';

function TestWrapper({ personId }: { personId: string }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[`/personas/${personId}`]}>
        <Routes>
          <Route path="/personas/:id" element={<PersonDetailPage />} />
          <Route path="/expedientes/:id" element={<div>detalle expediente</div>} />
          <Route path="/pensionados" element={<div>módulo pensionados</div>} />
          <Route path="/pensionados/:id" element={<div>ficha pensionado</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

/** Captura los query params enviados a GET /pension-cases (responde vacío). */
function captureCasesRequest() {
  let captured = new URLSearchParams();
  server.use(
    http.get(`${API_BASE}/pension-cases`, ({ request }) => {
      captured = new URL(request.url).searchParams;
      return HttpResponse.json({
        data: [],
        meta: { current_page: 1, per_page: 10, total: 0, last_page: 1 },
      });
    }),
  );
  return { get params() { return captured; } };
}

/** Captura los query params enviados a GET /audit-logs (responde una entrada). */
function captureAuditRequest() {
  let captured = new URLSearchParams();
  server.use(
    http.get(`${API_BASE}/audit-logs`, ({ request }) => {
      captured = new URL(request.url).searchParams;
      return HttpResponse.json({
        data: [{
          id: 302,
          event: 'updated',
          description: 'updated',
          causer_id: 1,
          subject_type: AUDIT_SUBJECT_TYPE_PERSON,
          subject_id: 1,
          old: { address: 'Calle 23 #45, Vedado, La Habana' },
          changes: { address: 'Calle 41 #1503, Playa, La Habana' },
          request_id: '9d5b1c2e-6f4a-4c1e-8f3b-2a7d9e0c5b41',
          created_at: '2026-09-10T14:30:00.000000Z',
        }],
        meta: { current_page: 1, per_page: 10, total: 1, last_page: 1 },
      });
    }),
  );
  return { get params() { return captured; } };
}

describe('PersonDetailPage — tabs de la ficha', () => {
  beforeEach(() => {
    server.resetHandlers();
    useAuthStore.getState().login('test-token', MOCK_USERS.admin!);
  });

  it('muestra la ficha con nombre compuesto y CI', async () => {
    render(<TestWrapper personId="1" />);
    // Persona 1 del seed: Ana María Pérez González
    await waitFor(() => {
      expect(screen.getByText('CI: 85061547812')).toBeInTheDocument();
    }, { timeout: 3000 });
    expect(screen.getByText('CI: 85061547812')).toBeInTheDocument();
    // El tab de Auditoría exige permiso: admin lo tiene implícito.
    expect(screen.getByRole('button', { name: 'Auditoría' })).toBeInTheDocument();
  });

  it('el tab Expedientes envía applicant_person_id y ante un resultado vacío muestra el estado vacío', async () => {
    const user = userEvent.setup();
    const casesRequest = captureCasesRequest();
    render(<TestWrapper personId="1" />);
    await waitFor(() => {
      expect(screen.getByText('CI: 85061547812')).toBeInTheDocument();
    }, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Expedientes' }));

    await waitFor(() => {
      expect(casesRequest.params.get('applicant_person_id')).toBe('1');
    }, { timeout: 3000 });
    expect(await screen.findByText('Sin expedientes')).toBeInTheDocument();
  });

  it('el tab Expedientes muestra los expedientes donde la persona es promovente', async () => {
    const user = userEvent.setup();
    render(<TestWrapper personId="1" />);
    await waitFor(() => {
      expect(screen.getByText('CI: 85061547812')).toBeInTheDocument();
    }, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Expedientes' }));

    // Expediente 2 del seed: promovente persona 1, en revisión
    expect(await screen.findByText('11-2026-00002')).toBeInTheDocument();
    expect(screen.getByText('Revisión')).toBeInTheDocument();
  });

  it('el tab Pensionado muestra el registro cuando la persona es pensionada', async () => {
    const user = userEvent.setup();
    render(<TestWrapper personId="3" />);
    await waitFor(() => {
      expect(screen.getByText('CI: 65112845679')).toBeInTheDocument();
    }, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Pensionado' }));

    // Pensionado 1 del seed: persona 3, activo, cuantía 3250.00
    expect(await screen.findByText('Registro de pensionado')).toBeInTheDocument();
    expect(screen.getByText('Activo')).toBeInTheDocument();
    expect(screen.getByText(formatCUP(3250))).toBeInTheDocument();
    expect(screen.getByText('11-2026-00003')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Ver ficha del pensionado' }));
    expect(screen.getByText('ficha pensionado')).toBeInTheDocument();
  });

  it('el tab Pensionado sin registro cubre el listado completo y muestra el estado vacío', async () => {
    const user = userEvent.setup();
    render(<TestWrapper personId="1" />);
    await waitFor(() => {
      expect(screen.getByText('CI: 85061547812')).toBeInTheDocument();
    }, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Pensionado' }));

    // Persona 1 no aparece en el seed de pensionados (una sola página: cobertura completa)
    expect(await screen.findByText('Sin pensionado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ir al módulo de Pensionados' })).not.toBeInTheDocument();
  });

  it('el tab Auditoría no se muestra sin el permiso audit.view', async () => {
    useAuthStore.getState().login('test-token', MOCK_USERS.operator!);
    render(<TestWrapper personId="1" />);
    await waitFor(() => {
      expect(screen.getByText('CI: 85061547812')).toBeInTheDocument();
    }, { timeout: 3000 });
    expect(screen.queryByRole('button', { name: 'Auditoría' })).not.toBeInTheDocument();
  });

  it('el tab Auditoría consulta la bitácora del sujeto Persona y muestra las entradas', async () => {
    const user = userEvent.setup();
    const auditRequest = captureAuditRequest();
    render(<TestWrapper personId="1" />);
    await waitFor(() => {
      expect(screen.getByText('CI: 85061547812')).toBeInTheDocument();
    }, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Auditoría' }));

    await waitFor(() => {
      expect(auditRequest.params.get('subject_type')).toBe(AUDIT_SUBJECT_TYPE_PERSON);
      expect(auditRequest.params.get('subject_id')).toBe('1');
    }, { timeout: 3000 });
    expect(await screen.findByText('Actualización')).toBeInTheDocument();
    expect(screen.getByText('ID 1')).toBeInTheDocument();
    // request_id correlacionado, abreviado a 8 caracteres
    expect(screen.getByText('9d5b1c2e')).toBeInTheDocument();
  });

  it('el tab Auditoría sin entradas muestra el estado vacío', async () => {
    const user = userEvent.setup();
    // Persona 6 (María García Suárez): sin entradas en la bitácora del mock
    render(<TestWrapper personId="6" />);
    await waitFor(() => {
      expect(screen.getByText('CI: 92051047891')).toBeInTheDocument();
    }, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: 'Auditoría' }));

    expect(await screen.findByText('Sin auditoría')).toBeInTheDocument();
  });
});
