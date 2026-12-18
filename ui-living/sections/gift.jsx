import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'

import { c } from '../lib/c'
import { R } from '../lib/routes'
import facts from '../data/facts.json'
import g from './gift.module.css'

// The FHS Living Christmas gift (Ahmed and Matt, 15 Dec 2026). A personal link (/living/europe/christmas/<code>, the
// first name looked up from HubSpot by the page, see ui-living/lib/gift-lookup.js) greets the visitor by name; they open a gift box and find two nights at the Pullman Paris Montparnasse, theirs if they register now and pay
// for a Delegate Pass before 25 December 2026 and pay by 8 January 2027, limited to 10 passes (Ahmed, 15 Dec: not "first 10", which reads as if nobody
// has booked yet; the deadline moved from 31 December). Ahmed chose the box version and asked for an opening that
// makes people smile. Choreography (times from the click) in gift.module.css. The first open is remembered in this
// browser; a return visit shows the opened box and the gift at once.

const BOOK = `${facts.booking.delegate}?utm_source=christmas-gift&utm_medium=email&utm_campaign=living-christmas-offer`
const N = ' '
const FADE_MS = 3900  // the greeting lifts out (0.1s) as the card comes out of the box
const SWAP_MS = 3980  // the gift text starts as the greeting goes (20ms of overlap, kicker and headline together)

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const storeKey = code => `lv-gift-${code || 'guest'}`

// deterministic pseudo-random numbers, so server and browser draw the same confetti and snow
function rng(seed) {
	let s = seed
	return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
}
const TONES = ['magenta', 'purple', 'burgundy', 'magenta', 'purple', 'rose', 'magenta', 'burgundy']  // strong brand colours: pale pieces vanish on cream
const BIG = [1.7, 2.2]     // seven large diamonds that float among the small ones
const SMALL = [0.72, 1.2]  // the second, softer burst

// burst 1 (44 pieces, plus seven big ones) leaves the box mouth as the lid lifts; burst 2 (10, softer) pops from behind the card as it lands
function Confetti({ count = 44, seed = 11, spread = 230, lift = 200, size = [1.2, 1.9], className = '' }) {
	const bits = useMemo(() => {
		const r = rng(seed)
		return Array.from({ length: count }, (_, i) => {
			const side = i % 2 ? 1 : -1
			return {
				x: Math.round(side * (16 + r() * spread) * (side < 0 ? .62 : 1)),  // how far out it flies (less to the left, clear of the headline)
				y: Math.round(-(lift * .7 + r() * lift)),   // how high
				fall: Math.round(260 + r() * 170),       // how far it drifts down after
				rot: Math.round((r() * 2 - 1) * 560),
				d: Math.round(r() * 320),                // stagger, ms
				s: (size[0] + r() * (size[1] - size[0])).toFixed(2),  // size, in units of an 11px diamond
				t: TONES[i % TONES.length],
			}
		})
	}, [count, seed, spread, lift, size])
	return (
		<span className={`${g.confetti} ${className}`} aria-hidden="true">
			{bits.map((b, i) => (
				<span key={i} className={`${g.bit} ${g[`tone_${b.t}`]}`}
					style={{ '--x': b.x, '--y': b.y, '--f': b.fall, '--r': b.rot, '--d': b.d, '--s': b.s }} />
			))}
		</span>
	)
}

// once open: a few diamonds drift up from the box mouth on a slow loop, so the open box stays alive
function Sparkles({ start }) {
	const bits = useMemo(() => {
		const r = rng(5)
		return Array.from({ length: 8 }, (_, i) => ({
			x: Math.round((i % 2 ? 1 : -1) * (120 + r() * 50)), dx: Math.round((r() * 2 - 1) * 40),
			d: Math.round(i * 690 + r() * 300), t: ['magenta', 'rose', 'white', 'magenta', 'burgundy', 'rose', 'magenta', 'rose'][i],
			k: i === 7 ? 1.7 : 1,  // one larger, slower diamond in every cycle
		}))
	}, [])
	return (
		<span className={g.sparkles} aria-hidden="true">
			{bits.map((b, i) => <span key={i} className={`${g.spark} ${g[`tone_${b.t}`]}`}
				style={{ '--x': b.x, '--dx': b.dx, '--d': `${b.d}ms`, '--start': start, '--k': b.k }} />)}
		</span>
	)
}

