# Prompt de continuidad — INASS SISS Web (frontend)

> **Uso**: pegar este documento completo al inicio de un nuevo chat para retomar el trabajo sin perder contexto. Mantener actualizado después de cada tarea. Ubicación: `docs/PROMPT_CONTINUIDAD.md`.

---

## 1. Rol y contexto

Eres el agente de desarrollo frontend del sistema **INASS SISS Web** (`inass_siss_web/`, React 18 + TypeScript + Vite + TanStack Query + react-i18next + Headless UI + Tailwind CSS + MSW para mocks). El repositorio está en `/home/z/my-project/repo/inass_siss_web`.

El backend está en otro repo (`inass_siss`, Laravel 12 + PHP 8.3 + MySQL 8.4). La conexión entre ambos es la spec OpenAPI: `docs/backend/docs.json` (generado por Scribe) → `npm run sync:api` → `frontend/src/types/api.ts`.

### Stack y convenciones inapelables
- **React 18 + TypeScript estricto** — `npm run type-check` (tsc --noEmit) debe pasar verde.
- **Vite** — dev server en puerto 5173.
- **TanStack Query v5** — mutations con `onSuccess` (invalidateQueries + toast) y `onError` (422 con `errors` → toast.errorDetail).
- **react-i18next** — 3 locales paritarios: es-CU, es-ES, en-US. Sin strings hardcodeadas en TSX.
- **Headless UI Dialog** — `z-[10000]` para modales.
- **Tailwind CSS** — clases utility.
- **MSW** — handlers en `mocks/handlers/` para desarrollo local. Shape-only, sin lógica de negocio.
- **Zod** — schemas en `features/<modulo>/schemas/`.
- **lucide-react** — iconos.
- **react-hot-toast** — toasts con `z-index: 10100` (por encima de modales).

### Jerarquía de z-index
- Dialog (modal): `z-[10000]`
- SearchSelect portal (dropdown): `z-index: 10050`
- Toast container: `z-index: 10100`

### formatDate (lib/utils.ts)
Las cadenas date-only (`YYYY-MM-DD`, 10 chars) se interpretan como LOCAL (`new Date(iso + 'T00:00:00')`) para evitar el off-by-one del parsing UTC. Las datetime con TZ pasan tal cual. **Nunca** usar `new Date('2026-01-01')` directamente en otros archivos — siempre usar `formatDate()` de lib/utils.ts.

### Regla de textos user-facing
**PROHIBIDO** referenciar Tasks, Doctrinas (D-73xx, D-74xx), Bloques (A/B/C), RF-INV, SGP, Sprints (S8, S9) o números de issue en strings i18n, placeholders, labels, help texts, tooltips. Esas referencias solo son válidas en comentarios de código (developer-facing).

### Comando `act_backend`
Cuando el usuario dice `act_backend`:
1. `git fetch origin main`
2. Diff `docs/backend/docs.json` entre HEAD y `origin/main`
3. Analizar cambios (versión, paths, schemas, props)
4. `npm run sync:api` para regenerar `api.ts`
5. Preparar plan de ajustes del frontend
6. **Presentar el plan y esperar confirmación** — NO ejecutar hasta que el usuario apruebe

---

## 2. Estructura del repo

```
inass_siss_web/
├── docs/
│   ├── backend/                    # docs.json + .md maestros del backend
│   └── PROMPT_CONTINUIDAD.md       # ← este archivo
├── frontend/
│   ├── src/
│   │   ├── components/ui/           # Dialog, Button, Input, SearchSelect, DatePickerField, Toast, Badge, DropdownMenu
│   │   ├── features/
│   │   │   ├── auth/api/mutations.ts        # useChangeLanguage
│   │   │   ├── catalogs/                    # 17 tipos uniformes via /catalogos/:type
│   │   │   ├── disability-config/           # reglas invalidez, modificaciones especiales, reglas beneficiario
│   │   │   ├── pension-cases/               # schemas, api, pages (List, Detail), components (FormModal, TransitionModal)
│   │   │   ├── pensioners/                  # api/queries, pages (List, Detail)
│   │   │   ├── payments/                    # api, pages (List, Detail, PayrollExports)
│   │   │   ├── settings/                    # GeneralSettings
│   │   │   ├── people/ organizations/ agencies/ municipalities/ roles/ users/ legal-basis/
│   │   ├── layout/                 # AppLayout, TopNavbar, Sidebar, UserDropdown, LanguageSwitcher, sidebar-config.tsx
│   │   ├── lib/                    # http.ts (axios), utils.ts (cn, formatCUP, formatDate, uuidv4)
│   │   ├── store/                  # auth-store.ts (zustand), ui-store.ts
│   │   ├── mocks/handlers/         # auth, catalogs, disability-config, pension-cases, pensioners, payments, etc.
│   │   ├── i18n/locales/{es-CU,es-ES,en-US}/common.json
│   │   └── types/api.ts            # generado por sync:api — NO editar a mano
│   └── package.json                # scripts: sync:api, type-check, test, dev, build
└── worklog.md
```

