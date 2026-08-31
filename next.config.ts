import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@vaultx/recovery-sdk'],
};

export default nextConfig;
