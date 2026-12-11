# Registro de correcciones y re-test — Evaluación de vulnerabilidades SGP

> **Fecha**: 2026-12-11 · Complementa `02_informe_de_vulnerabilidades.md`.

---

## 1. Antes / Después (SCA)

### Frontend — `pnpm audit` (lockfile real)

| Métrica | Antes | Después |
|---|---|---|
| Vulnerabilidades totales | **25** (4 críticas, 5 altas, 14 moderadas, 2 bajas) | **0** |
| `npm audit` (lockfile obsoleto) | 23 vulns (4 críticas, 7 altas, 12 moderadas) | n/a (lockfile eliminado — F-07) |

### Backend

| Métrica | Antes | Después |
|---|---|---|
| `composer audit` | 0 advisories (6 abandoned) | 0 advisories (6 abandoned → Obs-5) |
| `npm audit` toolchain JS | no ejecutable (sin lockfile) | **0** (audit en sandbox) + `package-lock.json` versionado (F-12) |

## 2. Cambios de dependencias (frontend/package.json)

| Paquete | Antes | Después | Motivo (hallazgo) |
|---|---|---|---|
| `react-router-dom` | ^6.30.6 | **^7.18.7** | F-03 |
| `zod` | ^3.25.76 | **^4.6.7** | F-04 |
| `@hookform/resolvers` | ^3.10.0 | **^7.0.13** | F-04 (peers zod 4) |
| `i18next` | ^24.2.3 | **^27.2.12** | F-06 |
| `react-i18next` | ^15.7.4 | **^18.0.3** | F-06 |
| `vitest` | ^2.1.9 | **^4.1.12** | F-01 (crítica) |
| `@tanstack/react-query-devtools` | dependencies | **devDependencies** | F-08 |
| `@eslint/js` | (ausente) | **^9.39.5** | F-11 |
| `globals` | (ausente) | **^17.15.0** | F-11 |

## 3. Overrides de seguridad (pnpm-workspace.yaml)

> pnpm 11 **ya no lee** `pnpm.overrides` de `package.json` — deben vivir en `pnpm-workspace.yaml`.

```yaml
overrides:
  "cross-spawn@>=7": ">=7.1.1"     # F-02 (crítica) — parche dentro del mismo mayor
  "minimatch@>=11": ">=11.0.10"    # ReDoS/cache-key — scoped al mayor 11 para no
                                   # tocar minimatch@3 de ESLint (no vulnerable)
```

## 4. Cambios de código/config (frontend)

| Archivo | Cambio | Hallazgo |
|---|---|---|
| `src/main.tsx` | ReactQueryDevtools → `lazy()` solo-DEV (fuera del bundle prod) | F-08 |
| `vite.config.ts` | `server.host: false`; `build.sourcemap: false` | F-09, F-10 |
| `vitest.config.ts` | `@ts-expect-error` obsoleto retirado (tipos alineados en Vitest 4) | F-01 |
| `eslint.config.js` | `@eslint/js`+`globals`; `no-undef: off` (TS); `no-unused-vars` con `ignoreRestSiblings`; segunda capa de globals para configs/e2e | F-11, F-14 |
| 4 schemas (`disability-config`, `pension-case`, `person`) | `z.ZodIssueCode.custom` → `'custom'` (API Zod 4) | F-04 |
| `AgencyFormModal`, `MunicipalityFormModal`, `GeneralSettingFormModal` | casts de resolver (patrón existente de `ResourceFormModal`) | F-04 |
| `PensionCaseDetailPage` | Props `t/tc` → `TFunction<ns>` (tipos react-i18next 18) | F-06 |
| `Avatar.tsx` | `alt=""` en `AvatarImage` | F-14 |
| `SearchSelect.tsx` | `role="combobox"` + `aria-haspopup="listbox"` | F-14 |
| `CatalogSearchSelect`, `CaseTransitionModal`, `PensionCaseFormModal` | `htmlFor`/`id` (+`aria-label`) en labels | F-14 |
| `package-lock.json` | **eliminado** (pnpm-lock.yaml canónico) | F-07 |

## 5. Cambios backend (`inass_siss`, rama `main` local, sin push — requiere PAT de sesión)

| Archivo | Cambio | Hallazgo |
|---|---|---|
| `backend/package-lock.json` | generado (`npm install --package-lock-only --ignore-scripts`) y versionado | F-12 |
| `backend/.env.example` | `SESSION_SECURE_COOKIE=true` + nota de excepción para staging sin TLS | F-13 |

> Los cambios pendientes del usuario en ese repo (`composer.lock` modificado, `backend/actualizar.cmd`, `download/Task93_*.md`) **no fueron tocados**.

## 6. Re-test (post-corrección)

| Compuerta | Resultado |
|---|---|
| `pnpm install` | limpio (sin peer warnings) |
| `pnpm audit` | **No known vulnerabilities found** |
| `composer audit` | No security vulnerability advisories found |
| `npm run type-check` (tsc --noEmit) | ✓ sin errores |
| `npm run lint` (eslint --max-warnings 0) | ✓ 0 errores / 0 warnings (antes: no corría → 210 errores de config) |
| `npm run test` (Vitest 4) | ✓ **54/54** en 13 archivos (1 flake aislado bajo carga, verde en re-ejecución — Obs-6) |
| `npm run build` (vite build) | ✓ OK (devtools ausente del bundle; sin sourcemaps) |
| Cabeceras runtime (`/up`) | ✓ DENY / nosniff / no-referrer / Permissions-Policy (P-10) |

## 7. Traza de ejecución de la fase de corrección

1. Bumps de dependencias + overrides → `pnpm install`.
2. Migraciones de código (zod 4, react-router 7, react-i18next 18, devtools lazy, config Vite/Vitest).
3. `tsc` → 3 familias de errores tipados → corregidas → verde.
4. Vitest 3.2.7 → auditoría aún con 9 (crit/alt dev) → overrides movidos a `pnpm-workspace.yaml` + Vitest 4.1.12 → **0**.
5. Lint reactivado → 210 errores de config (globals) → 10 (reglas reales) → 0 (6 a11y + reglas TS idiomáticas).
6. Backend: lockfile JS + plantilla de cookie segura.
7. Re-test completo (§6).
