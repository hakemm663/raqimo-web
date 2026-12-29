import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { raqimoSiteDev } from './scripts/site-dev-plugin';
import { mapCsp } from './src/components/maps/mapHosts';

/**
 * Content-Security-Policy for the app shell, injected only into the production
 * build (the dev server needs inline scripts for hot reload). Origins come from
 * the same env vars the app uses, so preview deployments stay consistent.
 */
function contentSecurityPolicy(env: Record<string, string>): Plugin {
  const origin = (u?: string) => { try { return u ? new URL(u).origin : ''; } catch { return ''; } };
  const api = origin(env.VITE_API_URL) || 'https://api.raqmio.com';
  // Fall back to any Supabase project rather than shipping a policy that blocks sign-in.
  const supabase = origin(env.VITE_SUPABASE_URL) || 'https://*.supabase.co';
  const supabaseWs = supabase.replace(/^https:/, 'wss:');
  // Meta: the JS SDK (WhatsApp Embedded Signup popup) and the CDNs that serve
  // chat avatars and attachments from Messenger, Instagram and WhatsApp.
  const metaMedia = 'https://*.fbcdn.net https://*.fbsbx.com https://*.cdninstagram.com https://*.whatsapp.net';
  const maps = mapCsp(env.VITE_MAP_STYLE_URL);
  const policy = [
    "default-src 'self'",
    "script-src 'self' https://connect.facebook.net",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    `img-src 'self' data: blob: ${supabase} https://lh3.googleusercontent.com ${metaMedia} ${maps.img}`,
    `connect-src 'self' ${api} ${supabase} ${supabaseWs} https://*.googleapis.com https://www.gstatic.com https://*.facebook.com https://connect.facebook.net ${maps.connect}`,
    "worker-src 'self'",
    "frame-src 'self' blob: https://*.facebook.com",
    `media-src 'self' blob: ${supabase} ${metaMedia}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ').replace(/\s+/g, ' ');
  return {
    name: 'raqimo-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    // Names the release in error reports (src/lib/errorReporting.ts).
    define: { __APP_RELEASE__: JSON.stringify((process.env.VERCEL_GIT_COMMIT_SHA ?? 'dev').slice(0, 7)) },
    plugins: [raqimoSiteDev(env.VITE_API_URL), react(), tailwindcss(), contentSecurityPolicy(env)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          // Long-lived vendor chunks: app deploys don't re-download these.
          // NOTE: recharts is intentionally NOT listed here. As an explicit
          // manualChunk it was hoisted into the entry's modulepreload graph
          // (eager), even though only the lazy Dashboard/Insights tabs use it.
          // Left to Rollup it auto-splits into a shared chunk loaded on demand,
          // keeping initial eager JS well under the 250 KB-gzip budget.
          // React and the module loader get their own chunk on purpose: otherwise they land inside
          // `motion`, and every visitor downloads the whole animation library before the first paint.
          manualChunks(id) {
            if (/vite\/preload-helper|commonjsHelpers|node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
            if (/node_modules\/(@supabase|iceberg-js)\//.test(id)) return 'supabase';
            if (/node_modules\/(@firebase|firebase|idb)\//.test(id)) return 'firebase';
            if (/node_modules\/(motion|motion-dom|motion-utils|framer-motion)\//.test(id)) return 'motion';
          },
        },
      },
    },
    server: {
      // Allow ngrok tunnel hostnames (free-tier subdomains rotate, so
      // whitelist the whole domain via a leading dot).
      allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.app', '.ngrok.io'],
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
