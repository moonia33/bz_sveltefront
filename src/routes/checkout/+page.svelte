<script lang="ts">
	import { instanceLocale, lh } from '#lib/i18n/instance';
	import {
		postalCodePlaceholder,
		shopAllowsCountrySelection,
		shopCountryLabel,
		shopDefaultCountry,
		shopName,
		validatePostalCode
	} from '#lib/shop';
	import { goto, invalidateAll } from '$app/navigation';
	import { formatMoney } from '#lib/money';
	import {
		trackAddPaymentInfo,
		trackAddShippingInfo,
		trackBeginCheckout
	} from '#lib/analytics';
	import { m } from '#lib/paraglide/messages';
	import {
		Check,
		Gift,
		Loader2,
		MailCheck,
		MapPin,
		Package,
		Store,
		Truck
	} from '@lucide/svelte';
	import type {
		AddressOut,
		CheckoutConfirmOut,
		CheckoutPreviewOut,
		ConsentDefinitionOut,
		FeeOut,
		GiftCardOut,
		MeOut,
		PaymentOptionOut,
		PickupPointLocation,
		ShippingMethodOut
	} from '#lib/api/types';

	let { data } = $props();
	const shopCountry = $derived(shopDefaultCountry(data.shopConfig, instanceLocale()));
	const allowCountrySelection = $derived(
		shopAllowsCountrySelection(data.shopConfig, instanceLocale())
	);
	const shopCountryDisplay = $derived(shopCountryLabel(shopCountry, instanceLocale()));
	const otherShops = $derived(
		(data.shopConfig?.locales ?? []).filter((l) => !l.current && l.url)
	);
	function shopHost(url: string): string {
		try {
			return new URL(url).hostname;
		} catch {
			return url;
		}
	}

	// ---------- Bendras API helperis per /api/v1 proxy ----------
	async function api<T>(path: string, body?: Record<string, unknown>, method = 'POST') {
		const res = await fetch(`/api/v1${path}`, {
			method,
			credentials: 'include',
			headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
			body: body ? JSON.stringify(body) : undefined
		});
		const d = await res.json().catch(() => ({}));
		if (!res.ok) {
			const msg = typeof d?.detail === 'string' ? d.detail : `Klaida (${res.status})`;
			throw new Error(msg);
		}
		return d as T;
	}
	const getJson = <T>(path: string) =>
		fetch(`/api/v1${path}`, { credentials: 'include' }).then(async (r) => {
			const d = await r.json().catch(() => ({}));
			if (!r.ok) throw new Error(d?.detail ?? `Klaida (${r.status})`);
			return d as T;
		});

	// ---------- Kontaktas (OTP „guest" flow) ----------
	let me = $state<MeOut | null>(data.me);
	let email = $state('');
	let otpCode = $state('');
	let otpSent = $state(false);
	let firstName = $state(data.me?.first_name ?? '');
	let lastName = $state(data.me?.last_name ?? '');
	let phone = $state(
		data.me?.phones?.find((p) => p.is_primary)?.phone ?? data.me?.phones?.[0]?.phone ?? ''
	);
	let contactBusy = $state(false);
	let contactError = $state<string | null>(null);

	const profileFilled = $derived(
		Boolean(me && firstName.trim() && lastName.trim() && phone.trim())
	);

	async function requestOtp() {
		contactBusy = true;
		contactError = null;
		try {
			await api('/auth/otp/request', { email: email.trim() });
			otpSent = true;
		} catch (e) {
			contactError = e instanceof Error ? e.message : m.co_err_send_code();
		} finally {
			contactBusy = false;
		}
	}

	async function verifyOtp() {
		contactBusy = true;
		contactError = null;
		try {
			await api('/auth/otp/verify', { email: email.trim(), code: otpCode.trim() });
			me = await getJson<MeOut>('/auth/me');
			firstName = firstName || me.first_name || '';
			lastName = lastName || me.last_name || '';
			phone = phone || me.phones?.find((p) => p.is_primary)?.phone || '';
			// Guest→user krepšelio sujungimas backend'e vyksta pirmu cart GET
			// po login'o — darome jį čia, kol session cookie tikrai galioja.
			// Kitaip invalidateAll → load → tuščias cart → redirect /krepselis.
			await getJson('/checkout/cart').catch(() => null);
			await invalidateAll();
		} catch (e) {
			contactError = e instanceof Error ? e.message : m.co_err_bad_code();
		} finally {
			contactBusy = false;
		}
	}

	async function saveProfile() {
		contactBusy = true;
		contactError = null;
		try {
			me = await api<MeOut>('/auth/me', {
				first_name: firstName.trim(),
				last_name: lastName.trim(),
				phone: phone.trim()
			}, 'PATCH');
			contactDone = true;
		} catch (e) {
			contactError = e instanceof Error ? e.message : m.co_err_save_details();
		} finally {
			contactBusy = false;
		}
	}

	let contactDone = $state(
		Boolean(data.me?.first_name && data.me?.last_name && phone.trim())
	);

	// ---------- Pristatymas ----------
	const methods = $derived<ShippingMethodOut[]>(data.shipping_methods ?? []);
	// Skaitmeninis krepšelis (vien dovanų kortelės) — pristatymas nereikalingas.
	const isDigital = $derived(
		(data.cart?.items?.length ?? 0) > 0 &&
		(data.cart?.items ?? []).every((i) => i.is_gift_card)
	);
	let shippingMethod = $state<ShippingMethodOut | null>(null);
	let shippingAddressId = $state<number | null>(null);
	let pickupPointId = $state<string | null>(null);

	// Paštomatų paieška
	let lockerQuery = $state('');
	let lockerOptions = $state<PickupPointLocation[]>([]);
	let lockerLoading = $state(false);
	let selectedLocker = $state<PickupPointLocation | null>(null);
	let lockerOpen = $state(false);
	let lockerTimer: ReturnType<typeof setTimeout> | null = null;

	const isPickupMethod = $derived(Boolean(shippingMethod?.requires_pickup_point));
	const lockerEndpoint = $derived(
		shippingMethod?.carrier_code === 'dpd' ? '/dpd/lockers' : '/unisend/terminals'
	);

	function searchLockers() {
		if (lockerTimer) clearTimeout(lockerTimer);
		lockerTimer = setTimeout(async () => {
			lockerLoading = true;
			try {
				const q = lockerQuery.trim();
				lockerOptions = await getJson<PickupPointLocation[]>(
					`${lockerEndpoint}?country_code=${encodeURIComponent(shopCountry)}&limit=25${q ? `&search=${encodeURIComponent(q)}` : ''}`
				);
				lockerOpen = true;
			} catch {
				lockerOptions = [];
			} finally {
				lockerLoading = false;
			}
		}, 250);
	}

	let shipBusy = $state(false);
	let shipError = $state<string | null>(null);

	async function chooseLocker(loc: PickupPointLocation) {
		selectedLocker = loc;
		lockerOpen = false;
		lockerQuery = `${loc.name} — ${loc.city}, ${loc.street}`;
		shipBusy = true;
		shipError = null;
		try {
			// Locker adresas → UserAddress (mokėtojo + pristatymo vienu judesiu).
			const out = await api<{ shipping_address_id: number }>(
				'/checkout/apply-pickup-point',
				{ shipping_method: shippingMethod!.code, pickup_point_id: loc.id }
			);
			shippingAddressId = out.shipping_address_id;
			pickupPointId = loc.id;
			await refreshPreview();
		} catch (e) {
			selectedLocker = null;
			shipError = e instanceof Error ? e.message : m.co_err_pickup();
		} finally {
			shipBusy = false;
		}
	}

	// Išsaugotas pagrindinis paštomatas greitam pasirinkimui
	const savedPickup = $derived(me?.primary_pickup_point ?? null);
	const savedPickupMethod = $derived(
		savedPickup ? (methods.find((sm) => sm.code === savedPickup.shipping_method_code) ?? null) : null
	);
	const savedPickupLoc = $derived.by<PickupPointLocation | null>(() => {
		if (!savedPickup) return null;
		const savedCc = (savedPickup.country_code || '').trim().toUpperCase();
		if (!allowCountrySelection && savedCc && savedCc !== shopCountry) return null;
		const raw = (savedPickup.pickup_point_raw ?? {}) as Record<string, unknown>;
		return {
			id: savedPickup.pickup_point_id,
			name: savedPickup.pickup_point_name,
			city: String(raw.city ?? ''),
			street: String(raw.street ?? raw.address ?? ''),
			postalCode: String(raw.postalCode ?? raw.postal_code ?? ''),
			countryCode: savedPickup.country_code || shopCountry,
			latitude: Number(raw.latitude ?? 0),
			longitude: Number(raw.longitude ?? 0)
		};
	});

	async function quickPickSavedLocker() {
		if (!savedPickupMethod || !savedPickupLoc) return;
		shippingMethod = savedPickupMethod;
		shippingAddressId = null;
		pickupPointId = null;
		lockerOptions = [];
		preview = null;
		await chooseLocker(savedPickupLoc);
	}

	// Adresai (kurjeris / atsiėmimas su sąskaitos adresu).
	// Vienos šalies parduotuvėse (lt/lv/pl) nerodome kitų šalių adresų iš bendros paskyros.
	const savedAddresses = $derived<AddressOut[]>(
		(me?.addresses ?? []).filter((a) =>
			isDigital || allowCountrySelection
				? true
				: (a.country_code || '').trim().toUpperCase() === shopCountry
		)
	);

	// Digital krepšelis: sąskaitos adresas parenkamas automatiškai —
	// default billing → default shipping → pirmas išsaugotas.
	$effect(() => {
		if (!isDigital || shippingAddressId || !savedAddresses.length) return;
		const def =
			savedAddresses.find((a) => a.is_default_billing) ??
			savedAddresses.find((a) => a.is_default_shipping) ??
			savedAddresses[0];
		if (def) {
			shippingAddressId = def.id;
			addrSelectedId = def.id;
			refreshPreview();
		}
	});
	let addrMode = $state<'saved' | 'new'>('new');
	let addrModeManual = $state(false);
	let addrSelectedId = $state<number | null>(null);
	let newAddr = $state({ full_name: '', line1: '', city: '', postal_code: '', phone: '' });

	$effect(() => {
		// Režimas seka ar yra išsaugotų adresų (pvz. po OTP), kol
		// vartotojas pats neperjungė — naujui vartotojui be adresų
		// forma rodo naujo adreso laukus ir režimas turi būti 'new'.
		if (!addrModeManual) addrMode = savedAddresses.length ? 'saved' : 'new';
	});

	$effect(() => {
		// Prefill naujo adreso formos kontaktiniais duomenimis.
		if (!newAddr.full_name && firstName) newAddr.full_name = `${firstName} ${lastName}`.trim();
		if (!newAddr.phone && phone) newAddr.phone = phone;
	});

	async function chooseAddress() {
		shipBusy = true;
		shipError = null;
		try {
			if (addrMode === 'saved') {
				if (!addrSelectedId) throw new Error(m.co_err_pick_address());
				shippingAddressId = addrSelectedId;
			} else {
				const postalHint = validatePostalCode(shopCountry, newAddr.postal_code);
				if (postalHint) {
					throw new Error(`${m.form_postal()} (${postalHint})`);
				}
				const a = await api<AddressOut>('/auth/addresses', {
					...newAddr,
					country_code: shopCountry,
					is_default_shipping: !isDigital,
					is_default_billing: true
				});
				shippingAddressId = a.id;
				me = me ? { ...me, addresses: [...(me.addresses ?? []), a] } : me;
				addrMode = 'saved';
				addrSelectedId = a.id;
			}
			await refreshPreview();
		} catch (e) {
			shipError = e instanceof Error ? e.message : m.co_err_save_address();
		} finally {
			shipBusy = false;
		}
	}

	let beginCheckoutTracked = false;
	$effect(() => {
		if (!beginCheckoutTracked && data.cart?.items?.length) {
			beginCheckoutTracked = true;
			trackBeginCheckout(data.cart, data.coupon || null);
		}
	});

	let lastTrackedShippingCode = '';
	$effect(() => {
		const code = shippingMethod?.code;
		if (code && code !== lastTrackedShippingCode && data.cart?.items?.length) {
			lastTrackedShippingCode = code;
			trackAddShippingInfo(
				data.cart,
				shippingMethod!.name || code,
				couponApplied || couponCode.trim() || null
			);
		}
	});

	function selectMethod(sm: ShippingMethodOut) {
		if (shippingMethod?.code === sm.code) return;
		shippingMethod = sm;
		shippingAddressId = null;
		pickupPointId = null;
		selectedLocker = null;
		lockerQuery = '';
		lockerOptions = [];
		preview = null;
		if (sm.requires_pickup_point) searchLockers();
	}

	// Pasikeitus krepšeliui būdas gali tapti netinkamas (pvz. paštomatas) – grįžtama į būdo pasirinkimą.
	$effect(() => {
		if (!shippingMethod || methods.some((sm) => sm.code === shippingMethod!.code)) return;
		shippingMethod = null;
		shippingAddressId = null;
		pickupPointId = null;
		selectedLocker = null;
		lockerQuery = '';
		lockerOptions = [];
		preview = null;
	});

	// ---------- Preview (suvestinė) ----------
	let preview = $state<CheckoutPreviewOut | null>(null);
	let earlyFees = $state<FeeOut[]>([]);
	let earlyFeesLoaded = $state(false);
	let previewBusy = $state(false);
	let previewTimer: ReturnType<typeof setTimeout> | null = null;
	let couponCode = $state(data.coupon ?? '');
	let couponApplied = $state<string | null>(null);
	let couponError = $state<string | null>(null);

	// Ankstyvas mokesčių (pvz. mažo užsakymo / pakavimo) užkrovimas įžengus į 2 žingsnį,
	// kad pirkėjas matytų juos prieš pasirenkant konkretų vežėją.
	$effect(() => {
		if (preview || earlyFeesLoaded || !me || !contactDone || isDigital) return;
		const refAddr = savedAddresses[0];
		const refMethod =
			methods.find((sm) => !sm.requires_pickup_point) ??
			(savedPickupMethod && savedPickupLoc ? savedPickupMethod : null);
		if (!refAddr || !refMethod) return;
		earlyFeesLoaded = true;
		api<CheckoutPreviewOut>('/checkout/preview', {
			shipping_address_id: refAddr.id,
			shipping_method: refMethod.code,
			pickup_point_id: refMethod.requires_pickup_point ? (savedPickupLoc?.id ?? null) : null,
			payment_method: 'bank_transfer',
			coupon_code: couponCode.trim() || null
		})
			.then((p) => {
				if (!preview) earlyFees = p.fees ?? [];
			})
			.catch(() => {
				/* preview gali reikalauti pilno adreso — nutylime */
			});
	});

	const summaryFees = $derived(preview ? preview.fees : earlyFees);
	const earlyFeesGross = $derived(
		earlyFees.reduce((sum, f) => sum + (Number(f.amount?.gross) || 0), 0)
	);
	const summaryTotal = $derived.by(() => {
		if (preview?.order_total) return preview.order_total;
		const base = data.cart?.items_total;
		if (!base) return null;
		const shipGross = Number(shippingMethod?.price?.gross) || 0;
		if (!shipGross && !earlyFeesGross) return base;
		return {
			...base,
			gross: Number(base.gross) + shipGross + earlyFeesGross
		};
	});

	async function refreshPreview() {
		if (isDigital ? !shippingAddressId : !shippingAddressId || !shippingMethod) return;
		if (previewTimer) clearTimeout(previewTimer);
		previewTimer = setTimeout(async () => {
			previewBusy = true;
			couponError = null;
			try {
				preview = await api<CheckoutPreviewOut>('/checkout/preview', {
					shipping_address_id: shippingAddressId,
					shipping_method: isDigital ? 'digital' : shippingMethod!.code,
					pickup_point_id: pickupPointId,
					payment_method: chosenPaymentOption?.payload?.payment_method || 'bank_transfer',
					coupon_code: couponCode.trim() || null
				});
				couponApplied = couponCode.trim() || null;
			} catch (e) {
				preview = null;
				const msg = e instanceof Error ? e.message : '';
				couponError = couponCode.trim() && msg ? msg : null;
			} finally {
				previewBusy = false;
			}
		}, 300);
	}

	// ---------- Mokėjimas ----------
	let paymentOptions = $state<PaymentOptionOut[]>([]);
	let paymentOptionId = $state('');
	let payBusy = $state(false);
	let consents = $state<ConsentDefinitionOut[]>([]);
	let consentsChecked = $state(false);
	let consentsLoaded = $state(false);
	const chosenPaymentOption = $derived(
		paymentOptions.find((o) => o.id === paymentOptionId) ?? null
	);

	// Inbank kalkuliatorius — „nuo X €/mėn" pasirinktam produktui.
	let inbankPeriod = $state(24);
	let inbankCalc = $state<{ monthly_payment: number; total_cost: number } | null>(null);
	let inbankCalcBusy = $state(false);
	const _zeroMoney = { currency: 'EUR', net: 0, vat_rate: 0, vat: 0 };
	const inbankPeriods = $derived.by(() => {
		const p = chosenPaymentOption?.payload;
		if (Array.isArray(p?.allowed_periods) && p!.allowed_periods!.length) {
			return p!.allowed_periods!;
		}
		const min = Number(p?.min_period) || 6;
		const max = Math.min(Number(p?.max_period) || 60, 84);
		const out: number[] = [];
		for (let n = 6; n <= max; n += 6) if (n >= min) out.push(n);
		return out.length ? out : [12, 24, 36];
	});

	$effect(() => {
		const url = chosenPaymentOption?.payload?.calculator_url;
		const total = preview?.order_total?.gross;
		if (!url || !total) {
			inbankCalc = null;
			return;
		}
		const period = inbankPeriod;
		inbankCalcBusy = true;
		getJson<{ monthly_payment: number; total_cost: number }>(
			`${url}?amount=${total}&period=${period}`
		)
			.then((d) => (inbankCalc = d))
			.catch(() => (inbankCalc = null))
			.finally(() => (inbankCalcBusy = false));
	});

	$effect(() => {
		// Mokėjimo opcijos + consents — kai pasirinktas pristatymas
		// (digital krepšeliui — be shipping metodo).
		const methodCode = isDigital ? 'digital' : shippingMethod?.code;
		if (me && methodCode && !paymentOptions.length && !payBusy) {
			payBusy = true;
			Promise.all([
				getJson<PaymentOptionOut[]>(
					`/checkout/payment-options?country_code=${encodeURIComponent(shopCountry)}&shipping_method=${methodCode}`
				).catch(() => []),
				consentsLoaded
					? Promise.resolve(consents)
					: getJson<ConsentDefinitionOut[]>('/checkout/consents').catch(() => [])
			])
				.then(([opts, cs]) => {
					paymentOptions = opts;
					consents = cs;
					consentsLoaded = true;
					if (!paymentOptionId && opts.length) paymentOptionId = opts[0].id;
				})
				.finally(() => (payBusy = false));
		}
	});

	// ---------- Confirm ----------
	let confirmBusy = $state(false);
	let confirmError = $state<string | null>(null);
	let confirmed = $state<CheckoutConfirmOut | null>(null);
	const idemKey = crypto.randomUUID();

	async function confirmOrder() {
		const opt = chosenPaymentOption;
		const methodReady = isDigital || shippingMethod;
		if (!shippingAddressId || !methodReady || (!opt && gcRemaining > 0) || !consentsChecked) return;
		confirmBusy = true;
		confirmError = null;
		try {
			const res = await fetch('/api/v1/checkout/confirm', {
				method: 'POST',
				credentials: 'include',
				headers: {
					'Content-Type': 'application/json',
					'Idempotency-Key': idemKey
				},
				body: JSON.stringify({
					shipping_address_id: shippingAddressId,
					shipping_method: isDigital ? 'digital' : shippingMethod!.code,
					pickup_point_id: pickupPointId,
					payment_method: opt?.payload?.payment_method || 'bank_transfer',
					payment_provider: opt?.payload?.preferred_provider || null,
					montonio_method: opt?.payload?.montonio_method || null,
					inbank_product_code: opt?.payload?.inbank_product_code || null,
					gift_card_code: gcApplied?.code || null,
					gift_card_recipient_email:
						(isDigital && gcRecipient.trim()) || null,
					coupon_code: couponCode.trim() || null,
					consents: consents
						.filter((c) => c.required)
						.map((c) => ({ kind: c.kind, document_version: c.document_version }))
				})
			});
			const d = await res.json().catch(() => ({}));
			if (res.status === 409 && String(d?.detail ?? '').includes('/checkout/consents')) {
				consents = await getJson<ConsentDefinitionOut[]>('/checkout/consents').catch(() => consents);
				consentsChecked = false;
				throw new Error(
					m.co_legal_changed()
				);
			}
			if (!res.ok) throw new Error(d?.detail ?? `Klaida (${res.status})`);
			const paymentLabel =
				opt?.title ||
				opt?.payload?.payment_method ||
				(gcApplied ? 'gift_card' : 'bank_transfer');
			trackAddPaymentInfo(
				data.cart,
				paymentLabel,
				couponApplied || couponCode.trim() || null
			);
			confirmed = d as CheckoutConfirmOut;
			await invalidateAll();
			if (confirmed.redirect_url) {
				window.location.href = confirmed.redirect_url;
			} else {
				await goto(lh(`/uzsakymas?order=${confirmed.order_id}`));
			}
		} catch (e) {
			confirmError = e instanceof Error ? e.message : m.co_err_confirm();
		} finally {
			confirmBusy = false;
		}
	}

	const step = $derived(
		!me ? 1 : !contactDone ? 1 : !shippingAddressId ? 2 : 3
	);

	// ---------- Dovanų kortelė (stored-value, ne nuolaidos kodas) ----------
	// Visada matomas kodų įvedimas — dalinis padengimas; likutis apmokamas
	// pasirinktu būdu. Pilnas padengimas → radio opcijų nereikia.
	let gcCode = $state('');
	let gcApplied = $state<{ code: string; balance: number } | null>(null);
	let gcBusy = $state(false);
	let gcError = $state<string | null>(null);
	// Kortelės PIrkimo pusė: kam siųsti išleistą kodą (dovana tiesiogiai).
	let gcRecipient = $state('');

	const orderTotal = $derived(
		preview?.order_total?.gross ?? data.cart?.items_total?.gross ?? 0
	);
	const gcCover = $derived(
		gcApplied ? Math.min(gcApplied.balance, Number(orderTotal) || 0) : 0
	);
	const gcRemaining = $derived(Math.max(0, (Number(orderTotal) || 0) - gcCover));
	// Išsimokėtinai negalima derinti su dovanų kortele — paslepiam.
	const visiblePaymentOptions = $derived(
		gcApplied
			? paymentOptions.filter((o) => o.payload?.payment_method !== 'inbank')
			: paymentOptions
	);

	async function applyGiftCard() {
		const code = gcCode.trim();
		if (!code) return;
		gcBusy = true;
		gcError = null;
		try {
			const card = await api<GiftCardOut>('/giftcards/check', { code });
			gcApplied = { code: card.code, balance: Number(card.balance) };
			gcCode = '';
		} catch (e) {
			gcError = e instanceof Error ? e.message : m.co_err_gc_invalid();
		} finally {
			gcBusy = false;
		}
	}

	function removeGiftCard() {
		gcApplied = null;
		gcError = null;
	}

	// GC + inbank draudžiamas: jei pasirinkta opcija tapo inbank — perjungti.
	$effect(() => {
		if (gcApplied && chosenPaymentOption?.payload?.payment_method === 'inbank') {
			paymentOptionId = visiblePaymentOptions[0]?.id ?? '';
		}
	});

	const canConfirm = $derived(
		Boolean(
			shippingAddressId &&
			(isDigital || shippingMethod) &&
			(paymentOptionId || gcRemaining <= 0) &&
			consentsChecked &&
			!confirmBusy
		)
	);
