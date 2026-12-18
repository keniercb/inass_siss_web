import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { AuditLogsPage } from './AuditLogsPage';
import { ToastContainer } from '@/components/ui/Toast';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/store/auth-store';
import { AUDIT_SUBJECT_TYPE_PERSON } from '@/features/audit/api/subject-types';
import { MOCK_USERS } from '@/test/fixtures/users';
import type { AuthUser } from '@/store/auth-store';

/**
 * Página de Auditoría (RF-AUD-003): listado filtrable de la bitácora,
 * exportación CSV (permiso audit.export) y deep-link por sujeto desde la
 * ficha de persona.
 *
 * El usuario auditor del fixture trae audit.view + audit.export; el director
 * trae audit.view pero NO audit.export.
 */

const auditorFixture = MOCK_USERS.auditor!;
const auditorUser = {
  id: auditorFixture.id,
  name: auditorFixture.name,
  email: auditorFixture.email,
  roles: [...auditorFixture.roles],
  permissions: [...auditorFixture.permissions],
} as unknown as AuthUser;

const directorUser = {
  id: 2,
  name: 'Ana Pérez Directora',
  email: 'director@sgp.local',
  roles: ['director'],
  permissions: ['cases.view', 'pensioners.view', 'reports.view', 'audit.view'],
} as unknown as AuthUser;

function TestWrapper({ initialEntry = '/auditoria' }: { initialEntry?: string }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/auditoria" element={<AuditLogsPage />} />
        </Routes>
      </MemoryRouter>
      <ToastContainer />
    </QueryClientProvider>
  );
}

