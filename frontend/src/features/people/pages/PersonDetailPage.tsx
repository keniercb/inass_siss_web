import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft, Edit, Skull, FileText, Wallet, ShieldCheck,
  UserCheck, AlertTriangle, Eye, ArrowRight,
} from 'lucide-react';
import { usePermiso } from '@/hooks/use-permiso';
import { usePerson } from '../api/queries';
import { usePensionCases } from '@/features/pension-cases/api/queries';
import { CASE_STATUS_META } from '@/features/pension-cases/schemas/pension-case.schema';
import { usePensioners } from '@/features/pensioners/api/queries';
import { useAuditLogs } from '@/features/audit/api/queries';
import { AUDIT_SUBJECT_TYPE_PERSON } from '@/features/audit/api/subject-types';
import { AUDIT_EVENT_META } from '@/features/audit/event-meta';
import { formatCI, getBirthDateFromCI } from '@/lib/cuban-ci';
import { formatDate, formatDateTime, formatCUP, cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/crud/Pagination';
import { PersonFormModal } from '../components/PersonFormModal';
import { DeathRegistrationModal } from '../components/DeathRegistrationModal';
import { http } from '@/lib/http';

interface CatalogItem { id: number; name: string; }
interface CatalogListResponse { data: CatalogItem[]; }

type Tab = 'data' | 'cases' | 'pensioner' | 'audit';

/** Página máxima del contrato para GET /pensioners — con ella se intenta cubrir el listado completo. */
const PENSIONER_SCAN_LIMIT = 100;
const CASES_TAB_PER_PAGE = 10;
const AUDIT_TAB_PER_PAGE = 10;

/** Badge por estado del pensionado (misma semántica de color que PensionadosListPage). */
const PENSIONER_STATUS_META: Record<string, { badgeClass: string }> = {
  active: { badgeClass: 'badge-approved' },
  suspended: { badgeClass: 'badge-under_review' },
  terminated: { badgeClass: 'badge-rejected' },
};

/** Badge por evento de la bitácora (created | updated | deleted | restored). */
export function PersonDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const { t } = useTranslation('people');
  const { t: tc } = useTranslation('common');
  const can = usePermiso();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<Tab>('data');
  const [editOpen, setEditOpen] = useState(false);
  const [deathOpen, setDeathOpen] = useState(false);

  const { data: person, isLoading, isError } = usePerson(id);
  const canManage = can('people.manage');
  const canAudit = can('audit.view');
  const personId = Number(id);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto">
        <p className="text-muted-foreground">{tc('status.loading')}…</p>
      </div>
    );
  }

  if (isError || !person) {
    return (
      <div className="max-w-7xl mx-auto text-center py-12">
        <AlertTriangle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <h1 className="text-xl font-semibold text-foreground mb-2">{t('detail.not_found')}</h1>
        <Link to="/personas" className="text-primary hover:underline">
          {t('detail.back_to_list')}
        </Link>
      </div>
    );
  }

  const fullName = [person.first_surname, person.second_surname, person.first_name, person.middle_name]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="max-w-7xl mx-auto">
      {/* Breadcrumb */}
      <button
        onClick={() => navigate('/personas')}
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
      >
        <ChevronLeft className="w-4 h-4" />
        {t('detail.back_to_list')}
      </button>

      {/* Banner fallecido */}
      {person.deceased && (
        <div className="mb-4 p-4 rounded-md bg-destructive/10 border border-destructive/30 flex items-center gap-3">
          <Skull className="w-5 h-5 text-destructive" />
          <div>
            <p className="text-sm font-medium text-destructive">{t('detail.deceased_banner')}</p>
            {person.death_date && (
              <p className="text-xs text-muted-foreground">
                {t('detail.death_date')}: {formatDate(person.death_date)}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{fullName}</h1>
          <p className="text-sm text-muted-foreground mt-1 font-mono">
            CI: {formatCI(person.identity_number ?? '')}
          </p>
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Edit className="w-4 h-4" />
              {tc('actions.edit')}
            </Button>
            {!person.deceased && (
              <Button variant="destructive" onClick={() => setDeathOpen(true)}>
                <Skull className="w-4 h-4" />
                {t('detail.register_death')}
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="border-b border-border mb-6">
        <nav className="flex gap-4">
          <TabButton active={activeTab === 'data'} onClick={() => setActiveTab('data')}>
            <UserCheck className="w-4 h-4" />
            {t('detail.tabs.data')}
          </TabButton>
          <TabButton active={activeTab === 'cases'} onClick={() => setActiveTab('cases')}>
            <FileText className="w-4 h-4" />
            {t('detail.tabs.cases')}
          </TabButton>
          <TabButton active={activeTab === 'pensioner'} onClick={() => setActiveTab('pensioner')}>
            <Wallet className="w-4 h-4" />
            {t('detail.tabs.pensioner')}
          </TabButton>
          {canAudit && (
            <TabButton active={activeTab === 'audit'} onClick={() => setActiveTab('audit')}>
              <ShieldCheck className="w-4 h-4" />
              {t('detail.tabs.audit')}
            </TabButton>
          )}
        </nav>
      </div>

      {/* Contenido según tab */}
      {activeTab === 'data' && <DataTab person={person} t={t} />}
      {activeTab === 'cases' && <CasesTab personId={personId} />}
      {activeTab === 'pensioner' && <PensionerTab personId={personId} />}
      {activeTab === 'audit' && canAudit && <AuditTab personId={personId} />}

      {editOpen && <PersonFormModal person={person} onClose={() => setEditOpen(false)} />}
      {deathOpen && <DeathRegistrationModal person={person} onClose={() => setDeathOpen(false)} />}
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
        active
          ? 'border-primary text-primary'
          : 'border-transparent text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

function TabLoading() {
  const { t: tc } = useTranslation('common');
  return <p className="text-sm text-muted-foreground py-8 text-center">{tc('status.loading')}…</p>;
}

/**
 * Tab Expedientes (RF-FE-PER-006): historial de expedientes donde la persona
 * actúa como promovente — el filtro exacto del contrato, `applicant_person_id`
 * sobre GET /pension-cases.
 */
function CasesTab({ personId }: { personId: number }) {
  const { t } = useTranslation('people');
  const { t: tCases } = useTranslation('pension-cases');
  const { t: tc } = useTranslation('common');
  const navigate = useNavigate();
  const [page, setPage] = useState(1);

  const { data, isLoading } = usePensionCases({
    applicant_person_id: personId,
    page,
    per_page: CASES_TAB_PER_PAGE,
  });
  const items = data?.data ?? [];
  const meta = data?.meta;

  if (isLoading) return <TabLoading />;

  if (items.length === 0) {
    return (
      <TabEmptyBlock
        icon={FileText}
        title={t('detail.tabs_empty.cases')}
        description={t('detail.tabs_empty.cases_description')}
      />
    );
  }

  return (
    <div className="bg-card rounded-lg border border-border overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-muted text-muted-foreground text-xs uppercase tracking-wider">
            <th className="text-left px-4 py-3 font-medium">{t('detail.cases_tab.columns.number')}</th>
            <th className="text-left px-4 py-3 font-medium">{t('detail.cases_tab.columns.status')}</th>
            <th className="text-left px-4 py-3 font-medium">{t('detail.cases_tab.columns.requested_at')}</th>
            <th className="text-left px-4 py-3 font-medium">{t('detail.cases_tab.columns.amount')}</th>
            <th className="text-right px-4 py-3 font-medium">{tc('table.actions')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((c) => {
            const status = c.status ?? 'submitted';
            const statusMeta = CASE_STATUS_META[status] ?? { label: status, badgeClass: '' };
            return (
              <tr key={c.id} className="hover:bg-muted/50 transition-colors cursor-pointer" onClick={() => navigate(`/expedientes/${c.id}`)}>
                <td className="px-4 py-3 font-mono text-xs">{c.number ?? '—'}</td>
                <td className="px-4 py-3">
                  <span className={`badge ${statusMeta.badgeClass}`}>{tCases(`list.status.${status}`)}</span>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{c.requested_at ? formatDate(c.requested_at) : '—'}</td>
                <td className="px-4 py-3 font-mono">{c.computed_amount != null ? formatCUP(Number(c.computed_amount)) : '—'}</td>
                <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => navigate(`/expedientes/${c.id}`)} className="p-1.5 rounded hover:bg-muted" title={tc('actions.view')}>
                    <Eye className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            );
          })}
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
  );
}

/**
 * Tab Pensionado (RF-FE-PER-006): registro de pensionado de la persona.
 *
 * El contrato 1.47.0 no ofrece filtro por persona en GET /pensioners (solo
 * status/tipo/régimen). Se consulta el listado completo hasta el máximo del
 * contrato (per_page=100) y se localiza la fila por el person_id embebido.
 * Solo cuando la consulta cubrió todo el listado (una sola página) se afirma
 * «sin pensionado»; con más páginas se orienta al módulo de Pensionados para
 * no mostrar una conclusión que podría ser incompleta.
 */
function PensionerTab({ personId }: { personId: number }) {
  const { t } = useTranslation('people');
  const { t: tPens } = useTranslation('pensioners');
  const navigate = useNavigate();

  const { data, isLoading } = usePensioners({ per_page: PENSIONER_SCAN_LIMIT });
  const rows = data?.data ?? [];
  const match = rows.find((p) => p.person_id === personId) ?? null;
  const fullScan = (data?.meta?.last_page ?? 1) <= 1;

  if (isLoading) return <TabLoading />;

  if (match) {
    const status = match.status ?? 'active';
    const statusMeta = PENSIONER_STATUS_META[status] ?? { badgeClass: '' };
    return (
      <div className="bg-card rounded-lg border border-border p-6 max-w-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-medium text-foreground">{t('detail.pensioner_tab.title')}</h2>
          <span className={`badge ${statusMeta.badgeClass}`}>{tPens(`list.status.${status}`)}</span>
        </div>
        <div className="grid grid-cols-2 gap-x-8 gap-y-4 mb-6">
          <Field label={t('detail.pensioner_tab.fields.amount')} value={match.amount != null ? formatCUP(Number(match.amount)) : '—'} mono />
          <Field label={t('detail.pensioner_tab.fields.type')} value={match.pension_type?.name ?? '—'} />
          <Field label={t('detail.pensioner_tab.fields.regime')} value={match.pension_regime?.name ?? '—'} />
          <Field label={t('detail.pensioner_tab.fields.origin_case')} value={match.origin_case?.number ?? '—'} mono />
          <Field label={t('detail.pensioner_tab.fields.since')} value={match.created_at ? formatDate(match.created_at) : '—'} />
        </div>
        <Button onClick={() => navigate(`/pensionados/${match.id}`)}>
          <Wallet className="w-4 h-4" />
          {t('detail.pensioner_tab.view_ficha')}
        </Button>
      </div>
    );
  }

  if (fullScan) {
    return (
      <TabEmptyBlock
        icon={Wallet}
        title={t('detail.tabs_empty.pensioner')}
        description={t('detail.tabs_empty.pensioner_description')}
      />
    );
  }

  // Listado incompleto (más de una página): sin conclusión — se orienta al módulo.
  return (
    <div className="bg-card rounded-lg border border-border p-6 max-w-2xl text-center">
      <div className="p-4 rounded-full bg-muted w-fit mx-auto mb-4">
        <Wallet className="w-8 h-8 text-muted-foreground" />
      </div>
      <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
        {t('detail.pensioner_tab.consult_module')}
      </p>
      <Button variant="outline" onClick={() => navigate('/pensionados')}>
        <ArrowRight className="w-4 h-4" />
        {t('detail.pensioner_tab.go_to_module')}
      </Button>
    </div>
  );
}

/**
 * Tab Auditoría (RF-FE-PER-006, RF-AUD-003): bitácora append-only filtrada
 * por el sujeto Persona (subject_type + subject_id sobre GET /audit-logs).
 * Requiere el permiso audit.view — el tab solo se muestra con él.
 */
function AuditTab({ personId }: { personId: number }) {
  const { t } = useTranslation('people');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useAuditLogs({
    subject_type: AUDIT_SUBJECT_TYPE_PERSON,
    subject_id: personId,
    page,
    per_page: AUDIT_TAB_PER_PAGE,
  });
  const items = data?.data ?? [];
  const meta = data?.meta;

  if (isLoading) return <TabLoading />;

  if (items.length === 0) {
    return (
      <TabEmptyBlock
        icon={ShieldCheck}
        title={t('detail.tabs_empty.audit')}
        description={t('detail.tabs_empty.audit_description')}
      />
    );
  }

  return (
    <div className="bg-card rounded-lg border border-border overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-muted text-muted-foreground text-xs uppercase tracking-wider">
            <th className="text-left px-4 py-3 font-medium">{t('detail.audit_tab.columns.date')}</th>
            <th className="text-left px-4 py-3 font-medium">{t('detail.audit_tab.columns.event')}</th>
            <th className="text-left px-4 py-3 font-medium">{t('detail.audit_tab.columns.description')}</th>
            <th className="text-left px-4 py-3 font-medium">{t('detail.audit_tab.columns.causer')}</th>
            <th className="text-left px-4 py-3 font-medium">{t('detail.audit_tab.columns.request_id')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((e) => {
            const eventMeta = AUDIT_EVENT_META[e.event ?? 'updated'] ?? { badgeClass: '' };
            return (
              <tr key={e.id} className="hover:bg-muted/50 transition-colors">
                <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{e.created_at ? formatDateTime(e.created_at) : '—'}</td>
                <td className="px-4 py-3">
                  <span className={`badge ${eventMeta.badgeClass}`}>{t(`detail.audit_tab.events.${e.event ?? 'updated'}`)}</span>
                </td>
                <td className="px-4 py-3 text-muted-foreground">{e.description ?? '—'}</td>
                <td className="px-4 py-3 font-mono text-xs">{e.causer_id != null ? `ID ${e.causer_id}` : '—'}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{e.request_id ? e.request_id.slice(0, 8) : '—'}</td>
              </tr>
            );
          })}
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
      {/* Acceso directo a la bitácora completa filtrada por esta persona */}
      <div className="px-4 py-3 border-t border-border text-right">
        <Link
          to={`/auditoria?subject_type=${encodeURIComponent(AUDIT_SUBJECT_TYPE_PERSON)}&subject_id=${personId}`}
          className="text-sm text-primary hover:underline inline-flex items-center gap-1"
        >
          {t('detail.audit_tab.see_all')}
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}

function DataTab({ person, t }: { person: import('@/types/api').components['schemas']['Person']; t: (key: string) => string }) {
  const ciBirthDate = person.identity_number ? getBirthDateFromCI(person.identity_number) : null;

  // Cargar razas para resolver race_id → name
  const { data: racesData } = useQuery({
    queryKey: ['catalogs', 'races', 'all'],
    queryFn: async () => { const r = await http.get<CatalogListResponse>('/catalogs/races', { params: { per_page: 100 } }); return r.data; },
    staleTime: 5 * 60 * 1000,
  });
  const raceName = racesData?.data?.find((r) => r.id === person.race_id)?.name ?? '—';

  const fullName = [person.first_surname, person.second_surname, person.first_name, person.middle_name].filter(Boolean).join(' ');

  return (
    <div className="grid grid-cols-2 gap-x-8 gap-y-4">
      <Field label={t('detail.fields.identity_number')} value={formatCI(person.identity_number ?? '')} mono />
      <Field label={t('detail.fields.citizen_card_id')} value={person.citizen_card_id ?? '—'} />
      <Field label={t('detail.fields.full_name')} value={fullName} />
      <Field label={t('detail.fields.sex')} value={person.sex === 'M' ? t('detail.fields.sex_male') : t('detail.fields.sex_female')} />
      <Field label={t('detail.fields.race')} value={raceName} />
      <Field label={t('detail.fields.birth_date')} value={person.birth_date ? formatDate(person.birth_date) : '—'} />
      {ciBirthDate && (
        <Field label={t('detail.fields.birth_date_from_ci')} value={formatDate(ciBirthDate.toISOString())} hint />
      )}
      <Field label={t('detail.fields.address')} value={person.address ?? '—'} fullWidth />
      <Field label={t('detail.fields.father_name')} value={person.father_name ?? '—'} />
      <Field label={t('detail.fields.mother_name')} value={person.mother_name ?? '—'} />
      <Field label={t('detail.fields.deceased')} value={person.deceased ? t('detail.fields.deceased_yes') : t('detail.fields.deceased_no')} />
      {person.death_date && (
        <Field label={t('detail.fields.death_date')} value={formatDate(person.death_date)} />
      )}
    </div>
  );
}

function Field({ label, value, hint, mono, fullWidth }: { label: string; value: string; hint?: boolean; mono?: boolean; fullWidth?: boolean }) {
  return (
    <div className={fullWidth ? 'col-span-2' : ''}>
      <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">{label}</p>
      <p className={cn('text-sm text-foreground', mono && 'font-mono', hint && 'text-muted-foreground italic')}>{value}</p>
    </div>
  );
}

function TabEmptyBlock({ icon: Icon, title, description }: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[30vh] text-center">
      <div className="p-4 rounded-full bg-muted mb-4">
        <Icon className="w-10 h-10 text-muted-foreground" />
      </div>
      <h2 className="text-lg font-medium text-foreground mb-1">{title}</h2>
      <p className="text-sm text-muted-foreground max-w-md">{description}</p>
    </div>
  );
}
