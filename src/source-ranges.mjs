import {parse} from 'parse5';
import {Lexer} from 'marked';
import {scanCitationMarkers} from './compiler.mjs';
import {isCitationTextExcluded} from './markup.mjs';

// Existing conservative annotation ranges shared with revision-bound review anchors.
export function citationTextRanges(source, format, diagnostics, options) {
  if (format === 'text') return [{ start: 0, end: source.length }];
  if (format === 'html') {
    const ranges = [];
    const walk = node => {
      if (isCitationTextExcluded(node)) return;
      if (node.nodeName === '#text' && node.sourceCodeLocation) {
        const raw = source.slice(node.sourceCodeLocation.startOffset, node.sourceCodeLocation.endOffset);
        if (raw.includes('&') && scanCitationMarkers(node.value, options).filter(item => item.token?.type === 'citation').length >
            scanCitationMarkers(raw, options).filter(item => item.token?.type === 'citation').length) {
          diagnostics.push({ state: 'annotation-encoded-marker-skipped', start: node.sourceCodeLocation.startOffset });
        }
        ranges.push({ start: node.sourceCodeLocation.startOffset, end: node.sourceCodeLocation.endOffset });
      }
      for (const child of node.childNodes || []) walk(child);
    };
    walk(parse(source, { sourceCodeLocationInfo: true }));
    return ranges;
  }
  if (format !== 'markdown') throw new TypeError('Use text, html or markdown format.');
  // Marked normalizes line endings. Map normalized offsets back to the author's bytes.
  const offsets = [];
  let normalized = '';
  for (let i = 0; i < source.length; i++) {
    offsets.push(i);
    normalized += source[i] === '\r' ? '\n' : source[i];
    if (source[i] === '\r' && source[i + 1] === '\n') i++;
  }
  offsets.push(source.length);
  let lexicalSource = normalized;
  for (const marker of scanCitationMarkers(normalized, options).filter(marker=>!marker.token?.incomplete).reverse()) {
    lexicalSource = lexicalSource.slice(0, marker.start) + 'x'.repeat(marker.end - marker.start) + lexicalSource.slice(marker.end);
  }
  const blocked = [];
  const walk = (tokens, start, end) => {
    let cursor = start;
    for (const token of tokens || []) {
      if (!token.raw) continue;
      const at = lexicalSource.indexOf(token.raw, cursor);
      if (at < cursor || at + token.raw.length > end) {
        blocked.push([start, end]);
        diagnostics.push({ state: 'annotation-region-skipped', message: 'Could not locate a Markdown token exactly; its containing region was left unchanged.' });
        return;
      }
      cursor = at + token.raw.length;
      if (['code', 'codespan', 'html', 'link', 'image'].includes(token.type)) blocked.push([at, cursor]);
      else if (token.items) walk(token.items, at, cursor);
      else if (token.tokens) walk(token.tokens, at, cursor);
    }
  };
  walk(Lexer.lex(lexicalSource), 0, normalized.length);
  const protectHTML = node => {
    if (isCitationTextExcluded(node)) {
      if (node.sourceCodeLocation) blocked.push([node.sourceCodeLocation.startOffset, node.sourceCodeLocation.endOffset]);
      return;
    }
    if (node.nodeName === '#text' && scanCitationMarkers(node.value, options).some(item => item.token?.type === 'citation')) {
      diagnostics.push({ state: 'annotation-encoded-marker-skipped', start: offsets[node.sourceCodeLocation?.startOffset || 0] });
    }
    for (const child of node.childNodes || []) protectHTML(child);
  };
  protectHTML(parse(lexicalSource, { sourceCodeLocationInfo: true }));
  // Raw HTML tags/blocks are protected, including quoted attribute values.
  const ranges = [];
  let cursor = 0;
  for (const [start, end] of blocked.sort((a, b) => a[0] - b[0])) {
    if (start > cursor) ranges.push({ start: offsets[cursor], end: offsets[start] });
    cursor = Math.max(cursor, end);
  }
  if (cursor < normalized.length) ranges.push({ start: offsets[cursor], end: source.length });
  return ranges;
}
