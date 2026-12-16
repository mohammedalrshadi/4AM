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
});
