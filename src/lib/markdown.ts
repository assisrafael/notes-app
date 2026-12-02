import { marked } from 'marked';
import DOMPurify from 'dompurify';

/** Render markdown to HTML, then sanitize it so the result is safe to inject. */
export function renderMarkdown(src: string): string {
  const html = marked.parse(src, { async: false });
  return DOMPurify.sanitize(html);
}
