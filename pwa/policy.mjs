export const SHELL_PREFIX='our-universe-shell-v1-'
export const RUNTIME_PREFIX='our-universe-static-v1-'
export function pwaRequestStrategy(request,scope){
 if(request.method!=='GET'||request.headers?.has('authorization'))return 'network'
 const url=new URL(request.url),base=new URL(scope)
 if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return 'network'
 if(['Signature','Expires','OSSAccessKeyId','access_token'].some(key=>url.searchParams.has(key)))return 'network'
 const path=url.pathname.slice(base.pathname.length)
 if(request.mode==='navigate'&&(path===''||path==='index.html'))return 'navigation'
 if(path==='sw.js'||path==='pwa-version.json')return 'network'
 if(path==='manifest.webmanifest'||/^(assets|entrance|pwa|maps)\/.+\.(js|css|png|webp|jpg|jpeg|svg|json|woff2?)$/i.test(path))return 'static'
 return 'network'
}
export function cacheableStatic(response){return response.ok&&response.type!=='opaque'&&/^(image\/|text\/css|(?:application|text)\/javascript|application\/(?:json|manifest\+json)|font\/)/i.test(response.headers.get('Content-Type')||'')}
