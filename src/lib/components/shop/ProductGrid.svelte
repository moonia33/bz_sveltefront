<script lang="ts">
	import type { ProductListOut } from '#lib/api/types';
	import ProductCard from './ProductCard.svelte';

	let {
		products,
		priorityFirst = false,
		listName,
		listId
	}: {
		products: ProductListOut[];
		priorityFirst?: boolean;
		listName?: string;
		listId?: string;
	} = $props();
</script>

<div class="grid grid-cols-2 gap-y-10 gap-x-4 md:grid-cols-3 xl:grid-cols-4">
	{#each products as product, i (product.id)}
		<ProductCard
			{product}
			index={i}
			{listName}
			{listId}
			priority={priorityFirst && i < 4}
			lcp={priorityFirst && i === 0}
		/>
	{/each}
</div>
