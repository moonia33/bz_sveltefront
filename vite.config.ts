import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { defineConfig } from 'vite';

// Kalbos per instance — PUBLIC_SITE_LOCALE env (vienas Coolify app = viena
// kalba/domenas). urlPatterns čia TIK pathname lokalizacijai — domenai
// nefiksuoti compile-time, nes jų sąrašas ateina iš backend API.
const LOCALES = ['lt', 'pl', 'en', 'de', 'lv', 'et'] as const;

// Canonical (LT, kaip src/routes) → lokalizuotas pathname pagal kalbą.
// PL turi pilnus lenkiškus prefiksus; kitos ne-LT kalbos kol kas naudoja EN
// neutralius prefiksus (konkrečiai kalbai vėliau užtenka pridėti jos žemėlapį).
const EN_ROUTE_ALIASES: Record<string, string> = {
	'/akcijos': '/deals',
	'/gamintojai': '/brands',
	'/grazinimas': '/returns',
	'/ispardavimas': '/outlet',
	'/katalogas': '/catalog',
	'/kategorijos': '/categories',
	'/kolekcijos': '/collections',
	'/krepselis': '/cart',
	'/megstamos': '/favorites',
	'/naujienos': '/news',
	'/pagalba': '/help',
	'/patarimai': '/blog',
	'/parduotuves': '/stores',
	'/paskyra': '/account',
	'/prisijungti': '/login',
	'/uzsakymas': '/order',
	'/veiklos': '/activities'
};

const PL_ROUTE_ALIASES: Record<string, string> = {
	'/akcijos': '/promocje',
	'/gamintojai': '/producenci',
	'/grazinimas': '/zwroty',
	'/ispardavimas': '/wyprzedaz',
	'/katalogas': '/katalog',
	'/kategorijos': '/kategorie',
	'/kolekcijos': '/kolekcje',
	'/krepselis': '/koszyk',
	'/megstamos': '/ulubione',
	'/naujienos': '/nowosci',
	'/pagalba': '/pomoc',
	'/patarimai': '/blog',
	'/parduotuves': '/sklepy',
	'/paskyra': '/konto',
	'/prisijungti': '/logowanie',
	'/uzsakymas': '/zamowienie',
	'/veiklos': '/aktywnosci'
};

function localizedRoute(locale: (typeof LOCALES)[number], ltPath: string): string {
	if (locale === 'lt') return ltPath;
	if (locale === 'pl') return PL_ROUTE_ALIASES[ltPath] ?? EN_ROUTE_ALIASES[ltPath] ?? ltPath;
	return EN_ROUTE_ALIASES[ltPath] ?? ltPath;
}

type LocalizedTuple = [(typeof LOCALES)[number], string];

const urlPatterns: { pattern: string; localized: LocalizedTuple[] }[] = [
	...Object.keys(EN_ROUTE_ALIASES).flatMap((ltPath) => [
		{
			pattern: ltPath,
			localized: LOCALES.map((l) => [l, localizedRoute(l, ltPath)] as LocalizedTuple)
		},
		{
			pattern: `${ltPath}/:sub(.*)?`,
			localized: LOCALES.map(
				(l) => [l, `${localizedRoute(l, ltPath)}/:sub(.*)?`] as LocalizedTuple
			)
		}
	]),
	{
		pattern: '/:path(.*)?',
		localized: LOCALES.map((l) => [l, '/:path(.*)?'] as LocalizedTuple)
	}
];

export default defineConfig({
	// Sentry: tik klaidos, be tracing/debug kodo (mažesnis JS bundle).
	define: { __SENTRY_DEBUG__: false, __SENTRY_TRACING__: false },
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		}),
		paraglideVitePlugin({
			project: './project.inlang',
			outdir: './src/lib/paraglide',
			emitTsDeclarations: true,
			strategy: ['cookie', 'baseLocale'],
			urlPatterns,
			routeStrategies: [{ match: '/api/:path(.*)?', exclude: true }]
		})
	]
});
