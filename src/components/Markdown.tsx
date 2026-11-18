import { useMemo } from 'react';

interface MarkdownProps {
  content: string;
  className?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInline(text: string): string {
  let result = escapeHtml(text);
  // Bold
  result = result.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // Italic
  result = result.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
  // Inline code
  result = result.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Links
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-brand-600 hover:underline dark:text-brand-400">$1</a>');
  return result;
}

function parseMarkdown(md: string): string {
  const lines = md.split('\n');
  const html: string[] = [];
  let inList: 'ul' | 'ol' | null = null;
  let inBlockquote = false;
  let inCodeBlock = false;
  let codeBlockContent: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Code block
    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        html.push(`<pre class="bg-navy-100 dark:bg-navy-800 rounded-lg p-4 overflow-x-auto my-3"><code>${escapeHtml(codeBlockContent.join('\n'))}</code></pre>`);
        codeBlockContent = [];
        inCodeBlock = false;
      } else {
        if (inList) { html.push(`</${inList}>`); inList = null; }
        if (inBlockquote) { html.push('</blockquote>'); inBlockquote = false; }
        inCodeBlock = true;
      }
      continue;
    }
    if (inCodeBlock) {
      codeBlockContent.push(line);
      continue;
    }

    // Horizontal rule
    if (line.trim() === '---' || line.trim() === '***') {
      if (inList) { html.push(`</${inList}>`); inList = null; }
      if (inBlockquote) { html.push('</blockquote>'); inBlockquote = false; }
      html.push('<hr />');
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      if (inList) { html.push(`</${inList}>`); inList = null; }
      if (inBlockquote) { html.push('</blockquote>'); inBlockquote = false; }
      const level = headingMatch[1].length;
      html.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('> ')) {
      if (inList) { html.push(`</${inList}>`); inList = null; }
      if (!inBlockquote) { html.push('<blockquote>'); inBlockquote = true; }
      html.push(`<p>${renderInline(line.trim().slice(2))}</p>`);
      continue;
    } else if (inBlockquote) {
      html.push('</blockquote>');
      inBlockquote = false;
    }

    // Ordered list
    const olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
    if (olMatch) {
      if (inList !== 'ol') {
        if (inList) html.push(`</${inList}>`);
        html.push('<ol>');
        inList = 'ol';
      }
      html.push(`<li>${renderInline(olMatch[1])}</li>`);
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^\s*[-*]\s+(.+)$/);
    if (ulMatch) {
      if (inList !== 'ul') {
        if (inList) html.push(`</${inList}>`);
        html.push('<ul>');
        inList = 'ul';
      }
      html.push(`<li>${renderInline(ulMatch[1])}</li>`);
      continue;
    }

    // Close list if not a list item
    if (inList) {
      html.push(`</${inList}>`);
      inList = null;
    }

    // Empty line
    if (line.trim() === '') {
      continue;
    }

    // Paragraph
    html.push(`<p>${renderInline(line)}</p>`);
  }

  if (inList) html.push(`</${inList}>`);
  if (inBlockquote) html.push('</blockquote>');
  if (inCodeBlock) html.push(`<pre class="bg-navy-100 dark:bg-navy-800 rounded-lg p-4 overflow-x-auto my-3"><code>${escapeHtml(codeBlockContent.join('\n'))}</code></pre>`);

  return html.join('\n');
}

export default function Markdown({ content, className = '' }: MarkdownProps) {
  const html = useMemo(() => parseMarkdown(content), [content]);

  return (
    <div
      className={`prose-summary selectable ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
