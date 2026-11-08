import assert from 'node:assert/strict';
import test from 'node:test';
import { searchHighlights } from '../src/lib/search-highlights.ts';

test('highlights Chinese, case-insensitive terms and overlapping matches without changing text', () => {
  const text = 'Cloudflare 与 京都 cloudFLARE';
  const parts = searchHighlights(text, '京都 cloudflare cloud');
  assert.equal(parts.map(p => p.text).join(''), text);
  assert.deepEqual(parts.filter(p => p.matched).map(p => p.text), ['Cloudflare', '京都', 'cloudFLARE']);
});

test('normalization preserves full-width, ligatures, and combining graphemes', () => {
  for (const [text, query] of [['Ｃｏｄｅｘ', 'codex'], ['oﬃce', 'office'], ['cafe\u0301', 'café']]) {
    assert.deepEqual(searchHighlights(text, query), [{ text, matched: true }]);
  }
});

test('HTML and regex metacharacters stay literal text', () => {
  const text = '<img src=x onerror=alert(1)> C++ [a-z]';
  const parts = searchHighlights(text, '<img C++ [a-z]');
  assert.equal(parts.map(p => p.text).join(''), text);
  assert.deepEqual(parts.filter(p => p.matched).map(p => p.text), ['<img', 'C++', '[a-z]']);
  assert.deepEqual(searchHighlights('手记', '  '), [{ text: '手记', matched: false }]);
});
