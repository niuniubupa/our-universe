import {canWarmPreviews} from './preview-preload'
import {schedulePreviewWarmup} from './preview-warmup'
import {useEffect,useRef,useState} from 'react'
import {supabase,explain,type Photo} from './lib'
import {decodePage,mergeMedia,pageCursor} from './media-paging'
export function useMediaLibrary(owner:string|undefined,active:boolean,prepare=false){
 const [items,setItems]=useState<Photo[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[hasMore,setHasMore]=useState(true),[changed,setChanged]=useState(false)
 const state=useRef({owner,epoch:0,items:[] as Photo[],cursor:pageCursor([]),busy:false,started:false,hasMore:true})
 const warmup=useRef<(()=>void)|undefined>(undefined)
 const controller=useRef<AbortController|null>(null)
 useEffect(()=>{warmup.current?.();controller.current?.abort();const s=state.current;state.current={owner,epoch:s.epoch+1,items:[],cursor:pageCursor([]),busy:false,started:false,hasMore:true};setItems([]);setError('');setLoading(false);setHasMore(true);setChanged(false);window.dispatchEvent(new Event('media-library-reset'));return()=>{warmup.current?.();controller.current?.abort()}},[owner])
 async function more(){
  const s=state.current;if(!owner||s.owner!==owner||s.busy||!s.hasMore)return
  s.busy=true;s.started=true;setLoading(true);setError('');const epoch=s.epoch,request=new AbortController();controller.current=request
  try{
   const {data,error}=await supabase.rpc('album_page',s.cursor).abortSignal(request.signal)
   if(error)throw error
   if(state.current!==s||s.epoch!==epoch)return
   const page=decodePage<Photo>(data||[]);s.items=mergeMedia(s.items,page.items);s.cursor=pageCursor(page.items);s.hasMore=page.hasMore;setItems(s.items);setHasMore(s.hasMore)
   warmup.current?.();warmup.current=schedulePreviewWarmup(page.items.slice(0,6).map(photo=>photo.id))
  }catch(e){if(state.current===s&&!request.signal.aborted)setError(/album_page/.test(explain(e))?'相册分页需要同步更新后台后使用。':explain(e))}
  finally{if(state.current===s){s.busy=false;setLoading(false)}}
 }
 async function refresh(){
  const s=state.current;warmup.current?.();controller.current?.abort();state.current={owner,epoch:s.epoch+1,items:[],cursor:pageCursor([]),busy:false,started:false,hasMore:true};setItems([]);setHasMore(true);setChanged(false);await more()
 }
 async function updateLoaded(changedIds?:string[]){
  const s=state.current;if(!s.started||!s.items.length)return
  const ids=changedIds?.filter(id=>s.items.some(p=>p.id===id))||s.items.map(p=>p.id);if(!ids.length)return
  try{
   const fresh:Photo[]=[];for(let i=0;i<ids.length;i+=100){const r=await supabase.from('photos').select('*').in('id',ids.slice(i,i+100)).eq('ready',true).is('deleted_at',null);if(r.error)throw r.error;fresh.push(...r.data)}
   if(state.current!==s||s.busy)return;const byId=new Map(fresh.map(p=>[p.id,p]));s.items=s.items.flatMap(p=>ids.includes(p.id)?byId.has(p.id)?[byId.get(p.id)!]:[]:[p]);setItems(s.items)
  }catch(e){if(state.current===s)setError(explain(e))}
 }
 useEffect(()=>{if(owner&&active&&(!state.current.started||!state.current.items.length&&!state.current.busy))void more()},[owner,active])
 useEffect(()=>{if(!owner||active||!prepare||state.current.started)return;const timer=setTimeout(()=>{if(canWarmPreviews(document.hidden,(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection)&&!document.querySelector('[aria-modal="true"]')&&!state.current.started)void more()},1500);return()=>clearTimeout(timer)},[owner,active,prepare])
 useEffect(()=>{const change=(event:Event)=>{if(state.current.started){const change=(event as CustomEvent<{id?:string;ids?:string[]}>).detail;if(change?.ids)void updateLoaded(change.ids);else if(change?.id)void updateLoaded([change.id]);else setChanged(true)}};window.addEventListener('media-library-changed',change);return()=>window.removeEventListener('media-library-changed',change)},[])
 async function ensure(id:string){const s=state.current;if(s.items.some(p=>p.id===id))return;const r=await supabase.from('photos').select('*').eq('id',id).eq('ready',true).is('deleted_at',null).single();if(r.data&&state.current===s){s.items=mergeMedia(s.items,[r.data]);setItems(s.items)}}
 return {ensure,items,loading,error,hasMore,changed,more,refresh,updateLoaded}
}
