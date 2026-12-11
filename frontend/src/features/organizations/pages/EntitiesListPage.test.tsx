import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EntitiesListPage } from './EntitiesListPage';
import { ToastContainer } from '@/components/ui/Toast';
import { server } from '@/mocks/server';
import { useAuthStore } from '@/store/auth-store';
import type { AuthUser } from '@/store/auth-store';

/**
 * Regresión: el botón «Editar» del listado principal de entidades abría el
 * modal SIN la entidad (modo creación), por lo que el formulario llegaba
 * vacío. Ahora viaja la fila completa y el modal precarga los campos
 * registrados (texto, selects de catálogo y directores).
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
      <MemoryRouter initialEntries={['/entidades']}>
        <Routes>
          <Route path="/entidades" element={<EntitiesListPage />} />
          <Route path="/entidades/:id" element={<div>detalle</div>} />
        </Routes>
      </MemoryRouter>
      <ToastContainer />
    </QueryClientProvider>
  );
}

describe('EntitiesListPage — editar precarga los datos registrados', () => {
  beforeEach(() => {
    server.resetHandlers();
    useAuthStore.getState().login('test-token', adminUser);
  });

  it('abre el modal de edición con todos los campos de la entidad', async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);

    // El listado carga la primera entidad del seed (EMP001)
    await waitFor(() => {
      expect(screen.getByText('EMP001')).toBeInTheDocument();
    }, { timeout: 3000 });

    // Abrir «Editar» de la primera fila
    const firstEdit = screen.getAllByTitle('Editar')[0];
    if (!firstEdit) throw new Error('No hay botones de edición en el listado');
    await user.click(firstEdit);

    // Modal en modo edición (no creación) con los datos registrados
    expect(screen.getByText('Editar entidad')).toBeInTheDocument();
    expect(screen.getByDisplayValue('EMP001')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Empresa Nacional de Servicios Técnicos')).toBeInTheDocument();
    expect(screen.getByDisplayValue('NIT-001-123456')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Calle 23 #45, Vedado')).toBeInTheDocument();
    expect(screen.getByDisplayValue('+5375550001')).toBeInTheDocument();
    expect(screen.getByDisplayValue('info@empresa1.gob.cu')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Servicios técnicos especializados')).toBeInTheDocument();

    // Selectores precargados con el valor inicial (organismo, tipo, directores)
    expect(screen.getByDisplayValue('Organismo 1')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Empresa')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Carlos Rodríguez (78092145678)')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Ana Pérez (85061547812)')).toBeInTheDocument();

    // Provincia y municipio dependen de catálogos async: el SearchSelect
    // muestra el label de la opción seleccionada cuando las opciones llegan.
    await waitFor(() => {
      expect(screen.getByDisplayValue('La Habana')).toBeInTheDocument();
      expect(screen.getByDisplayValue('La Habana Vieja')).toBeInTheDocument();
    }, { timeout: 3000 });
  });
});

/**
 * Guard de la entidad empleadora (corrección de usuario del backend, spec
 * 1.48.0): DELETE /entities/{id} responde 422 con mensaje propio cuando la
 * entidad es la entidad empleadora de cualquier expediente VIVO — cualquier
 * estado. El toast del listado presenta el mensaje del backend como detalle.
 */
describe('EntitiesListPage — guard de borrado por expediente asociado', () => {
  beforeEach(() => {
    server.resetHandlers();
    useAuthStore.getState().login('test-token', adminUser);
  });

  it('bloquea con el 422 del backend a la entidad empleadora de expedientes vivos', async () => {
    const user = userEvent.setup();
    render(<TestWrapper />);

    // El listado carga la primera entidad del seed (EMP001 — empleadora de
    // los expedientes 1, 3 y 5)
    await waitFor(() => {
      expect(screen.getByText('EMP001')).toBeInTheDocument();
    }, { timeout: 3000 });

    // Botón «Desactivar» de la primera fila
    const firstDelete = screen.getAllByTitle('Desactivar')[0];
    if (!firstDelete) throw new Error('No hay botones de desactivar en el listado');
    await user.click(firstDelete);

    // Confirmar en el diálogo (el botón comparte texto con los de las filas)
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Desactivar' }));

    // El mensaje del backend viaja como detalle del toast
    await waitFor(() => {
      expect(
        screen.getByText(/No se puede eliminar la entidad porque figura como entidad empleadora en un expediente/),
      ).toBeInTheDocument();
    }, { timeout: 3000 });
  });
});
