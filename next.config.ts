import type { NextConfig } from 'next'

const apiPort = Number(process.env.LAUNCHPAD_API_PORT || 3142)

if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) {
  throw new Error('Invalid LAUNCHPAD_API_PORT')
}

const config: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: 'http://127.0.0.1:' + apiPort + '/api/:path*' }]
  },
}

export default config
