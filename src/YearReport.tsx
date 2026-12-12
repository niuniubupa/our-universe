import {useContext,useEffect,useState} from 'react'
import {ChevronLeft,ChevronRight,Download,Heart} from 'lucide-react'
import {supabase} from './lib'
import {MediaImage} from './MediaImage'
import {HomePeople} from './PhotoReplies'
import {shanghaiCalendarDate} from './calendar-date'

type Annual={
 year:number;until:string;together:number|null;photos:number;videos:number;provinces:number
 diaries:number;letters:number;plans:number;estimated_plans:number
 peak_day:string|null;peak_count:number;months:number[];covers:string[]
}
const totals=(r:Annual)=>[
 ['照片',r.photos],['视频',r.videos],['省级地区',r.provinces],
 ['共享日记',r.diaries],['信件',r.letters],['完成约定',r.plans]
] as const
const together=(r:Annual)=>r.together===null?'我们这一年':'一起走过了 '+r.together+' 天'
const peak=(r:Annual)=>r.peak_day?Number(r.peak_day.slice(5,7))+' 月 '+Number(r.peak_day.slice(8))+' 日，拍了 '+r.peak_count+' 张照片':''
const months=['一','二','三','四','五','六','七','八','九','十','十一','十二']

// A locally rendered print deliberately excludes private photos and writing.
function poster(r:Annual,names:string){
 const canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=1512
 const ctx=canvas.getContext('2d')
 if(!ctx)throw new Error()
 const theme=getComputedStyle(document.documentElement)
 const color=(name:string)=>theme.getPropertyValue('--'+name).trim()
 const ink=color('ink'),accent=color('accent'),muted=color('muted')
 const label=(text:string,x:number,y:number,size:number,fill=ink,width=900,serif=false)=>{
  ctx.textAlign='center';ctx.fillStyle=fill
  ctx.font=(serif?'italic ':'')+size+'px '+(serif?'Georgia,serif':'"PingFang SC","Microsoft YaHei",sans-serif')
  ctx.fillText(text,x,y,width)
 }
 ctx.fillStyle=color('surface-pink');ctx.fillRect(0,0,1080,1512)
 ctx.fillStyle=color('photo-paper');ctx.beginPath();ctx.roundRect(38,38,1004,1436,42);ctx.fill()
 ctx.strokeStyle=color('border');ctx.lineWidth=2
 for(const y of [502,905,1282]){
  ctx.beginPath();ctx.moveTo(112,y);ctx.lineTo(968,y);ctx.stroke()
 }
 label('✧   O U R   L I T T L E   U N I V E R S E   ✧',540,145,27,accent)
 label(String(r.year),540,350,215,ink,850,true)
 label(together(r),540,444,53)
 totals(r).forEach(([name,value],i)=>{
  const x=253+i%3*287,y=625+Math.floor(i/3)*174
  label(String(value),x,y,78,ink,265,true);label(name,x,y+58,31,muted)
 })
 label('每个月的光影',540,990,37,accent)
 const max=Math.max(1,...r.months)
 r.months.forEach((v,i)=>{
  const x=155+i*70,h=Math.max(3,135*v/max)
  ctx.fillStyle=v===max?accent:color('border');ctx.beginPath();ctx.roundRect(x-17,1182-h,34,h,12);ctx.fill()
  label(String(i+1),x,1230,24,muted)
 })
 label(names,540,1376,44,ink,875)
 label('截至 '+r.until.replaceAll('-',' / '),540,1436,24,muted)
 return canvas.toDataURL('image/png')
}

function ReportPages({data:r}:{data:Annual}){
 const {members}=useContext(HomePeople)
 const names=members.map(m=>m.display_name).join('  ♡  ')
 const [image,setImage]=useState(''),[error,setError]=useState(false)
 const max=Math.max(1,...r.months)
 function generate(){
  try{setImage(poster(r,names));setError(false)}catch{setError(true)}
 }
 return <div className="annual-pages">
  <div className="annual-cover">
   <div className="annual-title"><small>{names}</small><strong>{r.year}</strong><h3>{together(r)}</h3></div>
   <div className="annual-prints" aria-hidden="true">
    {r.covers.length?r.covers.map(id=><MediaImage key={id} photo={{id}} alt=""/>):<Heart size={68} strokeWidth={1}/>}
   </div>
  </div>
  <dl className="annual-numbers">{totals(r).map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
  <section className="annual-months">
   <h3>十二个月的光影</h3>
   <div className="annual-chart">{r.months.map((n,i)=><div key={i} aria-label={months[i]+'月 '+n+' 条回忆'}>
    <small>{n||''}</small><i style={{height:Math.max(3,68*n/max)+'px',animationDelay:i*35+'ms'}}/><span>{i+1}</span>
   </div>)}</div>
   <p>{r.peak_day?'拍照最多的一天 · '+peak(r):'按拍摄日期统计照片和视频，日期待补的回忆暂未计入。'}</p>
  </section>
  <p className="annual-note">截至 {r.until}，只统计双方共享的记录。照片和视频按拍摄日期统计，时光信按拆信日期统计。{r.estimated_plans>0&&'有 '+r.estimated_plans+' 条旧约定没有完成时间，按约定日或创建日归入本年。'}</p>
  {image?<div className="annual-export">
    <img src={image} onLoad={e=>e.currentTarget.parentElement?.scrollIntoView({block:'center'})} alt={r.year+' 年回忆海报'}/>
    <a className="button" href={image} download={'our-year-'+r.year+'.png'}><Download size={16}/>保存海报</a>
    <small>手机也可以长按海报保存</small>
   </div>:<button className="button" onClick={generate}><Download size={16}/>生成纪念海报</button>}
  {error&&<p role="alert">未能生成海报，请稍后重试。</p>}
 </div>
}

export function YearReport(){
 const current=Number(shanghaiCalendarDate(new Date().toISOString()).slice(0,4))
 const [year,setYear]=useState(current),[data,setData]=useState<Annual>(),[failed,setFailed]=useState(false),[version,retry]=useState(0)
 useEffect(()=>{
  const controller=new AbortController()
  setFailed(false);setData(undefined)
  void supabase.rpc('year_in_memories',{p_year:year}).abortSignal(controller.signal).then(r=>{
   if(controller.signal.aborted)return
   setFailed(!!r.error);setData(r.data)
  })
  return()=>controller.abort()
 },[year,version])
 return <>
  <div className="annual-switch">
   <button aria-label="上一年" disabled={year<=1} onClick={()=>setYear(n=>n-1)}><ChevronLeft size={18}/></button>
   <span>{year} 年</span>
   <button aria-label="下一年" disabled={year>=current} onClick={()=>setYear(n=>n+1)}><ChevronRight size={18}/></button>
  </div>
  {failed?<button onClick={()=>retry(n=>n+1)}>报告暂时无法生成，点此重试</button>:data&&data.year===year?<ReportPages key={year} data={data}/>:<p role="status">正在整理这一年的回忆…</p>}
 </>
}
