import { Fragment, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Download, ChevronDown, ChevronRight, ShieldCheck, X,
} from 'lucide-react';
import { usePermiso } from '@/hooks/use-permiso';
import { useAuditCausers, useAuditLogs, useAuditSubjectTypes } from '../api/queries';
import { useExportAuditLogs } from '../api/mutations';
import { AUDIT_EVENT_META, AUDIT_EVENTS } from '../event-meta';
import { formatDateTime } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { DatePickerField } from '@/components/ui/DatePickerField';
import { Pagination } from '@/components/crud/Pagination';
import type { components } from '@/types/api';

type AuditLogEntry = components['schemas']['AuditLogEntry'];

const PER_PAGE = 15;

/**
 * Dif de una entrada: union de claves de old y changes con el par
 * «valor previo → valor nuevo». old/changes son objetos libres del contrato
 * (spatie properties JSON).
 */
function DiffBlock({ entry, t }: { entry: AuditLogEntry; t: (k: string) => string }) {
  const old = (entry.old ?? null) as Record<string, unknown> | null;
  const changes = (entry.changes ?? null) as Record<string, unknown> | null;

  const keys = Array.from(new Set([...Object.keys(old ?? {}), ...Object.keys(changes ?? {})]));
  if (keys.length === 0) {
    return <p className="text-xs text-muted-foreground px-4 py-2">{t('detail.no_diff')}</p>;
  }

  const formatValue = (v: unknown): string => {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'string') return v;
    return JSON.stringify(v);
  };

  return (
    <div className="grid gap-4 px-4 py-3 md:grid-cols-2 text-xs">
      <div>
        <p className="font-medium text-muted-foreground mb-1">{t('detail.old')}</p>
        <dl className="rounded-md bg-muted/50 border border-border p-2 space-y-1">
          {keys.map((k) => (
            <div key={k} className="flex gap-2">
              <dt className="font-mono text-muted-foreground">{k}:</dt>
              <dd className="font-mono break-all">{old && k in old ? formatValue(old[k]) : '—'}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <p className="font-medium text-muted-foreground mb-1">{t('detail.changes')}</p>
        <dl className="rounded-md bg-muted/50 border border-border p-2 space-y-1">
          {keys.map((k) => (
            <div key={k} className="flex gap-2">
              <dt className="font-mono text-muted-foreground">{k}:</dt>
              <dd className="font-mono break-all">{changes && k in changes ? formatValue(changes[k]) : '—'}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

/**
 * Página de Auditoría (RF-AUD-003): bitácora append-only paginada y
 * filtrable — evento, autor, rango de fechas y sujeto — con exportación CSV
 * de los filtros vigentes (permiso audit.export).
 */
export function AuditLogsPage() {
  const { t } = useTranslation('audit');
  const { t: tc } = useTranslation('common');
  const can = usePermiso();
  const [searchParams] = useSearchParams();

  // Deep-link desde la ficha de persona: /auditoria?subject_type=…&subject_id=…
  const initialSubjectType = searchParams.get('subject_type') ?? '';
  const initialSubjectId = searchParams.get('subject_id') ?? '';

  const [page, setPage] = useState(1);
  const [event, setEvent] = useState('');
  const [causerInput, setCauserInput] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(Boolean(initialSubjectType || initialSubjectId));
  const [subjectType, setSubjectType] = useState(initialSubjectType);
  const [subjectIdInput, setSubjectIdInput] = useState(initialSubjectId);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // El contrato filtra causer_id/subject_id como enteros: solo viajan si el
  // input es numérico válido.
  const causerId = /^\d+$/.test(causerInput) ? Number(causerInput) : undefined;
  const subjectId = /^\d+$/.test(subjectIdInput) ? Number(subjectIdInput) : undefined;

  const params = useMemo(
    () => ({
      ...(event ? { event } : {}),
      ...(causerId !== undefined ? { causer_id: causerId } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(subjectType ? { subject_type: subjectType } : {}),
      ...(subjectId !== undefined ? { subject_id: subjectId } : {}),
    }),
    [event, causerId, from, to, subjectType, subjectId],
  );

  const { data, isLoading, isError } = useAuditLogs({ ...params, page, per_page: PER_PAGE });
  const exportMutation = useExportAuditLogs();
  // Task 93/D-9303: el vocabulario del filtro subject_type viene del backend
  // (DISTINCT de la bitácora con su volumen) — ya no se escribe el FQCN a mano.
  const { data: subjectTypes } = useAuditSubjectTypes();
  // Ajuste 2026-12-12: la columna «Autor» muestra el nombre del usuario
  // (GET /users; si el actor no puede listarlos, cae al ID contractual).
  const { data: causers } = useAuditCausers();
  const subjectLabel = (fqcn: string | null | undefined): string | null => {
    if (!fqcn) return null;
    return (
      subjectTypes?.find((s) => s.value === fqcn)?.label ??
      fqcn.split('\\').pop() ??
      fqcn
    );
  };
  const causerName = (id: number | null | undefined): string | null =>
    id == null ? null : (causers?.find((u) => u.id === id)?.name ?? null);
  const canExport = can('audit.export');

  const items = data?.data ?? [];
  const meta = data?.meta;

  const hasFilters = Boolean(event || causerInput || from || to || subjectType || subjectIdInput);

  const clearFilters = () => {
    setEvent('');
    setCauserInput('');
    setFrom('');
    setTo('');
    setSubjectType('');
    setSubjectIdInput('');
    setPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
            <ShieldCheck className="w-6 h-6" />
            {t('page.title')}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{t('page.description')}</p>
        </div>
        {canExport && (
          <Button
            variant="outline"
            onClick={() => exportMutation.mutate(params)}
            disabled={exportMutation.isPending}
          >
            <Download className="w-4 h-4" />
            {exportMutation.isPending ? `${tc('status.loading')}…` : t('export.button')}
          </Button>
        )}
      </div>

      {/* Filtros */}
      <div className="bg-card rounded-lg border border-border p-4 mb-4 space-y-3">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="w-48">
            <SearchSelect
              value={event}
              onChange={(v) => { setEvent(String(v ?? '')); setPage(1); }}
              options={[
                { value: '', label: t('filters.event_all') },
                ...AUDIT_EVENTS.map((e) => ({ value: e, label: t(`events.${e}`) })),
              ]}
              placeholder={t('filters.event_all')}
            />
          </div>
          <div className="w-44">
            <Input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder={t('filters.causer_placeholder')}
              value={causerInput}
              onChange={(e) => { setCauserInput(e.target.value); setPage(1); }}
            />
          </div>
          <div className="w-40">
            <DatePickerField value={from} onChange={(v) => { setFrom(v); setPage(1); }} placeholder={t('filters.from')} />
          </div>
          <div className="w-40">
            <DatePickerField value={to} onChange={(v) => { setTo(v); setPage(1); }} placeholder={t('filters.to')} />
          </div>
          <Button type="button" variant="ghost" onClick={() => setAdvancedOpen((v) => !v)}>
            {t('filters.advanced')}
            {advancedOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </Button>
          {hasFilters && (
            <Button type="button" variant="ghost" onClick={clearFilters}>
              <X className="w-4 h-4" />
              {t('filters.clear')}
            </Button>
          )}
        </div>
        {advancedOpen && (
          <div className="flex flex-wrap gap-3 items-center pt-1 border-t border-border">
            <div className="w-72">
              <SearchSelect
                value={subjectType}
                onChange={(v) => { setSubjectType(String(v ?? '')); setPage(1); }}
                options={[
                  { value: '', label: t('filters.subject_type_all') },
                  ...(subjectTypes ?? []).map((s) => ({
                    value: s.value,
                    label: s.label,
                    secondary: String(s.total),
                  })),
                ]}
                placeholder={t('filters.subject_type')}
                initialDisplayValue={initialSubjectType || undefined}
              />
            </div>
            <div className="w-40">
              <Input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={t('filters.subject_id')}
                value={subjectIdInput}
                onChange={(e) => { setSubjectIdInput(e.target.value); setPage(1); }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Tabla */}
      <div className="bg-card rounded-lg border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted text-muted-foreground text-xs uppercase tracking-wider">
              <th className="w-10 px-2 py-3" aria-label="detalle" />
              <th className="text-left px-4 py-3 font-medium">{t('list.columns.date')}</th>
              <th className="text-left px-4 py-3 font-medium">{t('list.columns.event')}</th>
              <th className="text-left px-4 py-3 font-medium">{t('list.columns.subject_type')}</th>
              <th className="text-left px-4 py-3 font-medium">{t('list.columns.description')}</th>
              <th className="text-left px-4 py-3 font-medium">{t('list.columns.causer')}</th>
              <th className="text-left px-4 py-3 font-medium">{t('list.columns.request_id')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                  {tc('status.loading')}…
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-destructive">
                  {tc('errors.server')}
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                  <p className="font-medium">{t('list.empty')}</p>
                  <p className="text-xs mt-1">{t('list.empty_description')}</p>
                </td>
              </tr>
            ) : (
              items.map((e) => {
                const eventMeta = AUDIT_EVENT_META[e.event ?? 'updated'] ?? { badgeClass: '' };
                const hasDiff = Boolean(e.old || e.changes);
                const expanded = expandedId === e.id;
                return (
                  <Fragment key={e.id}>
                    <tr className="hover:bg-muted/50 transition-colors align-top">
                      <td className="px-2 py-3 text-center">
                        {hasDiff && (
                          <button
                            type="button"
                            onClick={() => setExpandedId(expanded ? null : (e.id ?? null))}
                            className="p-1 rounded hover:bg-muted text-muted-foreground"
                            title={expanded ? t('detail.hide') : t('detail.show')}
                            aria-expanded={expanded}
                          >
                            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {e.created_at ? formatDateTime(e.created_at) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`badge ${eventMeta.badgeClass}`}>
                          {t(`events.${e.event ?? 'updated'}`)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {subjectLabel(e.subject_type) ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{e.description ?? '—'}</td>
                      <td
                        className="px-4 py-3"
                        title={e.causer_id != null ? `ID ${e.causer_id}` : undefined}
                      >
                        {causerName(e.causer_id) ?? (e.causer_id != null ? `ID ${e.causer_id}` : '—')}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                        {e.request_id ? e.request_id.slice(0, 8) : '—'}
                        {e.session_id != null && (
                          <span className="ml-1">· ses #{e.session_id}</span>
                        )}
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="bg-muted/30">
                        <td colSpan={7} className="px-4 py-2">
                          <DiffBlock entry={e} t={t} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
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
    </div>
  );
}
