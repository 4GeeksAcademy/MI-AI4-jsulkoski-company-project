import type { NextConfig } from "next";

const apiOrigin = process.env.SUPPLIER_API_INTERNAL_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
	basePath: process.env.NEXT_BASE_PATH ?? "",
	turbopack: {
		root: process.cwd(),
	},
	async rewrites() {
		return [
			// Incident manager endpoints are already namespaced under /api in FastAPI.
			{ source: "/api/incidents", destination: `${apiOrigin}/api/incidents` },
			{ source: "/api/incidents/:path*", destination: `${apiOrigin}/api/incidents/:path*` },
			{ source: "/api/:path*", destination: `${apiOrigin}/:path*` },
			{ source: "/docs", destination: `${apiOrigin}/docs` },
			{ source: "/openapi.json", destination: `${apiOrigin}/openapi.json` },
		];
	},
};

export default nextConfig;
