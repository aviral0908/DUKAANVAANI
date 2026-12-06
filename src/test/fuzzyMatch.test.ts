import { describe, expect, it } from 'vitest';
import {
  filterByCrossScriptSearch,
  findBestCrossScriptMatches,
  toPhoneticSkeleton,
} from '../utils/fuzzyMatch';

describe('Cross-script & transliterated fuzzy matching', () => {
  const products = [
    { id: '1', name: 'शर्ट', aliases: ['Shirt', 'कमीज़'] },
    { id: '2', name: 'चावल', aliases: ['Basmati Rice', 'chawal'] },
    { id: '3', name: 'आटा', aliases: ['Wheat Flour', 'atta'] },
  ];

  it('produces identical phonetic skeleton for शर्ट, shirt, and sharat', () => {
    expect(toPhoneticSkeleton('शर्ट')).toBe('srt');
    expect(toPhoneticSkeleton('shirt')).toBe('srt');
    expect(toPhoneticSkeleton('sharat')).toBe('srt');
  });

  it('matches "शर्ट", "shirt", and "sharat" to the same product regardless of script', () => {
    const hindiOnlyCatalog = [{ id: '1', name: 'शर्ट', aliases: [] }];

    expect(findBestCrossScriptMatches('shirt', hindiOnlyCatalog)[0]?.item.id).toBe('1');
    expect(findBestCrossScriptMatches('sharat', hindiOnlyCatalog)[0]?.item.id).toBe('1');
    expect(findBestCrossScriptMatches('शर्ट', hindiOnlyCatalog)[0]?.item.id).toBe('1');
  });

  it('matches customer names across Devanagari, Urdu, Telugu, and Latin', () => {
    const customers = [
      { id: 'c1', name: 'रमेश', aliases: [] },
      { id: 'c2', name: 'सुरेश', aliases: [] },
    ];

    expect(findBestCrossScriptMatches('Ramesh', customers)[0]?.item.id).toBe('c1');
    expect(findBestCrossScriptMatches('رمیش', customers)[0]?.item.id).toBe('c1');
    expect(findBestCrossScriptMatches('రమేష్', customers)[0]?.item.id).toBe('c1');
  });

  it('filters inventory search across scripts and aliases', () => {
    const res = filterByCrossScriptSearch('sharat', products);
    expect(res.map((r) => r.id)).toContain('1');
  });
});
