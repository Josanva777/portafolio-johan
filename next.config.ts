import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: { qualities: [75, 85] },
  // La insignia de desarrollo tapa el botón principal en pantallas angostas; los errores se siguen mostrando
  devIndicators: false,
};

export default nextConfig;
