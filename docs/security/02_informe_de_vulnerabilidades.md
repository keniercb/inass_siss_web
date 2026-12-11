# Informe de evaluación de vulnerabilidades — Stack SGP

> **Fecha**: 2026-12-11 · **Analista**: Evaluación de seguridad interna · **Clasificación**: Uso interno
> **Alcance**: frontend SPA (`inass_siss_web/frontend`), backend API (`inass_siss/backend`), contenedores y cadena de suministro.
> **Plan ejecutado**: `docs/security/01_plan_de_pruebas_vulnerabilidades.md` · **Correcciones**: `docs/security/03_registro_de_correcciones_y_retest.md`

---

## 1. Resumen ejecutivo

| Dimensión | Veredicto |
|---|---|
| Backend API (Laravel 12) | **Sólido**. 0 advisories de seguridad; hardening PENT-2026-01 presente (headers, throttle por rol, CORS cerrado, Docker no-root, dotfiles denegados, secretos requeridos en compose). |
| Frontend (React/Vite) | **23–25 vulnerabilidades al inicio** (4 críticas, 7 altas). Tras las correcciones: **0 vulnerabilidades** (SCA limpio). |
| Cadena de suministro | Dual-lockfile eliminado (fuente de falsos positivos); toolchain JS del backend ahora versionado. |
| Secretos | **Sin hallazgos**: ni PATs ni claves en árbol trackeado ni en remotes; `backend/.env` jamás fue commiteado. |
| SAST | 0 usos de `dangerouslySetInnerHTML`/`eval`/`innerHTML`; SQL crudo 100 % parametrizado (22 refs revisadas); 0 `$request->all()` (60 usos de `validated()/safe()`). |

**Esfuerzo aplicado**: 14 hallazgos → **11 corregidos en código/config**, 2 mitigados por plantilla/documentación, 1 aceptado con plan. Compuertas de calidad: `tsc --noEmit` ✓, Vitest **54/54** ✓, `vite build` ✓, **ESLint 0 errores/0 warnings** (compuerta restaurada) ✓, `pnpm audit` **0** ✓, `composer audit` 0 ✓.

## 2. Matriz de ejecución del plan

