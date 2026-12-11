import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import type {Connect} from 'vite';
import {defineConfig} from 'vite';

function attachPhpDevFallback(middlewares: Connect.Server, phpProxyTarget: string) {
  if (phpProxyTarget) {
    return;
  }
  middlewares.use('/api', (req, res) => {
    const rawReqUrl = req.url || '/';
    const parsedUrl = new URL(rawReqUrl, 'http://localhost');
    let url = parsedUrl.searchParams.get('_route') || parsedUrl.pathname;
    if (url.startsWith('/index.php')) {
      url = url.slice('/index.php'.length) || '/';
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'GET' && url === '/auth/me') {
      res.statusCode = 200;
      res.end(JSON.stringify({user: null, csrfToken: null}));
      return;
    }
    if (req.method === 'GET' && url === '/public/overview') {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          settings: {
            libraryName: "Amiel's Library",
            libraryAddress: 'Ortigas Extension, Cainta, Rizal, Philippines',
            libraryEmail: 'library@ortigas-cainta.sti.edu.ph',
            libraryPhone: '+63 917 555 0100',
            operatingHours: 'Mon-Sat 08:00-19:00 PHT',
            timezone: 'Asia/Manila',
            publicCatalogueEnabled: true,
            loanDurationDays: 14,
            maxActiveLoans: 5,
          },
          stats: {
            activeTitles: 0,
            totalCopies: 0,
            availableCopies: 0,
            categoriesCount: 0,
          },
          categories: [],
          featuredBooks: [],
          announcements: [],
          isDemoData: false,
        }),
      );
      return;
    }
    if (req.method === 'GET' && url === '/public/books') {
      res.statusCode = 200;
      res.end(JSON.stringify({enabled: true, books: [], categories: []}));
      return;
    }
    res.statusCode = 503;
    res.end(
      JSON.stringify({
        error:
          'PHP + MySQL backend is not running in this preview container. Deploy the built dist/ folder to XAMPP (Apache + MySQL) to sign in and manage records.',
      }),
    );
  });
}

export default defineConfig(() => {
  const phpProxyTarget = (
    process.env.VITE_PHP_URL || 'http://localhost'
  ).trim();
  const appFolderName = path.basename(import.meta.dirname);

  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // In Vite dev/preview without a running PHP/Apache target, answer public/session checks cleanly
      // instead of returning index.html or throwing ECONNREFUSED on port 80.
      {
        name: 'php-dev-fallback',
        configureServer(server) {
          attachPhpDevFallback(server.middlewares, phpProxyTarget);
        },
        configurePreviewServer(server) {
          attachPhpDevFallback(server.middlewares, phpProxyTarget);
        },
      },
      // Creates a clean XAMPP bundle without copying local uploads or secrets.
      {
        name: 'bundle-xampp-php-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          if (process.env.VERCEL === '1') {
            return;
          }

          const srcApi = path.resolve(import.meta.dirname, 'api');
          const distApi = path.resolve(distDir, 'api');
          if (fs.existsSync(distDir) && fs.existsSync(srcApi)) {
            fs.cpSync(srcApi, distApi, {
              recursive: true,
              force: true,
              filter: (source) => path.basename(source) !== '.session_secret',
            });
          }

          const srcApiEntry = path.resolve(import.meta.dirname, 'api.php');
          const distApiEntry = path.resolve(distDir, 'api.php');
          if (fs.existsSync(srcApiEntry)) {
            fs.copyFileSync(srcApiEntry, distApiEntry);
          }

          const srcDatabase = path.resolve(import.meta.dirname, 'database');
          const distDatabase = path.resolve(distDir, 'database');
          if (fs.existsSync(distDir) && fs.existsSync(srcDatabase)) {
            fs.cpSync(srcDatabase, distDatabase, {recursive: true, force: true});
          }

          const srcReadme = path.resolve(import.meta.dirname, 'README.md');
          const distReadme = path.resolve(distDir, 'README.md');
          if (fs.existsSync(srcReadme)) {
            fs.copyFileSync(srcReadme, distReadme);
          }

          const srcInstallGuide = path.resolve(import.meta.dirname, 'INSTALL-XAMPP.txt');
          const distInstallGuide = path.resolve(distDir, 'INSTALL-XAMPP.txt');
          if (fs.existsSync(srcInstallGuide)) {
            fs.copyFileSync(srcInstallGuide, distInstallGuide);
          }

          const srcUploads = path.resolve(import.meta.dirname, 'uploads');
          const distUploads = path.resolve(distDir, 'uploads');
          if (fs.existsSync(distDir)) {
            fs.mkdirSync(distUploads, {recursive: true});
            const uploadsHtaccess = path.resolve(srcUploads, '.htaccess');
            if (fs.existsSync(uploadsHtaccess)) {
              fs.copyFileSync(uploadsHtaccess, path.resolve(distUploads, '.htaccess'));
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      ...(phpProxyTarget
        ? {
            proxy: {
              '/api': {
                target: phpProxyTarget,
                changeOrigin: true,
                rewrite: (requestPath) => {
                  const queryIndex = requestPath.indexOf('?');
                  const pathname =
                    queryIndex >= 0 ? requestPath.slice(0, queryIndex) : requestPath;
                  const query =
                    queryIndex >= 0 ? requestPath.slice(queryIndex + 1) : '';
                  const route = pathname.replace(/^\/api/, '') || '/';
                  const params = new URLSearchParams(query);
                  params.set('_route', route);
                  return `/${appFolderName}/api.php?${params.toString()}`;
                },
              },
              '/uploads': {
                target: phpProxyTarget,
                changeOrigin: true,
              },
            },
          }
        : {}),
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
