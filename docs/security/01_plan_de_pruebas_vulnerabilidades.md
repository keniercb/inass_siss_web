# Plan de pruebas — Evaluación de vulnerabilidades del stack SGP

> **Proyecto**: INASS SISS Web — Sistema de Gestión de Pensionados (MTSS, Cuba)
> **Alcance**: stack completo en los dos repositorios del producto
> **Fecha**: 2026-12-11 · **Clasificación**: Uso interno
> **Metodología de referencia**: OWASP ASVS 4.0 (verificación), OWASP Top 10 2021 (categorización), SSDF/SCA para cadena de suministro.

---

## 1. Objetivo

Identificar, clasificar y corregir vulnerabilidades explotables o debilidades de hardening en:

| Componente | Repositorio | Stack |
|---|---|---|
| Frontend SPA | `inass_siss_web/frontend` | React 18, TypeScript 5, Vite 6, TanStack Query, Zustand, axios, Vitest/MSW |
| Backend API | `inass_siss/backend` | Laravel 12, PHP 8.5, Sanctum (Bearer), Spatie Permission/Activitylog, MySQL 8.4, dompdf, openspout |
| Infraestructura | `backend/Dockerfile`, `docker-compose.yml`, `docker/nginx.conf` | php:8.5-fpm-alpine, nginx 1.27, mysql 8.4 |
| Cadena de suministro | lockfiles (pnpm/npm/composer) | SCA de dependencias |

Fuera de alcance: pruebas de intrusión contra entornos productivos, fuzzing de negocio, revisión del repositorio de documentación `download/`.

## 2. Criterios de riesgo (rubrica)

| Nivel | Criterio |
|---|---|
| **Crítico** | Ejecución remota de código, exposición de secretos, bypass de autenticación en componente productivo |
| **Alto** | Inyección, open redirect, ReDoS o fuga de datos en dependencias **runtime** del producto |
| **Medio** | Vulnerabilidades en dependencias **solo de desarrollo**, configuración por defecto insegura explotable en despliegue |
| **Bajo** | Hygiene de cadena de suministro, información revelada sin impacto directo, hardening defense-in-depth |

Se pondera **explotabilidad en el contexto del producto** (p. ej. una CVE de un paquete solo-dev con exploit local se degrada respecto a su severidad nominal).

## 3. Matriz de pruebas

| ID | Prueba | Técnica / comando | Objetivo (OWASP) | Estado inicial |
|---|---|---|---|---|
| P-01 | SCA backend PHP | `composer audit` (Packagist advisories sobre `composer.lock`) | A06 | Por ejecutar |
| P-02 | SCA frontend (lockfile real) | `pnpm audit` sobre `pnpm-lock.yaml` (árbol pnpm efectivo) | A06 | Por ejecutar |
| P-03 | SCA frontend (lockfile npm) | `npm audit` sobre `package-lock.json` | A06 | Por ejecutar |
| P-04 | SCA toolchain JS del backend | lockfile ausente → audit en sandbox temporal con `npm install --package-lock-only` | A06/A08 | Por ejecutar |
| P-05 | Secretos en árbol trackeado | `git grep -E` de patrones PAT/AWS/OpenAI/Slack/llaves privadas en ambos repos | A02/A05 | Por ejecutar |
| P-06 | Secretos/entornos versionados | `git ls-files` de `.env*`, historial `git log --all --diff-filter=A -- backend/.env`, `remote.origin.url` sin credenciales | A02/A05 | Por ejecutar |
| P-07 | SAST frontend | `git grep` de `dangerouslySetInnerHTML`, `eval(`, `new Function`, `innerHTML`, enlaces `target=_blank` sin `rel` | A03 | Por ejecutar |
| P-08 | SAST backend (muestreo) | `git grep` de `DB::raw|selectRaw|whereRaw` (inyección SQL), control de `validated()` vs `$request->all()` (mass assignment) | A03/A01 | Por ejecutar |
| P-09 | Config de seguridad backend | Revisión de `config/cors.php`, `sanctum.php`, `session.php`, `bootstrap/app.php` (middlewares), `.env.example`, rate limiting | A05/A07 | Por ejecutar |
| P-10 | Cabeceras HTTP en runtime | `php artisan serve` + `curl -I /up` → verificar middleware `AddSecurityHeaders` | A05 | Por ejecutar (si el entorno local permite levantar el servicio sin MySQL) |
| P-11 | Infraestructura / contenedores | Revisión `Dockerfile` (usuario no-root, secretos en imagen, debug), `docker-compose.yml` (puertos, secretos requeridos), `nginx.conf` (dotfiles, `server_tokens`, cabeceras, HSTS) | A05 | Por ejecutar |
| P-12 | Cadena de suministro — hygiene | Paquetes abandoned, dual-lockfile (pnpm + npm), CI gates (`composer audit` en CI) | A06/A08 | Por ejecutar |

**Regla de salida de cada prueba**: evidencia capturada (salida de comando, fragmento de config) + veredicto (`aprobado` / `hallazgo F-xx`) + severidad según §2.

## 4. Correcciones previstas

1. **Dependencias runtime con CVE (frontend)**: `react-router` (open redirect/ReDoS), `zod` (DoS de memoria), `i18next` (corrupción de built-ins), `follow-redirects` (fuga de credenciales en redirects) → bump mayor/menor según disponibilidad de parche, validando con `tsc`, Vitest y `vite build`.
2. **Dependencias críticas dev (frontend)**: `vitest`/`tinypool`/`@vitest/mocker`/`esbuild` (RCE y lectura arbitraria en servidor de test) → bump de Vitest a línea parcheada.
3. **Transitivas sin parche dentro de rango mayor (dev)**: `cross-spawn` ≥ 7.1.1, `minimatch` ≥ 11.0.10 vía `pnpm.overrides`.
4. **Dual-lockfile**: eliminar `package-lock.json` obsoleto (fuente de falsos positivos de auditoría) y estandarizar pnpm.
5. **Superficie de producción**: excluir `@tanstack/react-query-devtools` (cadena solid/seroval/kobalte) del bundle productivo; desactivar sourcemaps públicos; cerrar dev-server a localhost.
6. **Toolchain JS backend**: generar y versionar `package-lock.json` para builds reproducibles y auditables.
7. **Config**: `SESSION_SECURE_COOKIE=true` en `.env.example` (plantilla segura por defecto).
8. **Post-fix**: re-ejecutar SCA + `tsc --noEmit` + Vitest + `vite build` + lint (restaurando `@eslint/js` faltante que rompe la compuerta de lint).

## 5. Criterios de éxito

- 0 vulnerabilidades **críticas/altas** en SCA de ambos repos (o residual solo-dev documentado con aceptación).
- `tsc --noEmit`, Vitest y `vite build` en verde tras las migraciones de dependencias.
- Informe con evidencia, severidad contextualizada y estado de cada hallazgo (`corregido` / `aceptado` / `recomendación`).
