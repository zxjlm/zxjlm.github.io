export interface SearchTextPart { text: string; matched: boolean }

/** Match normalized search terms, while retaining the original spelling and graphemes. */
export function searchHighlights(text: string, query: string): SearchTextPart[] {
  const terms = [...new Set(query.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean))];
  if (!terms.length || !text) return [{ text, matched: false }];
  let folded = '';
  const positions: Array<{ start: number; end: number }> = [];
  for (const { segment, index } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) {
    const normalized = segment.normalize('NFKC').toLowerCase();
    folded += normalized;
    for (let i = 0; i < normalized.length; i++) positions.push({ start: index, end: index + segment.length });
  }
  const ranges: Array<{ start: number; end: number }> = [];
  for (const term of terms) {
    let offset = folded.indexOf(term);
    while (offset >= 0) {
      ranges.push({ start: positions[offset].start, end: positions[offset + term.length - 1].end });
      offset = folded.indexOf(term, offset + 1);
    }
  }
  const merged: typeof ranges = [];
  for (const range of ranges.sort((a, b) => a.start - b.start || a.end - b.end)) {
    const previous = merged.at(-1);
    if (previous && range.start <= previous.end) previous.end = Math.max(previous.end, range.end);
    else merged.push({ ...range });
  }
  const parts: SearchTextPart[] = [];
  let end = 0;
  for (const range of merged) {
    if (range.start > end) parts.push({ text: text.slice(end, range.start), matched: false });
    parts.push({ text: text.slice(range.start, range.end), matched: true });
    end = range.end;
  }
  if (end < text.length) parts.push({ text: text.slice(end), matched: false });
  return parts;
}
