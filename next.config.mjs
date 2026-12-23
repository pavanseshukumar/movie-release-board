/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Posters go through this site's own image service, so visitors on networks
    // that block TMDB can still see them.
    remotePatterns: [{ protocol: 'https', hostname: 'image.tmdb.org', pathname: '/t/p/**' }],
  },
};
export default nextConfig;
