import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('renders headings, lists, code, links and tables', () => {
    expect(renderMarkdown('# Title')).toContain('<h1>Title</h1>');
    expect(renderMarkdown('- a\n- b')).toContain('<li>a</li>');
    expect(renderMarkdown('`x`')).toContain('<code>x</code>');
    expect(renderMarkdown('```\nlet a\n```')).toContain('<pre><code>');
    expect(renderMarkdown('[l](https://example.com)')).toContain(
      '<a href="https://example.com">l</a>',
    );
    const table = renderMarkdown('|a|b|\n|-|-|\n|1|2|');
    expect(table).toContain('<table>');
    expect(table).toContain('<td>1</td>');
  });

  it('returns an empty string for empty input', () => {
    expect(renderMarkdown('')).toBe('');
  });

  it('removes script tags', () => {
    const out = renderMarkdown('hi <script>alert(1)</script>');
    expect(out).not.toMatch(/<script/i);
    expect(out).not.toContain('alert(1)');
  });

  it('removes inline event handlers', () => {
    const out = renderMarkdown('<img src=x onerror="alert(1)">');
    expect(out).not.toMatch(/onerror/i);
  });

  it('neutralizes javascript: URLs', () => {
    const out = renderMarkdown('[x](javascript:alert(1)) <a href="javascript:alert(1)">y</a>');
    expect(out).not.toMatch(/javascript:/i);
  });

  it('removes raw iframes', () => {
    const out = renderMarkdown('<iframe src="https://evil.example"></iframe>');
    expect(out).not.toMatch(/<iframe/i);
  });
});
