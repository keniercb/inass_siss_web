import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { formatDateTime } from '@/lib/utils';
import type { components } from '@/types/api';
import { useCloseUserSession } from '../api/mutations';
import { useUserSessions } from '../api/queries';

type SessionEntry = components['schemas']['SessionEntry'];
type User = components['schemas']['User'];

/**
 * Modal administrativo «Sesiones activas» de una cuenta
 * (Task 95/D-9508/D-9516, permiso `users.manage`): el triage de la cuenta
 * comprometida — ver origen, inicio y último uso de cada sesión viva y
 * CERRAR la comprometida sin recurrir al reset de contraseña. `current`
 * nunca aplica aquí (solo existe en el listado propio).
 */
export function UserSessionsModal({ user, onClose }: { user: User; onClose: () => void }) {
  const { t } = useTranslation('users');
  const { t: tc } = useTranslation('common');
  const { data: sessions, isLoading } = useUserSessions(user.id!, true);
  const closeMutation = useCloseUserSession();
  const [closing, setClosing] = useState<SessionEntry | null>(null);

  const rows = sessions ?? [];

  const confirmClose = async () => {
    if (!closing || !user.id) return;
    try {
      await closeMutation.mutateAsync({ userId: user.id, sessionId: closing.id });
    } catch {
      // el toast lo maneja la mutación
    }
    setClosing(null);
  };

  return (
    <Dialog open onClose={onClose} title={t('sessions_admin.title')} description={`${t('sessions_admin.for_user')}: ${user.name}`} size="lg">
      {closing ? (
        <div className="space-y-4">
          <p className="text-sm">{t('sessions_admin.close_confirm')}</p>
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
              {closeMutation.isPending ? tc('status.loading') + '…' : t('sessions_admin.close_session')}
            </Button>
          </div>
        </div>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground py-4">{tc('status.loading')}…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4">{t('sessions_admin.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted text-muted-foreground text-xs uppercase tracking-wider">
                <th className="text-left px-3 py-2 font-medium">{t('sessions_admin.device')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('sessions_admin.started')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('sessions_admin.last_used')}</th>
                <th className="text-left px-3 py-2 font-medium">{t('sessions_admin.expires')}</th>
                <th className="text-right px-3 py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((s) => (
                <tr key={s.id} className="align-top">
                  <td className="px-3 py-2">
                    <div className="text-foreground truncate max-w-[14rem]" title={s.origin_device ?? undefined}>
                      {s.origin_device ?? '—'}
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
                      {t('sessions_admin.close_session')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex justify-end mt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          {tc('actions.close')}
        </Button>
      </div>
    </Dialog>
  );
}
