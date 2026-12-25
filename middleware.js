import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import { sanitizeNextPath } from '@/lib/auth/safe-next-path'
import { fetchProfileOnboardingRow } from '@/lib/auth/resolve-after-auth-redirect'
import { resolveClientLandingPath } from '@/lib/auth/resolve-client-landing'
import { isPublicDemoPortalPath } from '@/lib/data/demo-project'
import { isMarketingHost, resolveAppOrigin, shouldSkipHostRouting } from '@/lib/site-hosts'
import { applyHostRouting, isPublicMarketingRequest } from '@/lib/site-host-routing'
import { isTenantPortalHost } from '@/lib/portal-domains'
import { resolvePortalDomainByHost } from '@/lib/portal-domains-server'

/**
 * `getClaims()` verifies the access token locally when the project uses asymmetric JWT
 * signing keys (JWKS is cached in-process), and falls back to an Auth round trip for legacy
 * HS256 secrets. Pages still verify with `getUser()`, so revoked sessions are caught there.
 *
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @returns {Promise<string | null>}
 */
async function resolveSignedInUserId(supabase) {
  try {
    const { data, error } = await supabase.auth.getClaims()
    if (error) return null
    const sub = data?.claims?.sub
    return typeof sub === 'string' && sub ? sub : null
  } catch {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    return user?.id ?? null
  }
}

/** Top-level segments of routes under `app/(app)/(main)` (gated in that layout). */
const FREELANCER_APP_SEGMENTS = [
  'dashboard',
  'notifications',
  'messages',
  'projects',
  'clients',
  'features',
  'billing',
  'settings',
  'demo',
]

function isFreelancerAppPath(path) {
  return FREELANCER_APP_SEGMENTS.some(
    (segment) => path === `/${segment}` || path.startsWith(`/${segment}/`)
  )
}

