import { NextResponse } from 'next/server'

// Not in next.config redirects: those match case-insensitively, so /Egypt -> /egypt would loop.
export function middleware(req) {
	const { pathname } = req.nextUrl
	if (pathname === '/Egypt' || pathname.startsWith('/Egypt/')) {
		const url = req.nextUrl.clone()
		url.pathname = '/egypt' + pathname.slice(6)
		return NextResponse.redirect(url, 308)
	}
}
