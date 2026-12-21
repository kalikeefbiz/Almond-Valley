// Make a portable review copy without a server, login, or deployment.
// Run npm run build first to collect the same GLBs used by GitHub Pages.
import {build} from 'vite'
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'

const base=resolve(dirname(fileURLToPath(import.meta.url)),'..','crossing')
const destination=resolve(process.argv[2]||'Almond-Valley.html')
const {output}=await build({root:base,configFile:false,base:'./',publicDir:false,logLevel:'error',
  build:{write:false,target:'es2020',assetsInlineLimit:1e8,modulePreload:false,cssCodeSplit:false,
    rollupOptions:{output:{inlineDynamicImports:true}}}})
const assets=Object.fromEntries(output.map(a=>[a.fileName,a.code??a.source]))
let html=assets['index.html']
const models={}
const dir=resolve(base,'dist/models')
for(const path of readdirSync(dir,{recursive:true})){
  if(path.endsWith('.glb'))models[path]=readFileSync(resolve(dir,path)).toString('base64')
}
// Three's FileLoader constructs Requests from a relative path. file:// URLs
// cannot be fetched in Chromium, so serve just those packaged model buffers.
const bootstrap=`const models=${JSON.stringify(models)};
const browserFetch=window.fetch.bind(window);
window.fetch=(input,...args)=>{
  const path=new URL(input.url||input,location.href).pathname.split('/models/').pop()
  const data=models[path]
  if(!data)return browserFetch(input,...args)
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  return Promise.resolve(new Response(bytes,{headers:{'Content-Type':'model/gltf-binary','Content-Length':String(bytes.length)}}))
}`
html=html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/,(_,path)=>
  '<script type="module">{'+bootstrap+'}\n'+assets[path].replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/,(_,path)=>'<style>'+assets[path]+'</style>')
  .replace(/href="\.\/([^"]+\.png)"/g,(_,path)=>'href="data:image/png;base64,'+Buffer.from(assets[path]).toString('base64')+'"')
if(/(?:src|href)="\.\//.test(html)||!html.includes('browserFetch')||!models['master_clicker.glb'])
  throw Error('Unpacked dependency, check HTML and build output')
mkdirSync(dirname(destination),{recursive:true})
writeFileSync(destination,html)
console.log(destination,Object.keys(models).length,'embedded models')
