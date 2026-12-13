import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PensionCaseDetailPage } from './PensionCaseDetailPage';
import { ToastContainer } from '@/components/ui/Toast';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/store/auth-store';
import { MOCK_USERS } from '@/test/fixtures/users';

/**
 * Regresión FE-S5 (subregistros del expediente):
 *  1. El 422 del par año-expediente ÚNICO (RF-EXP-002) era silenciado
 *     (silent422) y el modal no mapea campos: ahora el toast muestra la
 *     validación del backend («Ya existe un registro para el año X»).
 *  2. El objeto `warnings` hermano de `data` con los años interiores ausentes
 *     de la serie salarial era ignorado: hoy se presenta como toast tras el
 *     alta y como banner en la solapa de subregistros (evidencia del backend,
 *     nunca un bloqueo).
 *  3. El 422 de servicio con end_date que solapa un vínculo existente
 *     (corrección Task 37: rechazo duro que nombra los cruces) era silenciado.
 */

function TestWrapper({ path }: { path: string }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/expedientes/:id" element={<PensionCaseDetailPage />} />
        </Routes>
      </MemoryRouter>
      <ToastContainer />
    </QueryClientProvider>
  );
}

/** Localiza el input a partir del texto del label exterior. Se ancla a
 *  elementos <label> porque los encabezados de tabla (th «Año», «Entidad»…)
 *  comparten el mismo texto mientras el modal está abierto. */
function inputByLabel(labelText: string): HTMLInputElement {
  const labels = screen.getAllByText(new RegExp(`^${labelText}\\b`)).filter((el) => el.tagName === 'LABEL');
  const label = labels[0];
  if (!label) throw new Error(`label "${labelText}" not found`);
  const container = label.closest('div');
  const input = container?.querySelector('input');
  if (!input) throw new Error(`input for label "${labelText}" not found`);
  return input as HTMLInputElement;
}

async function openSubrecordsTab(user: UserEvent) {
  await user.click(screen.getByText('Subregistros'));
  await user.click(screen.getByRole('button', { name: 'Añadir salario' }));
}

describe('PensionCaseDetailPage — subregistros con errores del backend visibles', () => {
  beforeEach(() => {
    server.resetHandlers();
    useAuthStore.getState().login('test-token', MOCK_USERS.admin!);
  });

  // Obs-6: la escritura + debounce 300ms + MSW puede superar los 5s por
  // defecto cuando la suite corre en paralelo — se estabiliza a 10s.
  it('muestra el 422 del par año-expediente único al repetir un año salarial', { timeout: 10_000 }, async () => {
    const user = userEvent.setup();
    render(<TestWrapper path="/expedientes/1" />);

    // Esperar la ficha cargada (número server-side del expediente 1; el mismo
    // número también aparece en el resumen, por eso se ancla al <h1>)
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '11-2026-00001' })).toBeInTheDocument();
    }, { timeout: 3000 });
    await openSubrecordsTab(user);

    // Primer alta (2024) — debe crear la fila
    const yearInput = inputByLabel('Año');
    await user.type(yearInput, '2024');
    await user.type(inputByLabel('Salario devengado'), '5000');
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }));

    // Segundo alta del MISMO año — el backend responde 422 semántico
    await waitFor(() => {
      expect(inputByLabel('Año').value).toBe('');
    }, { timeout: 3000 });
    await user.type(inputByLabel('Año'), '2024');
    await user.type(inputByLabel('Salario devengado'), '5200');
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }));

    // El 422 ahora es visible — el toast ya no lo silencia
    await waitFor(() => {
      expect(screen.getByText(/Ya existe un registro de salario para el año 2024/)).toBeInTheDocument();
    }, { timeout: 3000 });
    // Y la fila creada sí está en la tabla (importe formateado como CUP)
    expect(screen.getByText('$5,000.00')).toBeInTheDocument();
  });

  it('presenta los años salariales ausentes (toast del alta y banner de la ficha)', async () => {
    const user = userEvent.setup();
    // Expediente 5: serie salarial sembrada solo con 2024
    render(<TestWrapper path="/expedientes/5" />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '11-2026-00005' })).toBeInTheDocument();
    }, { timeout: 3000 });
    await openSubrecordsTab(user);

    // Alta de 2022 → serie resultante {2022, 2024} con el interior 2023 ausente
    await user.type(inputByLabel('Año'), '2022');
    await user.type(inputByLabel('Salario devengado'), '5800');
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }));

    // El POST responde warnings.missing_salary_years = [2023] → toast de advertencia
    await waitFor(() => {
      expect(screen.getByText('Serie salarial: faltan los años 2023')).toBeInTheDocument();
    }, { timeout: 3000 });

    // El GET del detalle (invalidado) vuelve a traer el análisis → banner persistente
    await waitFor(() => {
      expect(screen.getByText(/años interiores ausentes: 2023/)).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  // Timeout ampliado: el flujo monta la ficha y realiza DOS altas con
  // búsqueda async de entidad + dos datepickers — sobre el presupuesto de
  // 5s por defecto en entornos lentos.
  it('muestra el 422 de solapamiento de vínculos de servicio', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    render(<TestWrapper path="/expedientes/1" />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '11-2026-00001' })).toBeInTheDocument();
    }, { timeout: 3000 });
    await user.click(screen.getByText('Subregistros'));
    await user.click(screen.getByRole('button', { name: 'Añadir servicio' }));

    const addService = async (start: string, end: string) => {
      const entityInput = inputByLabel('Entidad');
      await user.click(entityInput);
      await user.type(entityInput, 'Empresa');
      const entityOption = await screen.findByText('Empresa Nacional de Servicios Técnicos', {}, { timeout: 3000 });
      await user.click(entityOption);

      const startInput = inputByLabel('Fecha inicio');
      await user.click(startInput);
      await user.type(startInput, start);
      await user.keyboard('{Enter}');

      const endInput = inputByLabel('Fecha fin');
      await user.click(endInput);
      await user.type(endInput, end);
      await user.keyboard('{Enter}');

      await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }));
    };

    // Primer vínculo — alta correcta (2010→2020)
    await addService('2010-01-01', '2020-12-31');
    await waitFor(() => {
      expect(inputByLabel('Entidad').value).toBe('');
    }, { timeout: 3000 });

    // Segundo vínculo que SE SOLAPA con el primero (2015→2025) → 422 visible
    await addService('2015-01-01', '2025-01-01');
    await waitFor(() => {
      expect(screen.getByText(/El período se solapa con el vínculo de/)).toBeInTheDocument();
    }, { timeout: 3000 });
  });
});
