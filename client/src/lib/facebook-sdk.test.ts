import { describe, expect, it } from 'vitest'
import {
  buildFacebookSdkScript,
  DEFAULT_META_GRAPH_API_VERSION,
  parseFacebookSdkConfig,
} from './facebook-sdk'

describe('facebook-sdk', () => {
  describe('parseFacebookSdkConfig', () => {
    it('returns null when META_APP_ID is unset, blank, or non-numeric', () => {
      expect(parseFacebookSdkConfig({})).toBeNull()
      expect(parseFacebookSdkConfig({ META_APP_ID: '' })).toBeNull()
      expect(parseFacebookSdkConfig({ META_APP_ID: '   ' })).toBeNull()
      expect(parseFacebookSdkConfig({ META_APP_ID: '{your-app-id}' })).toBeNull()
      expect(parseFacebookSdkConfig({ META_APP_ID: "123';alert(1)//" })).toBeNull()
    })

    it('defaults version to v26.0 when META_GRAPH_API_VERSION is unset or invalid', () => {
      expect(parseFacebookSdkConfig({ META_APP_ID: '1958993462174594' })).toEqual({
        appId: '1958993462174594',
        version: DEFAULT_META_GRAPH_API_VERSION,
      })
      expect(
        parseFacebookSdkConfig({
          META_APP_ID: ' 1958993462174594 ',
          META_GRAPH_API_VERSION: 'not-a-version',
        }),
      ).toEqual({
        appId: '1958993462174594',
        version: DEFAULT_META_GRAPH_API_VERSION,
      })
    })

    it('accepts an explicit valid Graph API version', () => {
      expect(
        parseFacebookSdkConfig({
          META_APP_ID: '1958993462174594',
          META_GRAPH_API_VERSION: 'v25.0',
        }),
      ).toEqual({
        appId: '1958993462174594',
        version: 'v25.0',
      })
    })
  })

  describe('buildFacebookSdkScript', () => {
    it('renders the Facebook JS SDK init and loader snippet with configured values', () => {
      const script = buildFacebookSdkScript({ appId: '1958993462174594', version: 'v26.0' })
      expect(script).toContain('window.fbAsyncInit = function()')
      expect(script).toContain('appId      : "1958993462174594"')
      expect(script).toContain('cookie     : true')
      expect(script).toContain('xfbml      : true')
      expect(script).toContain('version    : "v26.0"')
      expect(script).toContain('FB.AppEvents.logPageView();')
      expect(script).toContain('https://connect.facebook.net/en_US/sdk.js')
      expect(script).toContain("'facebook-jssdk'")
    })
  })
})
