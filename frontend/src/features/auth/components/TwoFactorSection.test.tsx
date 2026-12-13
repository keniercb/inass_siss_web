import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http as mswHttp, HttpResponse } from 'msw';
import { TwoFactorSection } from './TwoFactorSection';
import { server } from '@/mocks/server';

/**
 * Flujo del alta del segundo factor (Task 94/D-9408/D-9409):
 * enroll (URI otpauth renderizado como QR) → activate (código TOTP) →
 * los DIEZ códigos de recuperación en claro, mostrados UNA SOLA VEZ.
 */
function TestWrapper({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe('TwoFactorSection — alta del segundo factor (Task 94)', () => {
  beforeEach(() => {
    server.resetHandlers();
  });

  it('enroll muestra el QR y el URI; activate revela los 10 códigos de recuperación', async () => {
    const codes = Array.from({ length: 10 }, (_, i) => `AAAA-${String(i + 1).padStart(4, '0')}`);
    server.use(
      mswHttp.post('*/api/v1/auth/2fa/enroll', () =>
        HttpResponse.json({
          data: {
            uri: 'otpauth://totp/SGP:admin%40sgp.local?secret=DEMOS3CRETK234567&issuer=SGP',
          },
        }),
      ),
      mswHttp.post('*/api/v1/auth/2fa/activate', () =>
        HttpResponse.json({ data: { recovery_codes: codes } }),
      ),
    );

    const user = userEvent.setup();
    render(
      <TestWrapper>
        <TwoFactorSection />
      </TestWrapper>,
    );

    await user.click(screen.getByRole('button', { name: /Configurar 2FA/i }));

    // QR renderizado como SVG embebido + URI copiable
    const qr = await screen.findByRole(
      'img',
      { name: /Código QR del segundo factor/i },
      { timeout: 3000 },
    );
    expect(qr).toHaveAttribute('src', expect.stringContaining('data:image/svg+xml'));
    expect(screen.getByText(/otpauth:\/\/totp/)).toBeInTheDocument();

    // Activar con el código del autenticador
    await user.type(screen.getByLabelText(/Ingresa el código de 6 dígitos/i), '123456');
    await user.click(screen.getByRole('button', { name: /Activar 2FA/i }));

    // Los 10 códigos de recuperación, con el aviso de una sola vez
    expect(await screen.findByText(/UNA SOLA VEZ/i)).toBeInTheDocument();
    for (const code of codes) {
      expect(screen.getByText(code)).toBeInTheDocument();
    }
  });
});
