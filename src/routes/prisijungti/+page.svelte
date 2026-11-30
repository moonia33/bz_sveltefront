<script lang="ts">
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
		return next && next.startsWith('/') ? next : '/paskyra';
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
	<title>{m.nav_login()} — Baltijos Žvynas</title>
</svelte:head>

<div class="mx-auto max-w-md px-4 py-16 sm:px-6">
	<div
		class="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8 dark:border-neutral-700 dark:bg-neutral-900"
	>
		<h1 class="text-xl font-bold text-gray-900 dark:text-white">{m.nav_login()}</h1>
		<p class="mt-1 text-sm text-gray-500 dark:text-neutral-400">
			{m.login_intro()}
		</p>

		{#if step === 'request'}
			<form class="mt-6 space-y-4" onsubmit={requestOtp}>
				<div>
					<label for="email" class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-neutral-300"
						>{m.form_email()}</label
					>
					<input
						id="email"
						type="email"
						bind:value={email}
						required
						autocomplete="email"
						placeholder={m.login_email_ph()}
						class="block w-full rounded-lg border-gray-200 px-3 py-2.5 text-sm focus:border-primary-focus focus:ring-primary-focus dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
					/>
				</div>
				<button
					type="submit"
					disabled={busy || !email.trim()}
					class="flex w-full items-center justify-center gap-x-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
				>
					{#if busy}<Loader2 class="size-4 animate-spin" />{/if}
					{m.login_get_code()}
				</button>
			</form>
		{:else}
			<form class="mt-6 space-y-4" onsubmit={verifyOtp}>
				<div
					class="flex items-center gap-x-2 rounded-lg bg-green-50 px-3 py-2.5 text-sm text-green-800 dark:bg-green-500/10 dark:text-green-400"
				>
					<MailCheck class="size-4 shrink-0" /> {message}
				</div>
				<div>
					<label for="email2" class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-neutral-300"
						>{m.form_email()}</label
					>
					<input
						id="email2"
						type="email"
						bind:value={email}
						required
						autocomplete="email"
						class="block w-full rounded-lg border-gray-200 px-3 py-2.5 text-sm focus:border-primary-focus focus:ring-primary-focus dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
					/>
				</div>
				<div>
					<label for="code" class="mb-1.5 block text-sm font-medium text-gray-700 dark:text-neutral-300"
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
						class="block w-full rounded-lg border-gray-200 px-3 py-2.5 text-center text-lg font-semibold tracking-[0.3em] focus:border-primary-focus focus:ring-primary-focus dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
					/>
				</div>
				<button
					type="submit"
					disabled={busy || !code.trim()}
					class="flex w-full items-center justify-center gap-x-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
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
						class="text-gray-500 underline hover:text-gray-700 dark:text-neutral-400"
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
						class="text-primary underline">{m.login_resend()}</button
					>
				</div>
			</form>
		{/if}

		{#if error}
			<p class="mt-4 rounded-lg bg-primary-100 px-3 py-2.5 text-sm text-primary dark:bg-primary-100/10 dark:text-primary">
				{error}
			</p>
		{/if}
	</div>
</div>
