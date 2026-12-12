import {defineConfig} from 'vite'
import {resolve} from 'node:path'
import {cpSync} from 'node:fs'

// Keep Pages and its save untouched. Ship just the mobile models Crossing uses.
export default defineConfig({
  root: 'crossing',
  base: './',
  publicDir: false,
  server: {fs: {allow: [resolve('.')] }},
  build: {target:'es2020', chunkSizeWarningLimit: 900},
  plugins: [{
    name: 'valley-assets',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url.startsWith('/models/')) req.url = '/@fs/' + resolve('public' + req.url)
        next()
      })
    },
    writeBundle() {
      cpSync('public/models', 'crossing/dist/models', {
        recursive:true, filter:path=>!path.endsWith('/heartwell')
      })
    }
  }]
})
