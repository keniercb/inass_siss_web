import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/Input';
import { cn } from '@/lib/utils';
import { useAuditSubjectTypes } from '../api/queries';

/** Máximo de sugerencias mostradas a la vez. */
const MAX_SUGGESTIONS = 8;

/**
 * Quita diacríticos y normaliza a minúsculas — «pensión» y «pension»
 * deben coincidir al filtrar el vocabulario.
 */
function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

/**
 * Filtro de tipo de sujeto como TEXTO LIBRE con autocompletado
 * (Task 93/D-9303, ajuste de usuario 2026-12-12).
 *
 * El valor del filtro es siempre lo que hay en el input (el FQCN exacto que
 * consume GET /audit-logs?subject_type=…), pero mientras se escribe, el
 * vocabulario de GET /audit-logs/subject-types sugiere los objetos auditados
 * con su etiqueta legible y volumen; elegir una sugerencia completa el FQCN.
 * El endpoint nunca rompe la captura: sin coincidencias el texto libre queda
 * como está.
 */
export function SubjectTypeAutocomplete({
  value,
  onChange,
  placeholder,
}: {
  /** Valor actual del filtro (texto libre; FQCN al elegir una sugerencia) */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const { t } = useTranslation('audit');
  const { data: subjectTypes } = useAuditSubjectTypes();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() => {
    const all = subjectTypes ?? [];
    const q = normalize(value.trim());
    if (!q) return all.slice(0, MAX_SUGGESTIONS);
    return all
      .filter(
        (s) =>
          normalize(s.label).includes(q) || normalize(s.value).includes(q),
      )
      .slice(0, MAX_SUGGESTIONS);
  }, [subjectTypes, value]);

  // Cerrar al hacer clic fuera (input + listbox).
  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open]);

  const choose = (fqcn: string) => {
    onChange(fqcn);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (open && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(
          (i) => (i - 1 + suggestions.length) % suggestions.length,
        );
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const suggestion = suggestions[activeIndex];
        if (suggestion) choose(suggestion.value);
        return;
      }
    }
    if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <Input
        type="text"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listId : undefined}
        aria-activedescendant={
          open && suggestions[activeIndex]
            ? `${listId}-opt-${activeIndex}`
            : undefined
        }
        aria-autocomplete="list"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onFocus={() => {
          setActiveIndex(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
      />
      {open && suggestions.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t('filters.subject_type')}
          className="absolute z-[10050] mt-1 w-full max-h-60 overflow-auto rounded-md border border-border bg-white shadow-lg"
        >
          {suggestions.map((s, i) => (
            <li
              key={s.value}
              id={`${listId}-opt-${i}`}
              role="option"
              aria-selected={i === activeIndex}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActiveIndex(i)}
              onClick={() => choose(s.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  choose(s.value);
                }
              }}
              className={cn(
                'flex cursor-pointer items-baseline justify-between gap-2 px-3 py-2 text-sm',
                i === activeIndex ? 'bg-muted' : '',
              )}
            >
              <span className="truncate">{s.label}</span>
              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                {s.total}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
