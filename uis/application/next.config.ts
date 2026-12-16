import type { NextConfig } from "next";

const apiOrigin = process.env.SUPPLIER_API_INTERNAL_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
	turbopack: {
		root: process.cwd(),
	},
	async rewrites() {
		return [
			{ source: "/api/:path*", destination: `${apiOrigin}/:path*` },
			{ source: "/docs", destination: `${apiOrigin}/docs` },
			{ source: "/openapi.json", destination: `${apiOrigin}/openapi.json` },
		];
	},
};

export default nextConfig;
