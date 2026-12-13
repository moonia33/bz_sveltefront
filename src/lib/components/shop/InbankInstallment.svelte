<script lang="ts">
	import { browser } from '$app/env';
	import { ChevronDown, CreditCard } from '@lucide/svelte';
	import type { InbankCalculationOut } from '#lib/api/types';
	import { instanceLocale } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';

	const MIN_AMOUNT = 100;
	const MAX_AMOUNT = 10000;
	const DEFAULT_PERIOD = 24;
	const TERMS = [12, 24, 36, 48, 60] as const;

	// Naršyklės podėlis pagal (suma:terminas), kad keičiant variantą ar terminą
	// nereikėtų kartoti tų pačių užklausų ir nebūtų pasiektas BE rate limit (429).
	const cache = new Map<string, InbankCalculationOut>();

	let { amount = 0 }: { amount?: number } = $props();

	const locale = instanceLocale();
	const isLt = locale === 'lt';
	const normalizedAmount = $derived(
		Number.isFinite(amount) ? Math.round(amount * 100) / 100 : 0
	);
	const eligible = $derived(
		isLt && normalizedAmount >= MIN_AMOUNT && normalizedAmount <= MAX_AMOUNT
	);

	let period = $state<number>(DEFAULT_PERIOD);
	let calc = $state<InbankCalculationOut | null>(null);
	let status = $state<'idle' | 'loading' | 'ready' | 'hidden'>('idle');
	let updating = $state(false);

	const eurFmt = new Intl.NumberFormat('lt-LT', {
		style: 'currency',
		currency: 'EUR',
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});
	const pctFmt = new Intl.NumberFormat('lt-LT', {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2
	});

	function fmtEur(v: number | string | null | undefined): string {
		const n = Number(v ?? 0);
		return eurFmt.format(Number.isFinite(n) ? n : 0);
	}

	function fmtPct(v: number | string | null | undefined): string {
		const n = Number(v ?? 0);
		return pctFmt.format(Number.isFinite(n) ? n : 0);
	}

	$effect(() => {
		if (!eligible) {
			calc = null;
			status = 'hidden';
			updating = false;
			return;
		}
		if (!browser) return;

		const amountStr = normalizedAmount.toFixed(2);
		const key = `${amountStr}:${period}`;
		const hit = cache.get(key);
		if (hit) {
			calc = hit;
			status = 'ready';
			updating = false;
			return;
		}

		const ctrl = new AbortController();
		if (calc) {
			updating = true;
		} else {
			status = 'loading';
		}

		fetch(
			`/api/v1/payments/inbank/calculation?amount=${encodeURIComponent(amountStr)}&period=${period}`,
			{
				headers: { Accept: 'application/json' },
				signal: ctrl.signal
			}
		)
			.then(async (res) => {
				if (ctrl.signal.aborted) return;
				if (res.ok) {
					const data = (await res.json()) as InbankCalculationOut;
					cache.set(key, data);
					calc = data;
					status = 'ready';
					return;
				}
				// 422 (už ribų), 503 (Inbank nesukonfigūruotas) — tyliai slepiame bloką.
				// 429 (rate limit) — paliekame ankstesnį skaičiavimą, jei turime.
				if (res.status === 429 && calc) {
					status = 'ready';
					return;
				}
				calc = null;
				status = 'hidden';
			})
			.catch(() => {
				if (ctrl.signal.aborted) return;
				if (!calc) status = 'hidden';
			})
			.finally(() => {
				if (!ctrl.signal.aborted) updating = false;
			});

		return () => ctrl.abort();
	});

	const example = $derived(calc?.representative_example ?? null);
	const monthlyVal = $derived(example?.monthly_payment ?? calc?.monthly_payment ?? 0);
	const aprVal = $derived.by<number | null>(() => {
		if (example?.apr_pct != null && Number.isFinite(Number(example.apr_pct))) {
			return Number(example.apr_pct);
		}
		if (
			calc?.credit_cost_rate_annual != null &&
			Number.isFinite(Number(calc.credit_cost_rate_annual))
		) {
			const raw = Number(calc.credit_cost_rate_annual);
			return raw <= 1 ? raw * 100 : raw;
		}
		return null;
	});
	const totalVal = $derived(example?.total_repayable ?? calc?.total_cost ?? 0);
	const effectivePeriod = $derived(calc?.period ?? period);
</script>

