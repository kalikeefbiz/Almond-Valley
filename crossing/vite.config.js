import {industrial} from './industrialModels.js'
import {defineConfig} from 'vite'
import {resolve} from 'node:path'
import {cpSync} from 'node:fs'
import {types} from './book.js'

// Ship just the mobile models Crossing uses.
export default defineConfig({
  root: 'crossing',
  base: './',
  publicDir: false,
  server: {fs: {allow: [resolve('.')] }},
  build: {
    target:'es2020',chunkSizeWarningLimit:720,
    rollupOptions:{output:{manualChunks(id){
      if(id.includes('/node_modules/three/'))return 'three'
    }}}
  },
  plugins: [{
    name: 'valley-assets',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url.startsWith('/models/')) req.url = '/@fs/' + resolve('public' + req.url)
        next()
      })
    },
    writeBundle() {
      const used=Object.keys(types).filter(k=>types[k].group&&k!=='frontier'&&!industrial.includes(k))
      for(const k of [...used,'master_clicker'])cpSync('public/models/'+k+'.glb','crossing/dist/models/'+k+'.glb')
      cpSync('public/models/settlers','crossing/dist/models/settlers',{recursive:true})
    }
  }]
})