describe('AuditLogsPage — listado, filtros y exportación', () => {
  const originalCreateObjectURL = window.URL.createObjectURL;
  const originalRevokeObjectURL = window.URL.revokeObjectURL;

  beforeEach(() => {
    server.resetHandlers();
    useAuthStore.getState().login('test-token', auditorUser);
    // jsdom no implementa createObjectURL/revokeObjectURL (descargas).
    // Se asignan sobre window.URL — stubGlobal rompería `new URL()` en MSW.
    window.URL.createObjectURL = vi.fn(() => 'blob:mock');
    window.URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    window.URL.createObjectURL = originalCreateObjectURL;
    window.URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('renderiza el listado de la bitácora con las entradas sembradas', async () => {
    render(<TestWrapper />);

    // Badges de eventos del seed (created/updated → Creación/Actualización);
    // hay varias entradas por evento, se ancla por cantidad
    await waitFor(() => {
      expect(screen.getAllByText('Actualización').length).toBeGreaterThan(0);
    }, { timeout: 3000 });
    expect(screen.getAllByText('Creación').length).toBeGreaterThan(0);

    // Celda del autor: nombre resuelto de GET /users (causer_id 1 = SGP
    // Demo Admin en el mock), con el ID contractual como tooltip
    expect(screen.getAllByText('SGP Demo Admin').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Carlos Especialista').length).toBeGreaterThan(0);

    // Ajuste 2026-12-12: la consulta FUC tiene su badge y, al no llevar
    // sujeto (entrada vendor), el «Tipo de objeto» responde «—»
    expect(screen.getAllByText('Consulta FUC').length).toBeGreaterThan(0);

    // Task 95: el cierre de sesiones es un evento de la bitácora y las
    // entradas HTTP portan la sesión (token) que las ejecutó
    expect(screen.getAllByText('Sesión cerrada').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/ses #\d/).length).toBeGreaterThan(0);

    // Columna «Tipo de objeto»: label del vocabulario, no el FQCN
    expect(screen.getAllByText('Persona').length).toBeGreaterThan(0);
  });

  it('el filtro de eventos incluye fuc_consulted y viaja como tal', async () => {
    const listCalls: URLSearchParams[] = [];
    server.use(
      http.get('http://localhost:8000/api/v1/audit-logs', ({ request }) => {
        listCalls.push(new URL(request.url).searchParams);
        return HttpResponse.json({ data: [], meta: { current_page: 1, per_page: 15, total: 0, last_page: 1 } });
      }),
    );

    const user = userEvent.setup();
    render(<TestWrapper />);

    const eventInput = screen.getByPlaceholderText('Todos los eventos');
    await user.click(eventInput);
    await user.clear(eventInput);
    const option = await screen.findByRole('option', { name: 'Consulta FUC' }, { timeout: 3000 });
    await user.click(option);

    await waitFor(() => {
      expect(listCalls.length).toBeGreaterThan(0);
    }, { timeout: 3000 });

    const last = listCalls[listCalls.length - 1]!;
    expect(last.get('event')).toBe('fuc_consulted');
  });

  it('sin acceso al listado de usuarios la columna Autor cae al ID', async () => {
    server.use(
      http.get('http://localhost:8000/api/v1/users', () =>
        HttpResponse.json({ message: 'No autorizado.' }, { status: 403 }),
      ),
    );

    render(<TestWrapper />);

    await waitFor(() => {
      expect(screen.getAllByText('ID 1').length).toBeGreaterThan(0);
    }, { timeout: 3000 });
    // El resto de la página sigue funcionando (el 403 no rompe el listado)
    expect(screen.getAllByText('Actualización').length).toBeGreaterThan(0);
  });

  it('los filtros viajan en la consulta: evento, autor y sujeto por deep-link', async () => {
    const captured: URLSearchParams[] = [];
    server.use(
      http.get('http://localhost:8000/api/v1/audit-logs', ({ request }) => {
        captured.push(new URL(request.url).searchParams);
        return HttpResponse.json({ data: [], meta: { current_page: 1, per_page: 15, total: 0, last_page: 1 } });
      }),
    );

    const user = userEvent.setup();
    // Deep-link desde la ficha de persona (sujeto precargado)
    render(
      <TestWrapper
        initialEntry={`/auditoria?subject_type=${encodeURIComponent(AUDIT_SUBJECT_TYPE_PERSON)}&subject_id=1`}
      />,
    );

    // Seleccionar evento «Actualización» en el SearchSelect: abrir, limpiar
    // el texto de display (filtra las opciones) y elegir la opción del listbox
    const eventInput = screen.getByPlaceholderText('Todos los eventos');
    await user.click(eventInput);
    await user.clear(eventInput);
    const option = await screen.findByRole('option', { name: 'Actualización' }, { timeout: 3000 });
    await user.click(option);

    // Autor por id
    const causerInput = screen.getByPlaceholderText('Id de la cuenta');
    await user.type(causerInput, '2');

    await waitFor(() => {
      expect(captured.length).toBeGreaterThan(0);
    }, { timeout: 3000 });

    const last = captured[captured.length - 1]!;
    expect(last.get('event')).toBe('updated');
    expect(last.get('causer_id')).toBe('2');
    expect(last.get('subject_type')).toBe(AUDIT_SUBJECT_TYPE_PERSON);
    expect(last.get('subject_id')).toBe('1');
    expect(last.get('per_page')).toBe('15');
  });

  it('la exportación CSV solo se muestra con audit.export y viaja con los filtros vigentes', async () => {
    const exportCalls: URLSearchParams[] = [];
    server.use(
      http.get('http://localhost:8000/api/v1/audit-logs/export', ({ request }) => {
        exportCalls.push(new URL(request.url).searchParams);
        return HttpResponse.text('id;evento\r\n1;updated', {
          headers: { 'Content-Type': 'text/csv; charset=utf-8' },
        });
      }),
    );

    const user = userEvent.setup();
    render(<TestWrapper />);

    // Filtrar por evento antes de exportar
    await waitFor(() => {
      expect(screen.getAllByText('Actualización').length).toBeGreaterThan(0);
    }, { timeout: 3000 });
    const eventInput = screen.getByPlaceholderText('Todos los eventos');
    await user.click(eventInput);
    await user.clear(eventInput);
    const option = await screen.findByRole('option', { name: 'Eliminación' }, { timeout: 3000 });
    await user.click(option);

    await user.click(screen.getByRole('button', { name: /Exportar CSV/ }));

    await waitFor(() => {
      expect(exportCalls.length).toBeGreaterThan(0);
    }, { timeout: 3000 });

    const params = exportCalls[exportCalls.length - 1]!;
    expect(params.get('event')).toBe('deleted');
    // La exportación no recibe paginación
    expect(params.get('page')).toBeNull();
    expect(params.get('per_page')).toBeNull();

    // La descarga se disparó y el toast confirma
    await waitFor(() => {
      expect(screen.getByText('Bitácora exportada correctamente')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('sin audit.export el botón de exportación no se muestra', async () => {
    useAuthStore.getState().login('test-token', directorUser);
    render(<TestWrapper />);

    // El listado carga (el director SÍ ve la bitácora con audit.view)
    await waitFor(() => {
      expect(screen.getAllByText('Actualización').length).toBeGreaterThan(0);
    }, { timeout: 3000 });

    expect(screen.queryByRole('button', { name: /Exportar CSV/ })).not.toBeInTheDocument();
  });

  it('el 403 de la exportación se presenta como toast con el mensaje del backend', async () => {
    server.use(
      http.get('http://localhost:8000/api/v1/audit-logs/export', () =>
        HttpResponse.json(
          { message: 'No tiene permiso para exportar la bitácora.' },
          { status: 403 },
        ),
      ),
    );

    const user = userEvent.setup();
    render(<TestWrapper />);

    await waitFor(() => {
      expect(screen.getAllByText('Actualización').length).toBeGreaterThan(0);
    }, { timeout: 3000 });

    await user.click(screen.getByRole('button', { name: /Exportar CSV/ }));

    await waitFor(() => {
      expect(
        screen.getByText(/No tiene permiso para exportar la bitácora/),
      ).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('el filtro de tipo de sujeto se alimenta del vocabulario del backend (subject-types)', async () => {
    // Task 93/D-9303: GET /audit-logs/subject-types expone los objetos
    // auditados {value: FQCN, label, total}; el frontend ya no escribe el
    // FQCN a mano.
    const PENSION_CASE_FQCN =
      'App\\Modules\\PensionCases\\Infrastructure\\Persistence\\Models\\PensionCase';
    server.use(
      http.get('http://localhost:8000/api/v1/audit-logs/subject-types', () =>
        HttpResponse.json({
          data: [
            { value: PENSION_CASE_FQCN, label: 'Expediente de pensión', total: 7 },
            { value: AUDIT_SUBJECT_TYPE_PERSON, label: 'Persona', total: 3 },
          ],
        }),
      ),
    );
    const listCalls: URLSearchParams[] = [];
    server.use(
      http.get('http://localhost:8000/api/v1/audit-logs', ({ request }) => {
        listCalls.push(new URL(request.url).searchParams);
        return HttpResponse.json({ data: [], meta: { current_page: 1, per_page: 15, total: 0, last_page: 1 } });
      }),
    );

    const user = userEvent.setup();
    render(<TestWrapper />);

    // Abrir filtros avanzados y el selector de sujeto
    await user.click(screen.getByRole('button', { name: /Filtros avanzados/ }));
    const subjectInput = screen.getByPlaceholderText('Tipo de sujeto');
    await user.click(subjectInput);
    // Limpiar el display («Todos los objetos») para ver el vocabulario
    await user.clear(subjectInput);

    const option = await screen.findByRole(
      'option',
      { name: /Expediente de pensión/ },
      { timeout: 3000 },
    );
    await user.click(option);

    await waitFor(() => {
      expect(listCalls.length).toBeGreaterThan(0);
    }, { timeout: 3000 });

    const last = listCalls[listCalls.length - 1]!;
    expect(last.get('subject_type')).toBe(PENSION_CASE_FQCN);
  });
});