{#if eligible && status !== 'hidden'}
	<div
		class="mt-6 min-h-[70px] rounded-xl border border-layer-line bg-layer px-4 py-3 text-left transition-opacity {updating
			? 'opacity-65'
			: ''}"
	>
		{#if status === 'ready' && calc}
			<details class="group">
				<summary
					class="flex cursor-pointer list-none items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-primary-focus rounded-md [&::-webkit-details-marker]:hidden"
				>
					<div class="min-w-0">
						<p class="flex items-center gap-2 text-sm font-medium text-foreground">
							<CreditCard class="size-4 shrink-0 text-muted-foreground-1" aria-hidden="true" />
							<span>{m.pdp_inbank_from({ amount: fmtEur(monthlyVal) })}</span>
						</p>
						<p class="mt-0.5 ps-6 text-xs text-muted-foreground-1">
							{#if aprVal !== null}
								{m.pdp_inbank_summary({
									period: effectivePeriod,
									apr: fmtPct(aprVal),
									total: fmtEur(totalVal)
								})}
							{:else}
								{m.pdp_inbank_months({ n: effectivePeriod })} · {fmtEur(totalVal)}
							{/if}
						</p>
					</div>
					<span
						class="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground-1 transition-colors group-hover:text-foreground"
					>
						{m.pdp_inbank_more()}
						<ChevronDown
							class="size-3.5 transition-transform group-open:rotate-180"
							aria-hidden="true"
						/>
					</span>
				</summary>

				<div class="mt-3 border-t border-line-1 pt-3 space-y-3">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-xs font-medium text-foreground">{m.pdp_inbank_term()}</span>
						<div class="flex flex-wrap gap-1.5" role="group" aria-label={m.pdp_inbank_term()}>
							{#each TERMS as term (term)}
								<button
									type="button"
									aria-pressed={effectivePeriod === term}
									onclick={() => (period = term)}
									class="rounded-md border px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-primary-focus {effectivePeriod ===
									term
										? 'border-primary bg-primary text-primary-foreground'
										: 'border-layer-line bg-layer text-layer-foreground hover:bg-layer-hover'}"
								>
									{m.pdp_inbank_months({ n: term })}
								</button>
							{/each}
						</div>
					</div>

					<div>
						<p class="text-xs font-medium text-foreground">{m.pdp_inbank_example_title()}</p>
						<dl class="mt-2 space-y-1 text-xs">
							<div class="flex justify-between gap-3">
								<dt class="text-muted-foreground-1">{m.pdp_inbank_amount()}</dt>
								<dd class="font-medium text-foreground">{fmtEur(calc.amount)}</dd>
							</div>
							<div class="flex justify-between gap-3">
								<dt class="text-muted-foreground-1">{m.pdp_inbank_monthly()}</dt>
								<dd class="font-medium text-foreground">{fmtEur(monthlyVal)}</dd>
							</div>
							{#if example}
								<div class="flex justify-between gap-3">
									<dt class="text-muted-foreground-1">{m.pdp_inbank_interest()}</dt>
									<dd class="font-medium text-foreground">
										{fmtPct(example.interest_rate_annual_pct)} %
									</dd>
								</div>
								<div class="flex justify-between gap-3">
									<dt class="text-muted-foreground-1">{m.pdp_inbank_admin_fee()}</dt>
									<dd class="font-medium text-foreground">
										{fmtEur(example.admin_fee_monthly)} ({fmtPct(example.admin_fee_pct)} %)
									</dd>
								</div>
								<div class="flex justify-between gap-3">
									<dt class="text-muted-foreground-1">{m.pdp_inbank_contract_fee()}</dt>
									<dd class="font-medium text-foreground">{fmtEur(example.contract_fee)}</dd>
								</div>
							{/if}
							{#if aprVal !== null}
								<div class="flex justify-between gap-3">
									<dt class="text-muted-foreground-1">{m.pdp_inbank_apr()}</dt>
									<dd class="font-medium text-foreground">{fmtPct(aprVal)} %</dd>
								</div>
							{/if}
							<div class="flex justify-between gap-3 border-t border-line-1 pt-1.5">
								<dt class="font-medium text-foreground">{m.pdp_inbank_total()}</dt>
								<dd class="font-semibold text-foreground">{fmtEur(totalVal)}</dd>
							</div>
						</dl>
					</div>

					<p class="text-[11px] leading-relaxed text-muted-foreground-2">
						{m.pdp_inbank_note()}
					</p>
				</div>
			</details>
		{:else}
			<!-- Rezervuota vieta kol skaičiuojama po hidratacijos (CLS = 0) -->
			<div class="space-y-2 py-0.5" aria-hidden="true">
				<div class="h-4 w-44 animate-pulse rounded bg-surface"></div>
				<div class="h-3 w-56 animate-pulse rounded bg-surface"></div>
			</div>
		{/if}
	</div>
{/if}