export async function middleware(request) {
  const host = request.headers.get('host') || ''

  // Unknown *.mably.io subdomains and unregistered/inactive custom domains -> 404
  if (!shouldSkipHostRouting(request) && isTenantPortalHost(host)) {
    const portalDomain = await resolvePortalDomainByHost(host)
    if (!portalDomain) {
      const url = request.nextUrl.clone()
      url.pathname = '/_portal-not-found'
      url.search = ''
      return NextResponse.rewrite(url)
    }
  }

  const hostRoute = applyHostRouting(request)
  if (hostRoute) return hostRoute

  const path = request.nextUrl.pathname

  if (path.startsWith('/embed/') || path === '/embed') {
    return NextResponse.next({ request })
  }

  if (
    shouldSkipHostRouting(request) &&
    (path === '/landing' ||
      path.startsWith('/legal') ||
      path === '/whats-new' ||
      path.startsWith('/whats-new/') ||
      path === '/for' ||
      path.startsWith('/for/'))
  ) {
    return NextResponse.next({ request })
  }

  if (isPublicMarketingRequest(host, path)) {
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const userId = await resolveSignedInUserId(supabase)

  const onMarketingHost = isMarketingHost(host)
  const isAuthPage =
    !onMarketingHost &&
    (path === '/' || path.startsWith('/login') || path.startsWith('/signup'))
  const isProtectedPage = path.startsWith('/dashboard') ||
                         path.startsWith('/notifications') ||
                         path.startsWith('/messages') ||
                         path.startsWith('/projects') ||
                         path.startsWith('/clients') ||
                         path.startsWith('/features') ||
                         path.startsWith('/billing') ||
                         path.startsWith('/settings') ||
                         path.startsWith('/demo') ||
                         path.startsWith('/invite') ||
                         path.startsWith('/project') ||
                         path.startsWith('/portal') ||
                         path.startsWith('/onboarding')

  // Public marketing demo portal — browse without an account
  if (!userId && isPublicDemoPortalPath(path)) {
    return supabaseResponse
  }

  // Not signed in but trying to read a protected surface → push to login w/ next
  if (!userId) {
    if (isProtectedPage) {
      const url = request.nextUrl.clone()
      url.pathname = '/'
      const intended = `${path}${request.nextUrl.search}`
      const params = new URLSearchParams()
      params.set('next', intended)
      if (path.startsWith('/project')) params.set('intent', 'portal')
      url.search = params.toString()
      return NextResponse.redirect(url)
    }
    return supabaseResponse
  }

  // Hot paths skip the profile lookup:
  //  - /project/* and /auth/* are open to every signed-in role and exempt from onboarding.
  //  - Freelancer app routes get their role + onboarding gate from the (main) layout
  //    (`requireFreelancerAppProfile`), which loads the profile anyway.
  if (path.startsWith('/project/') || path.startsWith('/auth')) {
    return supabaseResponse
  }
  if (isFreelancerAppPath(path)) {
    if (path === '/dashboard' || path.startsWith('/dashboard/')) {
      const url = request.nextUrl.clone()
      url.pathname = '/projects'
      url.search = ''
      return NextResponse.redirect(url)
    }
    return supabaseResponse
  }

  // Single profile lookup feeds every downstream decision
  const prof = await fetchProfileOnboardingRow(supabase, userId)
  const role = prof?.role ?? 'freelancer'
  const isClient = role === 'client'

  // Logged in + on an auth page → bounce to the right home
  if (isAuthPage) {
    const next = sanitizeNextPath(request.nextUrl.searchParams.get('next'))
    if (next) {
      return NextResponse.redirect(new URL(next, request.nextUrl.origin))
    }
    if (isClient) {
      const dest = await resolveClientLandingPath(supabase)
      return NextResponse.redirect(new URL(dest, request.nextUrl.origin))
    }
    if (isTenantPortalHost(host)) {
      const appOrigin = resolveAppOrigin(request.nextUrl.origin)
      return NextResponse.redirect(new URL('/projects', appOrigin))
    }
    const url = request.nextUrl.clone()
    url.pathname = '/projects'
    url.search = ''
    return NextResponse.redirect(url)
  }

  // Clients are confined to portal surfaces — no freelancer pages, ever.
  if (isClient) {
    const allowedForClient =
      path.startsWith('/project/') ||
      path === '/portal' ||
      path.startsWith('/portal/') ||
      path.startsWith('/auth')
    if (!allowedForClient) {
      const dest = await resolveClientLandingPath(supabase)
      return NextResponse.redirect(new URL(dest, request.nextUrl.origin))
    }
    return supabaseResponse
  }

  // Freelancer onboarding gate
  const onboardingExempt =
    path.startsWith('/onboarding') ||
    path.startsWith('/waitlist') ||
    path.startsWith('/auth') ||
    path.startsWith('/portal') ||
    path.startsWith('/project/')
  if (!onboardingExempt && !prof?.onboarding_completed_at) {
    const url = request.nextUrl.clone()
    url.pathname = '/onboarding'
    url.search = ''
    return NextResponse.redirect(url)
  }

  // Freelancers don't belong on /portal (chooser is client-only)
  if (path === '/portal' || path.startsWith('/portal/')) {
    if (isTenantPortalHost(host)) {
      const appOrigin = resolveAppOrigin(request.nextUrl.origin)
      return NextResponse.redirect(new URL('/projects', appOrigin))
    }
    const url = request.nextUrl.clone()
    url.pathname = '/projects'
    url.search = ''
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static, _next/image (Next internals)
     * - favicon.ico, icon.svg
     * - api/ routes
     * - any path ending in a common static asset extension served from /public
     *   (images, video, audio, fonts, web manifests, etc.)
     *
     * Critically, this exclusion list MUST cover everything in /public — when a
     * static asset slips through the matcher, middleware runs auth/role checks
     * and can return a 307 redirect for the asset URL (breaking videos, fonts,
     * etc.). Browsers also issue byte-range requests for <video>, so each chunk
     * would otherwise pay for two DB roundtrips.
     */
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|webm|mp4|mov|ogg|ogv|m4v|mp3|wav|woff|woff2|ttf|otf|eot|css|js|map|json|txt|xml|webmanifest|pdf)$).*)',
  ],
}
