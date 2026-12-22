const MIN_COPY_CHARS = 120;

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

		const inProse = Boolean(
			startEl?.closest('.prose') ||
				endEl?.closest('.prose') ||
				closestElement(range.commonAncestorContainer)?.closest('.prose')
		);
		if (!inProse) return;

		const url = canonicalUrl();
		const { label, siteName } = getOptions();
		const sourceLabel = label.trim() || 'Source:';
		const linkText = siteName.trim() || window.location.hostname;

		const container = document.createElement('div');
		container.appendChild(range.cloneContents());
		const attribution = `<p>${escapeHtml(sourceLabel)} <a href="${escapeHtml(url)}">${escapeHtml(linkText)}</a></p>`;

		event.clipboardData.setData('text/plain', `${plain}\n\n${sourceLabel} ${linkText} (${url})`);
		event.clipboardData.setData('text/html', `${container.innerHTML}${attribution}`);
		event.preventDefault();
	};

	document.addEventListener('copy', onCopy);
	return () => document.removeEventListener('copy', onCopy);
}
