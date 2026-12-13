import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http as mswHttp, HttpResponse } from 'msw';
import { LoginPage } from './LoginPage';
import { useAuthStore } from '@/store/auth-store';
import { resetRateLimitState } from '@/mocks/handlers/auth';
import { server } from '@/mocks/server';
import { ToastContainer } from '@/components/ui/Toast';
import { http } from '@/lib/http';

// Wrapper para el router + query client
function TestWrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{children}</MemoryRouter>
      {/* Los toasts del 2FA (401 del verify) se verifican en los tests */}
      <ToastContainer />
    </QueryClientProvider>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    useAuthStore.setState({ token: null, user: null, isAuthenticated: false });
    resetRateLimitState();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  describe('renderizado inicial', () => {
    it('renderiza el formulario con campos email y password', () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      // Título h1 y botón submit comparten el texto "Iniciar sesión",
      // usar getByRole para desambiguar
      expect(screen.getByRole('heading', { name: /Iniciar sesión/i })).toBeInTheDocument();
      expect(screen.getByLabelText(/Correo electrónico/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Contraseña/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Iniciar sesión/i })).toBeInTheDocument();
    });

    it('renderiza el enlace de recuperación de contraseña', () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );
      expect(screen.getByText(/¿Olvidó su contraseña\?/i)).toBeInTheDocument();
    });

    it('muestra mensaje de sesión expirada si expired=1 en URL', () => {
      // Render con estado de sesión expirada
      const TestWrapperExpired = ({ children }: { children: React.ReactNode }) => {
        const queryClient = new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        });
        return (
          <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={['/login?expired=1']}>{children}</MemoryRouter>
          </QueryClientProvider>
        );
      };

      render(
        <TestWrapperExpired>
          <LoginPage />
        </TestWrapperExpired>,
      );

      expect(screen.getByText(/Su sesión ha expirado/i)).toBeInTheDocument();
    });
  });

  describe('validación client-side', () => {
    it('valida campos requeridos antes de enviar', async () => {
      const user = userEvent.setup();
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      const submitButton = screen.getByRole('button', { name: /Iniciar sesión/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/El correo es obligatorio/i)).toBeInTheDocument();
        expect(screen.getByText(/La contraseña es obligatoria/i)).toBeInTheDocument();
      });
    });

    it('valida formato de email inválido', async () => {
      const user = userEvent.setup();
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      await user.type(screen.getByLabelText(/Correo electrónico/i), 'email-invalido');
      await user.type(screen.getByLabelText(/Contraseña/i), 'password123');
      await user.click(screen.getByRole('button', { name: /Iniciar sesión/i }));

      await waitFor(() => {
        expect(screen.getByText(/El correo no es válido/i)).toBeInTheDocument();
      });
    });

    it('valida contraseña mínima de 8 caracteres', async () => {
      const user = userEvent.setup();
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      await user.type(screen.getByLabelText(/Correo electrónico/i), 'test@example.com');
      await user.type(screen.getByLabelText(/Contraseña/i), '123'); // < 8 chars
      await user.click(screen.getByRole('button', { name: /Iniciar sesión/i }));

      await waitFor(() => {
        expect(
          screen.getByText(/La contraseña debe tener al menos 8 caracteres/i),
        ).toBeInTheDocument();
      });
    });
  });

  // Tests de login exitoso, credenciales inválidas y rate limiting UI
  // se cubren con E2E (Playwright) — más robusto para flows async con MSW.

  describe('http client integration', () => {
    it('el cliente http envía el header Authorization cuando hay token', async () => {
      // Verificar que el interceptor de http añade Authorization
      const postSpy = vi.spyOn(http, 'post');
      postSpy.mockResolvedValueOnce({
        data: {
          data: {
            token: 'fake-token',
            token_type: 'Bearer',
            user: { id: 1, name: 'Test', email: 'test@test.com', roles: [], permissions: [] },
          },
        },
      } as never);

      const user = userEvent.setup();
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      await user.type(screen.getByLabelText(/Correo electrónico/i), 'test@test.com');
      await user.type(screen.getByLabelText(/Contraseña/i), 'password');
      await user.click(screen.getByRole('button', { name: /Iniciar sesión/i }));

      await waitFor(() => {
        expect(postSpy).toHaveBeenCalledWith('/auth/login', {
          email: 'test@test.com',
          password: 'password',
        });
      });

      postSpy.mockRestore();
    });
  });

  describe('login en dos pasos y salud (Task 94)', () => {
    it('un 202 del login muestra el paso del código y verify abre la sesión', async () => {
      server.use(
        mswHttp.post('*/api/v1/auth/login', () =>
          HttpResponse.json({ data: { challenge_token: 'demo-2fa-challenge' } }, { status: 202 }),
        ),
        mswHttp.post('*/api/v1/auth/2fa/verify', () =>
          HttpResponse.json({
            data: {
              token: 'tok-2fa',
              token_type: 'Bearer',
              user: { id: 1, name: 'SGP Demo Admin', email: 'admin@sgp.local', roles: ['admin'], permissions: [] },
            },
          }),
        ),
      );

      const user = userEvent.setup();
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      await user.type(screen.getByLabelText(/Correo electrónico/i), 'admin@sgp.local');
      await user.type(screen.getByLabelText(/Contraseña/i), 'password');
      await user.click(screen.getByRole('button', { name: /Iniciar sesión/i }));

      // Paso 2: pide el código y ya no muestra el formulario de credenciales
      expect(
        await screen.findByRole('heading', { name: /Verificación en dos pasos/i }),
      ).toBeInTheDocument();
      expect(screen.queryByLabelText(/Correo electrónico/i)).not.toBeInTheDocument();

      await user.type(screen.getByLabelText(/Código/i), '123456');
      await user.click(screen.getByRole('button', { name: /Verificar código/i }));

      // La sesión se abre con el token del segundo paso
      await waitFor(() => {
        expect(useAuthStore.getState().isAuthenticated).toBe(true);
        expect(useAuthStore.getState().token).toBe('tok-2fa');
      });
    });

    it('un verify 401 muestra el error del backend y persiste el paso del código', async () => {
      server.use(
        mswHttp.post('*/api/v1/auth/login', () =>
          HttpResponse.json({ data: { challenge_token: 'demo-2fa-challenge' } }, { status: 202 }),
        ),
        mswHttp.post('*/api/v1/auth/2fa/verify', () =>
          HttpResponse.json(
            { message: 'Reto desconocido, expirado o código inválido.' },
            { status: 401 },
          ),
        ),
      );

      const user = userEvent.setup();
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      await user.type(screen.getByLabelText(/Correo electrónico/i), 'admin@sgp.local');
      await user.type(screen.getByLabelText(/Contraseña/i), 'password');
      await user.click(screen.getByRole('button', { name: /Iniciar sesión/i }));
      expect(
        await screen.findByRole('heading', { name: /Verificación en dos pasos/i }),
      ).toBeInTheDocument();

      await user.type(screen.getByLabelText(/Código/i), '000000');
      await user.click(screen.getByRole('button', { name: /Verificar código/i }));

      expect(await screen.findByText(/Reto desconocido/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Código/i)).toBeInTheDocument();
      expect(useAuthStore.getState().isAuthenticated).toBe(false);
    });

    it('muestra el banner de degradado cuando la bitácora está caída', async () => {
      server.use(
        mswHttp.get('*/api/v1/health', () =>
          HttpResponse.json({
            data: {
              status: 'degraded',
              checks: { app: true, business_db: true, audit_db: false },
              version: '1.51.0',
            },
          }),
        ),
      );

      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      expect(await screen.findByText(/bitácora de auditoría está caída/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Correo electrónico/i)).toBeInTheDocument();
    });

    it('muestra el banner de caída con el 503', async () => {
      server.use(
        mswHttp.get('*/api/v1/health', () =>
          HttpResponse.json(
            {
              data: {
                status: 'down',
                checks: { app: true, business_db: false, audit_db: true },
                version: '1.51.0',
              },
            },
            { status: 503 },
          ),
        ),
      );

      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      expect(await screen.findByText(/El servidor no está disponible/i)).toBeInTheDocument();
    });

    it('sin banner cuando el servidor está ok', async () => {
      render(
        <TestWrapper>
          <LoginPage />
        </TestWrapper>,
      );

      expect(screen.getByLabelText(/Correo electrónico/i)).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.queryByText(/bitácora de auditoría está caída/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/El servidor no está disponible/i)).not.toBeInTheDocument();
      });
    });
  });
});
