import { createIsomorphicFn } from '@tanstack/react-start'

/** Matches backend `DEFAULT_GRAPH_API_VERSION` (`backend/src/meta/meta-graph.config.ts`). */
export const DEFAULT_META_GRAPH_API_VERSION = 'v26.0'

const META_APP_ID_RE = /^\d+$/
const META_GRAPH_API_VERSION_RE = /^v\d+\.\d+$/

export interface FacebookSdkConfig {
  appId: string
  version: string
}

/**
 * Parses `META_APP_ID` + optional `META_GRAPH_API_VERSION` into a validated config.
 * Returns `null` when `META_APP_ID` is unset or not a numeric Meta App ID (disables the SDK).
 */
export function parseFacebookSdkConfig(env: {
  META_APP_ID?: string
  META_GRAPH_API_VERSION?: string
}): FacebookSdkConfig | null {
  const appId = (env.META_APP_ID ?? '').trim()
  if (!META_APP_ID_RE.test(appId)) return null
  const rawVersion = (env.META_GRAPH_API_VERSION ?? '').trim()
  const version = META_GRAPH_API_VERSION_RE.test(rawVersion) ? rawVersion : DEFAULT_META_GRAPH_API_VERSION
  return { appId, version }
}

/** Builds the inline Facebook JavaScript SDK bootstrap script for `<script nonce={nonce}>`. */
export function buildFacebookSdkScript(config: FacebookSdkConfig): string {
  return [
    'window.fbAsyncInit = function() {',
    '  FB.init({',
    `    appId      : ${JSON.stringify(config.appId)},`,
    '    cookie     : true,',
    '    xfbml      : true,',
    `    version    : ${JSON.stringify(config.version)}`,
    '  });',
    '',
    '  FB.AppEvents.logPageView();',
    '};',
    '',
    '(function(d, s, id){',
    '   var js, fjs = d.getElementsByTagName(s)[0];',
    '   if (d.getElementById(id)) {return;}',
    '   js = d.createElement(s); js.id = id;',
    '   js.src = "https://connect.facebook.net/en_US/sdk.js";',
    '   fjs.parentNode.insertBefore(js, fjs);',
    " }(document, 'script', 'facebook-jssdk'));",
  ].join('\n')
}

/**
 * Server: reads runtime `META_APP_ID` / `META_GRAPH_API_VERSION` from `process.env`.
 * Browser: reads the SSR-rendered `<meta>` tags so React hydration matches without build-time env vars.
 */
export const getFacebookSdkConfig = createIsomorphicFn()
  .server((): FacebookSdkConfig | null => parseFacebookSdkConfig(process.env))
  .client((): FacebookSdkConfig | null =>
    parseFacebookSdkConfig({
      META_APP_ID: document.querySelector<HTMLMetaElement>('meta[property="fb:app_id"]')?.content,
      META_GRAPH_API_VERSION: document.querySelector<HTMLMetaElement>('meta[name="fb-api-version"]')?.content,
    }),
  )
