/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The X-ray sidecar (see ml/xray_service.py) is an optional external service.
  // Keep it out of the bundler.
  serverExternalPackages: [],
};

export default nextConfig;