</script>

<svelte:head>
	<title>{m.co_title()} — {shopName(data.shopConfig)}</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<div class="mx-auto max-w-340 px-4 py-8 sm:px-6 lg:px-8">
	<h1 class="mb-6 text-2xl font-semibold tracking-tight text-foreground">{m.co_title()}</h1>

	{#if confirmed}
		<!-- Redirect'inama į /uzsakymas -->
		<p class="text-sm text-muted-foreground-1">{m.co_redirecting()}</p>
	{:else}
		<div class="grid grid-cols-1 gap-10 lg:grid-cols-5">
			<!-- Žingsniai -->
			<div class="space-y-6 lg:col-span-3">
				<!-- 1. Kontaktas -->
				<section class="rounded-xl border border-card-line bg-card p-5 sm:p-6">
					<h2 class="flex items-center gap-x-2.5 text-base font-semibold text-foreground">
						<span class="flex size-6 items-center justify-center rounded-full text-xs font-semibold {me && contactDone ? 'bg-teal-600/15 text-teal-700 dark:text-teal-400' : 'bg-surface text-muted-foreground-1'}">
							{#if me && contactDone}<Check class="size-3.5" />{:else}1{/if}
						</span>
						{m.co_contact()}
						{#if me && contactDone}
							<button type="button" onclick={() => (contactDone = false)} class="ms-auto text-xs font-normal text-muted-foreground-1 underline underline-offset-4 hover:text-foreground">{m.ui_change()}</button>
						{/if}
					</h2>

					{#if !me}
						<!-- OTP — atrodo kaip guest, be slaptažodžio -->
						<div class="mt-4">
							{#if !otpSent}
								<div class="flex gap-2">
									<input
										type="email"
										bind:value={email}
										required
										autocomplete="email"
										aria-label={m.form_email()}
										placeholder={m.form_email()}
										class="min-w-0 grow rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground"
									/>
									<button
										type="button"
										onclick={requestOtp}
										disabled={contactBusy || !email.trim()}
										class="shrink-0 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
									>
										{#if contactBusy}<Loader2 class="size-4 animate-spin" />{:else}{m.ui_continue()}{/if}
									</button>
								</div>
								<p class="mt-2 text-xs text-muted-foreground-1">
									{m.co_otp_hint()}
								</p>
							{:else}
								<div class="flex items-center gap-x-2 rounded-lg border border-line-2 bg-surface px-3 py-2.5 text-sm text-foreground">
									<MailCheck class="size-4 shrink-0 text-primary" /> {m.co_code_sent({ email })}
								</div>
								<div class="mt-3 flex gap-2">
									<input
										type="text"
										inputmode="numeric"
										bind:value={otpCode}
										autocomplete="one-time-code"
										aria-label={m.login_code()}
										placeholder="••••••"
										class="w-36 rounded-lg border border-layer-line bg-layer px-3 py-2.5 text-center text-lg font-semibold tracking-[0.3em] text-foreground placeholder:text-muted-foreground"
									/>
									<button
										type="button"
										onclick={verifyOtp}
										disabled={contactBusy || !otpCode.trim()}
										class="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
									>
										{#if contactBusy}<Loader2 class="size-4 animate-spin" />{:else}{m.ui_confirm()}{/if}
									</button>
								</div>
								<div class="mt-2 flex gap-4 text-xs">
									<button type="button" onclick={() => { otpSent = false; otpCode = ''; }} class="text-muted-foreground-1 underline underline-offset-4 hover:text-foreground">{m.co_change_email()}</button>
									<button type="button" onclick={requestOtp} class="font-medium text-foreground underline underline-offset-4 hover:text-primary-hover">{m.co_resend()}</button>
								</div>
							{/if}
						</div>
					{:else if !contactDone}
						<div class="mt-4 space-y-3">
							<p class="text-sm text-muted-foreground-1">{me.email}</p>
							<div class="grid grid-cols-2 gap-3">
								<input type="text" bind:value={firstName} aria-label={m.form_first_name()} placeholder={m.form_first_name()} required autocomplete="given-name" class="rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
								<input type="text" bind:value={lastName} aria-label={m.form_last_name()} placeholder={m.form_last_name()} required autocomplete="family-name" class="rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
							</div>
							<input type="tel" bind:value={phone} aria-label={m.form_phone()} placeholder={m.form_phone_hint()} required autocomplete="tel" class="w-full rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
							<p class="text-xs text-muted-foreground-1">{m.co_name_phone_hint()}</p>
							<button
								type="button"
								onclick={saveProfile}
								disabled={contactBusy || !profileFilled}
								class="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
							>
								{#if contactBusy}<Loader2 class="size-4 animate-spin" />{:else}{m.ui_continue()}{/if}
							</button>
						</div>
					{:else}
						<p class="mt-3 text-sm text-muted-foreground-1">
							{firstName} {lastName} · {me.email} · {phone}
						</p>
					{/if}
					{#if contactError}
						<p role="alert" class="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{contactError}</p>
					{/if}
				</section>

				<!-- 2. Pristatymas / Sąskaitos duomenys -->
				<section class="rounded-xl border border-card-line bg-card p-5 sm:p-6 {step < 2 ? 'opacity-50' : ''}">
					<h2 class="flex items-center gap-x-2.5 text-base font-semibold text-foreground">
						<span class="flex size-6 items-center justify-center rounded-full text-xs font-semibold {shippingAddressId ? 'bg-teal-600/15 text-teal-700 dark:text-teal-400' : 'bg-surface text-muted-foreground-1'}">
							{#if shippingAddressId}<Check class="size-3.5" />{:else}2{/if}
						</span>
						{isDigital ? m.co_billing() : m.cart_shipping()}
					</h2>

					{#if step >= 2}
						{#if isDigital}
							<p class="mt-4 rounded-lg border border-line-2 bg-surface px-3.5 py-2.5 text-sm text-foreground">
								{m.co_digital_note()}
							</p>
							<div class="mt-3">
								<label for="gc-recipient" class="text-sm text-muted-foreground-1">
									{m.co_gc_recipient()}
								</label>
								<input
									id="gc-recipient"
									type="email"
									bind:value={gcRecipient}
									placeholder={m.co_gc_recipient_ph()}
									class="mt-1 w-full rounded-lg border border-layer-line bg-layer px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground"
								/>
							</div>
							<div class="mt-4">
								{#if savedAddresses.length && addrMode === 'saved'}
									<div class="space-y-2">
										{#each savedAddresses as a (a.id)}
											<label class="flex cursor-pointer items-start gap-x-3 rounded-xl border p-3 transition-colors {addrSelectedId === a.id ? 'border-primary bg-surface/80' : 'border-layer-line hover:border-line-3'}">
												<input type="radio" name="addr" value={a.id} bind:group={addrSelectedId} class="mt-1 accent-primary" />
												<span class="text-sm">
													<span class="font-medium text-foreground">{a.full_name}</span>
													{#if a.label}<span class="text-xs text-muted-foreground-1"> ({a.label})</span>{/if}
													<span class="block text-muted-foreground-1">{a.line1}, {a.city} {a.postal_code}</span>
												</span>
											</label>
										{/each}
										<button type="button" onclick={() => { addrMode = 'new'; addrModeManual = true; }} class="text-xs font-medium text-foreground underline underline-offset-4 hover:text-primary-hover">{m.co_new_address()}</button>
									</div>
								{:else}
									<div class="grid grid-cols-2 gap-3">
										<input type="text" bind:value={newAddr.full_name} aria-label={m.form_full_name()} placeholder={m.form_full_name()} class="col-span-2 rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
										<input type="text" bind:value={newAddr.line1} aria-label={m.form_street()} placeholder={m.form_street()} autocomplete="street-address" class="col-span-2 rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
										<input type="text" bind:value={newAddr.city} aria-label={m.form_city()} placeholder={m.form_city()} autocomplete="address-level2" class="rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
										<input type="text" bind:value={newAddr.postal_code} aria-label={m.form_postal()} placeholder={m.form_postal()} autocomplete="postal-code" class="rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
										<input type="tel" bind:value={newAddr.phone} aria-label={m.form_phone()} placeholder={m.form_phone()} class="col-span-2 rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
									</div>
									{#if savedAddresses.length}
										<button type="button" onclick={() => { addrMode = 'saved'; addrModeManual = true; }} class="mt-2 text-xs font-medium text-foreground underline underline-offset-4 hover:text-primary-hover">{m.co_saved_addresses()}</button>
									{/if}
								{/if}
								<button
									type="button"
									onclick={chooseAddress}
									disabled={shipBusy || (addrMode === 'saved' && !addrSelectedId) || (addrMode === 'new' && (!newAddr.full_name || !newAddr.line1 || !newAddr.city || !newAddr.postal_code))}
									class="mt-3 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
								>
									{#if shipBusy}<Loader2 class="size-4 animate-spin" />{:else}{m.ui_continue()}{/if}
								</button>
							</div>
						{:else}
							<!-- Greitas išsaugoto paštomato pasirinkimas 1 paspaudimu -->
							{#if savedPickupMethod && savedPickupLoc && pickupPointId !== savedPickupLoc.id}
								<button
									type="button"
									disabled={shipBusy}
									onclick={quickPickSavedLocker}
									class="mt-4 flex w-full items-center gap-x-3 rounded-xl border border-primary/40 bg-surface/80 p-3.5 text-left transition-colors hover:border-primary hover:bg-surface disabled:opacity-50"
								>
									<MapPin class="size-5 shrink-0 text-primary" />
									<span class="min-w-0 grow">
										<span class="block text-xs font-medium uppercase tracking-wide text-muted-foreground-1">{m.acc_default_locker()}</span>
										<span class="mt-0.5 block truncate text-sm font-medium text-foreground">{savedPickupLoc.name}</span>
										{#if savedPickupLoc.city || savedPickupLoc.street}
											<span class="block truncate text-xs text-muted-foreground-1">
												{[savedPickupLoc.city, savedPickupLoc.street].filter(Boolean).join(', ')} · {savedPickupMethod.name}
											</span>
										{/if}
									</span>
									<span class="shrink-0 text-sm font-semibold text-foreground">
										{savedPickupMethod.price?.gross > 0 ? formatMoney(savedPickupMethod.price) : m.ui_free()}
									</span>
								</button>
							{/if}

							<div class="mt-4 space-y-2.5">
								{#each methods as sm (sm.code)}
									{@const active = shippingMethod?.code === sm.code}
									<div class="rounded-xl border transition-colors {active ? 'border-primary bg-surface/50' : 'border-layer-line hover:border-line-3'}">
										<button
											type="button"
											onclick={() => selectMethod(sm)}
											aria-expanded={active}
											class="flex w-full items-center gap-x-3 p-3.5 text-left"
										>
											{#if sm.code === 'store_pickup'}
												<Store class="size-5 shrink-0 text-muted-foreground-1" />
											{:else if sm.requires_pickup_point}
												<Package class="size-5 shrink-0 text-muted-foreground-1" />
											{:else}
												<Truck class="size-5 shrink-0 text-muted-foreground-1" />
											{/if}
											<span class="grow text-sm font-medium text-foreground">{sm.name}</span>
											<span class="text-sm font-semibold text-foreground">
												{sm.price?.gross > 0 ? formatMoney(sm.price) : m.ui_free()}
											</span>
										</button>

										{#if active}
											<div class="border-t border-line-2 px-3.5 py-3.5">
												{#if sm.requires_pickup_point}
													<!-- Paštomato pasirinkimas inline -->
													{#if savedPickupLoc && savedPickup?.shipping_method_code === sm.code && pickupPointId !== savedPickupLoc.id}
														<button
															type="button"
															disabled={shipBusy}
															onclick={() => chooseLocker(savedPickupLoc)}
															class="mb-3 flex w-full items-center gap-x-2.5 rounded-lg border border-layer-line bg-layer px-3 py-2 text-left text-xs transition-colors hover:border-primary hover:bg-layer-hover disabled:opacity-50"
														>
															<MapPin class="size-4 shrink-0 text-primary" />
															<span class="min-w-0 grow">
																<span class="font-medium text-foreground">{savedPickupLoc.name}</span>
																{#if savedPickupLoc.city || savedPickupLoc.street}
																	<span class="block truncate text-muted-foreground-1">
																		{[savedPickupLoc.city, savedPickupLoc.street].filter(Boolean).join(', ')}
																	</span>
																{/if}
															</span>
															<span class="shrink-0 font-medium text-primary">{m.acc_default_locker()}</span>
														</button>
													{/if}
													<div
														class="relative"
														role="presentation"
														onkeydown={(e) => e.key === 'Escape' && (lockerOpen = false)}
													>
														<div class="relative">
															<MapPin class="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground-1" />
															<input
																type="text"
																bind:value={lockerQuery}
																oninput={searchLockers}
																onfocus={() => lockerOptions.length && (lockerOpen = true)}
																aria-label={m.co_pickup_search_ph()}
																placeholder={m.co_pickup_search_ph()}
																class="w-full rounded-lg border border-layer-line bg-layer py-2.5 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground"
															/>
															{#if lockerLoading}
																<Loader2 class="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground-1" />
															{/if}
														</div>
														{#if lockerOpen && lockerOptions.length}
															<ul class="mt-2 max-h-60 w-full overflow-y-auto rounded-lg border border-card-line bg-card divide-y divide-line-1">
																{#each lockerOptions as loc (loc.id)}
																	<li>
																		<button
																			type="button"
																			onclick={() => chooseLocker(loc)}
																			class="flex w-full flex-col px-3 py-2 text-left transition-colors hover:bg-layer-hover"
																		>
																			<span class="text-sm font-medium text-foreground">{loc.name}</span>
																			<span class="text-xs text-muted-foreground-1">{loc.city}, {loc.street} {loc.postalCode}</span>
																		</button>
																	</li>
																{/each}
															</ul>
														{/if}
														{#if selectedLocker && shippingAddressId}
															<div class="mt-3 flex items-start gap-x-2 rounded-lg border border-line-2 bg-layer px-3 py-2.5 text-sm text-foreground">
																<Check class="mt-0.5 size-4 shrink-0 text-teal-600 dark:text-teal-400" />
																<span>
																	<strong>{selectedLocker.name}</strong> — {selectedLocker.city}, {selectedLocker.street} {selectedLocker.postalCode}
																	<span class="block text-xs text-muted-foreground-1">{m.co_pickup_autofill()}</span>
																</span>
															</div>
														{/if}
													</div>
												{:else}
													<!-- Kurjeris / atsiėmimas — adreso pasirinkimas inline -->
													<div>
														{#if sm.code === 'store_pickup'}
															<p class="mb-3 text-xs text-muted-foreground-1">
																{m.co_store_pickup_note()}
															</p>
														{/if}
														{#if savedAddresses.length && addrMode === 'saved'}
															<div class="space-y-2">
																{#each savedAddresses as a (a.id)}
																	<label class="flex cursor-pointer items-start gap-x-3 rounded-lg border bg-layer p-3 transition-colors {addrSelectedId === a.id ? 'border-primary' : 'border-layer-line hover:border-line-3'}">
																		<input type="radio" name="addr" value={a.id} bind:group={addrSelectedId} class="mt-1 accent-primary" />
																		<span class="text-sm">
																			<span class="font-medium text-foreground">{a.full_name}</span>
																			{#if a.label}<span class="text-xs text-muted-foreground-1"> ({a.label})</span>{/if}
																			<span class="block text-muted-foreground-1">{a.line1}, {a.city} {a.postal_code}, {shopCountryLabel(a.country_code, instanceLocale())}</span>
																		</span>
																	</label>
																{/each}
																<button type="button" onclick={() => { addrMode = 'new'; addrModeManual = true; }} class="text-xs font-medium text-foreground underline underline-offset-4 hover:text-primary-hover">{m.co_new_address()}</button>
															</div>
														{:else}
															<div class="grid grid-cols-2 gap-3">
																<input type="text" bind:value={newAddr.full_name} aria-label={m.form_full_name()} placeholder={m.form_full_name()} class="col-span-2 rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
																<input type="text" bind:value={newAddr.line1} aria-label={m.form_street()} placeholder={m.form_street()} autocomplete="street-address" class="col-span-2 rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
																<input type="text" bind:value={newAddr.city} aria-label={m.form_city()} placeholder={m.form_city()} autocomplete="address-level2" class="rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
																<input type="text" bind:value={newAddr.postal_code} aria-label={m.form_postal()} placeholder={`${m.form_postal()} (${postalCodePlaceholder(shopCountry)})`} autocomplete="postal-code" class="rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
																<input type="text" value={shopCountryDisplay} disabled aria-label={m.form_country()} class="rounded-lg border border-layer-line bg-surface px-3.5 py-2.5 text-sm text-muted-foreground-1" />
																<input type="tel" bind:value={newAddr.phone} aria-label={m.form_phone()} placeholder={m.form_phone()} class="rounded-lg border border-layer-line bg-layer px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground" />
															</div>
															{#if savedAddresses.length}
																<button type="button" onclick={() => { addrMode = 'saved'; addrModeManual = true; }} class="mt-2 text-xs font-medium text-foreground underline underline-offset-4 hover:text-primary-hover">{m.co_saved_addresses()}</button>
															{/if}
														{/if}
														{#if !allowCountrySelection && otherShops.length > 0 && sm.code !== 'store_pickup'}
															<p class="mt-3 text-xs text-muted-foreground-1">
																{m.co_shipping_country_only({ country: shopCountryDisplay })}
																{#each otherShops as loc, i (loc.language_code)}
																	{#if i > 0} · {/if}
																	<a href={loc.url} class="font-medium text-foreground underline underline-offset-4 hover:text-primary-hover">
																		{loc.language_code.toUpperCase()} ({shopHost(loc.url)})
																	</a>
																{/each}
															</p>
														{/if}
														<button
															type="button"
															onclick={chooseAddress}
															disabled={shipBusy || (addrMode === 'saved' && !addrSelectedId) || (addrMode === 'new' && (!newAddr.full_name || !newAddr.line1 || !newAddr.city || !newAddr.postal_code))}
															class="mt-3 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
														>
															{#if shipBusy}<Loader2 class="size-4 animate-spin" />{:else}{m.ui_continue()}{/if}
														</button>
													</div>
												{/if}
											</div>
										{/if}
									</div>
								{/each}
							</div>
						{/if}
						{#if shipError}
							<p role="alert" class="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{shipError}</p>
						{/if}
					{/if}
				</section>

				<!-- 3. Apmokėjimas -->
				<section class="rounded-xl border border-card-line bg-card p-5 sm:p-6 {step < 3 ? 'opacity-50' : ''}">
					<h2 class="flex items-center gap-x-2.5 text-base font-semibold text-foreground">
						<span class="flex size-6 items-center justify-center rounded-full bg-surface text-xs font-semibold text-muted-foreground-1">3</span>
						{m.co_payment()}
					</h2>

					{#if step >= 3}
						<div class="mt-4 space-y-2.5">
							<!-- Dovanų kortelė — stored-value, gali padengti viską arba dalį -->
							<div class="rounded-xl border border-line-2 bg-surface p-4">
								{#if gcApplied}
									<div class="flex items-center justify-between gap-x-3">
										<span class="flex items-center gap-x-2 text-sm text-foreground">
											<Gift class="size-4 shrink-0 text-primary" />
											<span>
												{m.co_gc_applied({ last4: gcApplied.code.slice(-4) })}
												<strong>−{formatMoney({ ..._zeroMoney, gross: gcCover })}</strong>
											</span>
										</span>
										<button
											type="button"
											onclick={removeGiftCard}
											class="shrink-0 text-xs font-medium text-muted-foreground-1 underline underline-offset-4 hover:text-foreground"
										>
											{m.ui_remove()}
										</button>
									</div>
									{#if gcApplied.balance > orderTotal}
										<p class="mt-1.5 text-xs text-muted-foreground-1">
											{m.co_gc_left({
												amount: formatMoney({ ..._zeroMoney, gross: gcApplied.balance - orderTotal })
											})}
										</p>
									{/if}
								{:else}
									<div class="flex gap-x-2">
										<input
											type="text"
											bind:value={gcCode}
											onkeydown={(e) => e.key === 'Enter' && applyGiftCard()}
											aria-label={m.co_gc_code_ph()}
											placeholder={m.co_gc_code_ph()}
											class="grow rounded-lg border border-layer-line bg-layer px-3.5 py-2 font-mono text-sm uppercase tracking-wider text-foreground placeholder:text-muted-foreground"
										/>
										<button
											type="button"
											onclick={applyGiftCard}
											disabled={gcBusy || !gcCode.trim()}
											class="shrink-0 rounded-lg border border-layer-line bg-layer px-4 py-2 text-sm font-medium text-layer-foreground transition-colors hover:bg-layer-hover disabled:opacity-50"
										>
											{#if gcBusy}<Loader2 class="size-4 animate-spin" />{:else}{m.cart_apply()}{/if}
										</button>
									</div>
								{/if}
								{#if gcError}
									<p role="alert" class="mt-1.5 text-xs text-destructive">{gcError}</p>
								{/if}
							</div>

							{#if gcRemaining > 0}
								{#each visiblePaymentOptions as opt (opt.id)}
									{@const active = paymentOptionId === opt.id}
									<div class="rounded-xl border transition-colors {active ? 'border-primary bg-surface/50' : 'border-layer-line hover:border-line-3'}">
										<label class="flex cursor-pointer items-center gap-x-3 p-3.5">
											<input type="radio" name="pm" value={opt.id} bind:group={paymentOptionId} onchange={() => refreshPreview()} class="accent-primary" />
											{#if opt.logo_url}
												<img src={opt.logo_url} alt="" class="h-6 w-auto shrink-0" loading="lazy" />
											{/if}
											<span class="grow text-sm font-medium text-foreground">{opt.title}</span>
										</label>

										{#if active && opt.payload?.calculator_url}
											<div class="border-t border-line-2 px-3.5 py-3.5">
												<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
													<label for="inbank-period" class="text-sm text-muted-foreground-1">{m.co_term()}</label>
													<select
														id="inbank-period"
														bind:value={inbankPeriod}
														class="rounded-lg border border-layer-line bg-layer px-2.5 py-1.5 text-sm text-foreground"
													>
														{#each inbankPeriods as n (n)}
															<option value={n}>{m.co_months({ n })}</option>
														{/each}
													</select>
													{#if inbankCalcBusy}
														<Loader2 class="size-4 animate-spin text-muted-foreground-1" />
													{/if}
												</div>
												{#if inbankCalc}
													<p class="mt-2 text-sm text-foreground">
														<span class="font-semibold">{formatMoney({ ..._zeroMoney, gross: inbankCalc.monthly_payment })}{m.co_per_month()}</span>
														{#if inbankCalc.total_cost}
															<span class="ml-2 text-xs text-muted-foreground-1">{m.co_total_cost({ amount: formatMoney({ ..._zeroMoney, gross: inbankCalc.total_cost }) })}</span>
														{/if}
													</p>
												{/if}
											</div>
										{/if}
									</div>
								{/each}
								{#if !visiblePaymentOptions.length && !payBusy}
									<p class="text-sm text-muted-foreground-1">{m.co_no_methods()}</p>
								{/if}
							{:else}
								<p class="rounded-lg border border-line-2 bg-surface px-3.5 py-2.5 text-sm text-foreground">
									{m.co_gc_full()}
								</p>
							{/if}
						</div>

						<label class="mt-4 flex cursor-pointer items-start gap-x-2 text-sm text-muted-foreground-1">
							<input type="checkbox" bind:checked={consentsChecked} class="mt-0.5 accent-primary" />
							<span>
								{m.co_agree()}
								{#each consents.filter((c) => c.required) as c, i}
									<a href={c.url || '#'} target="_blank" rel="noopener" class="font-medium text-foreground underline underline-offset-4 hover:text-primary-hover">{c.name}</a>{i < consents.filter((c) => c.required).length - 1 ? m.co_and() : ''}
								{/each}
							</span>
						</label>

						<button
							type="button"
							onclick={confirmOrder}
							disabled={!canConfirm}
							class="mt-4 w-full rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
						>
							{#if confirmBusy}
								<Loader2 class="mx-auto size-4 animate-spin" />
							{:else}
								{m.co_place_order()}
							{/if}
						</button>
						{#if confirmError}
							<p role="alert" class="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{confirmError}</p>
						{/if}
					{/if}
				</section>
			</div>

			<!-- Suvestinė -->
			<aside class="h-fit rounded-xl border border-card-line bg-surface p-6 lg:sticky lg:top-24 lg:col-span-2">
				<h2 class="text-base font-semibold text-foreground">{m.cart_summary()}</h2>

				<ul class="mt-4 space-y-4">
					{#each (preview?.items ?? data.cart?.items ?? []) as item (item.id)}
						<li class="flex gap-x-3">
							{#if item.image}
								<div class="size-14 shrink-0 overflow-hidden rounded-lg border border-card-line bg-layer p-1 dark:bg-white/95">
									<img src={item.image.url} alt={item.name} class="size-full object-contain mix-blend-multiply dark:mix-blend-normal" />
								</div>
							{/if}
							<div class="min-w-0 grow">
								<p class="text-sm font-medium text-foreground">{item.name}</p>
								{#if item.variant_name && item.variant_name !== item.name}
									<p class="text-xs text-muted-foreground-1">{item.variant_name}</p>
								{/if}
								<p class="text-xs text-muted-foreground-1">{item.qty} × {formatMoney(item.unit_price)}</p>
							</div>
							<span class="text-sm font-medium text-foreground">{formatMoney(item.line_total)}</span>
						</li>
					{/each}
				</ul>

				<!-- Nuolaidos kodas -->
				<div class="mt-5 flex gap-2">
					<input
						type="text"
						bind:value={couponCode}
						aria-label={m.cart_coupon()}
						placeholder={m.cart_coupon()}
						class="min-w-0 grow rounded-lg border border-layer-line bg-layer px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
					/>
					<button
						type="button"
						onclick={refreshPreview}
						disabled={previewBusy || !shippingAddressId}
						class="shrink-0 rounded-lg border border-layer-line bg-layer px-3 py-2 text-sm font-medium text-layer-foreground transition-colors hover:bg-layer-hover disabled:opacity-50"
						>{m.cart_apply()}</button
					>
				</div>
				{#if couponError}
					<p role="alert" class="mt-1.5 text-xs text-destructive">{couponError}</p>
				{:else if couponApplied && preview?.discount_total && preview.discount_total.gross > 0}
					<p class="mt-1.5 text-xs text-teal-700 dark:text-teal-400">{m.co_coupon_applied({ code: couponApplied })}</p>
				{/if}

				<dl class="mt-5 space-y-2.5 border-t border-line-2 pt-4 text-sm">
					<div class="flex justify-between">
						<dt class="text-muted-foreground-1">{m.cart_items()}</dt>
						<dd class="font-medium text-foreground">
							{formatMoney(preview?.items_total ?? data.cart?.items_total)}
						</dd>
					</div>
					<div class="flex justify-between">
						<dt class="text-muted-foreground-1">{m.cart_shipping()}</dt>
						<dd class="font-medium text-foreground">
							{#if preview}
								{preview.shipping_total.gross > 0 ? formatMoney(preview.shipping_total) : m.ui_free()}
							{:else if shippingMethod}
								{shippingMethod.price?.gross > 0 ? formatMoney(shippingMethod.price) : m.ui_free()}
							{:else}
								—
							{/if}
						</dd>
					</div>
					{#if preview?.discount_total && preview.discount_total.gross > 0}
						<div class="flex justify-between text-teal-700 dark:text-teal-400">
							<dt>{m.co_discount()}</dt>
							<dd>−{formatMoney(preview.discount_total)}</dd>
						</div>
					{/if}
					{#each summaryFees as f (f.code)}
						<div class="flex justify-between">
							<dt class="text-muted-foreground-1">{f.name}</dt>
							<dd class="font-medium text-foreground">{formatMoney(f.amount)}</dd>
						</div>
					{/each}
					<div class="flex justify-between border-t border-line-2 pt-2.5">
						<dt class="font-semibold text-foreground">{m.cart_total()}</dt>
						<dd class="text-lg font-semibold text-foreground">
							{formatMoney(summaryTotal)}
						</dd>
					</div>
					{#if gcApplied}
						<div class="flex justify-between text-teal-700 dark:text-teal-400">
							<dt>{m.co_gift_card()}</dt>
							<dd>−{formatMoney({ ..._zeroMoney, gross: gcCover })}</dd>
						</div>
						<div class="flex justify-between border-t border-line-2 pt-2.5">
							<dt class="font-semibold text-foreground">{m.co_left_to_pay()}</dt>
							<dd class="text-lg font-semibold text-foreground">
								{formatMoney({ ..._zeroMoney, gross: gcRemaining })}
							</dd>
						</div>
					{/if}
				</dl>
				{#if previewBusy}
					<p class="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground-1">
						<Loader2 class="size-3 animate-spin" /> {m.co_recalc()}
					</p>
				{/if}
			</aside>
		</div>
	{/if}
</div>
