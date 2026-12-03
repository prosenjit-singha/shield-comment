import type { QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  HeadContent,
  Link,
  Scripts,
  useRouter,
  useRouterState,
  type ErrorComponentProps,
} from '@tanstack/react-router'
import { useEffect, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/use-language'
import { buildFacebookSdkScript, type FacebookSdkConfig } from '@/lib/facebook-sdk'
import { fixedLanguageForPath } from '@/lib/language'
import { getLanguagePreference } from '@/lib/request-context'
import { isLandingPath, SITE_NAME } from '@/lib/seo'
import { AppProviders } from '@/providers/app-providers'
import {
  LanguageStoreContext,
  useLanguageStoreState,
  type LanguageStore,
} from '@/stores/language-store'
import appCss from '../globals.css?url'

export interface RouterContext {
  queryClient: QueryClient
  languageStore: LanguageStore
  facebookSdk?: FacebookSdkConfig | null
}

// Runs before first paint so a dark-theme user never sees a light flash (ui-store persists to localStorage).
const THEME_BOOT_SCRIPT = `try{var t=(JSON.parse(localStorage.getItem('shield-client-ui')||'{}').state||{}).theme||'system';if(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`

export const Route = createRootRouteWithContext<RouterContext>()({
  // Language for this render: fixed on the landing URLs (`/`, `/bn`), otherwise the `shield-lang` cookie.
  // Skipped for hover preloads so the UI doesn't switch language before the click.
  beforeLoad: ({ context, location, preload }) => {
    if (preload) return
    const language = fixedLanguageForPath(location.pathname) ?? getLanguagePreference()
    context.languageStore.setState({ language })
  },
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#005CDA' },
      { title: SITE_NAME },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
  errorComponent: RootError,
})

function RootDocument({ children }: { children: ReactNode }) {
  const { languageStore, facebookSdk } = Route.useRouteContext()
  const language = useLanguageStoreState(languageStore, (s) => s.language)
  const nonce = useRouter().options.ssr?.nonce
  // The landing (`/`, `/bn`) keeps the native scrollbar and no FB SDK: OverlayScrollbars re-parents the body
  // after hydration, which Chrome reports as a new, late LCP (audit B1, confirmed by trace 2026-12-03).
  const landing = useRouterState({ select: (state) => isLandingPath(state.location.pathname) })
  const osInit = landing ? undefined : ''

  // Overlay page scrollbar on every other route: it floats over content, so pages never shift when it appears.
  // Window scroll APIs keep working with OverlayScrollbars on <body>. Loaded on demand, so `/` never downloads it.
  useEffect(() => {
    if (landing) return
    let os: { destroy: () => void } | undefined
    let cancelled = false
    void import('overlayscrollbars').then(({ OverlayScrollbars }) => {
      if (!cancelled) os = OverlayScrollbars(document.body, { scrollbars: { theme: 'os-theme-dark', autoHide: 'scroll' } })
    })
    return () => {
      cancelled = true
      os?.destroy()
    }
  }, [landing])

  return (
    // suppressHydrationWarning: the boot script may add `.dark` before React hydrates.
    // data-overlayscrollbars-initialize hides the native scrollbar until OverlayScrollbars takes over.
    <html lang={language} suppressHydrationWarning data-overlayscrollbars-initialize={osInit}>
      <head>
        <HeadContent />
        {facebookSdk ? (
          <>
            <meta property="fb:app_id" content={facebookSdk.appId} />
            <meta name="fb-api-version" content={facebookSdk.version} />
          </>
        ) : null}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body
        className="min-h-svh bg-background font-sans text-foreground antialiased"
        suppressHydrationWarning
        data-overlayscrollbars-initialize={osInit}
      >
        <LanguageStoreContext value={languageStore}>
          <AppProviders>{children}</AppProviders>
        </LanguageStoreContext>
        <Scripts />
        {facebookSdk && !landing ? (
          <script
            nonce={nonce}
            dangerouslySetInnerHTML={{ __html: buildFacebookSdkScript(facebookSdk) }}
          />
        ) : null}
      </body>
    </html>
  )
}

function CenteredMessage({ title, body, links = false }: { title: string; body: string; links?: boolean }) {
  const { language, content } = useLanguage()
  const home = language === 'bn' ? '/bn' : '/'
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 bg-muted p-6 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="max-w-md text-sm text-muted-foreground">{body}</p>
      {links ? (
        // 404 (audit L2): home, pricing and sign-up. Plans aren't loaded here, so the label is the no-trial one.
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button asChild variant="outline" size="lg" className="h-11 px-5">
            <Link to={home}>{content('Back to home', 'হোমে ফিরে যান')}</Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="h-11 px-5">
            <a href={`${home}#pricing`}>{content('See pricing', 'মূল্য দেখুন')}</a>
          </Button>
          <Button asChild size="lg" className="h-11 px-5">
            <Link to="/register" data-cta="404-primary">
              {content('Sign up free', 'ফ্রি সাইন আপ')}
            </Link>
          </Button>
        </div>
      ) : (
        <Button asChild>
          <Link to="/">{content('Back to home', 'হোমে ফিরে যান')}</Link>
        </Button>
      )}
    </main>
  )
}

function NotFound() {
  const { content } = useLanguage()
  return (
    <CenteredMessage
      title={content('Page not found', 'পেজটি পাওয়া যায়নি')}
      body={content('This page does not exist.', 'এই পেজটি নেই।')}
      links
    />
  )
}

function RootError({ error }: ErrorComponentProps) {
  const { content } = useLanguage()
  return (
    <CenteredMessage
      title={content('Something went wrong', 'কিছু একটা সমস্যা হয়েছে')}
      body={error instanceof Error ? error.message : String(error)}
    />
  )
}
