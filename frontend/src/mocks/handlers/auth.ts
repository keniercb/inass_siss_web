import { http, HttpResponse } from 'msw';
import { MOCK_CREDENTIALS, MOCK_USERS, findUserByToken, findUserByEmail } from '@/test/fixtures/users';

const API_BASE = 'http://localhost:8000/api/v1';

/**
 * Handlers MSW para los endpoints de auth.
 * Simulan el comportamiento del backend SGP para desarrollo y tests.
 *
 * Comportamiento simulado:
 * - POST /auth/login: valida credenciales contra MOCK_CREDENTIALS
 *   * 200 si email existe y password = 'password'
 *   * 401 si email existe pero password incorrecto
 *   * 422 si email no es válido o falta password
 *   * 429 después de 5 intentos fallidos (rate limiting)
 * - GET /auth/me: valida token Bearer y retorna el user
 *   * 200 con user si token es válido
 *   * 401 si token falta o es inválido
 * - POST /auth/logout: revoca el token (simulado)
 *   * 200 siempre (incluso si token es inválido, el backend real también lo hace)
 */

// Estado en memoria para rate limiting (reset entre tests)
let failedAttempts = 0;
let lockUntil: Date | null = null;

// Task 95 (D-9508): sesiones activas propias — una del navegador actual
// (current), otra de otro equipo y una legada sin origen (D-9514)
let mySessions: Array<{
  id: number;
  started_at: string;
  last_used_at: string | null;
  expires_at: string | null;
  vigente: boolean;
  current: boolean;
  origin_ip: string | null;
  origin_device: string | null;
}> = [
  {
    id: 7,
    started_at: '2026-12-16T08:00:00.000000Z',
    last_used_at: '2026-12-16T10:30:00.000000Z',
    expires_at: null,
    vigente: true,
    current: true,
    origin_ip: '10.20.30.40',
    origin_device: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) SGP/1.0',
  },
  {
    id: 5,
    started_at: '2026-12-12T09:00:00.000000Z',
    last_used_at: '2026-12-15T18:12:00.000000Z',
    expires_at: '2027-01-11T09:00:00.000000Z',
    vigente: true,
    current: false,
    origin_ip: '192.168.5.10',
    origin_device: 'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0',
  },
  {
    id: 3,
    started_at: '2026-11-02T14:00:00.000000Z',
    last_used_at: null,
    expires_at: null,
    vigente: true,
    current: false,
    origin_ip: null,
    origin_device: null,
  },
];

export function resetRateLimitState() {
  failedAttempts = 0;
  lockUntil = null;
}

