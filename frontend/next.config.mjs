import { fileURLToPath } from "url";
import { dirname } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

const API_HOST = process.env.API_HOST ?? "127.0.0.1";
const API_PORT = process.env.API_PORT ?? "8000";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Windows-App (desktop/build.ps1): eigenständiger Server ohne volles node_modules.
  // Wurzel = frontend/, sonst nimmt Next das Repo (dort liegt auch ein package.json).
  ...(process.env.NEXT_STANDALONE === "1" ? { output: "standalone", outputFileTracingRoot: __dirname } : {}),
  turbopack: {},
  // Next kappt Proxy-Anfragen (/api → FastAPI) nach 30 s ab. Eine KI-Anfrage mit Bildern
  // kann länger dauern; der Server bricht selbst nach 170 s ab (api/ki_openrouter.py).
  experimental: { proxyTimeout: 190_000 },
  // D2 läuft nur im Browser. Seine Node-Fassung startet einen WASM-Worker, den
  // Turbopack ab Next 16.4 nicht mehr für den Server bündeln kann.
  serverExternalPackages: ["@d2lang/d2"],
  // Der Docker-Start baut bei jeder Quelländerung neu; die Typprüfung dauert dort
  // wegen des Windows-Bind-Mounts ~50 s und doppelt nur `npx tsc --noEmit`.
  typescript: { ignoreBuildErrors: process.env.NEXT_SKIP_TYPECHECK === "1" },
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = { poll: 500, aggregateTimeout: 200 };
    }
    return config;
  },
  // Tippen und Maus-Führerschein lagen früher unter /aktivitaeten.
  // Das Exitgame heißt jetzt TaskCrawler — alte Links und QR-Codes führen weiter.
  async redirects() {
    return [
      ...["tippen", "maus"].map(slug => ({
        source: `/aktivitaeten/${slug}`,
        destination: `/simulationen/${slug}`,
        permanent: false,
      })),
      // Elemon lag zuerst unter den Simulationen.
      { source: "/simulationen/elemon", destination: "/aktivitaeten/elemon", permanent: false },
      { source: "/aktivitaeten/exitgame", destination: "/aktivitaeten/taskcrawler", permanent: false },
      { source: "/aktivitaeten/exitgame/:rest*", destination: "/aktivitaeten/taskcrawler/:rest*", permanent: false },
      { source: "/play/exitgame/:rest*", destination: "/play/taskcrawler/:rest*", permanent: false },
      // Bildformate und Farbmodelle sind seit 12/2026 eine Sim: »Digitale Bilder«.
      { source: "/simulationen/bildformate", destination: "/simulationen/bilder", permanent: false },
      { source: "/simulationen/farbmodelle", destination: "/simulationen/bilder?blatt=farben", permanent: false },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }] }];
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: `http://${API_HOST}:${API_PORT}/api/:path*`,
        },
        {
          source: "/uploads/:path*",
          destination: `http://${API_HOST}:${API_PORT}/uploads/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
