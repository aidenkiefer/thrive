import type { NextConfig } from 'next'

// Baseline response headers. frame-ancestors only stops other sites framing ours; embeds Thrive
// places in its own pages (YouTube, Google Maps/Forms) are unaffected. Permissions-Policy
// disables only features the site never uses, so embedded video (fullscreen, autoplay,
// picture-in-picture, encrypted media) and maps keep working. No script CSP on purpose.
export const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
] as const

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Build-time optimized files stay private and must accompany serverless routes.
  outputFileTracingIncludes: {
    '/admin/media': ['./.media-previews/catalog.json'],
    '/admin/media/image/*': ['./.media-previews/**'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      // Migrated WordPress media — remove after re-hosting to Supabase Storage
      {
        protocol: 'https',
        hostname: 'thrivevineyard.com',
        pathname: '/wp-content/uploads/**',
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
        pathname: '/vi/**',
      },
    ],
  },
  // Confirmed legacy paths with a working destination. Campaign URLs still need
  // Search Console and active Ads destination review before migration.
  async redirects() {
    return [
      { source: '/im-new', destination: '/plan-a-visit', permanent: true },
      { source: '/teaching', destination: '/sermons', permanent: true },
      { source: '/upcoming-events', destination: '/events', permanent: true },
      { source: '/upcoming-events/:slug', destination: '/events/:slug', permanent: true },
      { source: '/kids', destination: '/kids-youth', permanent: true },
      { source: '/prayer', destination: '/get-connected#prayer', statusCode: 302 },
      { source: '/expresso', destination: '/plan-a-visit#services', statusCode: 301 },
      { source: '/volunteering', destination: '/get-connected', statusCode: 302 },
      { source: '/series/:slug', destination: '/sermons/series/:slug', permanent: true },
      { source: '/topics/:slug', destination: '/sermons', permanent: false },
      { source: '/book/:slug', destination: '/sermons', permanent: false },
      { source: '/service-type/:slug', destination: '/sermons', permanent: false },
    ]
  },
  async headers() {
    return [{ source: '/:path*', headers: [...securityHeaders] }]
  },
}

export default nextConfig
