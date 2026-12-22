import { instanceLocale } from '#lib/i18n/instance';

const INTL_LOCALE: Record<string, string> = {
	lt: 'lt-LT',
	pl: 'pl-PL',
	en: 'en-GB',
	lv: 'lv-LV',
	de: 'de-DE',
	et: 'et-EE'
};

export const fmtBlogDate = (iso: string) => {
	const loc = instanceLocale();
	return new Date(iso).toLocaleDateString(INTL_LOCALE[loc] ?? loc, {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		timeZone: loc === 'pl' ? 'Europe/Warsaw' : 'Europe/Vilnius'
	});
};
