<script lang="ts">
	import type { OrderOut } from '#lib/api/types';
	import { instanceLocale } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';
	import { AlertTriangle, Check, Copy, Package, Truck } from '@lucide/svelte';

	let { order }: { order: OrderOut } = $props();

	const steps = $derived(order.timeline ?? []);
	const currentIdx = $derived(steps.findIndex((s) => !s.done));
	const progress = $derived(order.progress);
	const readyPct = $derived(
		progress && progress.items_total ? Math.round((progress.items_ready / progress.items_total) * 100) : 0
	);
	const shipments = $derived(order.shipments ?? []);
	const showUnits = $derived(
		Boolean(progress && progress.items_total > 1) &&
			!['delivered', 'cancelled', 'accepted'].includes(order.customer_stage ?? '')
	);

	let copiedId = $state<number | null>(null);

	function fmtDate(iso: string): string {
		if (!iso) return '';
		return new Intl.DateTimeFormat(instanceLocale(), {
			dateStyle: 'medium',
			timeZone: 'Europe/Vilnius'
		}).format(new Date(iso));
	}

	async function copy(id: number, text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copiedId = id;
			setTimeout(() => (copiedId = copiedId === id ? null : copiedId), 1500);
		} catch {
			/* naršyklė neleidžia – numeris vis tiek matomas */
		}
	}
</script>

{#if steps.length}
	<section class="rounded-xl border border-card-line bg-card p-5" aria-labelledby="trk-title">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 id="trk-title" class="font-semibold text-foreground">{m.trk_title()}</h2>
			{#if order.customer_stage_label}
				<span class="text-sm font-medium text-primary">{order.customer_stage_label}</span>
			{/if}
		</div>

		{#if order.delayed}
			<div
				class="mt-4 flex gap-x-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-500/20 dark:bg-amber-500/10"
				role="status"
			>
				<AlertTriangle class="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
				<div>
					<p class="font-medium text-amber-900 dark:text-amber-200">{m.trk_delayed()}</p>
					<p class="mt-0.5 text-amber-800 dark:text-amber-300">
						{order.eta_date
							? m.trk_delayed_eta({ date: fmtDate(order.eta_date) })
							: m.trk_delayed_hint()}
					</p>
				</div>
			</div>
		{/if}

		<!-- Etapai -->
		<ol class="mt-5 flex flex-col gap-y-4 sm:flex-row sm:gap-x-2 sm:gap-y-0">
			{#each steps as s, i (s.code)}
				{@const active = i === currentIdx}
				<li class="group flex flex-1 gap-x-3 sm:flex-col sm:gap-x-0">
					<div class="flex items-center sm:w-full">
						<span
							class="flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium transition-colors {s.done
								? 'border-primary bg-primary text-primary-foreground'
								: active
									? 'border-primary text-primary'
									: 'border-card-line text-muted-foreground'}"
							aria-current={active ? 'step' : undefined}
						>
							{#if s.done}<Check class="size-3.5" />{:else}{i + 1}{/if}
						</span>
						{#if i < steps.length - 1}
							<span
								class="ms-2 hidden h-px flex-1 sm:block {s.done ? 'bg-primary' : 'bg-card-line'}"
							></span>
						{/if}
					</div>
					<div class="sm:mt-2 sm:pe-2">
						<p
							class="text-sm {s.done || active
								? 'font-medium text-foreground'
								: 'text-muted-foreground-1'}"
						>
							{s.label}
						</p>
						{#if s.at && s.done}
							<p class="text-xs text-muted-foreground-1">{fmtDate(s.at)}</p>
						{/if}
					</div>
				</li>
			{/each}
		</ol>

		{#if showUnits && progress}
			<div class="mt-5">
				<div class="flex justify-between text-xs text-muted-foreground-1">
					<span>{m.trk_ready({ ready: progress.items_ready, total: progress.items_total })}</span>
					{#if progress.items_shipped}
						<span>{m.trk_shipped({ shipped: progress.items_shipped, total: progress.items_total })}</span>
					{/if}
				</div>
				<div
					class="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-layer-line"
					role="progressbar"
					aria-valuenow={readyPct}
					aria-valuemin={0}
					aria-valuemax={100}
				>
					<div class="rounded-full bg-primary transition-all" style="width: {readyPct}%"></div>
				</div>
			</div>
		{/if}

		{#if order.customer_stage === 'partially_shipped'}
			<p class="mt-3 text-xs text-muted-foreground-1">{m.trk_partial_hint()}</p>
		{/if}
	</section>
{/if}

{#if shipments.length}
	<section class="rounded-xl border border-card-line bg-card p-5" aria-labelledby="trk-shipments">
		<h2 id="trk-shipments" class="flex items-center gap-x-2 font-semibold text-foreground">
			<Truck class="size-4" /> {m.trk_shipments()}
		</h2>
		<ul class="mt-3 divide-y divide-card-line">
			{#each shipments as sh, i (sh.id)}
				<li class="py-3 first:pt-0 last:pb-0">
					<div class="flex flex-wrap items-start justify-between gap-2">
						<div class="min-w-0">
							<p class="text-sm font-medium text-foreground">
								{shipments.length > 1 ? m.trk_parcel_n({ n: i + 1 }) : sh.source_label}
								<span class="font-normal text-muted-foreground-1">· {sh.status_label}</span>
							</p>
							{#if shipments.length > 1}
								<p class="text-xs text-muted-foreground-1">{sh.source_label}</p>
							{/if}
						</div>
						{#if sh.dispatched_at}
							<span class="text-xs text-muted-foreground-1">{fmtDate(sh.dispatched_at)}</span>
						{/if}
					</div>
					{#if sh.tracking_number}
						<div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
							<span class="text-muted-foreground-1"
								>{m.acc_tracking_no()}{sh.carrier ? ` (${sh.carrier})` : ''}:</span
							>
							<span class="min-w-0 font-mono break-all text-foreground">{sh.tracking_number}</span>
							<button
								type="button"
								class="inline-flex items-center gap-x-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground-1 hover:bg-layer-hover hover:text-foreground"
								onclick={() => copy(sh.id, sh.tracking_number)}
								aria-label={m.trk_copy()}
							>
								{#if copiedId === sh.id}<Check class="size-3" /> {m.trk_copied()}{:else}<Copy
										class="size-3"
									/>{/if}
							</button>
						</div>
					{/if}
					{#if sh.pickup_point_name}
						<p class="mt-1 text-xs text-muted-foreground-1">
							{m.trk_pickup_point()}: {sh.pickup_point_name}
						</p>
					{/if}
					{#if sh.items.length && shipments.length > 1}
						<ul class="mt-2 space-y-0.5">
							{#each sh.items as it, j (j)}
								<li class="flex items-center gap-x-1.5 text-xs text-muted-foreground-1">
									<Package class="size-3" />{it.name} × {it.qty}
								</li>
							{/each}
						</ul>
					{/if}
				</li>
			{/each}
		</ul>
	</section>
{/if}
