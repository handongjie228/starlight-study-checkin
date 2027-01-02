import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

function collectRelativeFiles(baseDir: string, currentDir: string): string[] {
  if (!fs.existsSync(currentDir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const abs = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectRelativeFiles(baseDir, abs));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, abs).split(path.sep).join('/');
      if (rel === 'sw.js' || rel === '.nojekyll') continue;
      results.push(`./${rel}`);
    }
  }
  return results;
}

function injectSwPrecachePlugin(): Plugin {
  return {
    name: 'inject-sw-precache-manifest',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const discovered = collectRelativeFiles(distDir, distDir).sort();
      const precacheUrls = Array.from(new Set(['./', './index.html', ...discovered]));
      const buildHash = crypto
        .createHash('sha256')
        .update(precacheUrls.join('\n'))
        .digest('hex')
        .slice(0, 8);

      let swSource = fs.readFileSync(swPath, 'utf8');
      swSource = swSource.replace(
        /const CACHE_NAME = '[^']+';/,
        `const CACHE_NAME = 'starlight-checkin-v2-${buildHash}';`
      );
      swSource = swSource.replace(
        /const APP_SHELL_URLS = \[[\s\S]*?\];/,
        `const APP_SHELL_URLS = ${JSON.stringify(precacheUrls, null, 2)};`
      );
      fs.writeFileSync(swPath, swSource, 'utf8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [injectSwPrecachePlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  server: {
    port: 5173,
  },
});
