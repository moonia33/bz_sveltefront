<script lang="ts">
	import { shopName } from '#lib/shop';
	import { invalidateAll } from '$app/navigation';
	import MissingFeature from '#lib/components/ui/MissingFeature.svelte';
	import { instanceLocale, lh } from '#lib/i18n/instance';
	import { m } from '#lib/paraglide/messages';
	import { Check, Save } from '@lucide/svelte';

	let { data } = $props();
	const me = $derived(data.me);

	let firstName = $state(data.me.first_name ?? '');
	let lastName = $state(data.me.last_name ?? '');
	let phone = $state(
		data.me.phones?.find((p) => p.is_primary)?.phone ?? data.me.phones?.[0]?.phone ?? ''
	);
	let saving = $state(false);
	let saved = $state(false);
	let error = $state('');

	async function save() {
		saving = true;
		error = '';
		saved = false;
		try {
			const res = await fetch('/api/v1/auth/me', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					first_name: firstName.trim(),
					last_name: lastName.trim(),
					phone: phone.trim()
				})
			});
			if (!res.ok) {
				const b = await res.json().catch(() => ({}));
				throw new Error(b?.detail || m.acc_err_save());
			}
			saved = true;
			await invalidateAll();
		} catch (e) {
			error = e instanceof Error ? e.message : m.acc_err_save();
		} finally {
			saving = false;
		}
	}

	// Sutikimai — PUT /auth/consents {items:[{key, accepted}]}
	let consentsSaving = $state<string | null>(null);
	async function toggleConsent(key: string, accepted: boolean) {
		consentsSaving = key;
		try {
			await fetch('/api/v1/auth/consents', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ items: [{ key, accepted }] })
			});
			await invalidateAll();
		} finally {
			consentsSaving = null;
		}
	}
</script>

<svelte:head>
	<title>{m.acc_info()} — {shopName(data.shopConfig)}</title>
</svelte:head>

<h1 class="text-2xl font-bold text-foreground">{m.acc_info()}</h1>
<p class="mt-1 text-sm text-muted-foreground-1">
	{m.acc_info_hint()}
</p>

<div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
	<!-- Profilis -->
	<div class="rounded-xl border border-card-line bg-card p-5">
		<h2 class="font-semibold text-foreground">{m.acc_profile()}</h2>
		<form class="mt-4 space-y-4" onsubmit={(e) => { e.preventDefault(); save(); }}>
			<div class="grid grid-cols-2 gap-3">
				<div>
					<label for="pf-first" class="mb-1 block text-xs font-medium text-muted-foreground-1"
						>{m.form_first_name()}</label
					>
					<input
						id="pf-first"
						type="text"
						bind:value={firstName}
						class="w-full rounded-lg border border-layer-line bg-layer px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-hidden"
					/>
				</div>
				<div>
					<label for="pf-last" class="mb-1 block text-xs font-medium text-muted-foreground-1"
						>{m.form_last_name()}</label
					>
					<input
						id="pf-last"
						type="text"
						bind:value={lastName}
						class="w-full rounded-lg border border-layer-line bg-layer px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-hidden"
					/>
				</div>
			</div>
			<div>
				<label for="pf-phone" class="mb-1 block text-xs font-medium text-muted-foreground-1"
					>{m.form_phone()}</label
				>
				<input
					id="pf-phone"
					type="tel"
					bind:value={phone}
					placeholder="+370 600 00000"
					class="w-full rounded-lg border border-layer-line bg-layer px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-hidden"
				/>
			</div>
			<div>
				<label for="pf-email" class="mb-1 block text-xs font-medium text-muted-foreground-1"
					>{m.form_email()}</label
				>
				<input
					id="pf-email"
					type="email"
					value={me.email}
					disabled
					class="w-full cursor-not-allowed rounded-lg border border-layer-line bg-muted px-3 py-2.5 text-sm text-muted-foreground-1"
				/>
				<p class="mt-1 flex items-center gap-x-1.5 text-xs text-muted-foreground-1">
					{m.acc_email_locked()}
					<MissingFeature compact feature="El. pašto keitimas" />
				</p>
			</div>
			{#if error}
				<p class="text-sm text-red-600 dark:text-red-400">{error}</p>
			{/if}
			<div class="flex items-center gap-x-3">
				<button
					type="submit"
					disabled={saving}
					class="inline-flex items-center gap-x-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
				>
					<Save class="size-4" /> {saving ? m.ui_saving() : m.ui_save()}
				</button>
				{#if saved}
					<span class="inline-flex items-center gap-x-1 text-sm text-green-600 dark:text-green-400">
						<Check class="size-4" /> {m.ui_saved()}
					</span>
				{/if}
			</div>
		</form>
	</div>

	<!-- Sutikimai -->
	<div class="rounded-xl border border-card-line bg-card p-5">
		<h2 class="font-semibold text-foreground">{m.acc_consents()}</h2>
		<p class="mt-1 text-xs text-muted-foreground-1">
			{m.acc_consents_hint()}
		</p>
		<ul class="mt-4 space-y-3">
			{#each me.consents ?? [] as c (c.key)}
				<li
					class="flex items-start justify-between gap-x-3 rounded-lg border border-layer-line p-3"
				>
					<div class="min-w-0">
						<p class="text-sm font-medium text-foreground">
							{c.name}
							{#if c.required}
								<span class="text-xs font-normal text-muted-foreground-1">{m.acc_required()}</span>
							{/if}
						</p>
						<p class="mt-0.5 text-xs text-muted-foreground-1">
							{#if c.accepted}
								{c.accepted_at
									? m.acc_accepted_on({ date: new Date(c.accepted_at).toLocaleDateString(instanceLocale(), { timeZone: 'Europe/Vilnius' }) })
									: m.acc_accepted()}
							{:else}
								{c.revoked_at
									? m.acc_revoked_on({ date: new Date(c.revoked_at).toLocaleDateString(instanceLocale(), { timeZone: 'Europe/Vilnius' }) })
									: m.acc_not_accepted()}
							{/if}
						</p>
					</div>
					{#if c.required}
						<span class="text-xs text-muted-foreground-1">{m.acc_cannot_revoke()}</span>
					{:else}
						<button
							type="button"
							disabled={consentsSaving === c.key}
							onclick={() => toggleConsent(c.key, !c.accepted)}
							class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors {c.accepted
								? 'bg-primary'
								: 'bg-layer-line'} disabled:opacity-50"
							role="switch"
							aria-checked={c.accepted}
							aria-label={c.name}
						>
							<span
								class="inline-block size-4 transform rounded-full bg-white transition-transform {c.accepted
									? 'translate-x-6'
									: 'translate-x-1'}"
							></span>
						</button>
					{/if}
				</li>
			{/each}
		</ul>
		<a
			href={lh('/paskyra/naujienlaiskis')}
			class="mt-4 inline-block text-sm font-medium text-primary hover:underline"
			>{m.acc_newsletter_settings()}</a
		>
	</div>
</div>
