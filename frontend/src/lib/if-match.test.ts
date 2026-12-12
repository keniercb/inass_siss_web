import { describe, it, expect } from 'vitest';
import {
  ifMatchHeaders,
  ifMatchValue,
  resolveDeleteTarget,
} from './if-match';

/**
 * Task 88 (spec 1.46.0): toda escritura sobre un recurso existente debe enviar
 * `If-Match` con el `updated_at` servido por el GET, o `*` si no hay validador.
 * El backend responde 428 `if_match_required` sin cabecera y 409 `stale_resource`
 * con un validador vencido.
 */
describe('ifMatchValue', () => {
  it('usa el updated_at tal cual lo sirve el GET', () => {
    expect(ifMatchValue({ updated_at: '2026-11-27T10:00:00.000000Z' })).toBe(
      '2026-11-27T10:00:00.000000Z',
    );
  });

  it('acepta el validador como string directo', () => {
    expect(ifMatchValue('2026-11-27T10:00:00.000000Z')).toBe(
      '2026-11-27T10:00:00.000000Z',
    );
  });

  it('cae a * cuando no hay recurso', () => {
    expect(ifMatchValue()).toBe('*');
    expect(ifMatchValue(null)).toBe('*');
    expect(ifMatchValue(undefined)).toBe('*');
  });

  it('cae a * cuando el recurso no tiene updated_at', () => {
    expect(ifMatchValue({})).toBe('*');
    expect(ifMatchValue({ updated_at: null })).toBe('*');
    expect(ifMatchValue({ updated_at: '   ' })).toBe('*');
  });

  it('cae a * con un string vacío', () => {
    expect(ifMatchValue('')).toBe('*');
    expect(ifMatchValue('   ')).toBe('*');
  });
});

describe('ifMatchHeaders', () => {
  it('construye la cabecera If-Match para una escritura', () => {
    expect(ifMatchHeaders({ updated_at: '2026-11-27T10:00:00.000000Z' })).toEqual({
      'If-Match': '2026-11-27T10:00:00.000000Z',
    });
  });

  it('siempre envía la cabecera, incluso sin validador', () => {
    expect(ifMatchHeaders()).toEqual({ 'If-Match': '*' });
  });
});

describe('resolveDeleteTarget', () => {
  it('acepta el recurso completo y conserva su updated_at', () => {
    const resource = { id: 7, updated_at: '2026-11-27T10:00:00.000000Z' };
    expect(resolveDeleteTarget(resource)).toEqual({
      id: 7,
      source: resource,
    });
  });

  it('acepta { id, updated_at }', () => {
    const resource = { id: 7, updated_at: null };
    expect(resolveDeleteTarget(resource)).toEqual({
      id: 7,
      source: resource,
    });
  });

  it('acepta un id suelto y cae a *', () => {
    expect(resolveDeleteTarget(7)).toEqual({ id: 7 });
    expect(resolveDeleteTarget('abc')).toEqual({ id: 'abc' });
  });
});
