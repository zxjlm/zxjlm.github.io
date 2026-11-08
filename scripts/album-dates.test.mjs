import assert from 'node:assert/strict';
import test from 'node:test';
import { albumDate, albumDateSummary } from '../src/lib/album-dates.ts';

test('capture dates use Shanghai time and combine actual capture ranges', () => {
  assert.equal(albumDate('2026-05-31T20:00:00Z'), '2026年6月1日');
  assert.equal(albumDateSummary([{ capturedAt: '2026-05-31T20:00:00Z' }, { capturedAt: '2026-05-30' }]), '2026年5月30日 — 2026年6月1日');
  assert.equal(albumDateSummary([{ capturedAt: '2026-05-31' }, { capturedAt: '2026-05-31T08:00:00Z' }]), '2026年5月31日');
});

test('missing or invalid capture dates never become publication dates', () => {
  assert.equal(albumDateSummary([{ capturedAt: '' }, { capturedAt: '2026-02-30' }, { capturedAt: 'not-a-date' }]), '');
  assert.equal(albumDate(null), '');
  assert.equal(albumDate('2026-02-30'), '');
});
