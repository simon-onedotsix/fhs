// Ad click tracking across the hop to the booking site (Ahmed, 9 Dec 2026: ChatGPT ads test from 11 Dec 2026).
// OpenAI adds an opaque `oppref` click reference to the landing URL; registrations happen on eventbooking.uk.com
// (also reached through evbk.link short links), whose own OpenAI pixel reads `oppref` from its URL. So a Living page
// keeps the campaign parameters it was opened with for the tab's session, and a click on a booking link carries
// them across. Living pages only (LivingPage), nothing shared.

const KEYS = ['oppref', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid', 'li_fat_id']
const STORE = 'lv-attribution'
const BOOKING = /(^|\.)(eventbooking\.uk\.com|evbk\.link)$/i

const read = () => {
	try { return JSON.parse(window.sessionStorage.getItem(STORE)) || {} } catch { return {} }
}

// Keep the campaign parameters of the URL the page was opened with; a new non-empty value replaces the stored one.
export function captureAttribution(search = window.location.search) {
	try {
		const q = new URLSearchParams(search)
		const stored = read()
		let changed = false
		for (const k of KEYS) {
			const v = q.get(k)
			if (v && v !== stored[k]) { stored[k] = v; changed = true }
		}
		if (changed) window.sessionStorage.setItem(STORE, JSON.stringify(stored))
	} catch { /* storage blocked (private mode, policy): links stay as they are */ }
}

// A booking link with the stored parameters appended. The link's own parameters (?sec=, discount codes) stay as
// written and win over a stored value of the same name; any other link, or no stored values, comes back unchanged.
export function withAttribution(href) {
	const stored = read()
	const keys = KEYS.filter(k => typeof stored[k] === 'string' && stored[k])
	if (!keys.length || !href) return href
	let u
	try { u = new URL(href, window.location.href) } catch { return href }
	if (!/^https?:$/.test(u.protocol) || !BOOKING.test(u.hostname)) return href
	const extra = keys.filter(k => !u.searchParams.has(k)).map(k => `${k}=${encodeURIComponent(stored[k])}`)
	if (!extra.length) return href
	u.search = u.search ? `${u.search}&${extra.join('&')}` : `?${extra.join('&')}`
	return u.href
}

// One listener on the Living layout: rewrites a booking link's href just before the browser follows it, so links
// drawn after a client-side navigation are covered too. Returns the clean-up for useEffect.
export function trackBookingLinks(rootEl) {
	const onClick = e => {
		const a = e.target instanceof Element && e.target.closest('a[href]')
		if (!a) return
		// always start from the link as drawn, so a second click (or newer stored values) never stacks parameters
		const own = a.dataset.lvHref || a.getAttribute('href')
		const next = withAttribution(own)
		if (next === own) return
		a.dataset.lvHref = own
		a.setAttribute('href', next)
	}
	rootEl.addEventListener('click', onClick, true)     // capture phase: runs before any other handler or navigation
	rootEl.addEventListener('auxclick', onClick, true)  // middle-click opens a new tab
	return () => {
		rootEl.removeEventListener('click', onClick, true)
		rootEl.removeEventListener('auxclick', onClick, true)
	}
}
