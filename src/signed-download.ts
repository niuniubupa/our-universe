type DownloadWindow={opener:unknown;closed:boolean;location:{replace:(url:string)=>void};close:()=>void}
export async function openSignedDownload(readUrl:()=>Promise<string>,open:()=>DownloadWindow|null=()=>window.open('about:blank','_blank')){
 // Open during the click, before requesting a signed URL; otherwise browsers block it.
 const popup=open()
 if(!popup)throw new Error('下载窗口被浏览器拦截，请允许此网站打开新窗口后重试')
 try{
  popup.opener=null
  const url=await readUrl()
  if(new URL(url).protocol!=='https:')throw new Error('原图下载链接无效，请重试')
  if(!popup.closed)popup.location.replace(url)
 }catch(error){popup.close();throw error}
}
