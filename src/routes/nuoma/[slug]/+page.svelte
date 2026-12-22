<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { CalendarDays, Info, ShieldCheck, Store } from '@lucide/svelte';
	import { lh } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';
	import { money, rentalApi, type RentalAvailability, type RentalConsent, type RentalQuote } from '#lib/api/rentals';
	import { shopName } from '#lib/shop';
	import { jsonLd } from '#lib/seo';
	import { safeMarkdown } from '#lib/markdown';

	let { data } = $props();
	const item = $derived(data.item);
	const cfg = $derived(data.settings);
	const descHtml = $derived(safeMarkdown(item.description));

	// ---------- SEO
	const metaTitle = $derived(`${item.seo_title || `${m.rent_title()}: ${item.name}`} — ${shopName(data.shopConfig)}`);
	const metaDesc = $derived(item.seo_description || item.short_description || descHtml.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 160));
	const canonical = $derived(`${data.origin}/nuoma/${item.slug}`);
	const productLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'Product',
			name: item.name,
			description: metaDesc,
			image: item.images.map((i) => i.url),
			url: canonical,
			offers: item.prices.map((p) => ({
				'@type': 'Offer',
				name: m.rent_days({ n: p.days }),
				price: p.price_gross,
				priceCurrency: item.currency,
				availability: 'https://schema.org/InStoreOnly',
				businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut',
				url: canonical
			}))
		})
	);
	const breadcrumbLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: m.ui_home(), item: `${data.origin}/` },
				{ '@type': 'ListItem', position: 2, name: m.rent_title(), item: `${data.origin}/nuoma` },
				{ '@type': 'ListItem', position: 3, name: item.name, item: canonical }
			]
		})
	);

	// ---------- galerija
	let active = $state(0);

	// ---------- datos ir laikai (parduotuvės laiku; BE ISO eilutės turi tos pačios juostos poslinkį)
	const initial = untrack(() => ({ settings: data.settings, me: data.me }));
	const today = (() => {
		const parts = new Intl.DateTimeFormat('en-US', {
			timeZone: initial.settings.timezone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit'
		}).formatToParts(new Date());
		const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
		return `${get('year')}-${get('month')}-${get('day')}`;
	})();
	const addDays = (d: string, n: number) => {
		const x = new Date(`${d}T00:00:00Z`);
		x.setUTCDate(x.getUTCDate() + n);
		return x.toISOString().slice(0, 10);
	};
	const weekday = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
	const maxDate = addDays(today, initial.settings.max_advance_days);
	const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
	const slots = $derived.by(() => {
		const out: string[] = [];
		const step = Math.max(Number(cfg.slot_minutes) || 30, 5);
		for (let t = toMin(cfg.open_time); t <= toMin(cfg.close_time); t += step) {
			out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
		}
		return out;
	});

	let avail = $state<RentalAvailability | null>(null);
	const closed = $derived(new Set(avail?.closed_dates ?? []));
	const isOpen = (d: string) => !!d && cfg.working_weekdays.includes(weekday(d)) && !closed.has(d);
	const busyAt = (d: string, t: string) => {
		const at = `${d}T${t}`;
		return (avail?.busy ?? []).some((b) => b.start.slice(0, 16) <= at && at < b.end.slice(0, 16));
	};
	const nextOpen = (from: string) => {
		let d = from;
		for (let i = 0; i < 60 && !isOpen(d); i++) d = addDays(d, 1);
		return d;
	};

	let pickupDate = $state('');
	let pickupTime = $state('');
	let returnDate = $state('');
	let returnTime = $state('');
	let quote = $state<RentalQuote | null>(null);
	let quoteError = $state('');
	let payment = $state<'minimum' | 'full'>('minimum');

	const busyList = $derived(
		(avail?.busy ?? []).filter((b) => b.end.slice(0, 10) >= today).slice(0, 12)
	);
	const fmt = (iso: string) => `${iso.slice(5, 7)}-${iso.slice(8, 10)} ${iso.slice(11, 16)}`;

	let quoteTimer: ReturnType<typeof setTimeout> | undefined;
	let quoteSeq = 0;
	function requote() {
		clearTimeout(quoteTimer);
		const seq = ++quoteSeq;
		quote = null;
		quoteError = '';
		if (!pickupDate || !returnDate || !pickupTime || !returnTime) return;
		if (!isOpen(pickupDate) || !isOpen(returnDate)) {
			quoteError = m.rent_closed();
			return;
		}
		quoteTimer = setTimeout(async () => {
			try {
				const q = await rentalApi<RentalQuote>('/quote', {
					item_slug: item.slug,
					pickup_at: `${pickupDate}T${pickupTime}`,
					return_at: `${returnDate}T${returnTime}`
				});
				if (seq !== quoteSeq) return;
				quote = q;
				if (!q.available) quoteError = m.rent_unavailable();
			} catch (e) {
				if (seq !== quoteSeq) return;
				quoteError = e instanceof Error ? e.message : String(e);
			}
		}, 200);
	}

	// ---------- užsakymas
	let fullName = $state([initial.me?.first_name, initial.me?.last_name].filter(Boolean).join(' '));
	let phone = $state(initial.me?.phones?.find((p) => p.is_primary)?.phone ?? initial.me?.phones?.[0]?.phone ?? '');
	let notes = $state('');
	let consents = $state<RentalConsent[]>([]);
	let agreed = $state(false);
	let submitting = $state(false);
	let submitError = $state('');
	const payNow = $derived(quote ? (payment === 'full' ? quote.price_gross : quote.min_prepay_gross) : '0');
	const canPayMin = $derived(!!quote && Number(quote.min_prepay_gross) < Number(quote.price_gross));
	const canSubmit = $derived(!!data.me && !!quote?.available && !!fullName.trim() && !!phone.trim() && (agreed || !consents.length) && !submitting);

	async function submit() {
		submitting = true;
		submitError = '';
		try {
			const res = await rentalApi<{ redirect_url: string; order_id: number }>('/bookings', {
				item_slug: item.slug,
				pickup_at: `${pickupDate}T${pickupTime}`,
				return_at: `${returnDate}T${returnTime}`,
				payment: canPayMin ? payment : 'full',
				full_name: fullName.trim(),
				phone: phone.trim(),
				notes: notes.trim(),
				consents: consents.map((c) => ({ kind: c.kind, document_version: c.document_version }))
			});
			window.location.href = res.redirect_url || lh(`/uzsakymas?order=${res.order_id}`);
		} catch (e) {
			submitError = e instanceof Error ? e.message : String(e);
			submitting = false;
			if (submitError.includes('consents')) {
				consents = await rentalApi<RentalConsent[]>('/consents').catch(() => consents);
				agreed = false;
			}
		}
	}

	onMount(async () => {
		const [a, c] = await Promise.all([
			rentalApi<RentalAvailability>(`/items/${encodeURIComponent(item.slug)}/availability?date_from=${today}&date_to=${addDays(today, Math.min(92, data.settings.max_advance_days))}`).catch(() => null),
			rentalApi<RentalConsent[]>('/consents').catch(() => [])
		]);
		avail = a;
		consents = c;
		pickupDate = nextOpen(addDays(today, 1));
		pickupTime = slots[0] ?? '';
		returnDate = nextOpen(addDays(pickupDate, Math.max(1, item.min_days)));
		returnTime = pickupTime;
		requote();
	});

	const input = 'block w-full rounded-lg border border-layer-line bg-layer px-3 py-2 text-sm text-foreground focus:border-primary-focus focus:ring-primary-focus';
