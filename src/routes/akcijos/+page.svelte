<script lang="ts">
	import ListingPage, { GIFT_CARD_PATH } from '#lib/components/shop/ListingPage.svelte';
	import { m } from '#lib/paraglide/messages';
	import type { Snapshot } from './$types';

	let { data } = $props();
	let listing = $state<ReturnType<typeof ListingPage> | undefined>();
	export const snapshot: Snapshot = {
		capture: () => listing?.capture(),
		restore: (v) => listing?.restore(v)
	};
	// „Nuolaidos“: akcijos, išpardavimas ir dovanų kortelė – vienas skyrius su skirtukais.
	const tabs = $derived([
		{ href: '/akcijos', label: m.list_sale(), current: true },
		{ href: '/ispardavimas', label: m.list_outlet(), current: false },
		{ href: GIFT_CARD_PATH, label: m.co_gift_card(), current: false }
	]);
</script>

<ListingPage
	bind:this={listing}
	{data}
	fixedParams={{ collection: 'sale' }}
	defaultParams={{ sort: 'discounted' }}
	parents={[{ name: m.list_deals(), href: '/akcijos' }]}
	{tabs}
	tabsLabel={m.list_deals()}
/>
