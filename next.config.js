const { i18n } = require('./next-i18next.config');

const isStaticSite = process.env.NEXT_PUBLIC_STATIC_SITE === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  i18n,

  // Keep the build-mode branch available to Next's static-generation worker
  // processes, which do not reliably inherit ad-hoc shell environment values.
  distDir: isStaticSite ? '.next-static' : '.next',
  env: isStaticSite ? { NEXT_PUBLIC_STATIC_SITE: '1' } : undefined,

  eslint: {
    dirs: ['src'],
    ignoreDuringBuilds: true,
  },

  reactStrictMode: true,
  images: {
    // Static hosts do not provide Next's image optimization endpoint.
    unoptimized: isStaticSite,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'ender-picgo.oss-cn-shenzhen.aliyuncs.com',
        port: '',
        pathname: '/img/**',
      },
    ],
  },
  // swcMinify: true,

  // Uncoment to add domain whitelist
  // images: {
  //   domains: [
  //     'res.cloudinary.com',
  //   ],
  // },

  // SVGR
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/i,
      issuer: /\.[jt]sx?$/,
      use: [
        {
          loader: '@svgr/webpack',
          options: {
            typescript: true,
            icon: true,
          },
        },
      ],
    });

    return config;
  },
};

module.exports = nextConfig;
