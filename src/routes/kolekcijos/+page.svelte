<script lang="ts">
	import { shopName } from '#lib/shop';
	import CategoryImg from '#lib/components/shop/CategoryImg.svelte';
	import { lh } from '#lib/i18n/instance';
	import { jsonLd } from '#lib/seo';
	import { m } from '#lib/paraglide/messages';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const title = `${m.coll_title()} — ${shopName(data.shopConfig)}`;
	const description = m.coll_desc();
	const canonical = $derived(`${data.origin}${data.pathname}`);
	const breadcrumbLd = $derived(
		jsonLd({
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: m.ui_home(), item: `${data.origin}/` },
				{ '@type': 'ListItem', position: 2, name: m.coll_title(), item: canonical }
			]
		})
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical} />
	<meta property="og:title" content={title} />
	<meta property="og:url" content={canonical} />
	{@html breadcrumbLd}
</svelte:head>

<div class="mx-auto max-w-340 px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
	<h1 class="font-medium text-xl text-foreground">{m.coll_title()}</h1>
	<p class="mt-1 text-sm text-muted-foreground-1">{description}</p>
	{#if data.groups.length === 0}
		<p class="mt-6 text-muted-foreground-1">{m.coll_none()}</p>
	{:else}
		<div class="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
			{#each data.groups as group, i (group.id)}
				<a href={lh(`/kolekcijos/${group.slug || group.code}`)} class="group block focus:outline-hidden">
					<div class="overflow-hidden rounded-xl bg-surface aspect-[16/9]">
						{#if group.hero_image_url}
							<CategoryImg
								image={group.hero_image}
								src={group.hero_image_url}
								alt={group.hero_image_alt || group.name}
								width={960}
								height={540}
								sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
								priority={i < 3}
								class="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
							/>
						{/if}
					</div>
					<h2 class="mt-3 font-medium text-foreground group-hover:underline underline-offset-4">
						{group.name}
					</h2>
					{#if group.description}
						<p class="mt-1 line-clamp-2 text-sm text-muted-foreground-1">{group.description}</p>
					{/if}
				</a>
			{/each}
		</div>
	{/if}
</div>
