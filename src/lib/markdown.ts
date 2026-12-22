import { Marked, type Tokens } from 'marked';

const esc = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const SAFE_LINK = /^(https?:|mailto:|tel:|\/|#)/i;
const SAFE_IMG = /^(https?:|\/)/i;

// Markdown be aktyvaus turinio: raw HTML rodomas kaip tekstas, javascript:/data: nuorodos išmetamos.
const safe = new Marked({
	breaks: true,
	renderer: {
		html({ text }: Tokens.HTML | Tokens.Tag) {
			return esc(text);
		},
		link({ href, title, tokens }: Tokens.Link) {
			const label = this.parser.parseInline(tokens);
			if (!SAFE_LINK.test(href.trim())) return label;
			return `<a href="${esc(href)}"${title ? ` title="${esc(title)}"` : ''} rel="noopener">${label}</a>`;
		},
		image({ href, title, text }: Tokens.Image) {
			if (!SAFE_IMG.test(href.trim())) return esc(text);
			return `<img src="${esc(href)}" alt="${esc(text)}"${title ? ` title="${esc(title)}"` : ''} loading="lazy">`;
		}
	}
});

export function safeMarkdown(src: string): string {
	return safe.parse(src || '', { async: false }) as string;
}
