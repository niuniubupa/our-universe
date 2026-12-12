import {HomePeople} from './PhotoReplies'
import {GuestView} from './GuestView'
import {invalidateLoginGallery} from './login-gallery-cache'
import {UnreadLocator,type UnreadAnchor} from './UnreadLocator'
import {useUnreadActivity,type UnreadSection} from './useUnreadActivity'
import './unread-activity.css'
import {startPwa} from './pwa'
import {PwaSettings,CacheSettings,PwaNotices} from './PwaSettings'
import {cachedFirst} from './preview-sources'
import {cachedPreviewSources,accountDataCache} from './lib'
import {LoginSessionSettings} from './LoginSessionSettings'
import {EntranceGate} from './EntranceCover'
import {useMediaLibrary} from './useMediaLibrary'
import {LibraryBrowser} from './LibraryBrowser'
import {retainedPhotoIndex} from './viewer-selection'
import {LatestReadGate} from './latest-read'
import {photoEditChanged} from './photo-edit-draft'
import {openSignedDownload} from './signed-download'
import {MemoryJournal} from './MemoryJournal'
import {encodeJournalContent,decodeJournalEntry} from './journal-content'
import {CharacterAvatar} from './CharacterAvatar'
import {RomanceDecor,DecorationSettings} from './RomanceDecor'
import {VoiceEditor,VoicePlayer} from './VoiceNotes'
import {saveVoice,type VoiceDraft} from './voice'
import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Session } from '@supabase/supabase-js'
import { ArrowUpRight, BookHeart, CalendarHeart, Camera, Check, ChevronLeft, ChevronRight, Download, Heart, Home, ImagePlus, LockKeyhole, LogOut, MapPin, MessageCircle, Pause, Play, Plus, Send, Settings, Sparkles, Star, X } from 'lucide-react'
import { supabase, media, setPhotoCacheOwner, dateText, today, daysBetween, explain, type Member, type Entry, type Photo, type Message } from './lib'
import './style.css'
import './photo-metadata.css'
import './romantic.css'
import './date-album.css'
import './diary-composer.css'
import './plans.css'
import { PlanList, PlanComposer } from './Plans'
import { DiaryComposer } from './DiaryComposer'
import { EmailSettings } from './EmailSettings'
import { LoginPage } from './LoginPage'
import './email-settings.css'
import { StoryHome } from './StoryHome'
import { HomeBackdrop } from './HomeBackdrop'
import { DateAlbum } from './DateAlbum'
import { MemoryViewer } from './MemoryViewer'
import { BatchUploader } from './BatchUploader'
import {pendingBatches,restoreBatch,type UploadDraft} from './upload-drafts'
import { ProvinceSelect } from './ProvinceSelect'
import { FootprintMap } from './FootprintMap'
import {ThemeSwitcher,useColorTheme} from './ThemeSwitcher'
import './home-mobile.css'
import './home-keepsake.css'
import './pastel-theme.css'
import './page-layout.css'
import './layout-polish.css'
import './editorial-pages.css'
import './pwa.css'
import './shared-memories.css'