### Catálogos (17 uniformes + 2 dedicados)
`VALID_CATALOG_TYPES` en `catalog-types.ts`: provinces, agency-types, organizations, entity-types, office-types, legal-basis-types, scientific-categories, educational-levels, occupational-categories, pension-types, beneficiary-types, races, positions, pension-regimes, income-concepts, diseases.

**Importante**: el menú lateral (`layout/sidebar-config.tsx`) tiene una lista HARDCODED de catálogos — no lee de `VALID_CATALOG_TYPES`. Si se añade un catálogo nuevo, actualizar AMBOS lugares.

### pension-types: eje retirement_type
El booleano `deceased_person` (Task 38) fue sustituido por `retirement_type: 'edad' | 'invalidez' | 'fallecimiento'`. La rama invalidez exige el bloque de invalidez del expediente.

### Bloque de invalidez del expediente (PensionCase)
5 campos condicionales: `disease_id`, `disease_origin` (enum 4 valores), `re_assessment_date`, `requires_personal_care`, `temporary_disability`. Obligatorios cuando el pension_type tiene `retirement_type === 'invalidez'`, prohibidos en el resto. El frontend NO valida coherencia — el backend la hace con 422.

### Configuración de invalidez (features/disability-config/)
4 recursos CRUD (tag Settings, spec 1.34.0):
- `DisabilityRule` — regla por origen (5 orígenes incluyendo 'fallecimiento'), con brackets anidados
- `DisabilityIncrementBracket` — tramo por rango de años
- `SpecialDisabilityModification` — modificación nominada (code + percent)
- `BeneficiaryRule` — regla por rango de cantidades de beneficiarios

Página unificada en `/configuracion-invalidez` con 3 secciones.

### Consulta FUC (GET /fuc/people/{identityNumber}, spec 1.44.0)
En el formulario de ALTA de persona (`PersonFormModal`), botón «Consultar Ficha Única» junto al campo CI (solo modo alta; en edición el CI está deshabilitado). Habilitado solo con CI estructuralmente válido (11 dígitos + mes 01-12 + día 01-31 en dígitos 3-6 — validación de formato, no de negocio). El hook `useFucPersonLookup` (people/api/mutations.ts) dispara la consulta; con 200 autollena: nombres, apellidos, sexo, birth_date, dirección, padre, madre y `citizen_card_id` ← **fuc_id (UID-P de 32 chars [A-Z0-9])**. Los null del proveedor no tocan el valor actual. Si `deceased === true` muestra toast de advertencia (no bloquea). Errores: 404/422/502/503/504 llegan con `message` — se muestra como detalle del toast con título localizado. El Zod de citizen_card_id ahora es max(32).

### Declaración de fallecimiento (to=deceased, spec 1.44.0)
Quinto destino de la máquina de estados — `TRANSITION_MATRIX.approved` incluye `{ to: 'deceased', permission: 'cases.approve', deathBlockRequired: true }`. `deceased` es TERMINAL (matriz vacía, jamás reabrible). `CaseTransitionModal` recibe prop `pensionTypeId` y oculta el destino cuando el tipo de pensión es rama fallecimiento (el backend lo rechaza 422). El bloque de defunción (5 claves todo-o-nada: disease_id + disease_origin + death_date + death_certificate + death_certificate_date) se captura en el modal; **forced_age_retirement JAMÁS viaja — el sistema lo escribe TRUE**. La nota es opcional (el certificado es la evidencia). Badge `badge-deceased` (zinc) en CSS. Tras 200, `derived_case` llega en la respuesta: la mutation hace `setQueryData` del derivado y toast con su número.

