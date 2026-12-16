<script lang="ts">
	import { page } from '$app/state';
	import { shopName } from '#lib/shop';
	import {
		CalendarClock,
		CircleCheck,
		FileText,
		Package,
		Truck,
		Undo2,
		Wallet
	} from '@lucide/svelte';
	import MissingFeature from '#lib/components/ui/MissingFeature.svelte';
	import { lh } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';
</script>

<svelte:head>
	<title>{m.help_returns()} — {shopName(page.data.shopConfig)}</title>
</svelte:head>

<div class="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
	<h1 class="flex items-center gap-x-2 text-2xl font-bold text-foreground">
		<Undo2 class="size-6" /> {m.help_returns()}
	</h1>
	<p class="mt-1 text-sm text-muted-foreground-1">
		{m.rp_intro()}
	</p>

	<!-- Eiga -->
	<div class="mt-8">
		<h2 class="text-sm font-semibold uppercase tracking-wide text-muted-foreground-1">
			{m.rp_how()}
		</h2>
		<ol class="mt-4 space-y-4">
			{#each [
				{
					icon: FileText,
					title: m.rp_s1(),
					desc: m.rp_s1_desc()
				},
				{
					icon: CircleCheck,
					title: m.rp_s2(),
					desc: m.rp_s2_desc()
				},
				{
					icon: Truck,
					title: m.rp_s3(),
					desc: m.rp_s3_desc()
				},
				{
					icon: Package,
					title: m.rp_s4(),
					desc: m.rp_s4_desc()
				},
				{
					icon: Wallet,
					title: m.rp_s5(),
					desc: m.rp_s5_desc()
				}
			] as step, i}
				<li class="flex items-start gap-x-4">
					<span
						class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10"
					>
						<step.icon class="size-4 text-primary" />
					</span>
					<div>
						<p class="text-sm font-semibold text-foreground">
							{i + 1}. {step.title}
						</p>
						<p class="mt-0.5 text-sm text-muted-foreground-1">{step.desc}</p>
					</div>
				</li>
			{/each}
		</ol>
	</div>

	<!-- Taisyklės -->
	<div class="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
		<div class="rounded-xl border border-card-line bg-card p-5">
			<h3 class="flex items-center gap-x-2 font-semibold text-foreground">
				<CalendarClock class="size-4 text-primary" /> {m.rp_terms()}
			</h3>
			<ul class="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground-1">
				<li>{m.rp_t1()}</li>
				<li>
					{m.rp_t2()}
				</li>
				<li>{m.rp_t3()}</li>
			</ul>
		</div>
		<div class="rounded-xl border border-card-line bg-card p-5">
			<h3 class="flex items-center gap-x-2 font-semibold text-foreground">
				<Package class="size-4 text-primary" /> {m.rp_conditions()}
			</h3>
			<ul class="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground-1">
				<li>{m.rp_c1()}</li>
				<li>
					{m.rp_c2()}
				</li>
				<li>
					{m.rp_c3()}
				</li>
			</ul>
		</div>
	</div>

	<!-- CTA -->
	<div class="mt-8 flex flex-wrap items-center gap-3">
		<a
			href={lh('/paskyra/grazinimai/naujas')}
			class="inline-flex items-center gap-x-1.5 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
		>
			<Undo2 class="size-4" /> {m.rp_start()}
		</a>
		<a
			href={lh('/paskyra/grazinimai')}
			class="inline-flex items-center rounded-lg border border-layer-line px-5 py-3 text-sm font-medium text-foreground hover:bg-layer-hover"
		>
			{m.help_my_returns()}
		</a>
		<MissingFeature
			feature="Automatinis prekių keitimas (exchange) — šiuo metu grąžinimas + naujas užsakymas"
		/>
	</div>
</div>
