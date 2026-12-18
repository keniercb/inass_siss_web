import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MonitorSmartphone, Search } from 'lucide-react';
import { usePermiso } from '@/hooks/use-permiso';
import { useDebounce } from '@/hooks/use-debounce';
import { useUsers } from '../api/queries';
import { ROLE_LABELS } from '../schemas/user.schema';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/crud/Pagination';
import { UserSessionsModal } from '../components/UserSessionsModal';
import type { components } from '@/types/api';

type User = components['schemas']['User'];

/**
 * Administración global de sesiones (Task 95/D-9516): el Administrador busca
 * una cuenta y abre su triage de sesiones activas — ver origen y CERRAR la
 * comprometida sin recurrir al reset de contraseña.
 *
 * El contrato 1.53.0 no expone un listado global de sesiones de servidor:
 * la administración es POR CUENTA (GET /users/{id}/sessions), así que la
 * página agrega mediante búsqueda de cuentas. Un listado verdaderamente
 * global requeriría un endpoint nuevo (candidato Task 97).
 */
export function SessionsAdminPage() {
  const { t } = useTranslation('users');
  const { t: tc } = useTranslation('common');
  const can = usePermiso();
  const canManage = can('users.manage');

  const [searchInput, setSearchInput] = useState('');
  const search = useDebounce(searchInput, 300);
  const [page, setPage] = useState(1);
  const [sessionsUser, setSessionsUser] = useState<User | null>(null);

  const { data, isLoading } = useUsers({
    page,
    per_page: 20,
    search: search || undefined,
  });

  if (!canManage) {
    return (
      <div className="max-w-7xl mx-auto">
        <h1 className="text-2xl font-semibold text-foreground">{t('sessions_admin.page_title')}</h1>
        <p className="text-sm text-muted-foreground mt-4">{t('sessions_admin.no_permission')}</p>
      </div>
    );
  }

  const items = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
            <MonitorSmartphone className="w-6 h-6" />
            {t('sessions_admin.page_title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{t('sessions_admin.page_description')}</p>
        </div>
      </div>

      <div className="bg-card rounded-lg border border-border p-4 mb-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            autoComplete="off"
            placeholder={t('sessions_admin.search_placeholder')}
            value={searchInput}
            onChange={(e) => { setSearchInput(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
      </div>

      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted text-muted-foreground text-xs uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-medium">{t('sessions_admin.account')}</th>
              <th className="text-left px-4 py-3 font-medium">{t('sessions_admin.roles')}</th>
              <th className="text-right px-4 py-3 font-medium">{tc('table.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">{tc('status.loading')}…</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">{t('sessions_admin.search_empty')}</td></tr>
            ) : (
              items.map((u) => (
                <tr key={u.id} className="hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="text-foreground font-medium">{u.name ?? '—'}</div>
                    <div className="text-xs text-muted-foreground font-mono">{u.email ?? '—'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(u.roles ?? []).length > 0 ? (
                        u.roles?.map((role) => (
                          <span key={role} className="badge badge-submitted">{ROLE_LABELS[role] ?? role}</span>
                        ))
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right" onClick={(ev) => ev.stopPropagation()}>
                    <Button variant="outline" size="sm" onClick={() => setSessionsUser(u)}>
                      <MonitorSmartphone className="w-4 h-4" />
                      {t('sessions_admin.open')}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {meta && meta.total > 0 && (
          <Pagination
            currentPage={meta.current_page}
            lastPage={meta.last_page}
            perPage={meta.per_page}
            total={meta.total}
            onChange={(p) => setPage(p)}
          />
        )}
      </div>

      {sessionsUser && (
        <UserSessionsModal user={sessionsUser} onClose={() => setSessionsUser(null)} />
      )}
    </div>
  );
}
