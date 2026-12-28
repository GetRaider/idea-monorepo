import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/ui", "@repo/api"],
  async redirects() {
    return [
      { source: "/space/:spaceId", destination: "/space/:spaceId/planning" },
      ...["/planning/space", "/tasks/space", "/tasks/board"].flatMap(
        (oldRoot) => [
          {
            source: `${oldRoot}/:spaceId/:section(knowledge|goals|counters)`,
            destination: "/space/:spaceId/:section",
          },
          {
            source: `${oldRoot}/:spaceId/:taskPath*`,
            destination: "/space/:spaceId/planning/:taskPath*",
          },
        ],
      ),
      ...["/planning", "/tasks"].flatMap((oldRoot) => [
        {
          source: `${oldRoot}/:page(goals|counters|calendar)/:path*`,
          destination: "/:page/:path*",
        },
        { source: `${oldRoot}/:path*`, destination: "/overview" },
      ]),
      { source: "/docs/goals", destination: "/goals" },
      { source: "/docs/:path*", destination: "/knowledge/:path*" },
    ].map((redirect) => ({ ...redirect, permanent: false }));
  },
};

export default nextConfig;
