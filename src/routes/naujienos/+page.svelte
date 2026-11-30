<script lang="ts">
	import ListingPage from '#lib/components/shop/ListingPage.svelte';
	import { m } from '#lib/paraglide/messages';
	import type { Snapshot } from './$types';

	let { data } = $props();
	let listing = $state<ReturnType<typeof ListingPage> | undefined>();
	export const snapshot: Snapshot = {
		capture: () => listing?.capture(),
		restore: (v) => listing?.restore(v)
	};
</script>

<ListingPage
	bind:this={listing}
	{data}
	fixedParams={{ collection: 'new' }}
	defaultParams={{ sort: '-created' }}
/>
