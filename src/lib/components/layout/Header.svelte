<script lang="ts">
	import {
		ChevronDown,
		Gift,
		Heart,
		HelpCircle,
		House,
		Info,
		Layers,
		LayoutGrid,
		MapPin,
		Moon,
		Package,
		Percent,
		Phone,
		Search,
		ShoppingCart,
		Star,
		Store,
		Sun,
		Tag,
		ThumbsUp,
		Truck,
		User
	} from '@lucide/svelte';
	import { page } from '$app/state';
	import { m } from '#lib/paraglide/messages';
	import { fade } from 'svelte/transition';
	import { lh } from '#lib/i18n/instance';
	import { alternateUrls, type AltPaths } from '#lib/seo/hreflang';
	import type {
		CartOut,
		CategoryOut,
		MeOut,
		NavItemOut,
		NavigationOut,
		ShopConfigOut
	} from '#lib/api/types';
	import { shopLogoDarkUrl, shopLogoUrl, shopName as getShopName } from '#lib/shop';
	import CatalogMenu from './CatalogMenu.svelte';
	import BottomTabBar from './BottomTabBar.svelte';
	import MiniCart from './MiniCart.svelte';
	import MobileDrawer from './MobileDrawer.svelte';
	import SearchModal from './SearchModal.svelte';

	let {
		categories = [],
		cart = null,
		me = null,
		favoriteCount = 0,
		navigation = null,
		shopConfig = null
	}: {
		categories?: CategoryOut[];
		cart?: CartOut | null;
		me?: MeOut | null;
		favoriteCount?: number;
		navigation?: NavigationOut | null;
		shopConfig?: ShopConfigOut | null;
	} = $props();

	const logoUrl = $derived(shopLogoUrl(shopConfig));
	const logoDarkUrl = $derived(shopLogoDarkUrl(shopConfig));
	const shopName = $derived(getShopName(shopConfig));

	let cartOpen = $state(false);
	let drawerOpen = $state(false);
	let accountOpen = $state(false);
	let accountBox = $state<HTMLDivElement | null>(null);
	let navBox = $state<HTMLDivElement | null>(null);
	let openNavId = $state<number | null>(null);
	let searchOpen = $state(false);

	const cartCount = $derived(cart?.items?.reduce((sum, i) => sum + i.qty, 0) ?? 0);

	// Fallback'as, jei /cms/navigation nepasiekiamas — identiškas ankstesniam
	// hardkodintam meniu, kad storefront niekada neliktų be navigacijos.
	const FALLBACK_ITEMS: NavItemOut[] = [
		{
			id: -1, kind: 'preset', label: m.nav_deals(),
			url: '/akcijos', icon: 'percent', badge: '',
			highlight: false, new_tab: false, show_in: 'all', children: []
		},
		{
			id: -2, kind: 'preset', label: m.nav_news(),
			url: '/naujienos', icon: 'package', badge: '',
			highlight: false, new_tab: false, show_in: 'all', children: []
		},
		{
			id: -6, kind: 'preset', label: m.nav_outlet(),
			url: '/ispardavimas', icon: 'tag', badge: '',
			highlight: true, new_tab: false, show_in: 'all', children: []
		},
		{
			id: -9, kind: 'preset', label: m.nav_activities(),
			url: '/veiklos', icon: 'layers', badge: '',
			highlight: false, new_tab: false, show_in: 'all', children: []
		},
		{
			id: -7, kind: 'preset', label: m.nav_brands(),
			url: '/gamintojai', icon: 'star', badge: '',
			highlight: false, new_tab: false, show_in: 'all', children: []
		},
		{
			id: -8, kind: 'preset', label: m.nav_collections(),
			url: '/kolekcijos', icon: 'layers', badge: '',
			highlight: false, new_tab: false, show_in: 'all', children: []
		},
		{
			id: -4, kind: 'preset', label: m.nav_help(),
			url: '/pagalba', icon: 'info', badge: '',
			highlight: false, new_tab: false, show_in: 'all', children: []
		},
		{
			id: -5, kind: 'preset', label: m.nav_stores(),
			url: '/parduotuves', icon: 'map-pin', badge: '',
			highlight: false, new_tab: false, show_in: 'all', children: []
		}
	];

	const navItems = $derived(
		navigation?.items?.length ? navigation.items : FALLBACK_ITEMS
	);
	// Desktop juosta nerodo mobile-only item'ų; drawer'is — atvirkščiai.
	const desktopNavItems = $derived(
		navItems.filter((i) => i.show_in !== 'mobile')
	);
	const promoMessages = $derived(
		navigation?.promo_messages ??
			(navigation?.promo?.label
				? [{ id: navigation.promo.id, text: navigation.promo.label, url: navigation.promo.url, new_tab: navigation.promo.new_tab }]
				: [])
	);
	let promoIndex = $state(0);
	let promoHovered = $state(false);
	let promoFocused = $state(false);
	const promoPaused = $derived(promoHovered || promoFocused);
	const promo = $derived(promoMessages.length ? promoMessages[promoIndex % promoMessages.length] : null);
	$effect(() => {
		const count = promoMessages.length;
		if (count < 2 || promoPaused) return;
		const timer = setInterval(() => (promoIndex = (promoIndex + 1) % count), 5000);
		return () => clearInterval(timer);
	});
	const locales = $derived(shopConfig?.locales ?? []);
	// Perjungiklis veda į tą patį puslapį kita kalba, jei jis žinomas; kitaip – į domeno pradžią.
	const localeHref = $derived.by((): Record<string, string> => {
		const paths = page.data.hreflang as AltPaths | null | undefined;
		if (page.status !== 200 || (paths === undefined && page.route.id?.includes('['))) return {};
		return Object.fromEntries(
			alternateUrls(locales, paths ?? null, page.url.pathname, page.url.search).map((a) => [a.language_code, a.href])
		);
	});
	const LANG_NAMES: Record<string, string> = {
		lt: 'Lietuvių',
		en: 'English',
		pl: 'Polski',
		lv: 'Latviešu',
		et: 'Eesti',
		de: 'Deutsch'
	};

	const ICONS: Record<string, typeof Percent> = {
		percent: Percent,
		'thumbs-up': ThumbsUp,
		package: Package,
		'layout-grid': LayoutGrid,
		store: Store,
		info: Info,
		'map-pin': MapPin,
		layers: Layers,
		'help-circle': HelpCircle,
		gift: Gift,
		truck: Truck,
		phone: Phone,
		heart: Heart,
		user: User,
		'shopping-cart': ShoppingCart,
		tag: Tag,
		star: Star,
		house: House
	};

	const navPill =
		'py-2 px-3 flex items-center gap-x-1.5 text-sm whitespace-nowrap text-navbar-nav-foreground rounded-full hover:bg-navbar-nav-hover focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-primary-focus';
	const widgetBtn =
		'flex flex-col justify-center items-center gap-1 min-w-10 sm:min-w-14 min-h-8 text-xs rounded-full text-foreground hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-primary-focus';

	function toggleTheme() {
		const dark = document.documentElement.classList.toggle('dark');
		document.cookie = `theme=${dark ? 'dark' : 'light'}; path=/; max-age=31536000; samesite=lax`;
	}

	function onWindowClick(e: MouseEvent) {
		if (accountBox && !accountBox.contains(e.target as Node)) accountOpen = false;
		if (navBox && !navBox.contains(e.target as Node)) openNavId = null;
	}
