const MIN_COPY_CHARS = 120;
const COPY_SCOPE_SELECTOR = '.prose, [data-copy-source]';

function serializeSelectionHtml(range: Range): string {
	const container = document.createElement('div');
	container.appendChild(range.cloneContents());
	for (const link of container.querySelectorAll<HTMLAnchorElement>('a[href]')) {
		const raw = link.getAttribute('href')?.trim();
		if (!raw || raw.startsWith('#')) continue;
		try {
			const abs = new URL(raw, window.location.href);
			if (abs.protocol === 'http:' || abs.protocol === 'https:') {
				link.setAttribute('href', abs.toString());
			}
		} catch {
			// keep original href
		}
	}
	const firstTag = container.firstElementChild?.tagName;
	if (!firstTag) return container.innerHTML;

	const ancestorEl = closestElement(range.commonAncestorContainer);
	if (firstTag === 'LI') {
		const listTag = ancestorEl?.closest('ol, ul')?.tagName.toLowerCase() ?? 'ul';
		return `<${listTag}>${container.innerHTML}</${listTag}>`;
	}
	if (firstTag === 'TD' || firstTag === 'TH') {
		return `<table><tbody><tr>${container.innerHTML}</tr></tbody></table>`;
	}
	if (firstTag === 'TR') {
		return `<table><tbody>${container.innerHTML}</tbody></table>`;
	}
	if (firstTag === 'THEAD' || firstTag === 'TBODY' || firstTag === 'TFOOT') {
		return `<table>${container.innerHTML}</table>`;
	}
	return container.innerHTML;
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function closestElement(node: Node | null): Element | null {
	if (!node) return null;
	return node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
}

function isEditable(el: Element | null): boolean {
	if (!el) return false;
	return Boolean(el.closest('input, textarea, [contenteditable="true"], [contenteditable=""]'));
}

function canonicalUrl(): string {
	const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
	const href = link?.href?.trim();
	if (href) {
		try {
			const parsed = new URL(href);
			if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
				return parsed.toString();
			}
		} catch {
			// fall back to current location
		}
	}
	return `${window.location.origin}${window.location.pathname}`;
}

export function attachCopyAttribution(getOptions: () => { label: string; siteName: string }): () => void {
	const onCopy = (event: ClipboardEvent) => {
		if (!event.clipboardData) return;
		const selection = window.getSelection();
		if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;

		const plain = selection.toString();
		if (plain.trim().length < MIN_COPY_CHARS) return;

		const range = selection.getRangeAt(0);
		const startEl = closestElement(range.startContainer);
		const endEl = closestElement(range.endContainer);
		if (isEditable(startEl) || isEditable(endEl)) return;

		const inScope = Boolean(
			startEl?.closest(COPY_SCOPE_SELECTOR) ||
				endEl?.closest(COPY_SCOPE_SELECTOR) ||
				closestElement(range.commonAncestorContainer)?.closest(COPY_SCOPE_SELECTOR)
		);
		if (!inScope) return;

		const url = canonicalUrl();
		const { label, siteName } = getOptions();
		const sourceLabel = label.trim() || 'Source:';
		const linkText = siteName.trim() || window.location.hostname;

		const html = serializeSelectionHtml(range);
		const attribution = `<p>${escapeHtml(sourceLabel)} <a href="${escapeHtml(url)}">${escapeHtml(linkText)}</a></p>`;

		event.clipboardData.setData('text/plain', `${plain}\n\n${sourceLabel} ${linkText} (${url})`);
		event.clipboardData.setData('text/html', `${html}${attribution}`);
		event.preventDefault();
	};

	document.addEventListener('copy', onCopy);
	return () => document.removeEventListener('copy', onCopy);
}