type Tab = 'home' | 'photos' | 'map' | 'diary' | 'chat' | 'plans' | 'settings'
const tabs: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: '我们的小家', icon: Home }, { id: 'photos', label: '回忆相册', icon: Camera },
  { id: 'map', label: '足迹地图', icon: MapPin }, { id: 'diary', label: '日记与信', icon: BookHeart }, { id: 'chat', label: '悄悄话', icon: MessageCircle },
  { id: 'plans', label: '计划约定', icon: CalendarHeart }, { id: 'settings', label: '小家设置', icon: Settings },
]

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [initializing, setInitializing] = useState(true)
  const [members, setMembers] = useState<Member[]>([])
  const [allowed, setAllowed] = useState(false)
  const [membership, setMembership] = useState<'loading' | 'member' | 'missing' | 'error'>('loading')
  const [membershipRetry, setMembershipRetry] = useState(0)
  const [tab, setTab] = useState<Tab>('home')
  const [compact,setCompact]=useState(()=>matchMedia('(max-width:1000px)').matches)
  useEffect(()=>{
    const mq=matchMedia('(max-width:1000px)'),sync=()=>setCompact(mq.matches)
    mq.addEventListener('change',sync)
    return()=>mq.removeEventListener('change',sync)
  },[])
  const [error, setError] = useState('')
  const [notice,setNotice]=useState('')
  useEffect(()=>{setNotice('')},[tab,session?.user.id])
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>setNotice(''),3500)
    return()=>clearTimeout(timer)
  },[notice])
  const [entries, setEntries] = useState<Entry[]>([])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [startDate, setStartDate] = useState('')
  const [signingOut,setSigningOut]=useState(false)
  const signingOutRef=useRef(false)
  const [title, setTitle] = useState('我们的小宇宙')
  const [brandSubtitle,setBrandSubtitle]=useState('OUR LITTLE UNIVERSE')
  const [brandSubtitleReady,setBrandSubtitleReady]=useState(false)
  const [coverLine, setCoverLine] = useState('')
  const [editor, setEditor] = useState<Entry['kind'] | null>(null)
  const [editingPlan, setEditingPlan] = useState<Entry | null>(null)
  const [photoEditor, setPhotoEditor] = useState<Photo | null>(null)
  const [photoVoice,setPhotoVoice]=useState<VoiceDraft|null|undefined>()
  const [photoRecording,setPhotoRecording]=useState(false)
  const [newJournalType,setNewJournalType]=useState<'diary'|'letter'|'time'>('diary')
  const [editingDiary,setEditingDiary]=useState<Entry|null>(null)
  useEffect(()=>{setPhotoVoice(undefined);setPhotoRecording(false)},[photoEditor?.id])
  const [batchFiles, setBatchFiles] = useState<File[]>([])
  const [draft,setDraft]=useState<UploadDraft>()
  const [pending,setPending]=useState(0)
  const [busy, setBusy] = useState(false)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [exporting, setExporting] = useState(false)
  const viewedPhotoId = useRef<string|undefined>(undefined)
  viewedPhotoId.current=lightbox===null?undefined:photos[lightbox]?.id
  const photoForm = useRef<HTMLFormElement>(null)
  const reads = useRef(new LatestReadGate())
  const fileInput = useRef<HTMLInputElement>(null)
  const chatEnd = useRef<HTMLDivElement>(null)
  const currentUserId = useRef<string | undefined>(undefined)
  const batchOpen = useRef(false)
  batchOpen.current = batchFiles.length > 0
  const user = session?.user
  useEffect(()=>{
    let alive=true
    setPending(0)
    if(allowed&&user&&!batchFiles.length)void pendingBatches(user.id).then(rows=>{if(alive)setPending(rows.length)}).catch(()=>{})
    return()=>{alive=false}
  },[allowed,user?.id,batchFiles.length])
  const library=useMediaLibrary(allowed?user?.id:undefined,tab==='photos'||tab==='diary',tab==='home'&&photos.length>0)
  const libraryScroll=useRef({photos:0,diary:0})
  useEffect(()=>{libraryScroll.current={photos:0,diary:0}},[user?.id])
  const unread=useUnreadActivity(allowed?user?.id:undefined)
  const unreadCount=unread.counts[tab as UnreadSection]||0
  const [unreadAnchor,setUnreadAnchor]=useState<UnreadAnchor|null>(null)
  const unreadVisit=useRef('')
  useEffect(()=>{const visit=(user?.id||'')+':'+tab;if(unreadVisit.current!==visit){unreadVisit.current=visit;setUnreadAnchor(null)}const id=unread.targets[tab as UnreadSection];if(id)setUnreadAnchor(old=>old?.section===tab?old:{id,section:tab,before:unread.before,photoUpdates:tab==='photos'?unread.photoUpdates:undefined,journalUpdates:tab==='diary'?unread.journalUpdates:undefined,mailTarget:unread.mailTarget})},[tab,user?.id,unread.targets,unread.before])
  const colorTheme=useColorTheme(user?.id)
  const me = members.find(m => m.id === user?.id)
  const partner = members.find(m => m.id !== user?.id)

  useEffect(() => {
    // INITIAL_SESSION is emitted by this subscription. A second asynchronous
    // getSession() can race with account switching and restore the prior user.
    const { data } = supabase.auth.onAuthStateChange((_event, current) => { reads.current.setOwner(current?.user.id); if(!current&&currentUserId.current)invalidateLoginGallery();if(current?.user.id || currentUserId.current)setPhotoCacheOwner(current?.user.id || null); currentUserId.current = current?.user.id; setSession(current); setInitializing(false) })
    return () => data.subscription.unsubscribe()
  }, [])

  async function loadEntries() {
    if(!currentUserId.current)return
    const token=reads.current.begin('entries')
    const { data, error } = await supabase.from('entries').select('*').is('deleted_at', null).order('created_at', { ascending: false })
    if(!reads.current.current(token))return
    if (error) throw error
    if (reads.current.current(token)) setEntries((data || []).map(decodeJournalEntry))
  }
  async function loadMessages() {
    if(!currentUserId.current)return
    const token=reads.current.begin('messages')
    const { data, error } = await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(200)
    if(!reads.current.current(token))return
    if (error) throw error
    if (reads.current.current(token)) setMessages((data || []).reverse())
  }
  useEffect(()=>{if(tab!=='chat'||!unreadAnchor||messages.some(m=>m.id===unreadAnchor.id))return;let alive=true;void supabase.from('messages').select('*').eq('id',unreadAnchor.id).single().then(r=>{if(alive&&r.data)setMessages(old=>old.some(m=>m.id===r.data.id)?old:[...old,r.data].sort((a,b)=>a.created_at.localeCompare(b.created_at)))});return()=>{alive=false}},[tab,unreadAnchor?.id,messages])
  function applyPhotos(items:Photo[]){
    const selected=retainedPhotoIndex(viewedPhotoId.current,items)
    setPhotos(items)
    if(selected!==undefined){setLightbox(selected);if(selected===null)setPlaying(false)}
  }
  async function loadPhotos() {
    if(!currentUserId.current)return
    const token=reads.current.begin('photos')
    const fresh=supabase.rpc('home_media_sample',{p_limit:72}).then(result=>result)
    const snapshot=await accountDataCache.get<Photo[]>('home-media')
    if(snapshot?.length&&reads.current.current(token)){
      const saved=await cachedPreviewSources(snapshot.map(photo=>photo.id))
      if(reads.current.current(token)){const ready=snapshot.filter(photo=>saved[photo.id]).map(photo=>({...photo,url:saved[photo.id],previewReady:true}));if(ready.length)applyPhotos(ready)}
    }
    const {data,error}=await fresh
    if(!reads.current.current(token))return
    if (error?.message?.includes('taken_on')) throw new Error('照片信息功能需要先升级数据库：请在 SQL Editor 运行 002_photo_metadata.sql，保留现有照片')
    if (error) throw error
    const items:Photo[]=data||[]
    void accountDataCache.put('home-media',items.map(({url,previewReady,...photo})=>photo))
    if(items.length){
      const cached=await cachedPreviewSources(items.map(photo=>photo.id))
      if(!reads.current.current(token))return
      const ready=items.filter(photo=>cached[photo.id]).map(photo=>({...photo,url:cached[photo.id],previewReady:true}))
      if(ready.length)applyPhotos(ready)
      const signed=await media({action:'read',ids:items.map(photo=>photo.id)})
      if(reads.current.current(token))applyPhotos(cachedFirst(items.map(photo=>({...photo,url:signed.urls[photo.id],previewReady:Boolean(cached[photo.id])})),photo=>photo.previewReady))
    }else if(reads.current.current(token))applyPhotos([])
  }
  useEffect(() => {
    let alive = true
    let membershipResolved = false
    reads.current.invalidate()
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    setCoverLine('')
    setMembership('loading')
    setBatchFiles([]);setDraft(undefined);setEditingDiary(null)
    setAllowed(false); setMembers([]); setEntries([]); setPhotos([]); setMessages([]); setStartDate(''); setTitle('我们的小宇宙'); setBrandSubtitle('OUR LITTLE UNIVERSE'); setBrandSubtitleReady(false); setTab('home'); setLightbox(null); setEditor(null); setPhotoEditor(null); setEditingPlan(null)
    if (!user) { clearTimeout(timeout); return }
    async function boot() {
      const { data, error } = await supabase.from('members').select('*').order('slot').abortSignal(controller.signal)
      clearTimeout(timeout)
      if (error) throw error
      if (!alive) return
      setMembers(data || [])
      membershipResolved = true
      if (!(data || []).some(m => m.id === user!.id)) { setMembership('missing'); return }
      setMembership('member')
      setAllowed(true)
      const settings = await supabase.from('home_settings').select('*').eq('id', 1).single()
      if (settings.error) throw settings.error
      if (!alive) return
      setStartDate(settings.data.start_date || ''); setTitle(settings.data.title); setCoverLine(settings.data.cover_line || ''); setBrandSubtitle(settings.data.brand_subtitle ?? 'OUR LITTLE UNIVERSE'); setBrandSubtitleReady(typeof settings.data.brand_subtitle==='string')
      await Promise.all([loadEntries(), loadPhotos(), loadMessages()])
    }
    boot().catch(e => { if (alive) { if (!membershipResolved) setMembership('error'); setError(explain(e)) } })
    return () => { alive = false; clearTimeout(timeout); controller.abort() }
  }, [user?.id, membershipRetry])

  useEffect(() => {
    if (!allowed || !user) return
    const onError = (e: unknown) => setError(explain(e))
    // Batch visibility edits produce one database event per photo. Invalidate
    // the public list immediately, then refresh the private views once.
    const changedPhotos=new Set<string>()
    let photoTimer:ReturnType<typeof setTimeout>|undefined
    const refreshPhotos=()=>{
      const ids=[...changedPhotos]
      changedPhotos.clear()
      if(!batchOpen.current)loadPhotos().catch(onError)
      window.dispatchEvent(new CustomEvent('media-library-changed',{detail:ids.length?{ids}:undefined}))
    }
    const channel = supabase.channel(`our-home-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'voice_notes' }, () => window.dispatchEvent(new Event('voice-notes-changed')))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => { loadMessages().catch(onError) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entries' }, () => { loadEntries().catch(onError) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'photos' }, payload => {
        const row=payload.new as Partial<Photo>&{deleted_at?:string}
        if(payload.eventType==='DELETE'||row?.login_visible===false||row?.deleted_at)invalidateLoginGallery()
        const id=row?.id||(payload.old as {id?:string})?.id
        if(id)changedPhotos.add(id)
        clearTimeout(photoTimer)
        photoTimer=setTimeout(refreshPhotos,220)
      })
      .subscribe()
    // Polling/focus recovery supplements realtime after sleep or network loss.
    const refresh = () => { if (document.visibilityState === 'visible') { loadMessages().catch(onError); loadEntries().catch(onError) } }
    const interval = window.setInterval(refresh, 30000)
    const renew = window.setInterval(() => { if (!batchOpen.current) loadPhotos().catch(onError) }, 240000)
    window.addEventListener('focus', refresh)
    return () => { clearTimeout(photoTimer);void supabase.removeChannel(channel); clearInterval(interval); clearInterval(renew); window.removeEventListener('focus', refresh) }
  }, [allowed, user?.id])
  useEffect(() => { !unread.targets.chat&&!unreadAnchor&&chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages.length, tab])
  useEffect(() => {
    if (!playing || lightbox === null || photos.length < 2) return
    const timer = setInterval(() => setLightbox(v => v === null ? null : (v + 1) % photos.length), 4500)
    return () => clearInterval(timer)
  }, [playing, lightbox, photos.length])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape'&&!document.querySelector('.memory-viewer')) { setLightbox(null); setPlaying(false) } }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [])

  async function signOut(){
    if(signingOutRef.current)return
    signingOutRef.current=true;setSigningOut(true);setError('')
    try{const {error}=await supabase.auth.signOut({scope:'local'});if(error)throw error}
    catch(error){setError('退出失败：'+explain(error))}
    finally{signingOutRef.current=false;setSigningOut(false)}
  }
  async function perform(fn: () => Promise<void>) {
    setError(''); setBusy(true)
    try { await fn() } catch (e) { setError(explain(e)) } finally { setBusy(false) }
  }
  function dismissPhotoEditor(){
    if(busy)return
    if(photoRecording){setError('请先停止录音，再决定是否保存或关闭。');return}
    if(photoEditor&&photoForm.current&&photoEditChanged(photoEditor,new FormData(photoForm.current),true,photoVoice!==undefined)&&!window.confirm('照片信息或语音还没有保存，确定关闭吗？'))return
    setPhotoEditor(null)
  }
  async function savePhoto(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!photoEditor || !user || photoRecording || busy) return
    const form = new FormData(event.currentTarget)
    await perform(async () => {
      const visible=form.get('login_visible')==='on'
      const { data, error } = await supabase.rpc('edit_photo_information', { photo_id: photoEditor.id, photo_province: form.get('province_code') || null, photo_caption: String(form.get('caption') || '').trim(), photo_date: form.get('taken_on') || null, photo_story: String(form.get('story') || '').trim(), photo_login_visible: visible===(photoEditor.login_visible!==false)?null:visible })
      if (error) throw error
      if (!data) throw new Error('未能保存照片信息，请检查账号权限')
      invalidateLoginGallery()
      await saveVoice({photoId:photoEditor.id},photoVoice)
      setPhotoEditor(null); setLightbox(null); setPlaying(false)
      await loadPhotos();window.dispatchEvent(new CustomEvent('media-library-changed',{detail:{id:photoEditor.id}}))
    })
  }
  async function recoverUploads() {
    await perform(async () => {
      const saved=await restoreBatch(user!.id).catch(()=>{if(pending)throw new Error('本机草稿暂时无法读取，请稍后重试。')})
      if(currentUserId.current!==user!.id)return
      if(saved){setDraft(saved);setBatchFiles(saved.tasks.map(t=>t.file));return}
      const { data, error } = await supabase.from('photos').select('id').eq('owner_id', user!.id).eq('ready', false).is('deleted_at', null).order('created_at', { ascending: false }).limit(20)
      if (error) throw error
      if (!data?.length) { await loadPhotos(); window.alert('没有待确认的照片，已刷新相册。'); return }
      let recovered = 0
      const failures: string[] = []
      for (const photo of data) {
        try { await media({ action: 'recover', id: photo.id }); recovered++ }
        catch (e) { failures.push(explain(e)) }
      }
      await loadPhotos();window.dispatchEvent(new Event('media-library-changed'))
      if (failures.length) throw new Error(`已恢复 ${recovered} 张，${failures.length} 张未完成。${failures[0]}`)
      window.alert(`已恢复 ${recovered} 张照片，缺失的照片预览图已自动补齐。`)
    })
  }
  async function saveEntry(event: React.FormEvent<HTMLFormElement>,voice?:VoiceDraft|null) {
    event.preventDefault(); const form = new FormData(event.currentTarget)
    await perform(async () => {
      const values = { title: String(form.get('title')).trim(), content: String(form.get('content') || '').trim(), event_date: form.get('date') || null }
      let result
      if(editor==='diary'){
        const id=String(form.get('id')||crypto.randomUUID())
        if(form.get('journal_type')==='time'){
          if(!values.title||!values.content||!values.event_date)throw new Error('请写好标题、正文和拆信日期。')
          const sealed=await supabase.rpc('seal_time_letter',{p_id:id,p_open_on:values.event_date,p_title:values.title,p_body:values.content})
          if(sealed.error)throw sealed.error
          setEditor(null);setEditingDiary(null)
          window.dispatchEvent(new Event('time-letter-sealed'))
          setNotice('信已封好，到了约定的日子就能拆开。')
          return
        }
        if(!values.title)values.title='一段语音日记'
        const existing=await supabase.from('entries').select('id').eq('id',id).maybeSingle()
        if(existing.error)throw existing.error
        const journalType=form.get('journal_type')==='letter'?'letter':'diary'
        const diaryValues={...values,content:encodeJournalContent(values.content,journalType),private:form.get('private')==='on'}
        result=existing.data?await supabase.from('entries').update(diaryValues).eq('id',id).eq('owner_id',user!.id).select('id').single():await supabase.from('entries').insert({...diaryValues,id,owner_id:user!.id,kind:'diary'})
        if(result.error)throw result.error
        try{await saveVoice({entryId:id},voice)}catch(error){throw new Error('日记文字已保存，语音尚未保存：'+explain(error)+'。请保持窗口打开，重试收藏即可。')}
      }else result=editingPlan?await supabase.from('entries').update(values).eq('id',editingPlan.id).select('id').single():await supabase.from('entries').insert({...values,owner_id:user!.id,kind:editor,private:false})
      if(result.error)throw result.error
      setEditingDiary(null)
      setEditor(null); setEditingPlan(null); await loadEntries()
    })
  }
  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget
    const content = String(new FormData(form).get('message') || '').trim()
    if (!content) return
    await perform(async () => {
      const { error } = await supabase.from('messages').insert({ id: crypto.randomUUID(), owner_id: user!.id, content })
      if (error) throw error
      form.reset(); await loadMessages()
    })
  }
  async function toggleWish(entry: Entry) {
    await perform(async () => { const { error } = await supabase.rpc('set_plan_done', { plan_id: entry.id, completed: !entry.done }); if (error) throw error; await loadEntries() })
  }
  async function archive(table: 'entries' | 'photos', id: string) {
    if (!window.confirm('移入回收站？可在小家设置中恢复。照片原文件不会被删除。')) return
    await perform(async () => { const { error } = table==='photos' ? await supabase.rpc('set_photo_archived',{photo_id:id,archived:true}) : await supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id).select('id').single(); if (error) throw error; if (table === 'photos') {invalidateLoginGallery();await loadPhotos()} else await loadEntries() })
  }
  async function exportData() {
    setExporting(true)
    await perform(async () => {
      const results = await Promise.all(['entries', 'messages', 'photos', 'members', 'home_settings', 'photo_replies', 'time_letters'].map(async table => {
        const rows: unknown[] = []
        for (let offset = 0; ; offset += 500) {
          const query=supabase.from(table).select('*').order('id').range(offset,offset+499)
          const {data,error}=await (table==='photo_replies'?query.eq('published',true):query)
          if (error) throw error
          rows.push(...(table==='entries'?data.map(row=>decodeJournalEntry(row as Entry)):data)); if (data.length < 500) break
        }
        return [table, rows]
      }))
      const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), ...Object.fromEntries(results) }, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `our-universe-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    }); setExporting(false)
  }

  const diary = entries.filter(e => e.kind === 'diary')
  const wishes = entries.filter(e => e.kind === 'wish')
  const anniversaries = entries.filter(e => e.kind !== 'diary' && !e.done && e.event_date).sort((a, b) => (a.event_date || '').localeCompare(b.event_date || ''))
  const future = anniversaries.find(e => e.event_date && e.event_date >= today())
  const author = (id: string) => members.find(m => m.id === id)?.display_name || '我们'
  const empty = (icon: React.ReactNode, heading: string, text: string, action?: () => void) => <div className="empty">{icon}<h3>{heading}</h3><p>{text}</p>{action && <button className="button small" onClick={action}>留下第一份回忆</button>}</div>

  if (initializing) return <div className="loading"><Sparkles/><p>正在打开我们的小宇宙…</p></div>
  if (!session) return <><LoginPage onError={setError}/>{error && <div role="alert" className="toast">{error}<button aria-label="关闭提示" onClick={() => setError('')}><X size={16}/></button></div>}</>
  const decoration=allowed&&<RomanceDecor page={tab} quiet={Boolean(photoEditor||editor||batchFiles.length||lightbox!==null)}/>
  return <HomePeople.Provider value={{members,userId:user!.id}}><div className={'app-shell'+(allowed?' has-photo-backdrop':'')}>
    {allowed && <HomeBackdrop photos={photos}/>}
    {(!compact||tab!=='home')&&decoration}
    <aside className="sidebar">
      <a href="#" className="brand" onClick={e => { e.preventDefault(); setTab('home') }}><span className="brand-symbol"><Sparkles size={23}/></span><span>{title}{brandSubtitle&&<small>{brandSubtitle}</small>}</span></a>
      <div className="space-label">属于我们的时光</div>
      <nav>{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'nav-item active' : 'nav-item'} onClick={() => setTab(id)}><Icon size={19}/><span>{label}</span>{(unread.counts[id as UnreadSection]||0)>0&&<span className="unread-badge" aria-label={(unread.counts[id as UnreadSection]||0)+' 条未读'}>{Math.min(unread.counts[id as UnreadSection]||0,99)}{(unread.counts[id as UnreadSection]||0)>99?'+':''}</span>}{tab === id && <span className="nav-dot"/>}</button>)}</nav>
      <div className="sidebar-note"><Star size={19}/><p>把平凡的日子，<br/>过成值得收藏的故事。</p><span>JUST THE TWO OF US</span></div>
      <div className="profile"><CharacterAvatar member={me} className="avatar"/><div><strong>{me?.display_name || '等待加入小家'}</strong><small><LockKeyhole size={11}/> 私密双人空间</small></div><ThemeSwitcher {...colorTheme}/><button title="退出登录" aria-label="退出账号" disabled={signingOut} onClick={() => void signOut()}><LogOut size={17}/></button></div>
    </aside>
    <main>
      <header className="topbar"><span>两个人 · 一个小宇宙</span><div><span className="privacy"><LockKeyhole size={13}/> 私密空间</span><ThemeSwitcher {...colorTheme} className="theme-mobile"/><div className="avatar-pair"><CharacterAvatar member={me}/><CharacterAvatar member={partner}/></div></div></header>
      {!allowed ? <section className="content">{membership === 'loading' ? empty(<Sparkles/>, '正在打开我们的小家', '正在核对成员身份，请稍候…') : <>{empty(<LockKeyhole/>, membership === 'error' ? '暂时没能读取成员信息' : '当前账号尚未识别为成员', membership === 'error' ? '可能是网络连接中断或登录状态异常，不代表账号没有加入。可以重试或退出后重新登录。' : '请核对当前登录邮箱与后台成员记录是否对应。')}<p className="muted">当前账号：{user?.email || user?.id}</p><button className="button" onClick={() => { setError(''); setMembershipRetry(v => v + 1) }}>重新读取成员信息</button></>}</section> : <section className={'content page-'+tab} key={tab}>
        {unreadAnchor?.section===tab&&<UnreadLocator key={tab+unreadAnchor.id} anchor={unreadAnchor} read={()=>unread.mark(tab as UnreadSection,unreadAnchor.before)}/>}
        {unread.error&&<p className="unread-status-error" role="status">{unread.error}<button onClick={()=>void unread.refresh()}>重试</button></p>}
        {tab === 'home' && <StoryHome stageDecor={compact&&decoration} editPhoto={setPhotoEditor} photos={photos} openPhoto={i => { if (i >= 0) setLightbox(i) }} upload={() => fileInput.current?.click()} busy={busy} names={members.map(member => member.display_name)} startDate={startDate} line={coverLine} entries={entries} latestMessage={messages[messages.length-1]} future={future} author={author} write={() => (setEditingDiary(null),setNewJournalType('diary'),setEditor('diary'))} openPhotos={() => setTab('photos')} openDiary={() => setTab('diary')} openChat={() => setTab('chat')} openPlans={() => setTab('plans')} openPlan={entry => { setEditingPlan(entry); setEditor(entry.kind) }} addPlan={() => { setEditingPlan(null); setEditor('wish') }} settings={() => setTab('settings')}/> }
        {tab === 'map' && <FootprintMap ownerId={user!.id} refreshKey={photos} author={author} edit={photo => setPhotoEditor(photo)} openAlbum={() => setTab('photos')}/>} 
        {(tab==='photos'||tab==='diary')&&<>{tab==='photos'&&<header className="album-page-header"><div className="page-heading"><h1>我们的回忆相册</h1></div><button className="button" disabled={busy} onClick={()=>fileInput.current?.click()}><ImagePlus size={17}/>上传照片 / 视频</button><button className="button secondary" disabled={busy} onClick={()=>void recoverUploads()}>恢复未完成上传{pending>0&&'（'+pending+' 批本机草稿）'}</button></header>}<LibraryBrowser unreadVisit={unreadAnchor?.section===tab?unreadAnchor:undefined} unreadTarget={unreadAnchor?.section===tab?unreadAnchor.id:undefined} members={members} mode={tab} library={library} userId={user!.id} entries={diary} busy={busy} author={author} editPhoto={setPhotoEditor} archive={async id=>{await archive('photos',id)}} write={kind=>{setEditingDiary(null);setNewJournalType(kind);setEditor('diary')}} editEntry={entry=>{setEditingDiary(entry);setEditor('diary')}} archiveEntry={entry=>void archive('entries',entry.id)} scroll={libraryScroll}/></>}
        {tab === 'chat' && <><PageTitle eyebrow="A CONVERSATION, JUST FOR TWO" title="只说给你听" description={`给${partner?.display_name || '另一半'}的悄悄话。最近 200 条消息在这里，完整记录可导出。`}/><div className="chat-panel"><header className="chat-conversation-heading"><CharacterAvatar member={partner} className="chat-partner-avatar"/><div><strong>{partner?.display_name || '另一半'}</strong><span>我们之间的小小对话</span></div><LockKeyhole size={16}/></header><div className="chat-messages" aria-live="polite">{!messages.length && empty(<MessageCircle/>, '从一句「想你了」开始', '网页打开时实时接收；重新连接后会补载最近消息。')}{messages.map(m => <div data-unread-id={m.id} className={'chat-row ' + (m.owner_id === user?.id ? 'own' : '')} key={m.id}><CharacterAvatar member={members.find(member=>member.id===m.owner_id)} className="avatar"/><div><small>{author(m.owner_id)} · {new Date(m.created_at).toLocaleString('zh-CN')}</small><p>{m.content}</p></div></div>)}<div ref={chatEnd}/></div><form className="chat-compose" onSubmit={sendMessage}><input aria-label="消息" name="message" placeholder="今天也很想你…" maxLength={2000} required autoComplete="off"/><button className="button" disabled={busy}><Send size={17}/><span>发送</span></button></form><small className="chat-note">邮箱提醒可在小家设置开启；需先配置发信邮箱。网页关闭后暂不提供系统推送。</small></div></>}
        {tab === 'plans' && <><PlanList entries={entries.filter(e => e.kind !== 'diary')} busy={busy} open={entry => { setEditingPlan(entry); setEditor(entry.kind) }} add={() => { setEditingPlan(null); setEditor('wish') }} toggle={entry => void toggleWish(entry)} archive={entry => void archive('entries',entry.id)}/></>}
        {tab === 'settings' && <><PageTitle eyebrow="TAKE GOOD CARE OF OUR LITTLE HOME" title="小家设置" description="故事的起点、数据的保存，都由我们自己决定。"/><PwaSettings/><GuestView/><LoginSessionSettings/><EmailSettings userId={user!.id} email={user!.email || '当前登录邮箱'}/><SettingsPanel userId={user!.id} title={title} brandSubtitle={brandSubtitle} brandSubtitleReady={brandSubtitleReady} startDate={startDate} coverLine={coverLine} me={me!} onSave={(t, d, n, line, subtitle) => { setBrandSubtitle(subtitle); setCoverLine(line); setTitle(t); setStartDate(d); setMembers(ms => ms.map(m => m.id === user?.id ? { ...m, display_name: n } : m)) }} onError={setError} onRestore={() => { void loadEntries(); void loadPhotos() }}/><section className="panel settings-panel"><h2>把回忆留一份在自己手里</h2><p>导出当前账号有权限查看的文字和照片清单，包括照片留言、到期的时光信和回收站。未到期的信、对方的私人日记和照片原文件不在其中。原图可点开照片后，点击“下载原图”保存。</p><button className="button secondary" disabled={exporting} onClick={() => void exportData()}><Download size={17}/>{exporting ? '正在导出…' : '导出我的可见数据'}</button><p className="muted">照片不会因移入回收站自动从 OSS 删除；本网站没有自动备份，也没有端到端加密。</p></section><section className="panel settings-panel account-session-panel"><h2>当前账号</h2><p className="account-session-email">{user!.email}</p><p>退出这台设备后，可重新登录或切换账号。小家里的内容会继续保留。</p><button className="button secondary" disabled={signingOut} onClick={() => void signOut()}><LogOut size={18}/>{signingOut?'正在退出…':'退出账号'}</button></section></>}
        <footer><Heart size={12}/> 两个人的小宇宙，慢慢收藏每一天。<span>MADE FOR US</span></footer>
      </section>}
    </main>
    {photoEditor && <div className="modal-backdrop" onClick={dismissPhotoEditor}><section className="modal" role="dialog" aria-modal="true" aria-label="编辑照片信息" onClick={e => e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();dismissPhotoEditor()}}}><button className="modal-close" aria-label="关闭" disabled={busy} onClick={dismissPhotoEditor}><X/></button><span className="eyebrow">THE STORY BEHIND THIS MOMENT</span><h2>这张照片，发生在那一天</h2><p className="muted">拍摄日期由你填写，不会使用上传时间代替；不确定时可以留空。</p><form ref={photoForm} key={photoEditor.id} onSubmit={savePhoto}><label>照片标题<input name="caption" disabled={busy} defaultValue={photoEditor.caption} maxLength={200} placeholder="给这段回忆起个名字" autoFocus/></label><label>拍摄日期<input type="date" name="taken_on" disabled={busy} defaultValue={photoEditor.taken_on || ''} max={today()}/></label><ProvinceSelect disabled={busy} defaultValue={photoEditor.province_code ?? '320000'}/><label>当时的感想<textarea name="story" disabled={busy} rows={5} maxLength={5000} defaultValue={photoEditor.story || ''} placeholder="那天去了哪里，为什么喜欢这张照片，还有想对 TA 说的话…"/></label><label className="check-label"><input type="checkbox" name="login_visible" disabled={busy} defaultChecked={photoEditor.login_visible !== false}/> 允许在登录页轮换展示（未登录访客可看预览图）</label><VoiceEditor value={photoVoice} onChange={setPhotoVoice} target={{photoId:photoEditor.id}} disabled={busy} onRecording={setPhotoRecording}/><p className="muted">照片信息和登录页展示设置，双方都可修改。上传时间仍单独保留。</p><button className="button" disabled={busy||photoRecording}>{busy ? '正在保存…' : '保存照片信息'}</button></form></section></div>}
    {batchFiles.length > 0 && allowed && user && <BatchUploader key={user.id} files={batchFiles} draft={draft} ownerId={user.id} onClose={() => {setDraft(undefined);setBatchFiles([])}} onChanged={async()=>{await loadPhotos();window.dispatchEvent(new Event('media-library-changed'))}}/>}
    <input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,.mp4,.mov,.webm" hidden onChange={e => { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length > 100) { setError('每批最多选择 100 个照片或视频，请分批上传'); return } if (files.length) setBatchFiles(files) }}/>
    {editor === 'diary' && <DiaryComposer key={editingDiary?.id || 'new'} initial={editingDiary} initialType={newJournalType} busy={busy} close={() => setEditor(null)} save={saveEntry}/>}
    {editor && editor !== 'diary' && <PlanComposer key={editingPlan?.id || 'new-'+editor} entry={editingPlan} kind={editor} canEdit={true} busy={busy} close={() => { setEditor(null); setEditingPlan(null) }} save={saveEntry}/>}
    {lightbox !== null && photos[lightbox] && <MemoryViewer photo={photos[lightbox]} index={lightbox} count={photos.length} playing={playing} mine={true} author={author(photos[lightbox].owner_id)} close={() => { setLightbox(null); setPlaying(false) }} move={n => setLightbox((lightbox+n+photos.length)%photos.length)} toggle={() => setPlaying(v => !v)} edit={() => { setPhotoEditor(photos[lightbox]); setLightbox(null); setPlaying(false) }} download={() => void perform(async () => { await openSignedDownload(async()=>{const result=await media({action:'read',ids:[photos[lightbox].id],original:true});return result.urls[photos[lightbox].id]}) })}/>}
    {notice&&!error&&<div className="toast" role="status">{notice}<button aria-label="关闭提示" onClick={()=>setNotice('')}><X size={16}/></button></div>}
    {error && <div className="toast" role="alert">{error}<button aria-label="关闭提示" onClick={() => setError('')}><X size={16}/></button></div>}
  </div></HomePeople.Provider>
}

function PageTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) { return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}<span className="heading-star">✧</span></h1><p>{description}</p></div></div> }

function SettingsPanel({ userId, title, brandSubtitle, brandSubtitleReady, startDate, coverLine, me, onSave, onError, onRestore }: { userId: string; title: string; brandSubtitle:string; brandSubtitleReady:boolean; startDate: string; coverLine: string; me: Member; onSave: (t: string, d: string, n: string, line: string, subtitle:string) => void; onError: (e: string) => void; onRestore: () => void }) {
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [trash, setTrash] = useState<{ table: 'entries' | 'photos'; id: string; label: string }[]>([])
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setSaved(false)
    const f = new FormData(e.currentTarget); const t = String(f.get('title')).trim(); const d = String(f.get('date')); const n = String(f.get('name')).trim(); const line = String(f.get('cover_line') || '').trim()
    try {
      const subtitle=String(f.get('brand_subtitle')||'').trim()
      if(!brandSubtitleReady&&subtitle!==brandSubtitle)throw new Error('品牌小字设置需要同步更新后台，请完成 015_brand_subtitle.sql 后重试；其他内容尚未保存。')
      const settings = await supabase.from('home_settings').update({ title: t, start_date: d || null, cover_line: line, ...(brandSubtitleReady?{brand_subtitle:subtitle}:{}) }).eq('id', 1).select('id').single(); if (settings.error) throw settings.error
      const profile = await supabase.from('members').update({ display_name: n }).eq('id', userId); if (profile.error) throw profile.error
      onSave(t, d, n, line, subtitle); setSaved(true)
    } catch (e) { onError(explain(e)) } finally { setBusy(false) }
  }
  async function viewTrash() {
    setBusy(true)
    try {
      const values = await Promise.all((['entries','photos'] as const).map(async table => {
        const query=supabase.from(table).select('*').not('deleted_at','is',null).order('deleted_at',{ascending:false})
        const {data,error}=await (table==='photos'?query.eq('ready',true):query.eq('owner_id',userId))
        if (error) throw error
        return data.map(row => ({ table, id: row.id as string, label: String(row.title || row.caption) }))
      }))
      setTrash(values.flat()); if (!values.flat().length) window.alert('回收站是空的。这里显示双方的照片，以及你自己创建的其他内容。')
    } catch (e) { onError(explain(e)) } finally { setBusy(false) }
  }
  async function restore(row: typeof trash[number]) {
    setBusy(true)
    try { const { error } = row.table==='photos'?await supabase.rpc('set_photo_archived',{photo_id:row.id,archived:false}):await supabase.from(row.table).update({deleted_at:null}).eq('id',row.id).select('id').single(); if (error) throw error; setTrash(rows => rows.filter(r => r.id !== row.id)); onRestore() } catch (e) { onError(explain(e)) } finally { setBusy(false) }
  }
  return <><DecorationSettings/><section className="panel settings-panel"><h2>我们的故事，从这里开始</h2><form onSubmit={save}><label>小家的名字<input name="title" defaultValue={title} maxLength={30} required/></label><label>名字下方的小字<input name="brand_subtitle" defaultValue={brandSubtitle} maxLength={60} placeholder="留空则隐藏小字"/></label><label>封面上想说的话<input name="cover_line" defaultValue={coverLine} maxLength={120} placeholder="遇见你之后，平凡的日子也有了名字。"/></label><label>我的昵称<input name="name" defaultValue={me.display_name} maxLength={20} required/></label><label>在一起的日期<input name="date" type="date" max={today()} defaultValue={startDate}/></label><button className="button" disabled={busy}>{saved ? <><Check size={17}/> 已保存</> : '保存设置'}</button></form></section><CacheSettings/><section className="panel settings-panel"><h2>回收站</h2><p>双方的照片都可在这里恢复；日记、心愿和纪念日显示自己创建的内容。照片及语音原文件仍保留。</p><button className="button secondary" disabled={busy} onClick={() => void viewTrash()}>查看我的回收站</button>{trash.map(row => <div className="trash-row" key={row.id}><span>{row.label}</span><button disabled={busy} onClick={() => void restore(row)}>恢复</button></div>)}</section></>
}

startPwa()
createRoot(document.getElementById('root')!).render(<React.StrictMode><PwaNotices/><EntranceGate><App/></EntranceGate></React.StrictMode>)




