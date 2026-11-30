<script lang="ts">
	import { page } from '$app/state';
	import {
		LayoutGrid,
		User,
		Package,
		MapPin,
		Gift,
		Mail,
		Undo2,
		CircleHelp
	} from '@lucide/svelte';
	import { m } from '#lib/paraglide/messages';

	const items = [
		{ href: '/paskyra', label: m.acc_overview(), icon: LayoutGrid, exact: true },
		{ href: '/paskyra/informacija', label: m.acc_info(), icon: User },
		{ href: '/paskyra/uzsakymai', label: m.nav_orders(), icon: Package },
		{ href: '/paskyra/adresai', label: m.acc_addresses(), icon: MapPin },
		{ href: '/paskyra/dovanu-korteles', label: m.acc_gift_cards(), icon: Gift },
		{ href: '/paskyra/naujienlaiskis', label: m.acc_newsletter(), icon: Mail },
		{ href: '/paskyra/grazinimai', label: m.acc_returns(), icon: Undo2 },
		{ href: '/pagalba', label: m.nav_help(), icon: CircleHelp }
	];

	const path = $derived(page.url.pathname.replace(/\/+$/, '') || '/');
</script>

<nav class="flex flex-col gap-y-1">
	{#each items as item (item.href)}
		{@const active = item.exact ? path === item.href : path.startsWith(item.href)}
		<a
			href={item.href}
			class="flex items-center gap-x-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors {active
				? 'bg-primary/10 text-primary'
				: 'text-muted-foreground-1 hover:bg-layer-hover hover:text-foreground'}"
			aria-current={active ? 'page' : undefined}
		>
			<item.icon class="size-4 shrink-0" />
			{item.label}
		</a>
	{/each}
</nav>
