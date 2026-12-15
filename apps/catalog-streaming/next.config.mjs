/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    "@synapse/design-tokens",
    "@synapse/sdui-engine",
    "@synapse/ui-core",
    "@synapse/bench-sdui",
  ],
};

export default nextConfig;