function Snow() {
	const flakes = useMemo(() => {
		const r = rng(31)
		return Array.from({ length: 24 }, () => ({
			left: (r() * 100).toFixed(1), size: Math.round(6 + r() * 9), dur: (12 + r() * 10).toFixed(1),
			delay: (-r() * 22).toFixed(1), drift: Math.round((r() * 2 - 1) * 60), op: (0.35 + r() * 0.4).toFixed(2),
		})).map(f => (f.left < 50 ? { ...f, op: (f.op * 0.45).toFixed(2) } : f))  // quieter behind the headline
	}, [])
	return (
		<span className={g.snow} aria-hidden="true">
			{flakes.map((f, i) => <span key={i} className={g.flake} style={{ left: `${f.left}%`, width: f.size, height: Math.round(f.size * 1.3),
				animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, '--drift': `${f.drift}px`, '--op': f.op }} />)}
		</span>
	)
}

function Box({ state, name, onOpen }) {
	const cls = { closed: g.idle, opening: g.opening, done: g.done }[state]
	return (
		<button type="button" className={g.boxBtn} onClick={onOpen} disabled={state !== 'closed'}
			aria-label={state === 'closed' ? 'Open your gift' : 'Your gift is open'} tabIndex={state === 'closed' ? 0 : -1}>
			<span className={`${g.box} ${cls}`}>
				{/* the gift is a voucher: wrapped in a ribbon like the box, addressed to the person, the hotel named in full,
				    and a perforated stub with the dates (Ahmed, 15 Dec: "should look like a gift", not a plain white card) */}
				<span className={g.mouth}><span className={g.card}>
					<span className={g.cardRibbon} />
					<span className={g.cardKnot} />
					<span className={g.cardBody}>
						<span className={g.cardLabel}>From FHS{N}Living</span>  {/* the box tag says "For {name}"; the voucher answers it */}
						<span className={g.cardText}>Two nights at the</span>
						<span className={g.cardHotel}>Pullman{N}Paris{N}Montparnasse</span>
						{/* Ahmed, 15 Dec: make clear on the card that this is the event's own hotel; a rubber stamp pressed on
						    the corner as the last beat of the opening */}
						<span className={g.cardStamp}><span>Host</span><span>hotel</span></span>
					</span>
					<span className={g.cardStub}>
						<span className={g.cardSub}>22{N}&amp;{N}23{N}February{N}2027</span>
						<span className={g.cardMark} />
					</span>
				</span></span>
				<span className={g.body}>
					<span className={g.rim} />
					<span className={g.bodyRibbon} />
					<span className={g.bodyBand} />
					<span className={g.tag}>For {name || 'you'}</span>
				</span>
				<span className={g.lid}>
					<span className={g.lidEdge} />
					<span className={g.lidRibbon} />
					<span className={`${g.tail} ${g.tailL}`} />
					<span className={`${g.tail} ${g.tailR}`} />
					<span className={`${g.loop} ${g.loopL}`} />
					<span className={`${g.loop} ${g.loopR}`} />
					<span className={g.knot} />
				</span>
				{state === 'opening' && <><Confetti /><Confetti count={7} seed={73} spread={210} lift={160} size={BIG} className={g.confettiBig} /><Confetti count={10} seed={47} spread={190} lift={110} size={SMALL} className={g.confetti2} /></>}
				{state !== 'closed' && <Sparkles start={state === 'done' ? '0.6s' : '6.45s'} />}
			</span>
		</button>
	)
}

// the display line, as the page's one h1 when it is the visible text, otherwise a same-size paragraph holding its space
function Display({ active, children }) {
	return active ? <h1 id="gift-h" tabIndex={-1} className={g.display}>{children}</h1> : <p className={g.display}>{children}</p>
}

