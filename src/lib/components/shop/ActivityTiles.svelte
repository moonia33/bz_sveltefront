<script lang="ts">
	import type { ActivityOut } from '#lib/api/types';
	import { lh } from '#lib/i18n/instance';

	let { activities, class: klass = '' }: { activities: ActivityOut[]; class?: string } = $props();
</script>

{#if activities.length}
	{@const gridCols =
		activities.length <= 2
			? 'grid-cols-2 sm:grid-cols-2 md:grid-cols-2 max-w-2xl'
			: activities.length === 3
				? 'grid-cols-2 sm:grid-cols-3 max-w-4xl'
				: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'}
	<ul class="grid {gridCols} gap-3 sm:gap-4 {klass}">
		{#each activities as a (a.code)}
			<li>
				<a
					href={lh(`/veiklos/${a.slug || a.code}`)}
					class="group relative block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-focus"
				>
					<div class="overflow-hidden rounded-xl border border-card-line bg-surface">
						{#if a.image_url}
							<img
								src={a.image_url}
								alt={a.image_alt || a.name}
								loading="lazy"
								decoding="async"
								class="h-40 w-full rounded-xl object-cover transition-transform duration-500 ease-in-out group-hover:scale-105 group-focus:scale-105"
							/>
							<div
								class="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-t from-black/40 via-black/15 to-transparent"
							></div>
						{:else}
							<div
								class="h-40 w-full bg-gradient-to-br from-surface via-surface to-layer-hover transition-colors group-hover:to-surface-hover"
							></div>
						{/if}
					</div>
					<div class="absolute inset-0">
						<div class="flex h-full flex-col items-center justify-center px-3 text-center">
							<span
								class="rounded-full bg-layer/95 px-3.5 py-1.5 text-xs font-medium tracking-wide uppercase text-layer-foreground shadow-xs backdrop-blur-xs transition-colors group-hover:bg-layer"
							>
								{a.name}
							</span>
						</div>
					</div>
				</a>
			</li>
		{/each}
	</ul>
{/if}