| ID | Prueba | Resultado | Evidencia clave |
|---|---|---|---|
| P-01 | SCA backend (`composer audit`) | **APROBADO** | «No security vulnerability advisories found»; 6 paquetes abandoned (informativo). Gate ya en CI (`ci.yml` línea 101) y en `Dockerfile` (`composer install --audit`). |
| P-02 | SCA frontend (`pnpm audit`, árbol real) | **FALLIDO → CORREGIDO** | Inicio: 25 vulns (4 críticas: Vitest UI RCE, tinypool RCE ×2, cross-spawn; altas: react-router, zod, follow-redirects, vite/launch-editor). Fin: **0**. |
| P-03 | SCA frontend (`npm audit`, lockfile npm) | **FALLIDO → OBSOLETO** | 23 vulns infladas por `package-lock.json` desactualizado (p. ej. `follow-redirects` 1.16.1 vs 1.16.3 real). Lockfile eliminado; pnpm es canónico. |
| P-04 | SCA toolchain JS backend | **HALLAZGO → CORREGIDO** | Sin lockfile (builds no reproducibles); audit en sandbox: 0 vulns. Se generó y versionó `backend/package-lock.json`. |
| P-05 | Secretos en árbol | **APROBADO** | `git grep` de PAT/AWS/OpenAI/Slack/llaves privadas: 0 coincidencias en ambos repos. |
| P-06 | Entornos versionados / remotes | **APROBADO** | `backend/.env` nunca en historial (`--diff-filter=A` vacío); `.gitignore` cubre `.env*`; `remote.origin.url` sin credenciales en ambos repos. El `.env` raíz del repo backend solo contiene `DATABASE_URL=file:…custom.db` (ruta de sandbox, sin credenciales). |
| P-07 | SAST frontend | **APROBADO** | 0 hits: `dangerouslySetInnerHTML`, `eval(`, `new Function`, `.innerHTML`, `_blank` sin `rel`. MSW y DevTools solo en `import.meta.env.DEV`. |
| P-08 | SAST backend (muestreo) | **APROBADO** | 22 refs SQL crudo, todas parametrizadas (`LIKE ?` con bindings; revisado `EloquentPensionCaseRepository:118-135`, `LegalBasis`, `Entity`, `Office`, `PensionerPayment`). `$request->all()`: 0 · `validated()/safe()`: 60. `EndpointPermissionMatrixTest` presente. |
| P-09 | Config seguridad backend | **APROBADO con 2 notas** | CORS cerrado por defecto (D-8810), Sanctum Bearer con expiración configurable, `ThrottleByRole` global + login 10/min + FUC 30/min, excepciones tipadas con bitácora. Notas: cookie `Secure` sin default (F-14) y token 30 días por defecto (Obs-3). |
| P-10 | Cabeceras HTTP runtime (`GET /up`) | **APROBADO** | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`. HSTS lo añade el proxy TLS (por diseño). |
| P-11 | Infraestructura | **APROBADO** | Dockerfile: multi-stage, `--no-dev`, `APP_DEBUG=false`, usuario `www-data`, `--audit` en install. Compose: `APP_KEY`/passwords **obligatorios** (falla sin ellos), sin contraseñas por defecto. nginx (PENT-2026-01): `server_tokens off`, dotfiles denegados (ACME exceptuado), cabeceras únicas con `always`, `fastcgi_hide_header` anti-duplicados, HSTS, body 10m. |
| P-12 | Cadena de suministro | **CORREGIDO** | Dual-lockfile eliminado; overrides de seguridad versionados en `pnpm-workspace.yaml`; 6 abandoned del composer documentados (Obs-5). |

## 3. Hallazgos

| ID | Severidad* | Componente | Título | Estado |
|---|---|---|---|---|
| F-01 | Crítica (dev) | frontend | Vitest < 3.2.6: lectura/ejecución arbitraria vía Vitest UI (GHSA-5xrq-8626-4rwp) + tinypool 1.1.1 RCE ×2 (GHSA-5gmw-xhrv-c9v3, GHSA-85c8-ppgw-ccpr) + @vitest/mocker (GHSA-82fw-gwwq-j7x9, GHSA-qxg6-89mg-rqv8) | ✅ Corregido |
| F-02 | Crítica (dev) | frontend | cross-spawn 7.0.6: inyección de comandos en Windows ×3 (GHSA-ghv9-86vm-4v8m, GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f) | ✅ Corregido |
| F-03 | Alta (runtime) | frontend | react-router 6.30.6: open redirect (CVE-2025-68470 bypass), inyección de constructor en SSR, open redirect por tab, ReDoS en matchPath (GHSA-wrjc…, 337j…, 7m2v…, x8j4…) | ✅ Corregido (migración v7.18.7) |
| F-04 | Alta (runtime) | frontend | zod 3.25.76: agotamiento de memoria validando colecciones (GHSA-mrhx-c7xc-m3w5) | ✅ Corregido (zod 4.6.7 + resolvers 7) |
| F-05 | Alta (runtime) | frontend | follow-redirects ≤1.16.1: fuga de cabeceras de credenciales en redirects (GHSA-q3jh…, 8r9p…, mrwp…) — vía axios | ✅ Corregido (1.16.3 ya en árbol pnpm; lockfile npm obsoleto eliminado) |
| F-06 | Moderada (runtime) | frontend | i18next <26.3.4: corrupción de built-in objects vía deepExtend (GHSA-6jcc-5g8w-32mx) | ✅ Corregido (i18next 27.2.12 + react-i18next 18.0.3) |
| F-07 | Media (suministro) | frontend | Dual-lockfile (`package-lock.json` stale vs `pnpm-lock.yaml` real): falsos positivos/negativos de auditoría | ✅ Corregido (eliminado; pnpm canónico) |
| F-08 | Media (superficie prod) | frontend | `@tanstack/react-query-devtools` (cadena solid-js/seroval/kobalte) incluido en bundle productivo | ✅ Corregido (import diferido solo-DEV + movida a devDependencies) |
| F-09 | Baja (dev) | frontend | Dev-server Vite expuesto a la LAN (`server.host: true`) ante advisories de esbuild/vite dev | ✅ Corregido (`host: false`) |
| F-10 | Baja (prod) | frontend | Sourcemaps públicos en build (`sourcemap: true`) — fuga de fuentes | ✅ Corregido (`sourcemap: false`) |
| F-11 | Media (calidad) | frontend | Compuerta de lint INOPERANTE: `@eslint/js` ausente (npm run lint fallaba) y config sin globals (210 `no-undef` falsos) | ✅ Corregido (dep + globals + reglas; 0/0) |
| F-12 | Baja (suministro) | backend | Toolchain JS sin lockfile (builds no reproducibles) | ✅ Corregido (`package-lock.json` generado) |
| F-13 | Media (config) | backend | `session.secure` sin valor por defecto → cookie sin `Secure` si el env de producción no lo define | ✅ Mitigado (`SESSION_SECURE_COOKIE=true` en `.env.example` + runbook) |
| F-14 | Baja (higiene) | frontend | 6 errores de accesibilidad reales detectados al reactivar la compuerta (alt de imagen, role de combobox, 4 labels) | ✅ Corregido |

\* Severidad **contextualizada** al producto (ver rúbrica del plan): las cadenas solo-dev (F-01/F-02/F-09) requieren acceso al equipo de desarrollo, pero son RCE y se mantienen críticas por política.

### Detalle de las correcciones principales

- **F-01/F-02** — `vitest ^4.1.12` (trae tinypool ≥ 2.1.2 y @vitest/mocker ≥ 4.1.12 parcheados) y override `cross-spawn@>=7 → >=7.1.1` en `pnpm-workspace.yaml` (pnpm 11 ya no lee `pnpm.overrides` de `package.json`).
- **F-03** — Migración `react-router-dom` 6 → 7.18.7: API compatible (`createBrowserRouter`, `RouterProvider`, `MemoryRouter` en tests); `tsc` + 54 tests + build validan.
- **F-04** — `zod ^4.6.7` + `@hookform/resolvers ^7.0.13` (peers zod ^3.25‖^4); 5 usos de `z.ZodIssueCode.custom` → `'custom'`; casts de resolver en modales genéricos siguiendo el patrón existente de `ResourceFormModal`.
- **F-08** — `main.tsx`: devtools vía `lazy()` dentro de `import.meta.env.DEV` (Rollup elimina la rama y el chunk en build productivo — verificado: build OK sin el paquete en runtime).
- **F-11** — `@eslint/js@9.39.5` + `globals@17.15.0`; `no-undef: off` para TS (tsc es la autoridad); `no-unused-vars` con `ignoreRestSiblings`/`varsIgnorePattern`; 6 correcciones a11y reales (`alt=""` en `AvatarImage`, `role="combobox"` + `aria-haspopup` en `SearchSelect`, `htmlFor`/`id` en 4 labels).

## 4. Observaciones y recomendaciones (sin corrección de código en este ciclo)

| ID | Observación | Recomendación |
|---|---|---|
| Obs-1 | El token Bearer vive en `sessionStorage` (robo por XSS posible, acotado a la pestaña) | Mantener CSP estricta (ver Obs-2) y evaluar cookie httpOnly de Sanctum (stateful) en una tarea dedicada |
| Obs-2 | No hay cabecera CSP (ni en index.html ni en nginx) | Añadir CSP (p. ej. `default-src 'self'` + directivas para fonts CDN) cuando el SPA se sirva por el nginx del stack |
| Obs-3 | Sanctum: expiración por defecto 30 días (`security.token_expiration_days`) | Revisar política (tokens de menor vida + refresh) según riesgo del despliegue |
| Obs-4 | `index.html` carga Google Fonts (tercero, disponibilidad/privacidad) | Auto-hospedar las fuentes Inter en el bundle |
| Obs-5 | Backend composer: 6 paquetes abandoned (`qossmic/deptrac`, `dragon-code/*`, `laravel-lang/native-*`) | Migrar a `deptrac/deptrac` y sucesores oficiales en tarea de higiene (sin CVEs activos hoy) |
| Obs-6 | 1 test del frontend resultó flaky bajo carga paralela (PensionCaseDetailPage 422-salarial), verde aislado y en la re-ejecución completa | Estabilizar (waitFor explícito del debounce) en tarea de calidad |
| Obs-7 | Escaneo de secretos en historial profundo se limitó a patrones de alta confianza + `.env` (limitación de herramienta) | Programar `gitleaks`/`trufflehog` en CI de ambos repos |

## 5. Criterios de éxito del plan (§5) — Verificación

- [x] 0 vulnerabilidades críticas/altas en SCA de ambos repos (frontend: **0 totales**; backend: **0 advisories**).
- [x] `tsc --noEmit` ✓ · Vitest **54/54** ✓ · `vite build` ✓ · ESLint **0 errores / 0 warnings** ✓ · `pnpm audit` **0** ✓ · `composer audit` 0 advisories ✓.
- [x] Informe con evidencia, severidad contextualizada y estado por hallazgo.

## 6. Limitaciones

- No se ejecutó DAST ni el `docker build` local (gate de CI lo cubre en cada PR; entorno local sin MySQL del runner).
- El escaneo de historial de git fue dirigido (patrones de secretos + rutas `.env`), no exhaustivo byte a byte.
- Pruebas dinámicas de autorización por territorio/permisos se apoyan en la suite contractual existente (2 189 tests backend, `EndpointPermissionMatrixTest`, guardias If-Match/Idempotency), no se replicaron aquí.
