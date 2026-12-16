<script lang="ts">
	import { lh } from '#lib/i18n/instance';
	import { shopName } from '#lib/shop';
	import { goto, invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { Loader2, MailCheck } from '@lucide/svelte';
	import { m } from '#lib/paraglide/messages';

	let email = $state('');
	let code = $state('');
	let step = $state<'request' | 'verify'>('request');
	let message = $state<string | null>(null);
	let error = $state<string | null>(null);
	let busy = $state(false);

	const nextUrl = $derived.by(() => {
		const next = page.url.searchParams.get('next');
		return next && next.startsWith('/') ? next : lh('/paskyra');
	});

	async function api(path: string, body: Record<string, unknown>) {
		const res = await fetch(`/api/v1${path}`, {
			method: 'POST',
			credentials: 'include',
			headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
			body: JSON.stringify(body)
		});
		const data = await res.json().catch(() => ({}));
		if (!res.ok) throw new Error(data?.detail ?? `Klaida (${res.status})`);
		return data;
	}

	async function requestOtp(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		error = null;
		try {
			await api('/auth/otp/request', { email: email.trim() });
			step = 'verify';
			message = m.login_code_sent();
		} catch (err) {
			error = err instanceof Error ? err.message : m.co_err_send_code();
		} finally {
			busy = false;
		}
	}

	async function verifyOtp(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		error = null;
		try {
			await api('/auth/otp/verify', { email: email.trim(), code: code.trim() });
			await invalidateAll();
			await goto(nextUrl);
		} catch (err) {
			error = err instanceof Error ? err.message : m.co_err_bad_code();
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>{m.nav_login()} — {shopName(page.data.shopConfig)}</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<div class="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
	<div
		class="rounded-2xl border border-card-line bg-card p-6 shadow-xs sm:p-8"
	>
		<h1 class="text-xl font-semibold tracking-tight text-foreground">{m.nav_login()}</h1>
		<p class="mt-1.5 text-sm text-muted-foreground-1">
			{m.login_intro()}
		</p>

		{#if step === 'request'}
			<form class="mt-6 space-y-4" onsubmit={requestOtp}>
				<div>
					<label for="email" class="mb-1.5 block text-sm font-medium text-foreground"
						>{m.form_email()}</label
					>
					<input
						id="email"
						type="email"
						bind:value={email}
						required
						autocomplete="email"
						placeholder={m.login_email_ph()}
						class="block w-full rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-primary-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-focus/25"
					/>
				</div>
				<button
					type="submit"
					disabled={busy || !email.trim()}
					class="flex w-full items-center justify-center gap-x-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50"
				>
					{#if busy}<Loader2 class="size-4 animate-spin" />{/if}
					{m.login_get_code()}
				</button>
			</form>
		{:else}
			<form class="mt-6 space-y-4" onsubmit={verifyOtp}>
				<div
					class="flex items-center gap-x-2 rounded-lg border border-line-2 bg-surface px-3 py-2.5 text-sm text-foreground"
				>
					<MailCheck class="size-4 shrink-0 text-primary" /> {message}
				</div>
				<div>
					<label for="email2" class="mb-1.5 block text-sm font-medium text-foreground"
						>{m.form_email()}</label
					>
					<input
						id="email2"
						type="email"
						bind:value={email}
						required
						autocomplete="email"
						class="block w-full rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-primary-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-focus/25"
					/>
				</div>
				<div>
					<label for="code" class="mb-1.5 block text-sm font-medium text-foreground"
						>{m.login_code()}</label
					>
					<input
						id="code"
						type="text"
						inputmode="numeric"
						bind:value={code}
						required
						autocomplete="one-time-code"
						placeholder="••••••"
						class="block w-full rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-center text-lg font-semibold tracking-[0.3em] text-foreground placeholder:text-muted-foreground focus-visible:border-primary-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-focus/25"
					/>
				</div>
				<button
					type="submit"
					disabled={busy || !code.trim()}
					class="flex w-full items-center justify-center gap-x-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50"
				>
					{#if busy}<Loader2 class="size-4 animate-spin" />{/if}
					{m.nav_login()}
				</button>
				<div class="flex items-center justify-between text-sm">
					<button
						type="button"
						onclick={() => {
							step = 'request';
							code = '';
							error = null;
						}}
						class="text-muted-foreground-1 underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-focus"
						>{m.co_change_email()}</button
					>
					<button
						type="button"
						onclick={async () => {
							error = null;
							try {
								await api('/auth/otp/request', { email: email.trim() });
								message = m.login_code_resent();
							} catch {
								error = m.co_err_send_code();
							}
						}}
						class="font-medium text-foreground underline underline-offset-4 hover:text-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-focus"
						>{m.login_resend()}</button
					>
				</div>
			</form>
		{/if}

		{#if error}
			<p
				role="alert"
				class="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
			>
				{error}
			</p>
		{/if}
	</div>
</div>