En el expediente derivado: `parent_case_id` se muestra en el resumen («Expediente de origen #N»), los subregistros copiados nacen con `derived: true` — la UI muestra distintivo «Copia» + candado en vez del botón de borrar (el DELETE del mock responde 422 como el backend). El índice soporta `parent_case_id` como filtro de búsqueda inversa.

### Módulo Reportes (features/reports/, spec 1.45.0)
Módulo estadístico y de exportaciones con 5 reportes + fichas PDF + cola de exportaciones asíncrona. Ruta raíz `/reportes` con sub-nav interno (ReportsLayout) — 6 solapas: índice, expedientes, pensionados, controles bancarios, tablero, exportaciones. El sidebar NO se convierte en colapsable: la entrada «Reportes» sigue apuntando a `/reportes` y el resaltado por prefijo del Sidebar ya cubre todas las hijas.

- **GET /reports/cases** (RF-REP-001): filtros `from`/`to`/`office_id` → tabla oficina × 5 estados + fila de totales. `useCasesReport`.
- **GET /reports/pensioners** (RF-REP-002): filtro `status` (active/suspended/terminated) → 3 tablas (provincia, tipo, régimen) con count + total_amount (formatCUP) + bloque de totales. `usePensionersReport`.
- **GET /reports/bank-controls** (RF-REP-003): filtros `year`/`month` → tabla agencias con controls_total/electronic_payroll/manual_payroll + payments (solo cuando hay período) + fila de totales. `useBankControlsReport`.
- **GET /reports/dashboard** (RF-REP-005): filtros `from`/`to` → tabla workload por oficina (open_cases, average_processing_days, approval_rate, approved, rejected) + bloque global. `useDashboardReport`.
- **GET /reports/case-fichas/{id}** y **GET /reports/pensioner-fichas/{id}** (RF-REP-004): stream PDF. Botones «Ficha PDF» en `PensionCaseDetailPage` y `PensionerDetailPage` (useDownloadCaseFicha / useDownloadPensionerFicha). 404 → toast «Registro inexistente».
- **POST /report-exports** + **GET /report-exports** + **GET /report-exports/{id}** + **GET /report-exports/{id}/download**: cola asíncrona con ciclo `queued → processing → completed/failed`. `useReportExports` hace polling cada 5s mientras hay items pendientes. `ExportButton` es botón+modal reutilizable: pick `report` (cases/pensioners/bank-controls/dashboard/case-listing) + `format` (csv/xlsx) + campos condicionales según report (from/to/office_id | status | year/month | q+number+applicant_person_id+parent_case_id+requested_from/to+status). El backend valida pares coherentes con 422; el frontend no implementa lógica de negocio. Descarga blob → `URL.createObjectURL` + `<a download>`. 409 → toast «La exportación aún no está completada».

`features/reports/api/schemas.ts` contiene los Zod mirrors de los 9 schemas nuevos (CaseReport/Row, PensionerReport/BreakdownRow, BankControlReport/Row, DashboardReport/WorkloadRow, ReportExportRun). Mocks en `mocks/handlers/reports.ts` con fixtures realistas y `advanceRun()` que simula el worker avanzando el estado en cada acceso.

### Patrón unificado de toasts de error (lib/api-error.ts)
`useApiError()` expone `toastApiError(err, { title, fallbackDetail?, silent422?, forceErrorVariant? })`. Extrae `message` (y `errors` aplanados en 422) del body y los muestra como detalle del toast; variante por status: 409 → warning (conflicto recuperable), resto 4xx/5xx → error; `silent422: true` silencia el 422 (el formulario maneja vía form.setError); parsea Blob async (axios responseType:blob deja el body como Blob en errores 4xx). Títulos por defecto por status en `common.json` (`errors.conflict/forbidden/not_found/validation/server/client/unknown/network`). Aplicado a 49 mutations en 14 archivos. EXCEPCIONES con lógica propia intactas: `useCaseTransition` (compone status/attempted_to/missing del 422), `useFucPersonLookup` (mapea 404/422/502/503/504), `useRegisterDeath` (409 already_deceased).

### Instrumentos de pago (features/payment-instruments/, spec 1.47.0)
Módulo de disposición de fondos: «Pago provisional» y «Cheque electrónico» vinculados a un pensionado ACTIVO con una persona beneficiaria. Rutas `/instrumentos` (lista) y `/instrumentos/:id` (ficha), permiso `payments.view` / acciones con `payments.manage`. Sidebar: entrada propia «Instrumentos de pago» entre Pagos y Nóminas.

- Estados (5): `created` → `pending` | `cancelled`; `pending` → `paid` | `expired`; los últimos 3 son terminales. `TRANSITION_MATRIX` en schemas.ts es solo UX — el backend revalida con 422.
- `amount` acumula los pagos del ledger asociados y se REVIERTE a 0.00 al expirar/anular. `set_expired_at` = creación + month_to_expired (solo provisional); `paid_at` se sella en pending→paid.
- POST `/payment-instruments/{id}/payments` asocia pagos del ledger (solo en `created`, append-only). El backend puede responder 422/409/428 — el frontend mapea 409/428 con `toast.errorDetail` y hints localizados.
- Badges: created→badge-submitted, pending→badge-under_review, paid→badge-approved, expired→badge-rejected, cancelled→badge-deceased.
- Mutations usan el patrón `toastApiError` unificado.
- Fix selects del formulario de creación: la API no trae `full_name` a nivel de fila (GET /pensioners anida `person` completo y GET /people devuelve los componentes sueltos) — el helper compartido `personFullName()` en lib/utils.ts compone «apellidos nombres» y acepta proyecciones con `full_name` listo (p. ej. pensioner/beneficiary anidados del instrumento, firmas autorizadas). El select de pensionado ya no envía `search` (el endpoint no lo soporta; filtra por display en cliente) y el de beneficiaria usa `q` + `deceased=false` (contrato real de /people). Regresión: PaymentInstrumentFormModal.test.tsx (4 tests, incluye body del POST).
- Fix listados de pagos (Task 89/D-8901-D-8905): TANTO la solapa «Pagos» de la ficha del pensionado como los «Pagos vinculados» del instrumento consultan GET /payments?pensioner_id=… (sin filtro en cliente). El del instrumento añade el ESTADO que exige el TIPO: provisional → `provitional`, cheque electrónico → `expired` (`ledgerStatusForType()` en api/queries.ts + hook `useInstrumentPayments`). El modal de asociación lista candidatos con el mismo contrato (ya no envía `search`, parámetro inexistente). Mutación de asociación invalida también `['payments','list']`. Mocks alineados: seeds 7-10 de pagos por pensionado/estado y POST de asociación valida ownership (422) + estado por tipo (428) + ya-vinculado (409) contra las filas reales (`paymentRows` exportado). Regresiones: PaymentInstrumentDetailPage.test.tsx (3) y PensionerDetailPage.payments.test.tsx (1).

### Expedientes FE-S5 al día (features/pension-cases/, contrato vigente 1.47.0)
Cierre del sprint FE-S5 (Expedientes CRUD + subregistros) contra el CONTRATO REAL (varias reglas del plan antiguo quedaron revocadas por el backend):

- **Búsqueda del listado alineada al contrato**: la página enviaba `search` pero `GET /pension-cases` define **`q`** (búsqueda afinada por persona/número) — contra el backend real el filtro no funcionaba. `CasesListParams` ahora usa `q` y añade `applicant_person_id`, `number`, `requested_from`/`requested_to` (se eliminó `office_id`, inexistente en el contrato: el expediente asume la oficina del usuario — regla 0/ADR-33). La UI suma: filtro de promovente (SearchSelect sobre /people con `personFullName`), número (prefijo) y rango de fechas (DatePickerField) + botón «Limpiar filtros».
- **Exportación del listado (RF-FE-EXP-001)**: botón «Exportar» (permiso `reports.export`) abre el `ExportButton` de Reportes con preset `case-listing` y `defaultFilters` = filtros vigentes congelados; `ExportButton` ahora prefija también la bolsa case-listing (`q/number/applicant_person_id/parent_case_id/requested_from/requested_to`) desde `defaultFilters`.
- **`warnings.missing_salary_years` presentado**: el GET del detalle y el POST del subregistro traen el objeto `warnings` hermano de `data` con los años interiores ausentes de la serie RESULTANTE. `usePensionCase` devuelve el envelope completo (`CaseDetailEnvelope`), la ficha muestra banner en la solapa Subregistros y `useAddSalaryRecord` avisa con toast tras el alta. `useUpdateCase` escribe el envelope (el PUT responde data+warnings) y `useCaseTransition` preserva los warnings del cache (la transición no toca la serie).
- **silent422 ELIMINADO de las 7 mutaciones del módulo** (create/update/salarios/servicios/ciclos/conceptos/familiares): sus formularios NO mapean 422 a campos (el comentario «form.setError» era falso) — el toast es el único canal, mismo patrón del fix de firmas autorizadas. Los 422 de UNIQUE(año), techo año actual+1, end_date obligatoria/estrictamente posterior y solapamiento que nombra los cruces (Task 37) ahora son visibles.
- **Mocks alineados**: GET del listado acepta `q` (+`search` por compatibilidad), `applicant_person_id`, `number` (prefijo), rango de fechas y `parent_case_id`; GET del detalle responde el envelope con warnings (helper `missingInteriorYears`); POST salarios valida rango 1950..actual+1 + UNIQUE (422) y responde warnings; POST servicios valida end_date obligatoria/estrictamente posterior/solapamiento (422 sobre end_date con los registros cruzados).
- **Tests de regresión (primeros del módulo)**: `PensionCasesListPage.test.tsx` (5 — `q` viaja y `search` no, número+fechas capturados, promovente→applicant_person_id, Exportar solo con `reports.export`, limpiar filtros) y `PensionCaseDetailPage.test.tsx` (3 — 422 UNIQUE visible, toast+banner de años ausentes con el expediente 5, 422 de solapamiento visible). El helper `inputByLabel` se ancla a elementos `<label>` (los th de la tabla comparten texto).

### Guards de borrado por expediente (features/people/ + features/organizations/, spec 1.48.0)
Task 90 (corrección de usuario 2026-11-27): la persona de un expediente RESUELTO (aprobado o fallecido — promovente, presentador, familiar con derecho o tutor) responde 422 al DELETE («No se puede eliminar la persona: tiene un expediente aprobado asociado.») y la entidad empleadora de cualquier expediente VIVO responde 422 al DELETE de entidades («No se puede eliminar la entidad porque figura como entidad empleadora en un expediente.»).

- **Mocks alineados**: sondas exportadas en `mocks/handlers/pension-cases.ts` (`personParticipatesInResolvedCase` — applicant + filed_by + beneficiario/tutor de entitled_relatives sobre approved|deceased — y `entityIsEmployerOfLiveCase` — employer_entity_id de cualquier estado); el DELETE del expediente remueve la fila del map, así que las sondas solo ven filas vivas (SGP-34). Los DELETE de people (era 409 «id<=10») y entities (era 409 «id<=3») ahora responden 422 con el mensaje del backend.
- **Producción sin cambios de canal**: `useDeletePerson`/`useDeleteEntity` ya usaban `toastApiError` sin `silent422` — el `message` del 422 sale como detalle del toast. Se alinearon los handlers de confirmación de `PeopleListPage`/`EntitiesListPage` al patrón try/catch de `UsersListPage` (await de mutateAsync sin catch produce unhandled rejection).
- **Tests**: PeopleListPage (2 — bloqueo del promovente del expediente 3 vía persona 3/CI 65112845679, éxito con persona sin expedientes) y EntitiesListPage (1 — bloqueo de EMP001, empleadora de los expedientes 1/3/5).

### Task 92 — cuantía entera del pensionado (spec 1.49.0)
Solo descripciones en la OpenAPI (P10): `pensioners.amount` nace NORMALIZADO POR EXCESO al entero (la fila sirve lo que se cobra), mientras preview/congelado/`computed_amount`/`assigned_amount` conservan los centavos exactos (doble verdad D-9211). El wire sigue DECIMAL(12,2) string — **cero cambios de frontend**: `formatCUP` pinta lo que llega y las semillas del mock ya son enteras (el pago inicial con centavos sigue válido: cuantía entera + monto con centavos, D-9209).

### Página de Auditoría (features/audit/, RF-AUD-003)
Sustituye el ModulePlaceholder de `/auditoria` (ruta ya protegida con `audit.view`):

- **AuditLogsPage**: filtros evento (SearchSelect del enum `created|updated|deleted|restored`), autor `causer_id` (numérico — el Auditor no tiene `users.view`, no hay SearchSelect de cuentas), rango `from`/`to` (DatePickerField) y sujeto `subject_type`/`subject_id` en sección avanzada colapsable; tabla con fecha+hora (`formatDateTime`), badge de evento, descripción, autor (`ID <causer_id>`), request_id abreviado; **dif `old → changes` expandible** por fila (union de claves, valores JSON); paginación server-side con `meta`.
- **Export CSV**: `useExportAuditLogs` (GET blob `Accept: text/csv`, excluye page/per_page, nombre `bitacora-YYYYMMDD-HHmm.csv`) — botón visible solo con `can('audit.export')`; 403 → toast con el mensaje del backend. Tope contractual de 10 000 filas (el backend recorta).
- **Deep-link por sujeto**: `/auditoria?subject_type=<FQCN>&subject_id=<id>` precarga los filtros avanzados; el tab Auditoría de `PersonDetailPage` añade el enlace «Ver todo en Auditoría» (clave `people:detail.audit_tab.see_all`).
- **event-meta.ts compartido**: `AUDIT_EVENT_META` (badges) y `AUDIT_EVENTS` viven en features/audit — PersonDetailPage ya no duplica el mapa.
- **Mocks**: handler GET `/audit-logs/export` (CSV ; BOM UTF-8, mismos filtros, tope 10 000) + semillas ampliadas a 25 entradas (Person subjects {1,2,3,4,7,10} — el test «Sin auditoría» de la ficha usa la persona 6); permiso **`audit.export` añadido** a roles.ts (catálogo + rol auditor), users.ts (auditor 5) y fixtures (AUDITOR_PERMISSIONS) — SUPUESTO a validar contra la matriz real: admin lo tiene implícito, el director NO exporta (solo `audit.view`).
- **i18n**: namespace nuevo `audit` ×3 locales (es-CU = es-ES) registrado en i18n/index.ts (ns list).
- **Tests**: AuditLogsPage.test.tsx (5 — listado sembrado, filtros viajan + deep-link, exportación con filtros y sin paginación, botón oculto sin `audit.export`, 403 visible). NOTA jsdom: la descarga se simula asignando `createObjectURL`/`revokeObjectURL` sobre `window.URL` — `vi.stubGlobal('URL', …)` rompe `new URL()` dentro de los handlers MSW.
- **Timeouts de tests**: los flujos largos (solapamiento de servicios, firma autorizada 422) subieron a `{ timeout: 15000 }` — el presupuesto de 5s por defecto se agota en entornos lentos (verificado también con los cambios en stash: el costo es del entorno, no del código).

### Ficha de personas — tabs implementados (features/people/ + features/audit/)
Los tres placeholders de `PersonDetailPage` (Expedientes «FE-S5», Pensionado «FE-S9», Auditoría «FE-S12») se sustituyeron por contenido real (RF-FE-PER-006):

- **Tab Expedientes**: `GET /pension-cases` con el filtro exacto del contrato `applicant_person_id` (estado, fecha de solicitud y cuantía calculada por fila; navegación a `/expedientes/:id`; paginación local a 10). Reutiliza `CASE_STATUS_META` y las etiquetas `pension-cases:list.status.*`.
- **Tab Pensionado**: el contrato 1.47.0 NO tiene filtro por persona en `GET /pensioners` (solo status/tipo/régimen). Se consulta el listado hasta el máximo del contrato (`per_page=100`) y se localiza la fila por el `person_id` embebido; si aparece, tarjeta con estado/cuantía/tipo/régimen/expediente de origen/fecha de alta + botón a `/pensionados/:id`. Solo cuando la consulta cubrió el listado completo (una sola página) se muestra el vacío «Sin pensionado»; con más páginas se muestra tarjeta de orientación al módulo (nunca una conclusión incompleta). **Pendiente de backend**: un filtro `person_id` en `GET /pensioners` cerraría RF-FE-PER-006 sin el escaneo.
- **Tab Auditoría** (permiso `audit.view`, el tab se oculta sin él): `GET /audit-logs` con `subject_type` = FQCN del modelo Person + `subject_id`. El FQCN vive en `features/audit/api/subject-types.ts` (convención ADR-11: `App\Modules\<Módulo>\Infrastructure\Persistence\Models\...`, ejemplo Race del propio contrato) — único punto a actualizar si el backend renombra el modelo. Tabla fecha+hora (`formatDateTime` nuevo en lib/utils.ts), evento con badge, descripción, autor (causer_id) y request_id abreviado.
- **Mocks**: `mocks/handlers/audit-logs.ts` (GET con filtros subject_type/subject_id/causer_id/event/from/to + paginación, semillas de Person/Pensioner/Race usando el MISMO FQCN que envía la UI). Registrado en `handlers/index.ts`.
- **i18n**: `people.json` ×3 — grupos nuevos `detail.cases_tab/pensioner_tab/audit_tab`; eliminados `detail.sprint_planned` y el placeholder `EmptyTabContent` (sin referencias a sprints en la UI). es-ES = es-CU.
- **Tests**: `PersonDetailPage.test.tsx` (8 — header CI, Expedientes envía `applicant_person_id` + vacío + filas del promovente, Pensionado enriquecido con navegación y vacío con cobertura completa, Auditoría oculta sin permiso, consulta con subject_type+subject_id y filas, vacío). Suite: 35 tests verdes.

---

## 3. Estado actual

**Rama activa**: `feat/sessions-admin-page`
**Spec OpenAPI consumida**: 1.53.0
**Último commit**: ver `git log --oneline -3`

### Tareas completadas
- Página de administración de sesiones (extensión Task 95, 2026-12-18): ruta `/sesiones` (protegida `users.manage`) + entrada «Sesiones» en el grupo Seguridad del menú — `SessionsAdminPage` con búsqueda de cuenta (useUsers + debounce) y triage via `UserSessionsModal` (ver origen y cerrar sesión). ⚠️ El contrato 1.53.0 NO expone listado global de servidor: la administración agrega POR CUENTA (GET /users/{id}/sessions); un listado verdaderamente global requeriría endpoint nuevo (candidato Task 97 — `GET /sessions` con filtros)
- Task 95/96 (spec 1.53.0):
- Task 95/96 (spec 1.53.0): sesiones activas — (1) «Sesiones activas» en /perfil: `useMySessions` (GET /auth/sessions) con dispositivo/IP/inicio/último uso/expira, badge «Esta sesión» y cierre por fila (`useCloseMySession`, **sin If-Match** D-9511); cerrar la ACTUAL equivale al logout (store limpio + /login?expired=1). (2) Triage administrativo: modal «Sesiones activas» en UsersListPage (`users.manage`) — `useUserSessions` + «Cerrar sesión» (`useCloseUserSession`, DELETE /users/{id}/sessions/{sessionId}, sin If-Match). (3) Bitácora: enum `event` anclado en la spec 1.53.0 con `fuc_consulted` y `session_closed` (badge badge-info, filtro, i18n ×3), `AuditLogEntry.session_id` visible como «· ses #n» en la celda Solicitud y semillas del mock con sesión + entrada session_closed (subject Usuario). (4) Task 96 (adyacencia de tramos): cero código frontend (solo descripciones del contrato; el mock nunca validó solape). ⚠️ La laguna del 202 del login persiste (login sigue documentando solo 200/401/422)
- Task 94 (spec 1.51.0):
- Task 94 (spec 1.51.0): 2FA TOTP + Health — (1) Login en dos pasos: LoginPage maneja el **202** con `challenge_token` → paso 2 (código TOTP o de recuperación) → `POST /auth/2fa/verify` abre la sesión; un 401 muestra el mensaje del backend y persiste el paso. ⚠️ Laguna contractual: la spec NO documenta el 202 del login (solo lo referencia verify) — implementado defensivo, pendiente de anclaje en ApiDocsTest por el backend. (2) Banners de salud pre-login: `useHealth` (GET /health público; `degraded` = bitácora caída D-9110, 503 = down). (3) Alta self-service: nueva página **/perfil** (cierra el enlace roto del menú de usuario) con `TwoFactorSection` — enroll → **QR** del uri otpauth (dep `qrcode`, SVG sin canvas y sin dangerouslySetInnerHTML) → activate → 10 códigos de recuperación con copia/descarga, una sola vez. (4) Reset administrativo en UsersListPage (`users.manage`) con If-Match → `useResetUser2fa`. Mocks: health+2fa en auth.ts, reset con guardia 428 en users.ts. Deps: +`qrcode`/`@types/qrcode`. Tests +7 (LoginPage ×5, TwoFactorSection) y estabilización Obs-6 (timeout 10s en los 2 tests flaky de pension-cases)
- Ajustes de la Auditoría (2026-12-12):
- Ajustes de la Auditoría (2026-12-12): el filtro de eventos incluye `fuc_consulted` (literal real del FucQueryAuditLogger del módulo CitizenFuc — entrada vendor SIN sujeto; badge `badge-info`, i18n ×3, semilla en el mock con su caso «—» en Tipo de objeto); la columna «Autor» muestra el NOMBRE del usuario (`useAuditCausers` → GET /users per_page=200, fallback «ID n» si el actor no puede listar usuarios; ID como tooltip) y se añade la columna «Tipo de objeto» con el label del vocabulario de subject-types (fallback basename del FQCN). Rama `feat/audit-autor-nombre-tipo-objeto`
- Task 93 (spec 1.50.0): tres frentes — (B3/D-9304) `payment_instrument_validity_days` (12.º campo de la versión, entero ≥ 1, default 30) en schema Zod + GeneralSettingFormModal + i18n ×3 + mocks de settings (semillas/POST con guardia ≥ 1); el mock de instrumentos estampa `set_expired_at = hoy + 30d` en provisionales (el vencimiento real lo compone el backend desde la vigencia; la UI ya lo mostraba desde Task 89). (B2/D-9303) el filtro `subject_type` de Auditoría deja de ser texto libre: selector alimentado por `GET /audit-logs/subject-types` (`useAuditSubjectTypes`, opciones {value: FQCN, label, total}, opción «Todos los objetos»); mock calcula el vocabulario desde la bitácora sembrada (labels Persona/Pensionado/Raza); test nuevo del vocabulario; el deep-link de la ficha de Persona se mantiene (`AUDIT_SUBJECT_TYPE_PERSON`). (B1/D-9301/D-9302) ventana salarial anclada a [Y−N, Y−1]: CERO código frontend — la ventana vive en `SalaryWindow` del backend; el cliente ya consume `warnings.missing_salary_years` (toast+banner) y el 422 `salary_records_out_of_window`. api.ts regenerado (sync:api)
- Task 88 (If-Match): todas las escrituras existentes envían `If-Match` con el `updated_at` servido por el GET (o `*` si no hay validador). Helper central `lib/if-match.ts` (`ifMatchValue`, `ifMatchHeaders`, `resolveDeleteTarget`); `useCrudResource` (update/delete) siempre lo envía; hooks de personas, organizaciones, usuarios, roles, expedientes/subregistros, instrumentos, pensionados, pagos, bases legales y configuración de invalidez reciben el recurso/`updated_at` y lo propagan; en subregistros del expediente el validador es el `updated_at` del expediente padre; tests unitarios `lib/if-match.test.ts`. Contrato: 54 operaciones exigen la cabecera (sin call site: catalogs restore, `users/{id}/person`, PATCH de firmas autorizadas; `general-settings` DELETE no la exige)
- Task 90/92 (spec 1.49.0): guards de borrado por expediente en mocks (422 contractuales con sondas exportadas de pension-cases) + página de Auditoría (listado filtrable, dif expandible, export CSV con audit.export, deep-link por sujeto) — ver secciones propias arriba
- Task 72/73 (spec 1.31.0): pagos iniciales, meses imputables, idioma del usuario
- Task 74 Bloque C (spec 1.32.0): catálogo diseases, eje retirement_type, bloque invalidez en PensionCase
- Tasks 75/76 (spec 1.34.0): configuración de invalidez (reglas, brackets, modificaciones especiales, reglas de beneficiario)
- Tasks 77-81 (spec 1.39.0): age_of_majority, maximum_percent, bloque de defunción del expediente (Causa/Tipo), Familiares con derecho como tab independiente + EntitledRelativeFormModal
- Task 82 (spec 1.41.0): proyecciones embebidas de EntitledRelative (beneficiary/tutor/type/agencias) sin casts
- Task 84 (spec 1.42.0): forced_age_retirement (checkbox «Forzar jubilación por edad» en el bloque de defunción)
- Task 85 (spec 1.44.0): consulta FUC con autollenado del formulario de persona + UID-P en citizen_card_id
- Task 86 (spec 1.44.0): declaración de fallecimiento (to=deceased, terminal) con expediente derivado de sobrevivientes + subregistros derivados bloqueados + parent_case_id
- Task 87 (spec 1.45.0): módulo Reportes — 5 reportes estadísticos (cases/pensioners/bank-controls/dashboard), fichas PDF de expediente y pensionado, cola de exportaciones asíncrona con polling (queued→processing→completed/failed), ExportButton reutilizable con campos condicionales por tipo de reporte
- Patrón toastApiError (post-Task 87): helper unificado lib/api-error.ts aplicado a 49 mutations — message del body como detalle + variante por status (409 warning)
- FE-S5 cierre (features/pension-cases/): listado con filtros del contrato (q/applicant_person_id/number/requested_from/to) + exportación case-listing (reports.export), warnings.missing_salary_years como toast+banner, silent422 fuera de las 7 mutaciones del módulo (422 siempre visibles), mocks con UNIQUE/solapamiento/warnings y primeros tests de regresión del módulo (8)
- Instrumentos de pago (spec 1.47.0): módulo features/payment-instruments/ — listado con filtros, ficha con associated_payments, creación (pensionado activo + beneficiaria + tipo), asociar pago del ledger, matriz de transición created→pending|cancelled, pending→paid|expired
- modern-web-guidance v1.0.1: scrollbars estándar, toSorted, ES2023, autoComplete en formularios
- Fixes UX: pago inicial al aprobar, formatDate off-by-one, toast z-index, menú lateral diseases
- Fix selects instrumento de pago: labels compuestos con personFullName (lib/utils.ts), q+deceased=false en /people, filtro display en cliente para /pensioners
- Fix pagos por parámetros de backend (commit cc0644f): solapa Pagos del pensionado y pagos vinculados del instrumento consultan GET /payments con pensioner_id, y en el instrumento además status=provitional|expired según el tipo (ledgerStatusForType) — sin filtrado en frontend
- Selects sin ids: opciones del select de pensionado (FormModal) y de pago a asociar (AssociatePaymentModal) muestran solo datos de negocio (nombre / período·importe) sin el #id; etiqueta «Pago del ledger» → «Pago a asociar» (es-CU/es-ES, en-US «Ledger payment»); test de regresión AssociatePaymentModal.test.tsx
- Menú «Pagos y Nóminas» + sidebar i18n: grupo colapsable con submenús Pagos / Instrumentos de pago / Nóminas (hijos filtrados por su propio permiso, padre activo con cualquier hijo activo); todos los labels del sidebar son claves nav.* en common.json — es-CU=es-ES español, en-US inglés
- Limpieza i18n: sin referencias a Tasks/Doctrinas en textos user-facing
- Fix edición desde listados principales: «Editar» de entidades y personas abría el modal en modo CREACIÓN (sin el registro) → ahora viaja la fila y el formulario precarga todos los campos (mismo patrón que users/roles/cases); en personas, la raza registrada se muestra resolviendo race_id → nombre contra GET /catalogs/races (mismo queryKey que la ficha) y CatalogSearchSelect refleja un initialDisplayValue async sin pisar lo tecleado
- Fix firmas autorizadas: useCreateSignature SIN silent422 — el formulario no es react-hook-form ni mapea 422 a campos, así que el toast es el único canal: RN-006 (fin de vigencia ≥ inicio) y unicidad de la terna ahora son visibles; mock MSW del POST /authorized-signatures valida RN-006 (paridad con backend); tests de regresión EntitiesListPage.test / PeopleListPage.test / AuthorizedSignatureFormModal.test (usa ToastContainer + typing en DatePickerField)
- Ficha de personas: tabs Expedientes (`applicant_person_id`), Pensionado (localización por person_id embebido con cobertura per_page=100 y orientación al módulo si el listado viene incompleto) y Auditoría (`GET /audit-logs` por sujeto Persona, permiso audit.view) + módulo mínimo features/audit/ (useAuditLogs + FQCN del sujeto) + mock audit-logs; tests PersonDetailPage.test (8)

---

## 4. Comandos útiles

```bash
# Sincronizar tipos desde docs.json
cd frontend && npm run sync:api

# Type-check
npm run type-check

# Tests
npm test -- --run

# Dev server
npm run dev

# Commit workflow
git add -A && git commit -m "feat(scope): descripción"
git push origin <branch>

# Analizar nuevos docs del backend (act_backend)
git fetch origin main
git diff HEAD..origin/main -- docs/backend/docs.json
git checkout origin/main -- docs/backend/docs.json
npm run sync:api
npm run type-check
```

---

## 5. Notas de seguridad

- El PAT de GitHub se configura en la URL del remote. **Nunca pegar PATs en el chat** — si el usuario pega uno, usarlo solo para `git remote set-url` y recomendar revocarlo después.
- El remote URL contiene credenciales embebidas — no imprimir `git remote -v` en output que se comparta.
- Si el sandbox se recicla entre mensajes, los commits no empujados se pierden. Siempre empujar antes de terminar.