export const authHandlers = [
  // POST /auth/login
  http.post(`${API_BASE}/auth/login`, async ({ request }) => {
    // Verificar si está bloqueado por rate limiting
    if (lockUntil && new Date() < lockUntil) {
      const secondsLeft = Math.ceil((lockUntil.getTime() - Date.now()) / 1000);
      return HttpResponse.json(
        { message: 'Too many login attempts. Please try again in a few minutes.' },
        { status: 429, headers: { 'Retry-After': String(secondsLeft) } },
      );
    }

    const body = (await request.json()) as { email?: string; password?: string };

    // Validación de campos
    if (!body.email || !body.password) {
      return HttpResponse.json(
        {
          message: 'El email es obligatorio. (y 1 error más)',
          errors: {
            email: body.email ? [] : ['El email es obligatorio.'],
            password: body.password ? [] : ['La contraseña es obligatoria.'],
          },
        },
        { status: 422 },
      );
    }

    // Validar email con regex básica
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return HttpResponse.json(
        {
          message: 'El email debe ser una dirección válida.',
          errors: { email: ['El email debe ser una dirección válida.'] },
        },
        { status: 422 },
      );
    }

    // Buscar usuario por email
    const user = findUserByEmail(body.email);

    if (!user || body.password !== 'password') {
      // Credenciales inválidas
      failedAttempts += 1;
      if (failedAttempts >= 5) {
        // Bloquear por 5 minutos (simulado: 30 segundos para tests)
        lockUntil = new Date(Date.now() + 30 * 1000);
        return HttpResponse.json(
          { message: 'Too many login attempts. Account locked.' },
          { status: 429, headers: { 'Retry-After': '30' } },
        );
      }
      return HttpResponse.json(
        { message: 'Credenciales inválidas.' },
        { status: 401 },
      );
    }

    // Login exitoso — resetear contador
    failedAttempts = 0;
    lockUntil = null;

    // Envelope según RF-API-002: { data: { token, token_type, user } }
    return HttpResponse.json({
      data: {
        token: user.token,
        token_type: user.token_type,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          roles: user.roles,
          permissions: user.permissions,
          language: user.language,
        },
      },
    });
  }),

  // GET /health (Task 94/D-9401..D-9404) — público, antes del login. El
  // backend cachea 5s; el mock responde ok con las tres verificaciones.
  http.get(`${API_BASE}/health`, () => {
    return HttpResponse.json({
      data: {
        status: 'ok',
        checks: { app: true, business_db: true, audit_db: true },
        version: '1.51.0',
      },
    });
  }),

  // POST /auth/2fa/enroll (Task 94/D-9408) — secreto pendiente + URI otpauth
  http.post(`${API_BASE}/auth/2fa/enroll`, () => {
    return HttpResponse.json({
      data: {
        uri: 'otpauth://totp/SGP:admin%40sgp.local?secret=DEMOS3CRETK234567&issuer=SGP&algorithm=SHA1&digits=6&period=30',
      },
    });
  }),

  // POST /auth/2fa/activate (Task 94/D-9409) — verifica el código y responde
  // los DIEZ códigos de recuperación en claro (el mock los hace fijos)
  http.post(`${API_BASE}/auth/2fa/activate`, async ({ request }) => {
    const body = (await request.json()) as { code?: string };
    if (body.code !== '123456') {
      return HttpResponse.json(
        { message: 'Error de validación.', errors: { code: ['El código no es válido.'] } },
        { status: 422 },
      );
    }
    const recoveryCodes = Array.from({ length: 10 }, (_, i) => {
      const n = String(i + 1).padStart(2, '0');
      return `9F${n}-A${n}C${n}D1`;
    });
    return HttpResponse.json({ data: { recovery_codes: recoveryCodes } });
  }),

  // POST /auth/2fa/verify (Task 94/D-9407/D-9411) — segundo paso del login:
  // challenge_token de un solo uso + código TOTP (o código de recuperación)
  http.post(`${API_BASE}/auth/2fa/verify`, async ({ request }) => {
    const body = (await request.json()) as {
      challenge_token?: string;
      code?: string;
    };
    const isRecoveryFormat = /^[A-Z0-9]{4}-[A-Z0-9]{4,}$/i.test(body.code ?? '');
    const valid =
      body.challenge_token === 'demo-2fa-challenge' &&
      (body.code === '123456' || isRecoveryFormat);
    if (!valid) {
      return HttpResponse.json(
        { message: 'Reto desconocido, expirado o código inválido.' },
        { status: 401 },
      );
    }
    const user = findUserByEmail('admin@sgp.local');
    if (!user) {
      return HttpResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
    }
    return HttpResponse.json({
      data: {
        token: user.token,
        token_type: user.token_type,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          roles: user.roles,
          permissions: user.permissions,
          language: user.language,
        },
      },
    });
  }),

  // Task 95 (D-9508): sesiones ACTIVAS propias — la sesión ES el token
  // (D-9501), `current` marca la de ESTE request y el origen viaja estampado
  // (null en filas legadas, D-9514). DELETE cierra UNA sesión: cerrar la
  // actual equivale al logout; sin If-Match (la fila se auto-muta, D-9511).
  http.get(`${API_BASE}/auth/sessions`, () => {
    return HttpResponse.json({ data: mySessions });
  }),
  http.delete(`${API_BASE}/auth/sessions/:sessionId`, ({ params }) => {
    const id = parseInt(params.sessionId as string, 10);
    const index = mySessions.findIndex((s) => s.id === id);
    if (index === -1) {
      return HttpResponse.json({ message: 'Sesión inexistente o ajena.' }, { status: 404 });
    }
    mySessions.splice(index, 1);
    return HttpResponse.json({ message: 'Sesión cerrada.' });
  }),

  // GET /auth/me
  http.get(`${API_BASE}/auth/me`, ({ request }) => {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return HttpResponse.json(
        { message: 'Unauthenticated.' },
        { status: 401 },
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const user = findUserByToken(token);

    if (!user) {
      return HttpResponse.json(
        { message: 'Unauthenticated.' },
        { status: 401 },
      );
    }

    // Envelope: { data: User }
    return HttpResponse.json({
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        roles: user.roles,
        permissions: user.permissions,
        language: user.language,
      },
    });
  }),

  // POST /auth/logout
  http.post(`${API_BASE}/auth/logout`, () => {
    // El backend real siempre retorna 200 incluso con token inválido (Sanctum)
    return HttpResponse.json({ message: 'Token revoked.' });
  }),

  // PATCH /auth/language — cambiar el propio idioma de respuesta (Task 72/SGP-56, D-110)
  // El idioma pertenece a la cuenta; el middleware SetAppLocale lo aplica a la próxima solicitud.
  http.patch(`${API_BASE}/auth/language`, async ({ request }) => {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return HttpResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
    }
    const token = authHeader.replace('Bearer ', '');
    const user = findUserByToken(token);
    if (!user) {
      return HttpResponse.json({ message: 'Unauthenticated.' }, { status: 401 });
    }

    const body = (await request.json()) as { language?: string };
    if (!body.language || !['es', 'en'].includes(body.language)) {
      return HttpResponse.json(
        {
          message: 'El idioma es obligatorio y debe ser uno de: es, en.',
          errors: { language: ['El idioma es obligatorio y debe ser uno de: es, en.'] },
        },
        { status: 422 },
      );
    }

    // Mutar el usuario en memoria — la próxima llamada a /auth/me refleja el cambio
    user.language = body.language as 'es' | 'en';

    return HttpResponse.json({
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        roles: user.roles,
        permissions: user.permissions,
        language: user.language,
      },
    });
  }),
];

// Exportar fixtures para uso en tests
export { MOCK_USERS, MOCK_CREDENTIALS };
