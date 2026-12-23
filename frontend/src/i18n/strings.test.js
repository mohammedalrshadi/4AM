import { describe, expect, it } from 'vitest';
import { STRINGS } from './strings.js';
import { translate } from './I18nContext.jsx';

describe('NFR-U3 bilingual UI text', () => {
  it('has every key in both English and Bahasa Melayu', () => {
    const en = Object.keys(STRINGS.en).sort();
    const ms = Object.keys(STRINGS.ms).sort();
    expect(ms).toEqual(en);
  });
  it('uses the same placeholders in both languages', () => {
    for (const key of Object.keys(STRINGS.en)) {
      const vars = (s) => (s.match(/\{\w+\}/g) || []).sort();
      expect(vars(STRINGS.ms[key]), key).toEqual(vars(STRINGS.en[key]));
    }
  });
  it('fills placeholders', () => {
    expect(translate('ms', 'cal.success', { ref: '4S-ABC' })).toBe('Berjaya ditempah! Rujukan 4S-ABC');
  });

  it('has a heading for every kind of notice in the database', () => {
    const sql = Object.values(import.meta.glob('../../../database/migrations/009_*.sql', { query: '?raw', import: 'default', eager: true }))[0];
    const kinds = sql.match(/notices_kind_check check \(kind in\s+\(([^)]+)\)/)[1].match(/[a-z]+\.[a-z]+/g);
    expect(kinds.length).toBe(8);
    expect(kinds.filter((k) => !STRINGS.en[`notice.${k}`])).toEqual([]);
  });
  it('has every text the app asks for by name', () => {
    const sources = import.meta.glob('../**/*.jsx', { query: '?raw', import: 'default', eager: true });
    const used = Object.values(sources).flatMap((code) => [...code.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]));
    expect(used.length).toBeGreaterThan(100);
    expect([...new Set(used)].filter((key) => !(key in STRINGS.en))).toEqual([]);
  });
});
