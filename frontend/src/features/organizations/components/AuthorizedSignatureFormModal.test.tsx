import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthorizedSignatureFormModal } from './AuthorizedSignatureFormModal';
import { ToastContainer } from '@/components/ui/Toast';
import { server } from '@/mocks/server';

/**
 * Regresión: al definir una vigencia desde POSTERIOR a la vigencia hasta,
 * el backend rechaza la creación (RN-006: fin ≥ inicio) con 422, pero el
 * mutation silenciaba ese 422 (silent422) y el formulario no mapea errores
 * a campos: el usuario se quedaba sin la firma Y sin ningún mensaje. Ahora
 * el toast muestra la validación del backend.
 */

function TestWrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ToastContainer />
    </QueryClientProvider>
  );
}

/** Localiza el input a partir del texto del label exterior (el asterisco de
 *  los obligatorios vive en un <span> aparte, así que se ancla por prefijo). */
function inputByLabel(labelText: string): HTMLInputElement {
  const label = screen.getByText(new RegExp(`^${labelText}\\b`));
  const container = label.closest('div');
  const input = container?.querySelector('input');
  if (!input) throw new Error(`input for label "${labelText}" not found`);
  return input as HTMLInputElement;
}

describe('AuthorizedSignatureFormModal — error visible con rango de vigencia inválido', () => {
  beforeEach(() => {
    server.resetHandlers();
  });

  // Timeout ampliado: dos búsquedas async (persona y cargo) + dos
  // datepickers sobre el presupuesto de 5s por defecto en entornos lentos.
  it('muestra el toast del 422 cuando vigencia desde > vigencia hasta', { timeout: 15000 }, async () => {
    const user = userEvent.setup();
    render(
      <TestWrapper>
        <AuthorizedSignatureFormModal entityId={1} onClose={() => {}} />
      </TestWrapper>,
    );

    // Seleccionar persona (búsqueda sobre /people)
    const personInput = inputByLabel('Persona');
    await user.click(personInput);
    await user.type(personInput, 'Ana');
    const personOption = await screen.findByText('85061547812', {}, { timeout: 3000 });
    await user.click(personOption);

    // Seleccionar cargo (búsqueda sobre /catalogs/positions)
    const positionInput = inputByLabel('Cargo');
    await user.click(positionInput);
    await user.type(positionInput, 'Director');
    const positionOption = await screen.findByText('Director General', {}, { timeout: 3000 });
    await user.click(positionOption);

    // Rango invertido: vigencia desde (2026-12-31) POSTERIOR a vigencia hasta (2026-01-01)
    const fromInput = inputByLabel('Vigente desde');
    await user.click(fromInput);
    await user.type(fromInput, '2026-12-31');
    await user.keyboard('{Enter}');

    const toInput = inputByLabel('Vigente hasta');
    await user.click(toInput);
    await user.type(toInput, '2026-01-01');
    await user.keyboard('{Enter}');

    // Enviar
    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    // El 422 del backend ahora es visible: toast con el mensaje de validación
    await waitFor(() => {
      expect(
        screen.getByText(/La fecha de fin de vigencia debe ser posterior o igual a la de inicio/),
      ).toBeInTheDocument();
    }, { timeout: 3000 });

    // El modal permanece abierto (la firma no se creó)
    expect(screen.getByText('Nueva firma autorizada')).toBeInTheDocument();
  });
});
