import { getActivities, getBlogPosts, getHome, getProducts, getRecentlyViewed } from '#lib/api/endpoints';
import type { ActivityOut, ProductListOut } from '#lib/api/types';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const ctx = { fetch: event.fetch, request: event.request };
	const [home, recentlyViewed, newest, activities, blogPosts] = await Promise.all([
		getHome(ctx).catch(() => null),
		getRecentlyViewed(ctx).catch(() => [] as ProductListOut[]),
		getProducts(ctx, { sort: '-created', page_size: 12 }).catch(() => null),
		getActivities(ctx).catch(() => [] as ActivityOut[]),
		getBlogPosts(ctx, { page_size: 3 }).catch(() => null)
	]);
	const activityAreas = activities.filter((a) => a.visible && a.children.some((c) => c.visible));
	return { home, recentlyViewed, newest, activityAreas, blogPosts, origin: event.url.origin };
};
