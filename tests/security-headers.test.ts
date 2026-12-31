import { describe, expect, it } from 'vitest'
import nextConfig, { securityHeaders } from '../next.config'

describe('security headers', () => {
  it('applies the baseline headers to every path and hides X-Powered-By', async () => {
    expect(nextConfig.poweredByHeader).toBe(false)
    const rules = await nextConfig.headers!()
    expect(rules).toHaveLength(1)
    expect(rules[0].source).toBe('/:path*')
    const map = Object.fromEntries(rules[0].headers.map(h => [h.key, h.value]))
    expect(map['X-Content-Type-Options']).toBe('nosniff')
    expect(map['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(map['Content-Security-Policy']).toBe("frame-ancestors 'self'")
  })

  it('keeps Permissions-Policy from blocking embedded video and maps', () => {
    const policy = securityHeaders.find(h => h.key === 'Permissions-Policy')!.value
    for (const feature of ['fullscreen', 'autoplay', 'picture-in-picture', 'encrypted-media', 'accelerometer', 'gyroscope', 'clipboard-write']) {
      expect(policy).not.toContain(feature)
    }
  })
})
