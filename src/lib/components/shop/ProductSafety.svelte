<script lang="ts">
	import type { EconomicOperatorOut, ProductSafetyOut } from '#lib/api/types';
	import { instanceLocale } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';

	let { safety }: { safety: ProductSafetyOut } = $props();

	const operators = $derived(
		(
			[
				[m.pdp_safety_manufacturer(), safety.manufacturer],
				[m.pdp_safety_responsible(), safety.responsible_person]
			] as [string, EconomicOperatorOut | null][]
		).flatMap(([title, op]) => (op ? [{ title, op }] : []))
	);

	function countryName(code: string): string {
		if (!code) return '';
		try {
			return new Intl.DisplayNames([instanceLocale()], { type: 'region' }).of(code) ?? code;
		} catch {
			return code;
		}
	}

	function noticeTitle(kind: string): string {
		return kind === 'ingredients' ? m.pdp_safety_ingredients() : m.pdp_safety_warnings();
	}

	function siteLabel(url: string): string {
		return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
	}
</script>

<div class="space-y-6 text-sm">
	{#if operators.length}
		<div class="grid gap-4 sm:grid-cols-2">
			{#each operators as { title, op } (title)}
				<address class="not-italic rounded-xl border border-layer-line bg-layer p-4">
					<p class="mb-2 text-xs uppercase tracking-wide text-muted-foreground-1">{title}</p>
					<p class="font-medium text-foreground">{op.name}</p>
					{#if op.address}
						<p class="mt-1 whitespace-pre-line text-muted-foreground-1">{op.address}</p>
					{/if}
					{#if op.country_code}
						<p class="text-muted-foreground-1">{countryName(op.country_code)}</p>
					{/if}
					<div class="mt-2 space-y-0.5">
						{#if op.email}
							<p>
								<a class="text-foreground underline underline-offset-4" href="mailto:{op.email}"
									>{op.email}</a
								>
							</p>
						{/if}
						{#if op.phone}
							<p>
								<a class="text-foreground underline underline-offset-4" href="tel:{op.phone}"
									>{op.phone}</a
								>
							</p>
						{/if}
						{#if op.url}
							<p>
								<a
									class="text-foreground underline underline-offset-4"
									href={op.url}
									target="_blank"
									rel="nofollow noopener noreferrer">{siteLabel(op.url)}</a
								>
							</p>
						{/if}
					</div>
				</address>
			{/each}
		</div>
	{/if}

	{#each safety.notices as notice (notice.kind)}
		<div>
			<p class="mb-1 font-medium text-foreground">{noticeTitle(notice.kind)}</p>
			<p class="whitespace-pre-line text-muted-foreground-1">{notice.text}</p>
		</div>
	{/each}
</div>
