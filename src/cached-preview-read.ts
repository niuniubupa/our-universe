type ReadResult={urls:Record<string,string>}
export async function cachedPreviewRead(ids:string[],cached:(id:string)=>Promise<string|undefined>,sign:(ids:string[])=>Promise<ReadResult>,current:()=>boolean):Promise<ReadResult>{
 const unique=[...new Set(ids)],urls:Record<string,string>={}
 await Promise.all(unique.map(async id=>{const url=await cached(id);if(url)urls[id]=url}))
 if(!current())throw new Error('登录账号已变化')
 const missing=unique.filter(id=>!urls[id])
 if(missing.length)Object.assign(urls,(await sign(missing)).urls)
 if(!current())throw new Error('登录账号已变化')
 return {urls}
}
