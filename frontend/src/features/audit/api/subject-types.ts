/**
 * FQCN de los modelos auditados — el "sujeto morf" de la bitácora (RF-AUD-001).
 *
 * El contrato de `GET /audit-logs` filtra por `subject_type` (clase del sujeto)
 * y `subject_id`. El frontend necesita el FQCN literal para consultar la
 * bitácora de una persona; el backend lo resuelve con la convención de ADR-11:
 * los modelos viven en `App\Modules\<Módulo>\Infrastructure\Persistence\Models`
 * (el ejemplo del propio contrato para Race es
 * `App\Modules\Catalogs\Infrastructure\Persistence\Models\Race`).
 *
 * Si el backend renombra los modelos, este valor debe actualizarse aquí —
 * es el único punto donde el frontend conoce el FQCN.
 */
export const AUDIT_SUBJECT_TYPE_PERSON =
  'App\\Modules\\People\\Infrastructure\\Persistence\\Models\\Person';
