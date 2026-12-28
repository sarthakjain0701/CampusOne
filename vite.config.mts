import { readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, defineConfig, transformWithOxc, type Connect, type LibraryOptions, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const root = fileURLToPath(new URL('.', import.meta.url))
const source = join(root, 'src')
const bridge = 'js/utils/campusone.js'
const library: LibraryOptions = {
  entry: join(source, 'compatibility/utilities.ts'),
  formats: ['iife'],
  name: 'CampusOneUtilities',
  fileName: () => bridge,
}

// Public script URLs retain their synchronous order. Only typed sources supply JS.
const html = readFileSync(join(root, 'index.html'), 'utf8')
const shell = 'js/app.js'
const dataScripts = new Map([
  ['js/config.js', 'config/public.ts'],
  ['js/mock/mockData.js', 'data/catalog.ts'],
])
const files = new Set([
  'firebase-messaging-sw.js',
  'assets/images/campus-background.jpg', 'assets/logo/CampusOne_Emblem.png',
  'assets/logo/CampusOne_Logo.png', 'assets/logo/CampusOne_Wordmark.png',
  'assets/logo/favicon.svg', 'assets/logo/poornima-attendance-icon.svg',
  'assets/logo/poornima-attendance-logo.svg', 'assets/logo/poornima_logo_transparent.png',
])
for (const [, file] of html.matchAll(/(?:src|href)="((?:js|css)\/[\w/-]+\.(?:js|css))"/g)) {
  if (file !== bridge) files.add(file)
}
const mime: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
}
const requestFile = (url = '') => url.split('?')[0].slice(1) || 'index.html'
const restrict: Connect.NextHandleFunction = (req, res, next) => {
  const file = requestFile(req.url)
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method ?? '') ||
      !(file === 'index.html' || file === bridge || files.has(file))) {
    res.statusCode = 404
    res.end()
    return
  }
  next()
}

// The index allowlist is also the activation list. No service directory
// scan, no JS fallback and no second entry point for the same singleton.
// Bundle React locally at the existing last script position. Development
// retains React's diagnostics and StrictMode without requiring an HMR client.
async function shellBundle(development: boolean) {
  const result = await build({
    configFile: false, root: source, publicDir: false, logLevel: 'silent',
    plugins: [react()],
    define: { 'process.env.NODE_ENV': JSON.stringify(development ? 'development' : 'production') },
    build: {
      write: false, minify: !development,
      lib: {entry: join(source, 'main.tsx'), formats: ['iife'], name: 'CampusOneShell'},
    },
  })
  const output = Array.isArray(result) ? result[0] : result
  if ('output' in output && output.output[0].type === 'chunk') return output.output[0].code
  throw Error('Missing React shell bundle')
}

async function frontendFile(file: string, development = false) {
  if (!files.has(file)) throw Error('Unexpected frontend file')
  if (file === shell) return shellBundle(development)
  const service = file.startsWith('js/services/')
  if (!file.startsWith('js/')) return readFileSync(join(root, file))
  const input = dataScripts.get(file)
  if (!input && !service && !file.startsWith('js/config/')) throw Error('Unknown script ' + file)
  const path = join(source, input ?? file.slice(3, -3) + '.ts')
  const result = await transformWithOxc(readFileSync(path, 'utf8'), path, {
    lang: 'ts', target: 'esnext', sourcemap: false,
  })
  return (service ? '// CampusOne typed service\n' : '') + result.code
}

// A synchronous classic bundle avoids a race between deferred modules and
// the existing global services. Recompile on a browser reload during dev.
async function devBundle() {
  const result = await build({
    configFile: false, root: source, publicDir: false, logLevel: 'silent',
    build: { lib: library, write: false, minify: false },
  })
  const output = Array.isArray(result) ? result[0] : result
  if ('output' in output && output.output[0].type === 'chunk') return output.output[0].code
  throw Error('Missing utility bundle')
}

function classicFrontend(): Plugin {
  return {
    name: 'campusone-classic-frontend',
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'index.html', source: html })
      for (const fileName of files) {
        this.emitFile({ type: 'asset', fileName, source: await frontendFile(fileName) })
      }
    },
    configureServer(server) {
      server.middlewares.use(restrict)
      // Serve after Vite's host and CORS checks. Its filesystem root contains
      // only typed sources, never the repository's private files.
      return () => server.middlewares.use(async (req, res, next) => {
        try {
          const file = requestFile(req.url)
          const body = file === 'index.html' ? html : file === bridge ? await devBundle()
            : await frontendFile(file, true)
          res.setHeader('Content-Type', mime[extname(file)])
          res.setHeader('Cache-Control', 'no-cache')
          res.end(body)
        } catch (error) {
          next(error)
        }
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use(restrict)
      server.middlewares.use((req, _res, next) => {
        // Custom mode has no SPA fallback. Keep the UAT query on root requests.
        if (req.url?.split('?')[0] === '/') req.url = '/index.html' + req.url.slice(1)
        next()
      })
    },
  }
}

export default defineConfig({
  root: source,
  publicDir: false,
  appType: 'custom',
  plugins: [react(), classicFrontend()],
  server: { port: 5173, host: '127.0.0.1', hmr: false, fs: { strict: true, allow: [source] } },
  preview: { host: '127.0.0.1' },
  optimizeDeps: { noDiscovery: true },
  build: { outDir: join(root, 'dist'), emptyOutDir: true, lib: library },
})
