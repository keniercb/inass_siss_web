import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { formatDateTime } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';
import { useCloseMySession } from '../api/mutations';
import { useMySessions, type SessionEntry } from '../api/queries';

/**
 * Sección «Sesiones activas» del perfil (Task 95/D-9508): las sesiones vivas
 * de la cuenta con su origen estampado al nacer. Cerrar una sesión ajena la
 * quita del listado; cerrar la ACTUAL equivale al logout — se limpia el store
 * y se redirige al login (el token quedó muerto en el backend).
 */
export function SessionsSection() {
  const { t } = useTranslation('auth');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const { data: sessions, isLoading } = useMySessions();
  const closeMutation = useCloseMySession();
  const [closing, setClosing] = useState<SessionEntry | null>(null);

  const rows = sessions ?? [];

  const confirmClose = async () => {
    if (!closing) return;
    const wasCurrent = closing.current;
    try {
      await closeMutation.mutateAsync(closing.id);
    } catch {
      // el toast lo maneja la mutación
    }
    setClosing(null);
    if (wasCurrent) {
      // Cerrar la sesión ACTUAL equivale al logout (D-9508)
      logout();
      navigate('/login?expired=1');
    }
  };

  return (
    <section className="bg-card rounded-lg border border-border p-6">
      <h2 className="text-lg font-semibold text-foreground">{t('sessions.title')}</h2>
      <p className="text-sm text-muted-foreground mt-1">{t('sessions.description')}</p>

      {isLoading ? (
        <p className="text-sm text-muted-foreground mt-4">{tc('status.loading')}…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground mt-4">{t('sessions.empty')}</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground text-xs uppercase tracking-wider">
                <th className="text-left px-3 py-2 font-medium">{t('sessions.device')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('sessions.started')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('sessions.last_used')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('sessions.expires')}</th>
                <th className="text-right px-3 py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((s) => (
                <tr key={s.id} className="align-top">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className="text-foreground truncate max-w-[14rem]" title={s.origin_device ?? undefined}>
                        {s.origin_device ?? '—'}
                      </span>
                      {s.current && (
                        <span className="badge badge-approved shrink-0">{t('sessions.current_badge')}</span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground font-mono">{s.origin_ip ?? '—'}</div>
                  </td>
                  <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                    {s.started_at ? formatDateTime(s.started_at) : '—'}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                    {s.last_used_at ? formatDateTime(s.last_used_at) : '—'}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">
                    {s.expires_at ? formatDateTime(s.expires_at) : '—'}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={closeMutation.isPending}
                      onClick={() => setClosing(s)}
                    >
                      <LogOut className="w-4 h-4" />
                      {t('sessions.close')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {closing && (
        <Dialog open onClose={() => setClosing(null)} title={t('sessions.close_title')} size="sm">
          <div className="space-y-4">
            <p className="text-sm">{closing.current ? t('sessions.close_current_confirm') : t('sessions.close_confirm')}</p>
            <p className="text-xs text-muted-foreground font-mono break-all">{closing.origin_device ?? '—'}</p>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setClosing(null)}>
                {tc('actions.cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => void confirmClose()}
                disabled={closeMutation.isPending}
              >
                {closeMutation.isPending ? tc('status.loading') + '…' : t('sessions.confirm_button')}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  );
}
