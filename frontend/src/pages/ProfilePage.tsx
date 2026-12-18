import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/auth-store';
import { TwoFactorSection } from '@/features/auth/components/TwoFactorSection';
import { SessionsSection } from '@/features/auth/components/SessionsSection';

/**
 * Perfil de la cuenta (Task 94): datos del usuario autenticado + sección de
 * seguridad con el segundo factor (TOTP). El menú de usuario ya enlazaba a
 * `/perfil` — esta página completa el enlace que apuntaba a un 404.
 */
export function ProfilePage() {
  const { t } = useTranslation('auth');
  const user = useAuthStore((s) => s.user);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{t('profile.title')}</h1>
        <p className="text-sm text-muted-foreground mt-1">{t('profile.description')}</p>
      </div>

      <section className="bg-card rounded-lg border border-border p-6">
        <h2 className="text-lg font-semibold text-foreground">{t('profile.account')}</h2>
        <dl className="mt-4 space-y-3 text-sm">
          <div className="flex items-baseline gap-3">
            <dt className="text-muted-foreground w-24 shrink-0">{t('profile.name')}</dt>
            <dd className="text-foreground font-medium">{user?.name ?? '—'}</dd>
          </div>
          <div className="flex items-baseline gap-3">
            <dt className="text-muted-foreground w-24 shrink-0">{t('profile.email')}</dt>
            <dd className="text-foreground font-mono">{user?.email ?? '—'}</dd>
          </div>
          <div className="flex items-baseline gap-3">
            <dt className="text-muted-foreground w-24 shrink-0">{t('profile.roles')}</dt>
            <dd className="flex flex-wrap gap-1">
              {(user?.roles ?? []).length > 0 ? (
                user?.roles?.map((role) => (
                  <span key={role} className="badge badge-submitted">{role}</span>
                ))
              ) : (
                '—'
              )}
            </dd>
          </div>
        </dl>
      </section>

      <TwoFactorSection />

      <SessionsSection />
    </div>
  );
}