// deadline: a shared code can carry its own (ISHC: by 31 December); everyone else registers before 25 December
export function GiftExperience({ name = '', code = '', deadline = '' }) {
	const router = useRouter()
	const [stage, setStage] = useState('closed')  // closed -> opening (box animates) -> fading (greeting leaves) -> open (gift text)
	const [again, setAgain] = useState(false)
	const timers = useRef([])

	useEffect(() => () => timers.current.forEach(clearTimeout), [])

	// keyboard and screen-reader users: once the gift is shown, move focus to its headline (the opened box leaves the
	// tab order), so the next Tab lands on Register now instead of jumping back to the top of the page
	const opened = useRef(false)
	useEffect(() => {
		if (stage !== 'open' || !opened.current) return
		const h = document.getElementById('gift-h')
		if (h && (document.activeElement === document.body || document.activeElement?.disabled)) h.focus({ preventScroll: true })
	}, [stage])

	// one gift per person in this browser: a return visit lands straight on the opened gift
	useEffect(() => {
		if (!router.isReady) return
		try {
			if (router.query.reset) localStorage.removeItem(storeKey(code))  // review only: ?reset=1 replays the gift
			if (localStorage.getItem(storeKey(code))) { setAgain(true); setStage('open') }
		} catch (e) { /* private mode: nothing remembered */ }
	}, [router.isReady, router.query.reset, code])

	const openBox = () => {
		if (stage !== 'closed') return
		;(window.dataLayer = window.dataLayer || []).push({ event: 'living_gift_open' })
		try { localStorage.setItem(storeKey(code), String(Date.now())) } catch (e) { /* ignore */ }
		// tell HubSpot this person opened their gift (the page stamps living_christmas_gift_opened; fire and forget).
		// Same-origin cookies must go with it: Vercel's Security Checkpoint blocks requests without its cookie (15 Dec 2026,
		// the first version sent none and no open was ever recorded)
		if (code) fetch(`/living/europe/christmas/${code}?opened=1`, { keepalive: true }).catch(() => {})
		opened.current = true
		const q = reduced()
		setStage('opening')
		timers.current.push(setTimeout(() => setStage('fading'), q ? 0 : FADE_MS))
		timers.current.push(setTimeout(() => setStage('open'), q ? 0 : SWAP_MS))
	}

	const gift = stage === 'open'
	const greetingOut = stage === 'fading' || stage === 'open'
	const boxState = again ? 'done' : stage === 'closed' ? 'closed' : 'opening'

	return (
		<section className={`${c('page-hero')} ${g.hero} ${stage !== 'closed' ? g.calm : ''}`} aria-labelledby="gift-h">
			<Snow />
			<div className={`${c('wrap')} ${g.grid}`}>
				<div className={`${g.stack} ${again ? g.still : ''}`}>
					<div className={`${g.layer} ${greetingOut ? g.out : g.lines}`} aria-hidden={greetingOut}>
						<p className={c('label')}>A Christmas gift from FHS{N}Living</p>
						<Display active={!greetingOut}>{name ? <><span className={g.keep}>Merry Christmas,</span> <span className={`${g.keep} ${c('accent')}`}>{name}.</span></> : <>Merry <span className={c('accent')}>Christmas.</span></>}</Display>
						<p className={c('lede')}>We have put a small gift aside for you. Open it to see what is inside.</p>
						<button type="button" className={c('btn')} onClick={openBox} disabled={stage !== 'closed'}>Open your gift</button>
					</div>
					<div className={`${g.layer} ${g.gift} ${gift ? g.lines : g.waiting}`} aria-hidden={!gift} role="status">
						<p className={c('label')}>{name ? `${name}, your Christmas gift` : 'Your Christmas gift'}</p>
						<Display active={gift}><span className={g.keep}>Two nights at the</span> <span className={g.keep}>Pullman, <span className={c('accent')}>on{N}us.</span></span></Display>
						<p className={`${c('lede')} ${g.giftLede}`}>{`Register for your Delegate${N}Pass (€1,550${N}+${N}VAT) `}<strong className={g.deadline}>{(deadline || 'before 25 December').replace(/(\d) /, `$1${N}`)}</strong>{` and we will cover your nights of 22 and 23${N}February${N}2027. The offer is limited to 10${N}passes.`}</p>
						<div className={c('actions')}>
							<a className={`${c('btn')} ${g.breathe}`} href={BOOK} tabIndex={gift ? 0 : -1}>Register now</a>
							<Link href={R.programme} prefetch={false}><a className={`${c('btn btn--ghost')} ${g.alt}`} tabIndex={gift ? 0 : -1}>See the programme</a></Link>
						</div>
						<p className={g.payBy}>{`Pay for your pass by 8${N}January${N}2027 to keep your gift.`}</p>
						<p className={g.terms}>{`The Pullman${N}Paris${N}Montparnasse is where FHS${N}Living takes place. Once you have paid, we will be in touch with the details of your stay.`}</p>
					</div>
				</div>
				<div className={g.visual}>
					<Box state={boxState} name={name} onOpen={openBox} />
				</div>
			</div>
		</section>
	)
}