</script>

<svelte:window onclick={onWindowClick} />

{#if promo || locales.length > 1}
<div class="bg-navbar-inverse text-white dark:bg-surface dark:text-foreground dark:border-b dark:border-line-2">
	<div
		class="mx-auto flex max-w-340 items-center justify-center gap-x-2 px-4 py-1.5 text-center text-xs sm:px-6 lg:px-8"
	>
		<div
			role="marquee"
			class="min-w-0 grow"
			onmouseenter={() => (promoHovered = true)}
			onmouseleave={() => (promoHovered = false)}
			onfocusin={() => (promoFocused = true)}
			onfocusout={() => (promoFocused = false)}
		>
			{#if promo}
				{#key promo.id}
					<span class="inline-block" in:fade={{ duration: 300 }}>
						{#if promo.url}
							<a
								href={promo.url}
								target={promo.new_tab ? '_blank' : undefined}
								rel={promo.new_tab ? 'noopener' : undefined}
								class="rounded-sm hover:underline focus-visible:outline-white dark:focus-visible:outline-primary-focus">{promo.text}</a
							>
						{:else}
							{promo.text}
						{/if}
					</span>
				{/key}
			{/if}
		</div>
		{#if locales.length > 1}
			<nav aria-label={m.lang_switch_aria()} class="flex shrink-0 items-center gap-x-1">
				{#each locales as l (l.language_code)}
					<a
						href={localeHref[l.language_code] ?? l.url}
						hreflang={l.language_code}
						lang={l.language_code}
						title={LANG_NAMES[l.language_code] ?? l.language_code}
						aria-current={l.current ? 'true' : undefined}
						class="rounded-sm px-1.5 py-0.5 uppercase tracking-wide focus-visible:outline-white dark:focus-visible:outline-primary-focus {l.current
							? 'font-semibold'
							: 'opacity-70 hover:opacity-100'}">{l.language_code}</a
					>
				{/each}
			</nav>
		{/if}
	</div>
</div>
{/if}

<header class="sticky top-0 z-50 flex flex-col bg-navbar border-b border-navbar-line">
	<!-- Main row -->
	<div class="max-w-340 basis-full w-full mx-auto py-2 sm:py-2.5 px-4 sm:px-6 lg:px-8">
		<div class="w-full flex md:flex-nowrap md:items-center gap-2 lg:gap-6">
			<!-- Logo -->
			<div class="order-1 md:w-auto flex items-center gap-x-1">
				<a
					href="/"
					class="flex items-center rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-primary-focus"
					aria-label={shopName}
				>
					{#if logoDarkUrl}
						<img
							src={logoUrl}
							alt={shopName}
							width="48"
							height="48"
							class="h-11 sm:h-12 w-auto object-contain dark:hidden"
						/>
						<img
							src={logoDarkUrl}
							alt={shopName}
							width="48"
							height="48"
							class="hidden h-11 sm:h-12 w-auto object-contain dark:block"
						/>
					{:else}
						<img
							src={logoUrl}
							alt={shopName}
							width="48"
							height="48"
							class="h-11 sm:h-12 w-auto rounded-md bg-white/95 p-0.5 object-contain dark:ring-1 dark:ring-line-2"
						/>
					{/if}
				</a>
			</div>
			<!-- End Logo -->

			<!-- Catalog + Search -->
			<div class="md:w-full order-2 md:grow md:w-auto">
				<div class="flex basis-full items-center gap-x-1 md:gap-x-3">
					<div class="hidden md:block">
						<CatalogMenu {categories} megaFeatures={navigation?.mega_features ?? {}} />
					</div>

					<div class="hidden md:block w-full">
						<button
							type="button"
							onclick={() => (searchOpen = true)}
							class="relative flex w-full items-center py-1.5 sm:py-2.5 ps-4 pe-10 bg-layer border border-layer-line rounded-full text-base sm:text-sm text-start text-muted-foreground-1 hover:bg-muted-hover focus:outline-hidden focus:border-primary-focus focus:ring-primary-focus"
						>
							{m.nav_search_placeholder()}
							<span class="absolute inset-y-0 inset-e-0 z-10 flex items-center pe-1 sm:pe-1.5">
								<span
									class="inline-flex shrink-0 justify-center items-center w-10 h-8 rounded-full bg-primary border border-primary-line text-primary-foreground"
								>
									<Search class="shrink-0 size-4" />
								</span>
							</span>
						</button>
					</div>
				</div>
			</div>
			<!-- End Catalog + Search -->

			<!-- Widgets -->
			<div class="order-2 md:order-3 ms-auto lg:ms-0">
				<div class="flex justify-end items-center gap-x-2">
					<button
						type="button"
						onclick={() => (searchOpen = true)}
						class="{widgetBtn} md:hidden"
					>
						<Search class="shrink-0 size-4" />
						<span class="sr-only sm:not-sr-only">{m.nav_search()}</span>
					</button>
					{#if me}
						<div class="relative" bind:this={accountBox}>
							<button
								type="button"
								onclick={() => (accountOpen = !accountOpen)}
								aria-expanded={accountOpen}
								aria-haspopup="true"
								class={widgetBtn}
							>
								<User class="shrink-0 size-4" />
								<span class="sr-only sm:not-sr-only sm:max-w-20 sm:truncate">{me.first_name || m.nav_account()}</span>
							</button>
							{#if accountOpen}
								<div
									class="absolute top-full inset-e-0 z-30 mt-2 w-72 rounded-xl border border-dropdown-line bg-dropdown shadow-xl"
								>
									<div class="p-2">
										<a
											class="py-2 px-2.5 flex items-center gap-3 rounded-lg hover:bg-muted-hover focus:outline-hidden focus:bg-muted-focus"
											href={lh('/paskyra')}
											onclick={() => (accountOpen = false)}
										>
											<span
												class="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground"
												><User class="size-5" /></span
											>
											<span class="grow min-w-0">
												<span class="block font-medium text-sm text-foreground"
													>{me.first_name || m.nav_my_account()}</span
												>
												<span class="block truncate text-xs text-muted-foreground-1"
													>{me.email}</span
												>
											</span>
										</a>
										<div class="my-2 mx-2.5 h-px bg-line-2"></div>
										<ul class="flex flex-col space-y-0.5">
											<li>
												<a
													class="w-full flex items-center gap-x-3.5 py-2 px-2.5 text-sm text-foreground rounded-lg hover:bg-muted-hover focus:outline-hidden focus:bg-muted-focus"
													href={lh("/paskyra")}
													onclick={() => (accountOpen = false)}>{m.nav_account()}</a
												>
											</li>
											<li>
												<a
													class="w-full flex items-center gap-x-3.5 py-2 px-2.5 text-sm text-foreground rounded-lg hover:bg-muted-hover focus:outline-hidden focus:bg-muted-focus"
													href={lh("/paskyra#uzsakymai")}
													onclick={() => (accountOpen = false)}>{m.nav_orders()}</a
												>
											</li>
										</ul>
									</div>
								</div>
							{/if}
						</div>
					{:else}
						<a href={lh('/prisijungti')} class={widgetBtn}>
							<User class="shrink-0 size-4" />
							<span class="sr-only sm:not-sr-only">{m.nav_login()}</span>
						</a>
					{/if}

					<a href={lh('/megstamos')} class="relative {widgetBtn} hidden sm:flex">
						<Heart class="shrink-0 size-4" />
						<span class="sr-only sm:not-sr-only">{m.nav_favorites()}</span>
						{#if favoriteCount > 0}
							<span class="flex absolute top-0 inset-e-0 z-10 -mt-1 -me-1">
								<span
									class="relative min-w-4.5 min-h-4.5 inline-flex justify-center items-center text-[10px] bg-secondary text-secondary-foreground rounded-full px-1"
								>
									{favoriteCount > 99 ? '99' : favoriteCount}
									<span class="sr-only">{m.nav_favorites_items_sr()}</span>
								</span>
							</span>
						{/if}
					</a>

					<button
						type="button"
						onclick={() => (cartOpen = true)}
						class="relative {widgetBtn}"
					>
						<ShoppingCart class="shrink-0 size-4" />
						<span class="sr-only sm:not-sr-only">{m.nav_cart()}</span>
						{#if cartCount > 0}
							<span class="flex absolute top-0 inset-e-0 z-10 -mt-1 -me-1">
								<span
									class="relative min-w-4.5 min-h-4.5 inline-flex justify-center items-center text-[10px] bg-secondary text-secondary-foreground rounded-full px-1"
								>
									{cartCount > 99 ? '99' : cartCount}
									<span class="sr-only">{m.nav_cart_items_sr()}</span>
								</span>
							</span>
						{/if}
					</button>
				</div>
			</div>
			<!-- End Widgets -->
		</div>

	</div>
	<!-- End Main row -->

	<!-- Bottom nav (BE meniu: cms Menu 'header') — tik desktop'ui,
	     mobile naudoja BottomTabBar + MobileDrawer -->
	<div
		class="relative hidden md:flex items-center max-w-340 w-full mx-auto px-4 sm:px-6 lg:px-8 pb-1"
		bind:this={navBox}
	>
		<div
			class="flex min-w-0 flex-1 items-center gap-x-1 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
		>
			{#each desktopNavItems as item (item.id)}
				{@const Icon = ICONS[item.icon]}
				{@const hasChildren = (item.children ?? []).length > 0}
				<div class="relative shrink-0">
					{#if hasChildren}
						<button
							type="button"
							onclick={() => (openNavId = openNavId === item.id ? null : item.id)}
							aria-expanded={openNavId === item.id}
							aria-haspopup="true"
							class="{navPill} w-full lg:w-auto text-start {item.highlight
								? 'font-semibold text-secondary'
								: ''}"
						>
							{#if Icon}<Icon class="shrink-0 size-3.5" />{/if}
							{item.label}
							{#if item.badge}
								<span
									class="inline-flex items-center text-[10px] font-semibold bg-secondary text-secondary-foreground rounded-full px-1.5 py-px"
									>{item.badge}</span
								>
							{/if}
							<ChevronDown
								class="shrink-0 size-4 transition-transform {openNavId === item.id
									? 'rotate-180'
									: ''}"
							/>
						</button>
					{:else}
						<a
							href={lh(item.url) || '#'}
							target={item.new_tab ? '_blank' : undefined}
							rel={item.new_tab ? 'noopener noreferrer' : undefined}
							class="{navPill} w-full lg:w-auto text-start {item.highlight
								? 'font-semibold text-secondary'
								: ''}"
						>
							{#if Icon}<Icon class="shrink-0 size-3.5" />{/if}
							{item.label}
							{#if item.badge}
								<span
									class="inline-flex items-center text-[10px] font-semibold bg-secondary text-secondary-foreground rounded-full px-1.5 py-px"
									>{item.badge}</span
								>
							{/if}
						</a>
					{/if}

					{#if hasChildren && openNavId === item.id}
						<div
							class="absolute top-full inset-s-0 z-30 mt-1 w-56 rounded-xl border border-dropdown-line bg-dropdown shadow-lg"
						>
							<div class="p-1 space-y-0.5">
								{#each item.children as child (child.id)}
									{@const ChildIcon = ICONS[child.icon]}
									<a
										class="py-2 px-3 flex items-center gap-x-3 text-sm text-navbar-nav-foreground hover:bg-navbar-nav-hover rounded-lg focus:outline-hidden focus:bg-navbar-nav-focus"
										href={lh(child.url) || '#'}
										target={child.new_tab ? '_blank' : undefined}
										rel={child.new_tab ? 'noopener noreferrer' : undefined}
										onclick={() => (openNavId = null)}
									>
										{#if ChildIcon}<ChildIcon class="shrink-0 size-3.5" />{/if}
										{child.label}
										{#if child.badge}
											<span
												class="inline-flex items-center text-[10px] font-semibold bg-secondary text-secondary-foreground rounded-full px-1.5 py-px"
												>{child.badge}</span
											>
										{/if}
									</a>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/each}
		</div>

		<button
			type="button"
			onclick={toggleTheme}
			aria-label={m.nav_toggle_theme()}
			class="{navPill} shrink-0"
		>
			<Moon class="shrink-0 size-3.5 dark:hidden" />
			<Sun class="hidden shrink-0 size-3.5 dark:block" />
			<span class="sr-only">{m.nav_toggle_theme()}</span>
		</button>
	</div>
	<!-- End Bottom nav -->
</header>

<SearchModal bind:open={searchOpen} {categories} />
<MiniCart bind:open={cartOpen} {cart} />
<MobileDrawer bind:open={drawerOpen} {categories} {navItems} />
<BottomTabBar
	{cartCount}
	{favoriteCount}
	{me}
	onCatalog={() => (drawerOpen = true)}
	onCart={() => (cartOpen = true)}
/>
