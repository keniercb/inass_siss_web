# Análisis — Lista candidata de historias de usuario

| Campo | Valor |
|---|---|
| Proyecto | INASS SISS Web — Sistema de Gestión de Pensionados (SGP), Ministerio de Trabajo |
| Entregable | Lista candidata de historias de usuario para desarrollar |
| Versión | 1.1 |
| Fecha | 2026-12-08 |
| Estado | v1.1 — correcciones factuales sobre la v1.0 aprobada (pendientes de ratificación) |
| Ubicación | `Análisis/01_Lista_Candidata_Historias_de_Usuario.md` |
| Spec de referencia | `docs/backend/docs.json` — OpenAPI 1.47.0 (según `docs/PROMPT_CONTINUIDAD.md`) |
| Commit base | `16ef159` — Merge PR #48 (2026-12-07); la revisión inicial se hizo sobre `8dd7f3c` (PR #46) |

## 1. Fuentes revisadas

| Fuente | Aporte | Nivel de revisión |
|---|---|---|
| `README.md` | Propósito del repo, flujo backend↔frontend, convenciones | Completo |
| `docs/PROMPT_CONTINUIDAD.md` | Estado actual, tareas completadas (hasta Task 89 + fixes), convenciones técnicas | Completo |
| `docs/backend/Requisitos funcionales.md` | RF por módulo, RN-001..010, RNF-001..010, preguntas abiertas P-01..P-09 | Secciones 1–4.2 y 4.8–9 extraídas; 4.3–4.7 (ENT/LEG/EXP/CAL/PEN) referenciadas vía tabla de dependencias del doc frontend |
| `docs/backend/mdeditor.a8RzJZB8.md` | Modelo conceptual original del cliente | Completo |
| `docs/frontend/01_Requisitos_Funcionales_Frontend.md` | RF-FE por módulo, matriz rol×acción, RNF-FE, requisitos transversales | Completo |
| `docs/frontend/03_Plan_De_Desarrollo_Frontend.md` | Sprints FE-S0..S13, gates, matriz de sincronización de endpoints, DoD | Completo |
| `docs/gates/FE-F3.md` (y listado de `docs/gates/`) | Gate F3 superado parcial; gates documentados solo hasta FE-F3 (+F2.1) | Completo (F3); inventario del resto |
| `docs/backend/04_Plan_de_desarrollo.md`, `Diseño de arquitectura.md`, `Modelo de datos.md` | Identificados en inventario | No analizados en detalle en esta iteración |
| `docs/backend/docs.json` (896 KB) | Contrato OpenAPI | No parseado; existencia de endpoints puntuales marcada como verificación (§9) |
| Verificación de código (GitHub API) | `frontend/src/features/` (16 features), árboles de `organizations`, `pension-cases`, `pensioners`, `payments`, `legal-basis`; `mocks/handlers/` (16 archivos) | Inventario de archivos en `8dd7f3c`, no lectura de implementación |
| GitHub API compare `8dd7f3c...16ef159` (PR #47/#48) | Delta posterior a la revisión inicial: tabs reales de persona, capa API de auditoría, cierre FE-S5 | Mensajes de commit y archivos cambiados |

## 2. Comprensión del proyecto (síntesis verificable)

- **Dominio**: ciclo completo de atención a pensionados — catálogos y datos maestros → personas → expedientes de pensión con máquina de estados → motor de cálculo (backend) → alta automática de pensionado al aprobar → control bancario → generación de pagos, instrumentos de disposición y exportación de nómina → reportes y auditoría. Fuente: `Requisitos funcionales.md` §1.2, §2.1.
- **Roles** (5): `admin`, `director`, `specialist`, `operator`, `auditor`. La autorización final es del backend; el frontend filtra UI por permisos de la sesión (hook `usePermiso`, guard de ruta por permiso, sin llamada API por navegación). Fuente: RF-FE §2, `PROMPT_CONTINUIDAD` §1–2.
- **Máquina de estados del expediente** (5 estados): `submitted → under_review | rejected`; `under_review → approved | rejected | submitted`; `approved → deceased` (terminal, Task 86); `rejected` terminal con motivo; reapertura solo admin (RF-EXP-010). `deceased` jamás reabrible.
- **Stack frontend**: React 18 + TS estricto + Vite + TanStack Query v5 + Zustand + Tailwind + Headless UI + Zod/RHF + i18next (es-CU/es-ES/en-US) + MSW + Vitest/Playwright. Backend: Laravel 12 + PHP 8.3 + MySQL 8.4 (repo separado `inass_siss`); contrato vía `docs.json` → `npm run sync:api`.
- **Estado actual**: features implementadas para auth, catalogs, disability-config, settings, people (incl. FUC y fallecimiento), users, roles, organizations (entidades/oficinas/firmas), municipalities, agencies, legal-basis, pension-cases (incl. familiares con derecho, bloque de defunción, expediente derivado), pensioners (listado/ficha + solapa Pagos), payments (listado/ficha + nóminas), payment-instruments y reports (5 reportes + fichas PDF + cola de exportaciones). Gates firmados solo hasta FE-F3.

## 3. Convenciones de la lista

- **ID**: `HU-NNN`, correlativo estable. **Formato**: Como `<rol>`, quiero `<capacidad>`, para `<beneficio>`.
- **Prioridad MoSCoW** heredada del RF de origen: `M` (Must/MVP), `S` (Should), `C` (Could).
- **Trazabilidad**: `RF-FE-*` (doc frontend) y `RF-*` (doc backend) o Task/spec cuando el requisito nació posterior a los docs v1.0.
- **Estado con evidencia**:
  - `Pendiente` — sin feature/handler/capacidad documentada (evidencia de ausencia verificada en inventario).
  - `Parcial` — brecha declarada explícitamente en un documento (gate o prompt).
  - `Verificar` — el módulo existe pero la capacidad no está documentada; confirmar en código antes de estimar (§9).
  - `Bloqueado` — depende de decisión de negocio o endpoint no publicado.
- Las historias de §5 son las **candidatas a desarrollar**; §6 lista lo ya implementado como referencia de regresión/UAT (no desarrollo nuevo).

## 4. Épicas

| Épica | Alcance |
|---|---|
| E1 Autenticación | Recuperación de contraseña |
| E2 Personas | Advisory fallecimiento, ficha completa, validación CI |
| E3 Estructura organizacional | Jerarquías |
| E4 Base legal | Vigencias |
| E5 Expedientes | Reapertura, completitud, historial |
| E6 Cálculo | Simulador y trazabilidad |
| E7 Pensionados | Ciclo de vida y reclasificación |
| E8 Control bancario y pagos | Controles, generación, conciliación |
| E9 Reportes | Tablero gráfico |
| E10 Auditoría | Bitácoras, diff, restauración |
| E11 Hardening transversal | Concurrencia, idempotencia, errores, a11y, rendimiento, integración real, UAT |
| E12 Documentación | Actualización de docs y gates |
| E13 Bloqueadas por negocio | Sobrevivencia, ciclos, plantillas bancarias, checksum CI |

## 5. Historias candidatas a desarrollar

### 5.A Pendientes o parciales con evidencia documental (formato completo)

#### HU-002 — Advertencia de pensión activa al registrar fallecimiento *(E2)*
- **Historia**: Como operador, quiero ver la advertencia de pensión activa al registrar el fallecimiento de una persona, para orientar la baja del pensionado ante el director.
- **Prioridad**: M · **Trazabilidad**: RF-FE-PER-007; RF-PER-003 (Task 61/SGP-46, spec 1.18.0).
- **Estado**: Parcial — `docs/gates/FE-F3.md`: «Placeholder para advertencia de pensión activa (TODO)»; el backend ya devuelve `pensioner_advisory {pensioner_id, status, message}` en el 200 de `POST /people/{id}/death` solo con pensionado vivo (active/suspended).
- **Criterios**: (1) mostrar el mensaje del advisory con enlace a la ficha del pensionado; (2) sin pensión viva, no se muestra advertencia; (3) la terminación nunca es automática (decisión del director vía `PATCH /pensioners/{id}/status`).

#### HU-003 — Completar tabs de la ficha de persona *(E2)*
- **Estado**: **Cerrada por PR #48 (2026-12-07)** — `PersonDetailPage` implementó los 3 tabs reales: Expedientes (`GET /pension-cases?applicant_person_id`), Pensionado (localización por `person_id` en `GET /pensioners`) y Auditoría (`GET /audit-logs` por sujeto, oculto sin `audit.view`). Se retira del backlog; evidencia en §6. ID conservado para trazabilidad.

#### HU-004 — Alinear la validación client-side del CI con el contrato backend *(E2)*
- **Historia**: Como operador, quiero que la validación del CI en el formulario no rechace identidades que el backend acepta, para no bloquear la captura de personas válidas.
- **Prioridad**: M · **Trazabilidad**: RF-FE-PER-004; RN-001; P-08 y ADR-30 (backend).
- **Estado**: Parcial/riesgo — gate FE-F3 declara validación MOD-11 con pesos `[7,6,5,4,3,2,7,6,5,4]`; el backend difiere el dígito verificador (P-08: «no existe fuente pública verificable») y valida solo estructura (11 dígitos, mes/día, paridad dígito 10, coherencia con fecha de nacimiento — Task 69).
- **Criterios**: (1) el cliente valida estructura, no checksum, hasta que el Ministerio confirme el algoritmo; (2) mensajes de error específicos por regla; (3) política de checksum intercambiable (preparada para HU-042).

#### HU-006 — Vista de árbol de jerarquía de entidades *(E3)*
- **Historia**: Como operador, quiero visualizar la jerarquía de entidades en un árbol expandible, para comprender la estructura organizativa y sus expedientes asociados.
- **Prioridad**: S · **Trazabilidad**: RF-FE-ENT-003; RF-ENT-005.
- **Estado**: Pendiente — el feature `organizations/` contiene `EntitiesListPage`, `EntityDetailPage`, `OfficesListPage`, `EntityFormModal`, `AuthorizedSignatureFormModal`; no existe componente `EntityTree`.
- **Criterios**: (1) árbol con expandir/colapsar (máx. 5 niveles según RF-FE); (2) conteo de expedientes por entidad; (3) jerarquía acíclica garantizada por backend (RN-003).

#### HU-019 — Listado de controles bancarios *(E8)*
- **Historia**: Como operador, quiero listar y filtrar los controles bancarios (agencia, nómina electrónica, estado), para gestionar los datos de cobro de los pensionados.
- **Prioridad**: M · **Trazabilidad**: RF-FE-PAG-001; RF-PAG-001/002.
- **Estado**: Pendiente — no existe feature `bank-controls/` ni handler MSW `bank-controls.ts` (inventario verificado).
- **Criterios**: (1) tabla con número, agencia, cuenta, marcador de nómina, pensionado (CI+nombre), estado; (2) filtros por agencia, marcador y estado; (3) paginación y búsqueda según RF-FE-T-014/016.
- **Dependencias**: confirmar endpoints `/bank-controls` en `docs.json` (§9).

#### HU-020 — Creación de control bancario con desactivación del anterior *(E8)*
- **Historia**: Como operador, quiero registrar el control bancario de un pensionado (agencia y cuenta), para habilitar su cobro; el sistema debe desactivar el control anterior automáticamente.
- **Prioridad**: M · **Trazabilidad**: RF-FE-PAG-002/003; RF-PAG-001/002/006; RN-009.
- **Estado**: Pendiente — misma evidencia que HU-019.
- **Criterios**: (1) encadenamiento provincia→municipio→agencia; (2) aviso «Se desactivará el control actual y se creará uno nuevo» si hay control activo; (3) número generado server-side, nunca reutilizado; (4) el marcador de nómina electrónica se muestra derivado del tipo de agencia (`payment_form`, Task 42/64), no como checkbox editable — divergencia con RF-FE-PAG-002 documentada en §8.

#### HU-021 — Solapa de controles bancarios en la ficha del pensionado *(E8)*
- **Historia**: Como director, quiero ver y gestionar los controles bancarios desde la ficha del pensionado, para resolver su cobro sin cambiar de módulo.
- **Prioridad**: M · **Trazabilidad**: RF-FE-PEN-002 (tabs: Datos, Expediente origen, Controles bancarios, Historial).
- **Estado**: Pendiente — `PensionerDetailPage.tsx` existe (solapa Pagos documentada en PROMPT); no hay evidencia de la solapa de controles ni del subrecurso.
- **Criterios**: (1) historial de controles con el activo destacado; (2) alta de control desde la ficha (reutiliza HU-020); (3) coherencia con el reporte de pensionados por provincia del control activo (RF-REP-002).

#### HU-024 — Tablero con gráficos de tendencia *(E9)*
- **Historia**: Como director, quiero ver gráficos de evolución mensual y por oficina en el tablero, para detectar tendencias de carga y aprobación.
- **Prioridad**: C · **Trazabilidad**: RF-FE-REP-001; RF-REP-005.
- **Estado**: Pendiente — existen `DashboardPage` (KPI cards, FE-S0) y la solapa «tablero» del módulo Reportes (tabla workload, Task 87); no hay evidencia de integración de gráficos (Recharts u otra librería).
- **Criterios**: (1) línea por mes y barras por oficina; (2) caché TanStack Query staleTime 5 min; (3) respetar budget de bundle por ruta ≤ 100 KB gzip (RNF-FE-004).

#### HU-025 — Bitácora de acciones con filtros y exportación CSV *(E10)*
- **Historia**: Como auditor, quiero consultar la bitácora de acciones filtrando por usuario, entidad, acción, módulo y fechas, y exportarla a CSV, para ejercer el control interno.
- **Prioridad**: M · **Trazabilidad**: RF-FE-AUD-001; RF-AUD-001/003.
- **Estado**: Parcial — PR #48 incorporó `features/audit/api` (`useAuditLogs` + subject-types), handler MSW `audit-logs` y el tab de Auditoría en la ficha de persona. El endpoint real es `GET /audit-logs` (filtros `subject_type` FQCN + `subject_id`, permiso `audit.view`). Falta la página global de bitácora con los 5 filtros y la exportación CSV.
- **Criterios**: (1) tabla fecha/usuario/acción/entidad/módulo con los 5 filtros; (2) exportación CSV; (3) bitácora append-only, sin acciones de edición (RN-010).
- **Dependencias**: endpoint confirmado (`GET /audit-logs`, PR #48); verificar en `docs.json` los filtros restantes (usuario, acción, módulo, rango de fechas) y la exportación CSV.

#### HU-026 — Visor de diferencias (diff) en la bitácora *(E10)*
- **Historia**: Como auditor, quiero expandir el diff de valores previos vs. nuevos de cada entrada, para verificar qué cambió exactamente.
- **Prioridad**: S · **Trazabilidad**: RF-FE-AUD-003; RF-AUD-001.
- **Estado**: Pendiente — depende de HU-025.
- **Criterios**: (1) `DiffViewer` inline con JSON pretty-print; (2) solo lectura.

#### HU-027 — Restauración de borrados lógicos y vista «Desactivados» *(E10)*
- **Historia**: Como administrador, quiero restaurar registros desactivados desde una vista de desactivados, para recuperar datos dados de baja por error, con la acción auditada.
- **Prioridad**: M · **Trazabilidad**: RF-FE-AUD-004; RF-FE-T-017/018; RF-AUD-004.
- **Estado**: Parcial — `users/` implementa restaurar (`POST /users/{id}/restore`, PROMPT FE-S3.1); no hay evidencia de vista «Desactivados» ni restauración para catálogos y demás entidades de negocio.
- **Criterios**: (1) acción «Restaurar» visible solo para admin, con confirmación y motivo; (2) tab/vista de desactivados por catálogo; (3) etiqueta de acción consistente «Desactivar» (no «Eliminar»).

#### HU-028 — Concurrencia optimista (If-Match) en todas las escrituras de recurso único *(E11)*
- **Historia**: Como usuario del sistema, quiero que mis ediciones no pisen cambios de otros usuarios, para trabajar de forma segura en concurrencia.
- **Prioridad**: M · **Trazabilidad**: RF-FE-T-019; RF-FE-EXP-012; RF-API-003 (Task 88, spec 1.47.0).
- **Estado**: Parcial — el backend exige `If-Match` obligatorio en toda escritura de recurso único (428 `if_match_required` sin cabecera; 409 `stale_resource` con el `updated_at` vigente). El PROMPT documenta que el frontend de instrumentos *mapea* 409/428 con toasts y hints — señal de que la cabecera no se envía de forma generalizada.
- **Criterios**: (1) capturar `updated_at` del GET y enviarlo como `If-Match` en PATCH/DELETE/transiciones/asociaciones; (2) subregistros del expediente comparan el `updated_at` del **padre**; (3) 409 → modal «Recurso modificado por otro usuario: recargar y reintentar»; (4) el 428 no debe producirse desde el cliente; (5) tests de regresión del flujo de conflicto.

#### HU-032 — Accesibilidad WCAG 2.1 AA *(E11)*
- **Historia**: Como usuario con necesidades de accesibilidad, quiero navegar el sistema por teclado y con lector de pantalla, para operar en igualdad de condiciones.
- **Prioridad**: M · **Trazabilidad**: RNF-FE-008/009/010; DoD del plan (axe-core sin errores).
- **Estado**: Pendiente — no hay evidencia de auditoría axe-core en CI ni de pruebas de teclado/lector; el gate FE-F12 (a11y) no está documentado.
- **Criterios**: (1) axe-core en CI sin errores en páginas nuevas; (2) navegación por teclado completa (Playwright); (3) verificación manual NVDA/JAWS/VoiceOver; (4) Lighthouse a11y ≥ 95.

#### HU-033 — Rendimiento y presupuesto de bundle *(E11)*
- **Historia**: Como usuario en la red del Ministerio, quiero que las páginas carguen rápido, para tramitar sin esperas.
- **Prioridad**: M · **Trazabilidad**: RNF-FE-001..007; métricas del plan §7.
- **Estado**: Pendiente — el budget de bundle se verifica en CI (241 KB gzip reportado en FE-S3.1, límite 250 KB); no hay evidencia de Lighthouse CI, Web Vitals (LCP/INP/CLS) ni FCP/TTI medidos.
- **Criterios**: (1) Lighthouse perf ≥ 90 en staging; (2) LCP ≤ 2.5 s p95, INP ≤ 200 ms p95, CLS ≤ 0.1; (3) bundle inicial ≤ 250 KB gzip y por ruta ≤ 100 KB gzip; (4) code-splitting de rutas si se excede.

#### HU-034 — Integración con backend real y retiro de mocks manuales *(E11)*
- **Historia**: Como equipo de desarrollo, quiero que el frontend opere contra el backend real con tests de contrato, para eliminar la deuda de los mocks MSW.
- **Prioridad**: M · **Trazabilidad**: plan FE-S12 (gate: «cero handlers MSW manuales»); flujo del README.
- **Estado**: Pendiente — 16 archivos de handlers MSW activos en `mocks/handlers/` (inventario verificado); el desarrollo actual es contra mocks.
- **Criterios**: (1) tests de contrato por endpoint contra la spec 1.47.0; (2) eliminación progresiva de handlers manuales hasta 0 al cierre de FE-S12; (3) `npm run sync:api` regenera tipos sin ediciones manuales de `types/api.ts`; (4) smoke tests en staging.
- **Dependencias**: HU-028 (If-Match) es prerequisito: sin la cabecera, las escrituras reales fallan con 428.

#### HU-036 — UAT por rol y go-live *(E11)*
- **Historia**: Como stakeholder del Ministerio, quiero validar el sistema con usuarios reales por rol y aprobar el go-live con acta, para autorizar la puesta en producción.
- **Prioridad**: M · **Trazabilidad**: plan FE-S13 (gate 13).
- **Estado**: Pendiente — sin evidencia de ejecución.
- **Criterios**: (1) guion UAT por rol (mín. 2 tramitadores, 1 revisor, 1 admin, 1 auditor); (2) acta firmada; (3) simulacro de rollback; (4) checklist de despliegue (Nginx, CSP, TLS); (5) Go/No-Go y tag `v1.0.0`; (6) runbook de operación.
- **Dependencias**: cierre de HU-019..023, HU-025..028, HU-032..035 y validación funcional del área para encender `payments.enabled` (Task 64/70).

#### HU-037 — Actualizar la documentación frontend a la spec 1.47.0 *(E12)*
- **Historia**: Como equipo de desarrollo, quiero que los requisitos y el README reflejen el contrato vigente, para planificar sobre información correcta.
- **Prioridad**: M · **Trazabilidad**: flujo del README («cuando docs.json cambie, repetir desde paso 2»); drift documentado en §8.
- **Estado**: Pendiente — los docs frontend v1.0 (2026-09-27) describen 16 catálogos, configuración general con campos retirados (`min_work_years`, `min_age_men`, etc.), parámetro `at` retirado, 4 estados de expediente y PDF client-side (jsPDF); la realidad es 16 tipos en `VALID_CATALOG_TYPES` (el encabezado del PROMPT dice 17), configuración de 11 campos, 5 estados con `deceased` y fichas PDF del backend. El README referencia nombres de archivo backend que no coinciden con los reales.
- **Criterios**: (1) RF-FE-CAT-001/008/009/010, RF-FE-EXP-007 y RF-FE-REP-005 corregidos; (2) inventario de catálogos unificado (aclarar 16 vs 17); (3) README con los nombres reales de `docs/backend/`; (4) matriz de dependencias actualizada a los endpoints vigentes.

#### HU-038 — Documentar los gates FE-F4 en adelante *(E12)*
- **Historia**: Como tech lead, quiero registrar los gates de las fases ya implementadas, para que la gobernanza del plan refleje el avance real.
- **Prioridad**: S · **Trazabilidad**: plan §1.6 y §8.2; `docs/gates/` contiene solo FE-F0, F1, F2, F2.1 y F3.
- **Estado**: Pendiente — el trabajo implementado (expedientes, pagos, reportes, instrumentos) excede ampliamente el último gate firmado (FE-F3, 2026-09-28).
- **Criterios**: (1) checklist por fase F4..F12 con evidencia verificable (build, tests, bundle); (2) firma del tech lead; (3) referencia cruzada a las tasks del PROMPT.

### 5.B Candidatas sujetas a verificación en código (confirmar antes de estimar)

El módulo existe, pero la capacidad no está documentada ni se infiere del inventario de archivos. **No se afirma que estén pendientes**; la verificación de §9 decide si se desarrollan, se cierran o se convierten en regresión.

| ID | Historia (resumen) | Pri | Trazabilidad | Qué verificar |
|---|---|---|---|---|
| HU-005 | Como operador, quiero navegar a la ficha existente ante un CI duplicado (409), para no duplicar personas | S | RF-FE-PER-008 | `PersonFormModal`/mutations: ¿el 409 ofrece enlace a la ficha? (gate F3 solo confirma mensaje) |
| HU-007 | Como operador, quiero selectores de jerarquía que excluyan el propio registro y descendientes, para no crear ciclos | M | RF-FE-ENT-006; RN-003 | `EntityFormModal`, `OfficesListPage` |
| HU-008 | Como especialista, quiero badges Vigente/Derogada con fecha de derogación, para identificar base legal aplicable | M | RF-FE-LEG-003 | `LegalBasisListPage` (única página del feature) |
| HU-009 | Como director, quiero seleccionar solo base legal vigente al aprobar, para respaldar legalmente la resolución | M | RF-FE-LEG-004; RF-EXP-008 | `CaseTransitionModal` |
| HU-010 | Como administrador, quiero reabrir expedientes terminales con motivo, como excepción auditada | S | RF-FE-EXP-010; RF-EXP-010 | `CaseTransitionModal`/`TRANSITION_MATRIX` (PROMPT solo documenta `approved→deceased`) |
| HU-011 | Como especialista, quiero un pre-check de completitud antes de pasar a revisión, para evitar devoluciones | M | RF-FE-EXP-009; RF-EXP-006 | `PensionCaseDetailPage` |
| HU-012 | Como especialista, quiero advertencias visuales no bloqueantes (años salariales ausentes, solapamientos de servicios), para depurar la serie laboral | M | RF-FE-EXP-004/005 | Parcial tras PR #48: `warnings.missing_salary_years` ya se presenta (toast + banner); verificar la advertencia visual de solapamientos (hoy 422 visible vía toast) |
| HU-013 | Como auditor, quiero el historial append-only de transiciones del expediente, para trazabilidad | M | RF-FE-EXP-011; RF-AUD-002 | `PensionCaseDetailPage` (tab Historial) |
| HU-014 | Como especialista, quiero simular el cálculo (elegibilidad, años, salario promedio, advertencias) sin persistir, para validar antes de aprobar | M | RF-FE-CAL-001/002/006 | `PensionCaseDetailPage` + handler `pension-cases.ts`: ¿consume `POST /pension-cases/{id}/calculation-preview`? |
| HU-015 | Como director, quiero ver la cuantía persistida y los parámetros congelados del régimen, con trazabilidad y sin recálculo client-side | M | RF-FE-CAL-003/004/005; RF-CAL-007/008 | Ficha de expediente aprobado y de pensionado (`regime_parameters`, Task 51) |
| HU-016 | Como director, quiero suspender/reactivar/terminar pensionados con motivo obligatorio, para gestionar su ciclo de vida | M | RF-FE-PEN-003/004/005 | `pensioners/` **carece de `api/mutations.ts`** (verificado); revisar `PensionerDetailPage` y handler |
| HU-017 | Como director, quiero reclasificar tipo y régimen de pensión con motivo, para corregir la clasificación con trazabilidad | S | RF-FE-PEN-006; RF-PEN-004 | Igual evidencia que HU-016 |
| HU-018 | Como director, quiero un banner de fallecimiento con acceso directo a la terminación, para agilizar la baja | S | RF-FE-PEN-007 | `PensionerDetailPage` |
| HU-022 | Como director, quiero generar los pagos mensuales y gestionar su estado (cobro/anulación), para administrar el ledger | M | RF-PAG-005 (Tasks 64/68); plan FE-S10 | `payments/` **carece de `api/mutations.ts`** (verificado); revisar `PaymentsListPage` y handler (`POST /payments/generate`, `PATCH /payments/{id}/status`) |
| HU-023 | Como auditor, quiero la conciliación de pagos por período y agencia (5 buckets + total), para cruzarla con el archivo de control | S | RF-PAG-005 (`GET /payments/reconciliation`) | ¿Existe vista de conciliación en `payments/`? |
| HU-029 | Como usuario, quiero protección contra doble envío en operaciones críticas (Idempotency-Key), para no duplicar efectos | S | RF-FE-T-020; RF-API-003 (Task 88) | `lib/http.ts`: ¿genera y persiste la llave UUID? (el plan FE-S1 la lista como entregable; sin confirmación) |
| HU-030 | Como usuario, quiero backoff ante 429 y banner offline, para operar con degradación controlada | M | RF-FE-T-011/013 | Interceptores de `lib/http.ts` |
| HU-031 | Como usuario, quiero filtros y paginación reflejados en la URL, para compartir y marcar vistas filtradas | M | RF-FE-T-015 | Páginas de listado (`useSearchParams`) |
| HU-035 | Como QA, quiero E2E de los flujos críticos en 3 navegadores, para certificar cada gate | M | DoD plan §9; FE-S0 | `playwright.config.ts` y specs existentes vs. flujos comprometidos |

### 5.C Bloqueadas por decisión de negocio o backend (no planificar aún)

| ID | Historia (resumen) | Pri | Trazabilidad | Bloqueo |
|---|---|---|---|---|
| HU-001 | Como usuario, quiero recuperar mi contraseña por correo | S | RF-FE-AUTH-007 | Endpoint de recuperación no publicado; sin reset directo hasta definir el flujo |
| HU-039 | Como director, quiero gestionar pensiones de sobrevivencia a terceros con reparto entre beneficiarios | C | P-04; `beneficiary_rules` (Task 76, «hoy sin consumidor») | Decisión funcional del módulo de beneficiarios |
| HU-040 | Como especialista, quiero que los ciclos de trabajo computen en los años de servicio | C | P-02 (abierta); RF-EXP-004 | Fórmula de conversión de `work_cycles` y semántica de «meses por año» sin fijar |
| HU-041 | Como operador, quiero exportar la nómina con la plantilla exacta de cada banco | S | P-05; RF-PAG-004 | Mecanismo entregado (`PayrollLayoutResolver`); especificación fina por agencia pendiente |
| HU-042 | Como operador, quiero validar el dígito verificador del CI | C | P-08; RN-001 | Algoritmo oficial sin confirmar por el Ministerio (ver HU-004 para la alineación interim) |

## 6. Capacidades ya implementadas (referencia para regresión/UAT — no desarrollo)

| Capacidad | Evidencia |
|---|---|
| Login, logout, sesión persistente, RBAC (guards por permiso de sesión, sidebar filtrado), 401→login | Gates FE-F0/F1; PROMPT §1–2 |
| Catálogos uniformes (`VALID_CATALOG_TYPES`) + municipios y agencias dedicados | Feature `catalogs/`, `municipalities/`, `agencies/`; gate F2 |
| Configuración general versionada (11 campos, activa única, append-only) | Feature `settings/`; PROMPT (Task 70/80) |
| Configuración de invalidez (reglas, tramos, modificaciones especiales, reglas de beneficiario) | Feature `disability-config/`; PROMPT (Tasks 75/76) |
| Personas: CRUD, CI inmutable, búsqueda, fallecimiento, consulta FUC con autollenado | Gate F3; PROMPT (Task 85) |
| Usuarios y roles: CRUD, desbloqueo, restablecer contraseña, restaurar | PROMPT FE-S3.1; features `users/`, `roles/` |
| Entidades, oficinas, firmas autorizadas (alta en detalle de entidad) | Feature `organizations/` (incl. `OfficesListPage`); PROMPT FE-S3.1 |
| Base legal: listado y alta | Feature `legal-basis/` |
| Expedientes: CRUD, subregistros, bloque de invalidez, familiares con derecho, bloque de defunción, declaración de fallecimiento con expediente derivado (`parent_case_id`, subregistros «Copia» bloqueados) | Feature `pension-cases/`; PROMPT (Tasks 74–86) |
| Transiciones con modal (incl. `approved→deceased`, terminal) | `CaseTransitionModal`; PROMPT |
| Pensionados: listado, ficha, solapa Pagos (`GET /payments?pensioner_id=`) | Feature `pensioners/` + test de regresión; PROMPT (Task 89 fixes) |
| Pago inicial al aprobar y su liquidación en la generación mensual | PROMPT (Task 73 + fix UX) |
| Pagos: listado, ficha, exportación de nóminas | Feature `payments/` (`PayrollExportsPage`) |
| Instrumentos de pago: listado, ficha, creación, asociación de pagos, transiciones, filtros por estado según tipo | Feature `payment-instruments/`; PROMPT (Task 89 + fixes) |
| Reportes: 5 reportes, fichas PDF, cola de exportaciones con polling, ExportButton | Feature `reports/`; PROMPT (Task 87) |
| i18n 3 idiomas (incl. sidebar `nav.*`), toasts unificados (`toastApiError`, 49 mutations) | PROMPT §2–3 |
| Ficha de persona: tabs reales Expedientes/Pensionado/Auditoría (HU-003 cerrada) | PR #48, commit «feat(people): ficha de personas con tabs reales»; `PersonDetailPage.test.tsx` (8 tests) |
| Capa API de auditoría (`useAuditLogs` + subject-types) y tab Auditoría por sujeto | PR #48; `features/audit/api`, handler MSW `audit-logs` |
| Expedientes: filtros del contrato (`q`, `applicant_person_id`, número, `requested_from/to`), exportación `case-listing` desde el listado, warnings de años salariales ausentes | PR #48, commit «cierre FE-S5»; tests de regresión (5+3) |
| Edición desde listado con precarga (entidades/personas) y 422 visible en firmas autorizadas | PR #47 |

## 7. Priorización recomendada (olas)

1. **Ola 1 — Desbloqueo de integración real**: HU-028 (If-Match) → HU-029 (verificar) → HU-034. *Razón*: el backend ya rechaza escrituras sin `If-Match` (428); sin esto, ningún módulo opera contra el backend real.
2. **Ola 2 — Completar la cadena de pago**: HU-019/020/021 (control bancario; sin control, la generación omite pensionados con `skipped_no_control`) → HU-022 → HU-023; en paralelo HU-016 (ciclo de vida) y HU-002 (advisory).
3. **Ola 3 — Núcleo de expediente**: verificación y desarrollo de HU-014/015 (cálculo), HU-010..013.
4. **Ola 4 — Control interno y calidad de datos**: HU-025/026/027 (auditoría), HU-004 (CI).
5. **Ola 5 — Calidad y cierre**: HU-032/033/035/036, HU-037/038; Could (HU-024) y bloqueadas (§5.C) según decisiones.

## 8. Riesgos e inconsistencias detectadas en la revisión

| # | Hallazgo | Evidencia | Impacto |
|---|---|---|---|
| 1 | Validación CI divergente: cliente MOD-11 vs backend estructural (checksum diferido) | Gate FE-F3 vs P-08/ADR-30 | Rechazo de CIs válidos en captura (HU-004) |
| 2 | Docs frontend v1.0 desactualizados vs spec 1.47.0 (campos de settings retirados, parámetro `at`, 4 estados, jsPDF client-side, nº de catálogos) | RF-FE-CAT-008/009, EXP-007, REP-005 vs PROMPT | Planificación sobre requisitos obsoletos (HU-037) |
| 3 | Conteo de catálogos inconsistente: encabezado del PROMPT dice «17 uniformes»; su lista y el backend indican 16 | PROMPT §2 vs `Requisitos funcionales.md` RF-CAT-001 | Menú/tipos desalineados (HU-037) |
| 4 | Gates firmados solo hasta FE-F3; implementación muy avanzada sin gates F4+ | `docs/gates/` vs PROMPT | Deuda de gobernanza (HU-038) |
| 5 | `If-Match` obligatorio en backend; frontend documenta manejo reactivo de 428 en instrumentos | RF-API-003 (Task 88) vs PROMPT §2 | Bloqueo de escrituras en integración real (HU-028) |
| 6 | Advisory de pensión activa disponible en backend desde spec 1.18.0; UI quedó como placeholder | Gate FE-F3 vs Task 61 | Flujo de fallecimiento incompleto (HU-002) |
| 7 | Superficie de pagos/instrumentos sujeta a `payments.enabled` (default OFF) y a calendario de cobro real publicado | RF-PAG-005 (Task 64); Task 70 | UAT de pagos requiere habilitación del área funcional |
| 8 | RF-FE-PAG-002 pide checkbox de nómina electrónica; el backend deriva el marcador del tipo de agencia (`payment_form`) | RF-FE vs Tasks 42/64 (D-64) | Formulario incorrecto si se implementa literal (HU-020) |
| 9 | Literal del ledger `provitional` (sin «s`) es el valor real del contrato | PROMPT (`ledgerStatusForType`) | Usar el literal exacto en queries; no «corregir» en cliente |

## 9. Verificaciones previas a la estimación (checklist)

1. `PensionCaseDetailPage.tsx` y `mocks/handlers/pension-cases.ts`: ¿tab de cálculo con `calculation-preview`, historial, pre-check, advertencias visuales, reapertura? → HU-010..015.
2. `PensionerDetailPage.tsx` y handler `pensioners.ts`: ¿acciones de estado, reclasificación, banner de fallecimiento, tab de controles? → HU-016..018, HU-021.
3. `payments/` y handler `payments.ts`: ¿generación mensual, PATCH de estado, conciliación? → HU-022/023.
4. `lib/http.ts`: ¿`If-Match`, `Idempotency-Key`, backoff 429, banner offline? → HU-028..030.
5. `docs/backend/docs.json`: `/audit-logs` y `applicant_person_id` en `/pension-cases` confirmados por PR #48; `/pensioners` sin filtro por persona (la ficha localiza con `per_page=100`); confirmar paths `/bank-controls*` y `/pension-cases/{id}/calculation-preview` → HU-014/019.
6. `LegalBasisListPage.tsx`: badges de vigencia y formulario (¿modal inline?) → HU-008/009.
7. Listados: sincronización de filtros con URL (`useSearchParams`) → HU-031.
8. `playwright.config.ts` + specs E2E existentes → HU-035.
9. Aclarar con backend el conteo oficial de catálogos uniformes (16 vs 17) → HU-037.

## 10. Flujo del entregable

1. **Validación**: completada — borrador v1.0 aprobado por el solicitante el 2026-12-08, sin correcciones de alcance.
2. **Corrección**: v1.1 — correcciones factuales por el avance del repo (PR #47/#48), detalladas en §11, presentadas al solicitante junto con el mecanismo de subida.
3. **Subida**: ejecutada el 2026-12-08 por el analista con credenciales (PAT) provistas por el titular del repositorio; commit directo a `main` sobre `16ef159`.

## 11. Control de versiones

| Versión | Fecha | Cambios | Autor |
|---|---|---|---|
| 1.0 | 2026-12-08 | Versión inicial aprobada: 42 historias candidatas (18 con evidencia documental, 19 sujetas a verificación en código, 5 bloqueadas por negocio/backend), 16 capacidades implementadas como referencia de regresión, 9 riesgos documentados y checklist de verificación previa | Análisis de software senior |
| 1.1 | 2026-12-08 | Correcciones factuales por avance del repo (PR #47/#48, HEAD `16ef159`): HU-003 cerrada (tabs reales de persona); HU-025 reclasificada a Parcial (capa API de auditoría y endpoint `GET /audit-logs` confirmados); HU-012 parcial (warnings salariales implementados); §9 actualizado (filtros por persona confirmados; `/pensioners` sin filtro por persona). Resultado: 41 historias activas (17 con evidencia documental, 19 por verificar, 5 bloqueadas) + 1 cerrada | Análisis de software senior |
