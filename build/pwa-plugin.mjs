import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import path from 'node:path'
export function pwaPlugin(){
 let root='',base=''
 return {name:'our-universe-pwa',apply:'build',configResolved(config){root=config.root;base=config.base},async generateBundle(_options,bundle){
  const publicFiles=['manifest.webmanifest','pwa/icon.svg','pwa/icon-192.png','pwa/icon-512.png','pwa/maskable-512.png','pwa/apple-touch-icon.png','entrance/cover-mobile-v1.webp','entrance/cover-desktop-v1.webp','entrance/bunny-cutout.png']
  const code=Object.values(bundle).filter(item=>item.type==='chunk'||item.fileName.endsWith('.css'))
  const policy=await readFile(path.join(root,'pwa/policy.mjs'),'utf8'),worker=await readFile(path.join(root,'pwa/service-worker.js'),'utf8')
  const hash=createHash('sha256').update(base).update(policy).update(worker).update(await readFile(path.join(root,'index.html')))
  for(const item of code)hash.update(item.fileName).update(item.type==='chunk'?item.code:String(item.source))
  for(const file of publicFiles)hash.update(await readFile(path.join(root,'public',file)))
  const version=hash.digest('hex').slice(0,14),files=['index.html',...code.map(item=>item.fileName),...publicFiles].map(file=>base+file)
  const source=`const APP_BASE=${JSON.stringify(base)},APP_VERSION=${JSON.stringify(version)},PRECACHE=${JSON.stringify(files)};\n${policy.replaceAll('export ','')}\n${worker}`
  this.emitFile({type:'asset',fileName:'sw.js',source})
  this.emitFile({type:'asset',fileName:'pwa-version.json',source:JSON.stringify({version})})
 }}
}
