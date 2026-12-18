import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { http } from '@/lib/http';
import { useToast } from '@/components/ui/Toast';
import { useApiError } from '@/lib/api-error';
import { useAuthStore, type AuthUser } from '@/store/auth-store';
import type { components } from '@/types/api';

interface AuthMeResponse { data: AuthUser; }

type TwoFactorEnrollment = components['schemas']['TwoFactorEnrollment'];
type TwoFactorActivation = components['schemas']['TwoFactorActivation'];

/**
 * PATCH /auth/language — cambiar el propio idioma de respuesta (Task 72/SGP-56, D-110).
 *
 * El idioma seleccionado pertenece a la cuenta, no al navegador: el middleware SetAppLocale
 * del backend compone TODA la envolvente de mensajes (éxitos, 422 campo a campo, aborts)
 * en ese idioma a partir de la siguiente solicitud. No exige permiso alguno.
 *
 * El backend acepta `language: 'es' | 'en'`. El frontend mapea sus tres locales así:
 *   es-CU / es-ES → 'es'
 *   en-US        → 'en'
 *
 * El mutation actualiza el user del auth store con la respuesta, invalidatea la cache
 * de /auth/me, y muestra toast de éxito/error. Es fire-and-forget desde el punto de
 * vista del LanguageSwitcher — no bloquea la UI.
 */
export function useChangeLanguage() {
  const qc = useQueryClient();
  const { t } = useTranslation('common');
  const toast = useToast();
  const setSession = useAuthStore((s) => s.setSession);
  const { toastApiError } = useApiError();

  return useMutation({
    mutationFn: async (language: 'es' | 'en') => {
      const r = await http.patch<AuthMeResponse>('/auth/language', { language });
      return r.data.data;
    },
    onSuccess: (user) => {
      // Actualizar el store de auth con el user actualizado (con su nuevo language)
      setSession(user);
      // Refrescar la cache de /auth/me para que futuras llamadas vean el valor nuevo
      qc.setQueryData(['auth', 'me'], { data: user });
      toast.success(t('language.change_success'));
    },
    onError: (err: unknown) => {
      toastApiError(err, { title: t('language.change_error'), silent422: true });
    },
  });
}

/**
 * POST /auth/2fa/enroll — iniciar el alta del segundo factor (TOTP)
 * (Task 94/D-9408): genera el secreto cifrado en estado `pending` y responde
 * el URI otpauth:// que el frontend renderiza como QR. Re-enrolar invalida el
 * secreto previo; un factor YA activo responde 422 tipado (el toast muestra
 * el mensaje del backend).
 */
export function useTwoFactorEnroll() {
  const { t } = useTranslation('auth');
  const { toastApiError } = useApiError();

  return useMutation({
    mutationFn: async () => {
      const r = await http.post<{ data: TwoFactorEnrollment }>('/auth/2fa/enroll');
      return r.data.data;
    },
    onError: (err: unknown) => {
      toastApiError(err, { title: t('security.enroll_error') });
    },
  });
}

/**
 * POST /auth/2fa/activate — confirmar el alta verificando un código
 * (Task 94/D-9408/D-9409): activa el factor y responde los DIEZ códigos de
 * recuperación en claro, que la UI muestra UNA SOLA VEZ.
 */
export function useTwoFactorActivate() {
  const { t } = useTranslation('auth');
  const { toastApiError } = useApiError();

  return useMutation({
    mutationFn: async (code: string) => {
      const r = await http.post<{ data: TwoFactorActivation }>(
        '/auth/2fa/activate',
        { code },
      );
      return r.data.data;
    },
    onError: (err: unknown) => {
      toastApiError(err, { title: t('security.activate_error') });
    },
  });
}

/**
 * DELETE /auth/sessions/{sessionId} — cerrar UNA sesión propia
 * (Task 95/D-9508): la ajena o muerta responde 404 indistinguible y cerrar la
 * ACTUAL equivale al logout (el componente decide). Sin If-Match: la fila se
 * auto-muta con cada uso (D-9511). El cierre queda en la bitácora como
 * `session_closed` (reason=self_revoked).
 */
export function useCloseMySession() {
  const qc = useQueryClient();
  const { t } = useTranslation('auth');
  const toast = useToast();
  const { toastApiError } = useApiError();

  return useMutation({
    mutationFn: async (sessionId: number) => {
      const r = await http.delete<{ message: string }>(
        `/auth/sessions/${sessionId}`,
      );
      return r.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      toast.success(t('sessions.success'));
    },
    onError: (err: unknown) => {
      toastApiError(err, { title: t('sessions.error') });
    },
  });
}
