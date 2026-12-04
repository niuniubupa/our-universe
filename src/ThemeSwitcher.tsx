import {Fragment,useEffect,useId,useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import {Check,ChevronDown,Moon,Palette,X} from 'lucide-react'
import {COLOR_THEMES,DEFAULT_THEME,LOGIN_THEME_KEY,rememberLoginTheme,readThemePreference,saveThemePreference,themeById,themeGroup,themeStorageKey,themeVariables} from './color-themes'
import './theme-switcher.css'

export function useColorTheme(owner?:string){
 const [id,setId]=useState(()=>{try{return readThemePreference(localStorage,owner)}catch{return DEFAULT_THEME}})
 const [saved,setSaved]=useState(true)
 useLayoutEffect(()=>{
  const read=()=>{let next=DEFAULT_THEME,stored=true;try{next=readThemePreference(localStorage,owner);if(owner)stored=rememberLoginTheme(localStorage,next)}catch{stored=false}setId(next);setSaved(stored)}
  read()
  const sync=(event:StorageEvent)=>{if(event.key===themeStorageKey(owner)||(!owner&&event.key===LOGIN_THEME_KEY)||event.key===null)read()}
  window.addEventListener('storage',sync)
  return()=>window.removeEventListener('storage',sync)
 },[owner])
 useLayoutEffect(()=>{
  for(const [name,value] of Object.entries(themeVariables(id)))document.documentElement.style.setProperty(name,value)
  document.documentElement.dataset.colorTheme=id
  document.documentElement.dataset.themeMode=themeById(id).dark?'dark':'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',themeById(id).stage)
  document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.setAttribute('content',themeById(id).dark?'black-translucent':'default')
 },[id])
 function choose(next:string){
  const valid=themeById(next).id;setId(valid)
  try{setSaved(saveThemePreference(localStorage,valid,owner))}catch{setSaved(false)}
 }
 return {id,choose,saved}
}
type Props={id:string;choose:(id:string)=>void;saved:boolean;className?:string}
export function ThemeSwitcher({id,choose,saved,className=''}:Props){
 const [open,setOpen]=useState(false)
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null)
 const dialogId=useId(),headingId=useId()
 const current=themeById(id)
 useEffect(()=>{
  if(!open)return
  root.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus()
  const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(false)}
  document.addEventListener('pointerdown',outside)
  return()=>document.removeEventListener('pointerdown',outside)
 },[open])
 function close(){setOpen(false);trigger.current?.focus()}
 return <div ref={root} className={'theme-switcher '+className} onBlur={event=>{if(event.relatedTarget instanceof Node&&!event.currentTarget.contains(event.relatedTarget))setOpen(false)}} onKeyDown={event=>{if(event.key==='Escape'&&open){event.stopPropagation();event.preventDefault();close()}}}>
  <button ref={trigger} type="button" className="theme-trigger" aria-label={'切换色调，当前'+current.name} aria-expanded={open} aria-haspopup="dialog" aria-controls={open?dialogId:undefined} onClick={()=>setOpen(value=>!value)}><Palette size={17}/><span>色调</span><ChevronDown size={12}/></button>
  {open&&<section id={dialogId} className="theme-popover" role="dialog" aria-labelledby={headingId}>
   <header><div><span>MAKE IT FEEL LIKE US</span><h2 id={headingId}>换一种心情色彩</h2></div><button type="button" className="theme-close" aria-label="关闭色调选择" onClick={close}><X size={19}/></button></header>
   <div className="theme-options" role="radiogroup" aria-label="全站配色" onKeyDown={event=>{
    const keys=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End']
    if(!keys.includes(event.key))return
    event.preventDefault()
    const index=COLOR_THEMES.findIndex(theme=>theme.id===id)
    const next=event.key==='Home'?0:event.key==='End'?COLOR_THEMES.length-1:(index+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)+COLOR_THEMES.length)%COLOR_THEMES.length
    choose(COLOR_THEMES[next].id)
    root.current?.querySelector<HTMLElement>('[data-theme-option="'+COLOR_THEMES[next].id+'"]')?.focus()
   }}>{COLOR_THEMES.map((theme,index)=><Fragment key={theme.id}>{(index===0||themeGroup(theme.id)!==themeGroup(COLOR_THEMES[index-1].id))&&<span className="theme-family-label">{themeGroup(theme.id)}</span>}<button data-theme-option={theme.id} type="button" role="radio" aria-checked={id===theme.id} tabIndex={id===theme.id?0:-1} className="theme-option" onClick={()=>choose(theme.id)} style={{'--preview-ink':theme.ink,'--preview-stage':theme.stage,'--preview-paper':theme.paper,'--preview-primary':theme.colors[0],'--preview-secondary':theme.colors[1],'--preview-tertiary':theme.colors[2]} as CSSProperties}>
     <span className="theme-preview" aria-hidden="true"><i/><b/><em/><small/><span/></span>
     <span className="theme-option-label"><strong>{theme.dark&&<Moon size={11}/>} {theme.name}</strong>{id===theme.id&&<Check size={15}/>}</span><span className="theme-option-note">{theme.note}</span>
    </button></Fragment>)}</div>
   <p className="theme-save-note" role="status">{saved?'即点即换，已记住此账号的选择；登录页也沿用当前色调。':'已切换；浏览器不允许保存，下次打开需重新选择。'}</p>
  </section>}
 </div>
}
