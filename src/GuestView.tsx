import {useEffect,useState} from 'react'
import {Check,ChevronLeft,ChevronRight,Eye,EyeOff} from 'lucide-react'
import {MediaImage} from './MediaImage'
import {invalidateLoginGallery} from './login-gallery-cache'
import {explain,supabase,type Photo} from './lib'

const pageSize=24
function GuestGallery(){
 const [page,setPage]=useState(0),[total,setTotal]=useState(0),[rows,setRows]=useState<Photo[]>([])
 const [selected,setSelected]=useState<string[]>([]),[version,reload]=useState(0)
 const [busy,setBusy]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('')
 useEffect(()=>{
  const controller=new AbortController()
  setBusy(true);setError('');setSelected([]);setRows([])
  void supabase.from('photos').select('id,caption,taken_on,content_type',{count:'exact'})
   .eq('login_visible',true).eq('ready',true).is('deleted_at',null)
   .order('created_at',{ascending:false}).order('id').range(page*pageSize,(page+1)*pageSize-1)
   .abortSignal(controller.signal).then(({data,error,count})=>{
    if(controller.signal.aborted)return
    if(error){setError('暂时无法查看登录页轮播。');setBusy(false);return}
    if(!data.length&&page){setPage(p=>p-1);return}
    setRows(data as Photo[]);setTotal(count??data.length);setBusy(false)
   })
  return()=>controller.abort()
 },[page,version])
 async function hide(){
  if(!selected.length||busy||!window.confirm('从登录页隐藏选中的 '+selected.length+' 张预览图？相册里的原文件会保留。'))return
  setBusy(true);setError('');setNotice('')
  try{
   const result=await supabase.rpc('hide_login_previews',{p_ids:selected})
   if(result.error)throw result.error
   invalidateLoginGallery()
   window.dispatchEvent(new CustomEvent('media-library-changed',{detail:{ids:selected}}))
   setNotice('已隐藏 '+result.data+' 张预览图。')
   reload(n=>n+1)
  }catch(reason){setError(explain(reason));setBusy(false)}
 }
 const pages=Math.ceil(total/pageSize)
 return <div className="visitor-gallery">
  <h3>固定封面</h3>
  <div className="visitor-cover">{['desktop','mobile'].map((device,i)=><figure key={device}>
   <img src={import.meta.env.BASE_URL+'entrance/cover-'+device+'-v1.webp'} alt={i?'手机封面':'电脑封面'}/>
   <figcaption>{i?'手机':'电脑'}</figcaption>
  </figure>)}</div>
  <p>这两张拼贴和五张素材单独保存在公开仓库中。隐藏轮播照片不会改变封面或仓库里的文件。</p>
  <h3>登录页轮播 {busy?'':'· '+total+' 张可用预览'}</h3>
  <p>这里列出全部候选照片和视频封面。每次登录会抽取其中一部分。隐藏后不再加入新的轮播，已经缓存或保存的预览无法收回。</p>
  {notice&&<p role="status">{notice}</p>}
  {error&&<p role="alert">{error}<button onClick={()=>reload(n=>n+1)}>刷新</button></p>}
  {busy&&<p role="status">正在处理…</p>}
  {!!rows.length&&<>
   <div className="visitor-actions">
    <button disabled={busy} onClick={()=>setSelected(selected.length===rows.length?[]:rows.map(p=>p.id))}>{selected.length===rows.length?'取消全选':'全选本页'}</button>
    <button className="button" disabled={busy||!selected.length} onClick={()=>void hide()}><EyeOff size={15}/>隐藏所选 {selected.length||''}</button>
   </div>
   <div className="visitor-grid">{rows.map(p=><button key={p.id} disabled={busy} aria-pressed={selected.includes(p.id)} aria-label={'选择 '+(p.taken_on||'')+' '+(p.caption||'回忆')} onClick={()=>setSelected(ids=>ids.includes(p.id)?ids.filter(id=>id!==p.id):[...ids,p.id])}>
    <MediaImage photo={p} alt="访客可见的预览图"/><span>{selected.includes(p.id)&&<Check size={16}/>}</span>
   </button>)}</div>
   {pages>1&&<div className="visitor-paging">
    <button aria-label="上一页预览" disabled={busy||!page} onClick={()=>setPage(page-1)}><ChevronLeft/></button>
    <span>{page+1} / {pages}</span>
    <button aria-label="下一页预览" disabled={busy||page+1>=pages} onClick={()=>setPage(page+1)}><ChevronRight/></button>
   </div>}
  </>}
 </div>
}
export function GuestView(){
 const [expanded,setExpanded]=useState(false)
 return <section className="panel settings-panel visitor-settings">
  <h2><Eye size={19}/>访客视角</h2>
  <p>看看还没登录的人能看到哪些照片。两个人都可以调整轮播范围。</p>
  <button className="button secondary" onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded}>{expanded?'收起预览':'查看封面与轮播'}</button>
  {expanded&&<GuestGallery/>}
 </section>
}