</script>

<svelte:head>
	<title>{metaTitle}</title>
	{#if metaDesc}<meta name="description" content={metaDesc} />{/if}
	<link rel="canonical" href={canonical} />
	<meta property="og:title" content={metaTitle} />
	{#if metaDesc}<meta property="og:description" content={metaDesc} />{/if}
	<meta property="og:type" content="product" />
	<meta property="og:url" content={canonical} />
	{#if item.images[0]}<meta property="og:image" content={item.images[0].url} />{/if}
	{@html productLd}
	{@html breadcrumbLd}
</svelte:head>

<div class="mx-auto w-full max-w-340 px-4 py-6 sm:px-6 lg:px-8">
	<nav class="mb-5 text-sm text-muted-foreground-1">
		<a href="/" class="hover:text-primary">{m.ui_home()}</a> /
		<a href={lh('/nuoma')} class="hover:text-primary">{m.rent_title()}</a> /
		<span class="text-foreground">{item.name}</span>
	</nav>

	<div class="grid gap-10 lg:grid-cols-12">
		<div class="lg:col-span-7">
			<div class="aspect-4/3 overflow-hidden rounded-xl border border-card-line bg-surface">
				{#if item.images[active]}
					<img src={item.images[active].url} alt={item.images[active].alt || item.name} class="size-full object-contain" fetchpriority="high" />
				{/if}
			</div>
			{#if item.images.length > 1}
				<div class="mt-3 flex gap-2 overflow-x-auto">
					{#each item.images as img, i (img.url)}
						<button type="button" onclick={() => (active = i)} class="size-16 shrink-0 overflow-hidden rounded-lg border {i === active ? 'border-primary' : 'border-card-line'}" aria-label={img.alt || item.name}>
							<img src={img.url} alt="" loading="lazy" class="size-full object-cover" />
						</button>
					{/each}
				</div>
			{/if}

			{#if item.description}
				<div class="prose prose-sm mt-8 max-w-none text-foreground">{@html descHtml}</div>
			{/if}
			{#if item.specs.length}
				<h2 class="mt-8 font-semibold text-foreground">{m.rent_specs()}</h2>
				<dl class="mt-3 divide-y divide-card-line rounded-xl border border-card-line text-sm">
					{#each item.specs as s, i (i)}
						<div class="flex justify-between gap-4 px-4 py-2"><dt class="text-muted-foreground-1">{s.name}</dt><dd class="text-right text-foreground">{s.value}</dd></div>
					{/each}
				</dl>
			{/if}
		</div>

		<aside class="lg:col-span-5">
			<div class="sticky top-24 space-y-5 rounded-xl border border-card-line bg-card p-5 sm:p-6">
				<div>
					<h1 class="text-2xl font-bold text-foreground">{item.name}</h1>
					{#if item.short_description}<p class="mt-1 text-sm text-muted-foreground-1">{item.short_description}</p>{/if}
				</div>

				<div>
					<h2 class="text-sm font-semibold text-foreground">{m.rent_prices()}</h2>
					<dl class="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
						{#each item.prices as p (p.days)}
							<div class="rounded-lg bg-surface px-3 py-2"><dt class="text-xs text-muted-foreground-1">{m.rent_days({ n: p.days })}</dt><dd class="font-semibold text-foreground">{money(p.price_gross)}</dd></div>
						{/each}
						{#if item.extra_day_gross}
							<div class="rounded-lg bg-surface px-3 py-2"><dt class="text-xs text-muted-foreground-1">{m.rent_extra_day()}</dt><dd class="font-semibold text-foreground">+{money(item.extra_day_gross)}</dd></div>
						{/if}
					</dl>
				</div>

				<p class="flex gap-x-2 text-sm text-foreground"><Store class="mt-0.5 size-4 shrink-0 text-primary" /><span><b>{m.rent_pickup_only()}.</b> {m.rent_hours({ days: m.rent_workdays(), from: cfg.open_time, to: cfg.close_time, address: cfg.pickup_address })}</span></p>

				<fieldset class="space-y-3">
					<legend class="flex items-center gap-x-2 text-sm font-semibold text-foreground"><CalendarDays class="size-4" /> {m.rent_choose()}</legend>
					{#each [{ label: m.rent_pickup(), kind: 'pickup' }, { label: m.rent_return(), kind: 'return' }] as row (row.kind)}
						<div class="grid grid-cols-5 items-center gap-2">
							<span class="col-span-5 text-xs font-medium text-muted-foreground-1 sm:col-span-1">{row.label}</span>
							{#if row.kind === 'pickup'}
								<input type="date" min={today} max={maxDate} bind:value={pickupDate} onchange={() => { if (returnDate <= pickupDate) returnDate = nextOpen(addDays(pickupDate, 1)); requote(); }} class="{input} col-span-3 sm:col-span-2" />
								<select bind:value={pickupTime} onchange={requote} class="{input} col-span-2">
									{#each slots as t (t)}<option value={t} disabled={busyAt(pickupDate, t)}>{t}{busyAt(pickupDate, t) ? ` · ${m.rent_busy_title()}` : ''}</option>{/each}
								</select>
							{:else}
								<input type="date" min={pickupDate || today} bind:value={returnDate} onchange={requote} class="{input} col-span-3 sm:col-span-2" />
								<select bind:value={returnTime} onchange={requote} class="{input} col-span-2">
									{#each slots as t (t)}<option value={t}>{t}</option>{/each}
								</select>
							{/if}
						</div>
					{/each}
					{#if busyList.length}
						<p class="text-xs text-muted-foreground-1">{m.rent_busy_title()}: {busyList.map((b) => `${fmt(b.start)} – ${fmt(b.end)}`).join(' · ')}</p>
					{/if}
				</fieldset>

				{#if quoteError}
					<p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{quoteError}</p>
				{:else if quote}
					<div class="space-y-3 border-t border-card-line pt-4">
						<div class="flex items-baseline justify-between"><span class="text-sm text-muted-foreground-1">{m.rent_total({ days: quote.days })}</span><span class="text-xl font-bold text-foreground">{money(quote.price_gross)}</span></div>
						<div class="space-y-2">
							<span class="text-xs font-medium text-muted-foreground-1">{m.rent_pay_now()}</span>
							{#if canPayMin}
								<label class="flex cursor-pointer gap-x-3 rounded-lg border p-3 text-sm {payment === 'minimum' ? 'border-primary bg-primary/5' : 'border-card-line'}">
									<input type="radio" bind:group={payment} value="minimum" class="mt-0.5 accent-primary" />
									<span><span class="font-medium text-foreground">{m.rent_pay_min({ amount: money(quote.min_prepay_gross) })}</span><span class="block text-xs text-muted-foreground-1">{m.rent_pay_min_hint({ amount: money(Number(quote.price_gross) - Number(quote.min_prepay_gross)) })}</span></span>
								</label>
							{/if}
							<label class="flex cursor-pointer gap-x-3 rounded-lg border p-3 text-sm {payment === 'full' || !canPayMin ? 'border-primary bg-primary/5' : 'border-card-line'}">
								<input type="radio" bind:group={payment} value="full" class="mt-0.5 accent-primary" />
								<span class="font-medium text-foreground">{m.rent_pay_full({ amount: money(quote.price_gross) })}</span>
							</label>
						</div>
						<p class="flex gap-x-2 text-xs text-muted-foreground-1"><ShieldCheck class="size-4 shrink-0" /> {m.rent_deposit_note({ amount: money(quote.deposit_gross) })}</p>
						<p class="flex gap-x-2 text-xs text-muted-foreground-1"><Info class="size-4 shrink-0" /> {m.rent_no_cancel()}</p>
					</div>
				{/if}

				{#if !data.me}
					<a href={lh(`/prisijungti?next=${encodeURIComponent(lh(`/nuoma/${item.slug}`))}`)} class="block w-full rounded-lg bg-primary px-4 py-3 text-center text-sm font-semibold text-primary-foreground hover:bg-primary-hover">{m.rent_login()}</a>
				{:else}
					<div class="grid grid-cols-2 gap-3">
						<label class="block text-xs font-medium text-muted-foreground-1">{m.rent_name()}<input bind:value={fullName} autocomplete="name" class="{input} mt-1" /></label>
						<label class="block text-xs font-medium text-muted-foreground-1">{m.rent_phone()}<input bind:value={phone} type="tel" autocomplete="tel" class="{input} mt-1" /></label>
					</div>
					<label class="block text-xs font-medium text-muted-foreground-1">{m.rent_notes()}<textarea bind:value={notes} rows="2" class="{input} mt-1"></textarea></label>
					{#if consents.length}
						<label class="flex gap-x-2 text-sm text-foreground">
							<input type="checkbox" bind:checked={agreed} class="mt-0.5 accent-primary" />
							<span>{m.rent_agree()}{#each consents as c, i (c.kind)}<a href={c.url || '#'} target="_blank" rel="noopener" class="font-medium underline underline-offset-4 hover:text-primary">{c.name}</a>{i < consents.length - 1 ? m.co_and() : ''}{/each}</span>
						</label>
					{/if}
					{#if submitError}<p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{submitError}</p>{/if}
					<button type="button" disabled={!canSubmit} onclick={submit} class="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50">
						{m.rent_submit({ amount: money(canPayMin ? payNow : quote?.price_gross) })}
					</button>
				{/if}

				{#if item.product_slug}
					<a href={lh(`/p/${item.product_slug}`)} class="block text-center text-sm text-primary hover:underline">{m.rent_also_buy()}</a>
				{/if}
			</div>
		</aside>
	</div>
</div>
