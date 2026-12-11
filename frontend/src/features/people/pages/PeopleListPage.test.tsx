import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PeopleListPage } from './PeopleListPage';
import { ToastContainer } from '@/components/ui/Toast';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/store/auth-store';
import type { AuthUser } from '@/store/auth-store';

/**
 * Regresión: el botón «Editar» del listado principal de personas abría el
 * modal SIN la persona (modo creación), por lo que el formulario llegaba
 * vacío. Ahora viaja la fila completa y el modal precarga los campos
 * registrados — incluida la raza, cuyo nombre se resuelve del catálogo
 * (el recurso Person solo trae race_id).
 *
 * El seed ordena por first_surname: la primera fila es María García Suárez
 * (CI 92051047891, raza Negra).
 */

const adminUser = {
  id: 1,
  name: 'Admin',
  email: 'admin@test.cu',
  roles: ['admin'],
  permissions: [],
} as unknown as AuthUser;

function TestWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/personas']}>
        <Routes>
          <Route path="/personas" element={<PeopleListPage />} />
          <Route path="/personas/:id" element={<div>detalle</div>} />
        </Routes>
      </MemoryRouter>
      <ToastContainer />
    </QueryClientProvider>
  );
}

describe('PeopleListPage — editar precarga los campos registrados', () => {
  beforeEach(() => {
    server.resetHandlers();
    useAuthStore.getState().login('test-token', adminUser);
  });

  it('abre el modal de edición con los datos de la persona (incluida la raza)', async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);

    // El listado carga (primera fila del orden por apellido: María García Suárez)
    await waitFor(() => {
      expect(screen.getByText('92051047891')).toBeInTheDocument();
    }, { timeout: 3000 });

    // Abrir «Editar» de la primera fila
    const firstEdit = screen.getAllByTitle('Editar')[0];
    if (!firstEdit) throw new Error('No hay botones de edición en el listado');
    await user.click(firstEdit);

    // Campos de texto precargados con los valores registrados
    expect(screen.getByDisplayValue('92051047891')).toBeInTheDocument();
    expect(screen.getByDisplayValue('María')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Elena')).toBeInTheDocument();
    expect(screen.getByDisplayValue('García')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Suárez')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Calle 5ta #501, Miramar, La Habana')).toBeInTheDocument();
    expect(screen.getByDisplayValue('José García')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Elena Suárez')).toBeInTheDocument();
    expect(screen.getByDisplayValue('1992-05-10')).toBeInTheDocument();

    // Sexo registrado (F) marcado en el radio
    expect(screen.getByLabelText('Femenino')).toBeChecked();

    // Raza: el nombre ('Negra') se resuelve async del catálogo — el select
    // lo refleja cuando llega, sin pisar lo que el usuario tecleee.
    await waitFor(() => {
      expect(screen.getByDisplayValue('Negra')).toBeInTheDocument();
    }, { timeout: 3000 });
  });
});

/**
 * Guard de eliminación por expediente resuelto (corrección de usuario del
 * backend, spec 1.48.0): DELETE /people/{id} responde 422 con mensaje propio
 * cuando la persona participa en un expediente RESUELTO (aprobado o declarado
 * fallecido) como promovente, presentador, familiar con derecho o tutor. El
 * toast del listado presenta el mensaje del backend como detalle.
 */
describe('PeopleListPage — guard de borrado por expediente resuelto', () => {
  beforeEach(() => {
    server.resetHandlers();
    useAuthStore.getState().login('test-token', adminUser);
  });

  async function openDeleteDialog(ci: string) {
    const user = userEvent.setup();
    render(<TestWrapper />);

    // El listado carga (orden por apellido)
    await waitFor(() => {
      expect(screen.getByText('92051047891')).toBeInTheDocument();
    }, { timeout: 3000 });

    // Localizar la fila por el CI (celda única) y su botón de desactivar
    const row = screen.getByText(ci).closest('tr');
    if (!row) throw new Error('fila no encontrada');
    const deleteButton = within(row as HTMLElement).getByTitle('Desactivar');
    await user.click(deleteButton);

    // Confirmar en el diálogo (el botón del diálogo comparte texto con los
    // de las filas: se ancla por rol dentro del diálogo)
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Desactivar' }));
    return user;
  }

  it('bloquea con el 422 del backend al promovente de un expediente aprobado', async () => {
    // Josefa Martínez (persona 3): promovente del expediente 3 (aprobado)
    await openDeleteDialog('65112845679');

    // El mensaje del backend viaja como detalle del toast
    await waitFor(() => {
      expect(
        screen.getByText(/No se puede eliminar la persona: tiene un expediente aprobado asociado/),
      ).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('desactiva a la persona sin expediente resuelto (toast de éxito)', async () => {
    // Pedro Sánchez Romero (persona 4): sin expedientes
    await openDeleteDialog('89021256123');

    await waitFor(() => {
      expect(screen.getByText('Persona desactivada correctamente')).toBeInTheDocument();
    }, { timeout: 3000 });
  });
});
