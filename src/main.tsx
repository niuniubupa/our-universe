import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Session } from '@supabase/supabase-js'
import { ArrowUpRight, BookHeart, CalendarHeart, Camera, Check, ChevronLeft, ChevronRight, Download, Heart, Home, ImagePlus, LayoutGrid, LockKeyhole, LogOut, MessageCircle, Pause, Play, Plus, Send, Settings, Sparkles, Star, X } from 'lucide-react'
import { supabase, media, thumbnail, dateText, today, daysBetween, explain, type Member, type Entry, type Photo, type Message } from './lib'
import './style.css'

type Tab = 'home' | 'photos' | 'diary' | 'chat' | 'plans' | 'settings'
const tabs: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: '我们的小家', icon: Home }, { id: 'photos', label: '回忆相册', icon: Camera },
  { id: 'diary', label: '日记与信', icon: BookHeart }, { id: 'chat', label: '悄悄话', icon: MessageCircle },
  { id: 'plans', label: '一起期待', icon: CalendarHeart }, { id: 'settings', label: '小家设置', icon: Settings },
]

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [initializing, setInitializing] = useState(true)
  const [members, setMembers] = useState<Member[]>([])
  const [allowed, setAllowed] = useState(false)
  const [tab, setTab] = useState<Tab>('home')
  const [error, setError] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const [photos, setPhotos] = useState<Photo[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [startDate, setStartDate] = useState('')
  const [title, setTitle] = useState('我们的小宇宙')
  const [editor, setEditor] = useState<Entry['kind'] | null>(null)
  const [busy, setBusy] = useState(false)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [photoStyle, setPhotoStyle] = useState<'polaroid' | 'grid'>('polaroid')
  const [exporting, setExporting] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const chatEnd = useRef<HTMLDivElement>(null)
  const currentUserId = useRef<string | undefined>(undefined)
  const user = session?.user
  const me = members.find(m => m.id === user?.id)
  const partner = members.find(m => m.id !== user?.id)

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data, error }) => { if (alive) { currentUserId.current = data.session?.user.id; setSession(data.session); setInitializing(false); if (error) setError(explain(error)) } }).catch(e => { if (alive) { setError(explain(e)); setInitializing(false) } })
    const { data } = supabase.auth.onAuthStateChange((_event, current) => { currentUserId.current = current?.user.id; setSession(current); setInitializing(false) })
    return () => { alive = false; data.subscription.unsubscribe() }
  }, [])

  async function loadEntries() {
    const identity = currentUserId.current
    const { data, error } = await supabase.from('entries').select('*').is('deleted_at', null).order('created_at', { ascending: false })
    if (error) throw error
    if (identity === currentUserId.current) setEntries(data || [])
  }
  async function loadMessages() {
    const identity = currentUserId.current
    const { data, error } = await supabase.from('messages').select('*').order('created_at', { ascending: false }).limit(200)
    if (error) throw error
    if (identity === currentUserId.current) setMessages((data || []).reverse())
  }
  async function loadPhotos() {
    const identity = currentUserId.current
    const { data, error } = await supabase.from('photos').select('*').eq('ready', true).is('deleted_at', null).order('created_at', { ascending: false }).limit(100)
    if (error) throw error
    const items: Photo[] = data || []
    if (items.length) {
      const signed = await media({ action: 'read', ids: items.map(p => p.id) })
      if (identity === currentUserId.current) setPhotos(items.map(p => ({ ...p, url: signed.urls[p.id] })))
    } else if (identity === currentUserId.current) setPhotos([])
  }
  useEffect(() => {
    let alive = true
    setAllowed(false); setMembers([]); setEntries([]); setPhotos([]); setMessages([]); setStartDate(''); setTitle('我们的小宇宙'); setTab('home'); setLightbox(null); setEditor(null)
    if (!user) return
    async function boot() {
      const { data, error } = await supabase.from('members').select('*').order('slot')
      if (error) throw error
      if (!alive) return
      setMembers(data || [])
      if (!(data || []).some(m => m.id === user!.id)) return
      setAllowed(true)
      const settings = await supabase.from('home_settings').select('*').eq('id', 1).single()
      if (settings.error) throw settings.error
      if (!alive) return
      setStartDate(settings.data.start_date || ''); setTitle(settings.data.title)
      await Promise.all([loadEntries(), loadPhotos(), loadMessages()])
    }
    boot().catch(e => { if (alive) setError(explain(e)) })
    return () => { alive = false }
  }, [user?.id])

  useEffect(() => {
    if (!allowed || !user) return
    const onError = (e: unknown) => setError(explain(e))
    const channel = supabase.channel(`our-home-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => { loadMessages().catch(onError) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'entries' }, () => { loadEntries().catch(onError) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'photos' }, () => { loadPhotos().catch(onError) })
      .subscribe()
    // Polling/focus recovery supplements realtime after sleep or network loss.
    const refresh = () => { if (document.visibilityState === 'visible') { loadMessages().catch(onError); loadEntries().catch(onError) } }
    const interval = window.setInterval(refresh, 30000)
    const renew = window.setInterval(() => loadPhotos().catch(onError), 240000)
    window.addEventListener('focus', refresh)
    return () => { void supabase.removeChannel(channel); clearInterval(interval); clearInterval(renew); window.removeEventListener('focus', refresh) }
  }, [allowed, user?.id])
  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages.length, tab])
  useEffect(() => {
    if (!playing || lightbox === null || photos.length < 2) return
    const timer = setInterval(() => setLightbox(v => v === null ? null : (v + 1) % photos.length), 4500)
    return () => clearInterval(timer)
  }, [playing, lightbox, photos.length])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setLightbox(null); setPlaying(false); setEditor(null) } }
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key)
  }, [])

  async function perform(fn: () => Promise<void>) {
    setError(''); setBusy(true)
    try { await fn() } catch (e) { setError(explain(e)) } finally { setBusy(false) }
  }
  async function upload(file: File) {
    await perform(async () => {
      const preview = await thumbnail(file)
      const data = await media({ action: 'upload', contentType: file.type, size: file.size, previewSize: preview.size, caption: file.name.replace(/\.[^.]+$/, '') })
      for (const [spec, blob] of [[data.original, file], [data.preview, preview]] as const) {
        const form = new FormData()
        Object.entries(spec.fields).forEach(([k, v]) => form.append(k, String(v)))
        form.append('file', blob)
        const result = await fetch(spec.url, { method: 'POST', body: form })
        if (!result.ok) throw new Error('上传失败，请检查 OSS 跨域设置或稍后重试')
      }
      await media({ action: 'finalize', id: data.id })
      await loadPhotos()
    })
  }
  async function saveEntry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget)
    await perform(async () => {
      const { error } = await supabase.from('entries').insert({ owner_id: user!.id, kind: editor, title: String(form.get('title')).trim(), content: String(form.get('content') || '').trim(), event_date: form.get('date') || null, private: form.get('private') === 'on' })
      if (error) throw error
      setEditor(null); await loadEntries()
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
    await perform(async () => { const { error } = await supabase.rpc('set_wish_done', { wish_id: entry.id, completed: !entry.done }); if (error) throw error; await loadEntries() })
  }
  async function archive(table: 'entries' | 'photos', id: string) {
    if (!window.confirm('移入回收站？可在小家设置中恢复。照片原文件不会被删除。')) return
    await perform(async () => { const { error } = await supabase.from(table).update({ deleted_at: new Date().toISOString() }).eq('id', id); if (error) throw error; if (table === 'photos') await loadPhotos(); else await loadEntries() })
  }
  async function exportData() {
    setExporting(true)
    await perform(async () => {
      const results = await Promise.all(['entries', 'messages', 'photos', 'members', 'home_settings'].map(async table => {
        const rows: unknown[] = []
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await supabase.from(table).select('*').order('id').range(offset, offset + 499)
          if (error) throw error
          rows.push(...data); if (data.length < 500) break
        }
        return [table, rows]
      }))
      const blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), ...Object.fromEntries(results) }, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `our-universe-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
    }); setExporting(false)
  }

  const diary = entries.filter(e => e.kind === 'diary')
  const wishes = entries.filter(e => e.kind === 'wish')
  const anniversaries = entries.filter(e => e.kind === 'anniversary').sort((a, b) => (a.event_date || '').localeCompare(b.event_date || ''))
  const future = anniversaries.find(e => e.event_date && e.event_date >= today())
  const author = (id: string) => members.find(m => m.id === id)?.display_name || '我们'
  const empty = (icon: React.ReactNode, heading: string, text: string, action?: () => void) => <div className="empty">{icon}<h3>{heading}</h3><p>{text}</p>{action && <button className="button small" onClick={action}>留下第一份回忆</button>}</div>

  if (initializing) return <div className="loading"><Sparkles/><p>正在打开我们的小宇宙…</p></div>
  if (!session) return <><Login onError={setError}/>{error && <div role="alert" className="toast">{error}<button aria-label="关闭提示" onClick={() => setError('')}><X size={16}/></button></div>}</>
  return <div className="app-shell">
    <aside className="sidebar">
      <a href="#" className="brand" onClick={e => { e.preventDefault(); setTab('home') }}><span className="brand-symbol"><Sparkles size={23}/></span><span>{title}<small>OUR LITTLE UNIVERSE</small></span></a>
      <div className="space-label">属于我们的时光</div>
      <nav>{tabs.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? 'nav-item active' : 'nav-item'} onClick={() => setTab(id)}><Icon size={19}/><span>{label}</span>{tab === id && <span className="nav-dot"/>}</button>)}</nav>
      <div className="sidebar-note"><Star size={19}/><p>把平凡的日子，<br/>过成值得收藏的故事。</p><span>JUST THE TWO OF US</span></div>
      <div className="profile"><div className="avatar">{(me?.display_name || '我').slice(0,1)}</div><div><strong>{me?.display_name || '等待加入小家'}</strong><small><LockKeyhole size={11}/> 私密双人空间</small></div><button title="退出登录" onClick={() => void supabase.auth.signOut()}><LogOut size={17}/></button></div>
    </aside>
    <main>
      <header className="topbar"><span>两个人 · 一个小宇宙</span><div><span className="privacy"><LockKeyhole size={13}/> 私密空间</span><div className="avatar-pair"><span>{(me?.display_name || '我').slice(0,1)}</span><span>{(partner?.display_name || '你').slice(0,1)}</span></div></div></header>
      {!allowed ? <section className="content">{empty(<LockKeyhole/>, '还差一步，就能回家', '账号已登录，但尚未加入这个双人空间。请按部署说明，在后台把两个账号加入成员表。')}</section> : <section className="content">
        {tab === 'home' && <>
          <div className="page-heading"><div><p className="eyebrow">A LITTLE PLACE FOR OUR BIG LOVE</p><h1>今天，也想和你在一起<span className="heading-star">✧</span></h1><p>嗨，{me?.display_name}。把今天的小事，也留在这里吧。</p></div><button className="button" onClick={() => setEditor('diary')}><Plus size={17}/> 记下今天</button></div>
          <div className="hero"><div className="hero-copy"><span className="pill"><Heart size={13}/> 我们的故事，正在继续</span><h2>宇宙很大，<br/>而你是我的<span>小小日常。</span></h2><p>那些一起走过的路、说过的话，<br/>还有每一个平凡却闪闪发光的瞬间。</p><button onClick={() => setTab('photos')}>翻开我们的回忆 <ArrowUpRight size={17}/></button></div><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="planet"/><span className="hero-spark s1">✧</span><span className="hero-spark s2">✦</span><div className="hero-card"><Heart size={22}/><small>YOU & ME</small><strong>刚好是你<br/>一直是你</strong><span>OUR FAVORITE STORY</span></div><div className="hero-caption">EVERY ORDINARY DAY, WITH YOU.</div></div>
          <div className="stats"><div><span className="stat-icon rose"><Heart/></span><div><small>在一起的日子</small><strong>{startDate ? Math.max(0, daysBetween(startDate)) + 1 : '待设置'} <em>{startDate && '天'}</em></strong></div><span className="stat-detail">{startDate || '去设置故事的起点'}</span></div><div><span className="stat-icon lavender"><Camera/></span><div><small>收藏的小瞬间</small><strong>{photos.length}{photos.length === 100 ? '+' : ''} <em>张</em></strong></div><span className="stat-detail">每一张，都有你</span></div><div><span className="stat-icon amber"><BookHeart/></span><div><small>写下的心里话</small><strong>{diary.length} <em>篇</em></strong></div><span className="stat-detail">慢慢写，慢慢爱</span></div></div>
          <div className="home-columns"><div><div className="section-heading"><h2>最近的心动瞬间 <span>OUR MOMENTS</span></h2><button onClick={() => setTab('photos')}>全部回忆 <ChevronRight size={15}/></button></div>{photos.length ? <div className="preview-photos">{photos.slice(0,3).map((p, i) => <button className="photo-card" key={p.id} onClick={() => setLightbox(i)}><img src={p.url} alt={p.caption} loading="lazy"/><strong>{p.caption}</strong><small>{dateText(p.created_at)}</small></button>)}</div> : <div className="empty-photo-strip"><div className="illustrated-photo"><Heart size={32}/><span>第一张，留给我们</span></div><div><h3>把喜欢的瞬间留在这里</h3><p>合照、晚餐、一起看过的天空。<br/>每一张，都是我们生活的证据。</p><button className="text-button" onClick={() => fileInput.current?.click()} disabled={busy}><ImagePlus size={17}/> 上传第一张照片</button></div></div>}
          <div className="section-heading diary-heading"><h2>日常里的只言片语 <span>DEAR YOU</span></h2><button onClick={() => setTab('diary')}>翻翻日记 <ChevronRight size={15}/></button></div>{diary.length ? <article className="diary-preview"><span className="diary-date">{dateText(diary[0].created_at)}</span><h3>{diary[0].title}</h3><p>{diary[0].content.slice(0,180)}</p><small>{author(diary[0].owner_id)} {diary[0].private ? '· 仅自己可见' : '· 写给我们'}</small></article> : <button className="diary-placeholder" onClick={() => setEditor('diary')}><BookHeart/><span>今天有什么想对 TA 说的？<small>哪怕一句话，也值得记下来。</small></span><Plus size={20}/></button>}</div>
          <aside className="right-column"><div className="countdown-card"><span className="mini-label"><CalendarHeart size={16}/> 下一份期待</span><h3>{future?.title || '给未来，留一点期待'}</h3>{future ? <><div className="countdown-number">{daysBetween(today(), future.event_date!)} <small>天</small></div><p>{future.event_date}</p></> : <><div className="countdown-art">✧ <Heart size={40}/> ✧</div><p>下一次约会、旅行或纪念日</p></>}<button onClick={() => future ? setTab('plans') : setEditor('anniversary')}>{future ? '查看我们的约定' : '添加一个纪念日'} <ChevronRight size={14}/></button></div><div className="wish-card"><div className="section-heading"><h3>想和你一起</h3><Sparkles size={17}/></div>{wishes.slice(0,3).map(e => <button className={'wish-line ' + (e.done ? 'done' : '')} key={e.id} onClick={() => void toggleWish(e)} disabled={busy}><span className="checkbox">{e.done && <Check size={13}/>}</span>{e.title}</button>)}{!wishes.length && <p>去看海、做一顿饭、等一场日出……</p>}<button className="text-button" onClick={() => setEditor('wish')}><Plus size={15}/> 添加一个小心愿</button></div><div className="quote">“ 爱是，<br/>很多个平凡的今天，<br/>都想和你一起。 ”<Heart size={14}/></div></aside></div>
        </>}
        {tab === 'photos' && <><PageTitle eyebrow="MEMORIES IN EVERY FRAME" title="我们的回忆相册" description="把每一个舍不得忘记的瞬间，好好收藏。"/><div className="toolbar"><div className="segmented"><button className={photoStyle === 'polaroid' ? 'selected' : ''} onClick={() => setPhotoStyle('polaroid')}>拍立得墙</button><button className={photoStyle === 'grid' ? 'selected' : ''} onClick={() => setPhotoStyle('grid')}><LayoutGrid size={15}/> 照片墙</button></div><div className="toolbar-actions"><button className="button secondary" disabled={!photos.length} onClick={() => { setLightbox(0); setPlaying(true) }}><Play size={15}/> 电影放映</button><button className="button" disabled={busy} onClick={() => fileInput.current?.click()}><ImagePlus size={17}/> {busy ? '正在上传…' : '上传照片'}</button></div></div><p className="muted">最近 100 张 · JPG / PNG / WebP · 单张最大 20MB · 原图保存在私有 OSS</p>{photos.length ? <div className={'gallery ' + photoStyle}>{photos.map((p, i) => <article className="photo-card" key={p.id}><button className="photo-open" onClick={() => setLightbox(i)}><img src={p.url} alt={p.caption} loading="lazy"/><strong>{p.caption}</strong><small>{dateText(p.created_at)} · {author(p.owner_id)}</small></button>{p.owner_id === user?.id && <button className="remove-photo" title="移入回收站" onClick={() => void archive('photos', p.id)}><X size={15}/></button>}</article>)}</div> : empty(<Camera/>, '相册的第一页，等你们来写', '上传一张合照，或者今天看见的那片天空。', () => fileInput.current?.click())}</>}
        {tab === 'diary' && <><PageTitle eyebrow="LETTERS TO OUR ORDINARY DAYS" title="日记与写给你的信" description="那些当面没说完的话，还有想一起记住的日常。"/><div className="toolbar"><span className="muted">{diary.length} 篇记录 · 私人日记仅自己可见</span><button className="button" onClick={() => setEditor('diary')}><Plus size={17}/> 写一篇日记</button></div><div className="diary-list">{diary.map(e => <article className="diary-preview" key={e.id}><span className="diary-date">{dateText(e.created_at)} · {author(e.owner_id)} {e.private && '· 仅自己可见'}</span><h3>{e.title}</h3><p>{e.content}</p>{e.owner_id === user?.id && <button className="text-button" onClick={() => void archive('entries', e.id)}>移入回收站</button>}</article>)}</div>{!diary.length && empty(<BookHeart/>, '不必写得很好，真实就很好', '一段文字，一份心情，留给未来的我们。', () => setEditor('diary'))}</>}
        {tab === 'chat' && <><PageTitle eyebrow="A CONVERSATION, JUST FOR TWO" title="只说给你听" description={`给${partner?.display_name || '另一半'}的悄悄话。最近 200 条消息在这里，完整记录可导出。`}/><div className="chat-panel"><div className="chat-messages" aria-live="polite">{!messages.length && empty(<MessageCircle/>, '从一句「想你了」开始', '网页打开时实时接收；重新连接后会补载最近消息。')}{messages.map(m => <div className={'chat-row ' + (m.owner_id === user?.id ? 'own' : '')} key={m.id}><div className="avatar">{author(m.owner_id).slice(0,1)}</div><div><small>{author(m.owner_id)} · {new Date(m.created_at).toLocaleString('zh-CN')}</small><p>{m.content}</p></div></div>)}<div ref={chatEnd}/></div><form className="chat-compose" onSubmit={sendMessage}><input aria-label="消息" name="message" placeholder="今天也很想你…" maxLength={2000} required autoComplete="off"/><button className="button" disabled={busy}><Send size={17}/><span>发送</span></button></form><small className="chat-note">支持文字消息；关闭网页后暂不提供手机推送。</small></div></>}
        {tab === 'plans' && <><PageTitle eyebrow="SO MANY TOMORROWS WITH YOU" title="一起期待的日子" description="把心愿慢慢完成，把约定好好记住。"/><div className="plans-grid"><section className="panel"><div className="section-heading"><h2>我们的纪念日</h2><button onClick={() => setEditor('anniversary')}><Plus size={18}/></button></div>{anniversaries.map(e => <div className="anniversary" key={e.id}><CalendarHeart/><div><strong>{e.title}</strong><small>{e.event_date} · {e.content}</small></div><span>{e.event_date && daysBetween(today(), e.event_date) >= 0 ? `还有 ${daysBetween(today(), e.event_date!)} 天` : '已珍藏'}</span>{e.owner_id === user?.id && <button aria-label="移入回收站" onClick={() => void archive('entries', e.id)}><X size={15}/></button>}</div>)}{!anniversaries.length && <p className="muted">记录具体日期；每年的新纪念日可另建一条。</p>}</section><section className="panel"><div className="section-heading"><h2>想和你一起做的事</h2><button onClick={() => setEditor('wish')}><Plus size={18}/></button></div>{wishes.map(e => <div className="wish-item" key={e.id}><button className={'wish-line ' + (e.done ? 'done' : '')} onClick={() => void toggleWish(e)} disabled={busy}><span className="checkbox">{e.done && <Check size={13}/>}</span>{e.title}</button>{e.owner_id === user?.id && <button aria-label="移入回收站" onClick={() => void archive('entries', e.id)}><X size={15}/></button>}</div>)}{!wishes.length && <p className="muted">从一件很小、很想一起做的事开始。</p>}</section></div></>}
        {tab === 'settings' && <><PageTitle eyebrow="TAKE GOOD CARE OF OUR LITTLE HOME" title="小家设置" description="故事的起点、数据的保存，都由我们自己决定。"/><SettingsPanel userId={user!.id} title={title} startDate={startDate} me={me!} onSave={(t, d, n) => { setTitle(t); setStartDate(d); setMembers(ms => ms.map(m => m.id === user?.id ? { ...m, display_name: n } : m)) }} onError={setError} onRestore={() => { void loadEntries(); void loadPhotos() }}/><section className="panel settings-panel"><h2>把回忆留一份在自己手里</h2><p>导出当前账号有权限查看的文字和照片清单，包含回收站；不包含对方的私人日记和照片原文件。原图请另从 OSS 下载备份。</p><button className="button secondary" disabled={exporting} onClick={() => void exportData()}><Download size={17}/>{exporting ? '正在导出…' : '导出我的可见数据'}</button><p className="muted">照片不会因移入回收站自动从 OSS 删除；本网站没有自动备份，也没有端到端加密。</p></section></>}
        <footer><Heart size={12}/> 两个人的小宇宙，慢慢收藏每一天。<span>MADE FOR US</span></footer>
      </section>}
    </main>
    <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file); e.target.value = '' }}/>
    {editor && <div className="modal-backdrop" onClick={() => setEditor(null)}><section className="modal" role="dialog" aria-modal="true" aria-label="新建记录" onClick={e => e.stopPropagation()}><button className="modal-close" aria-label="关闭" onClick={() => setEditor(null)}><X/></button><span className="eyebrow">A NEW LITTLE MEMORY</span><h2>{editor === 'diary' ? '把今天留在这里' : editor === 'wish' ? '想和你一起…' : '值得期待的一天'}</h2><form onSubmit={saveEntry}><label>标题<input name="title" maxLength={100} required autoFocus placeholder={editor === 'diary' ? '今天，最想记住的事' : '给这份期待起个名字'}/></label><label>{editor === 'diary' ? '想写下的话' : '补充一点细节'}<textarea name="content" rows={6} maxLength={20000} required={editor === 'diary'} placeholder="慢慢写，这里只有我们。"/></label>{editor !== 'diary' && <label>日期<input type="date" name="date" required={editor === 'anniversary'}/></label>}{editor === 'diary' && <label className="check-label"><input type="checkbox" name="private"/> 仅自己可见</label>}<button className="button" disabled={busy}>{busy ? '正在保存…' : '收藏这份记录'}</button></form></section></div>}
    {lightbox !== null && photos[lightbox] && <div className="lightbox" role="dialog" aria-modal="true" aria-label="照片放映"><div className="lightbox-top"><span>{playing ? 'OUR LITTLE MOVIE' : 'OUR MEMORIES'} · {lightbox + 1} / {photos.length}</span><div><button aria-label={playing ? '暂停' : '播放'} onClick={() => setPlaying(!playing)}>{playing ? <Pause/> : <Play/>}</button><button aria-label="关闭" onClick={() => { setLightbox(null); setPlaying(false) }}><X/></button></div></div><button className="prev" aria-label="上一张" onClick={() => setLightbox((lightbox + photos.length - 1) % photos.length)}><ChevronLeft/></button><img key={photos[lightbox].id} src={photos[lightbox].url} alt={photos[lightbox].caption}/><button className="next" aria-label="下一张" onClick={() => setLightbox((lightbox + 1) % photos.length)}><ChevronRight/></button><div className="lightbox-caption"><h2>{photos[lightbox].caption}</h2><p>{dateText(photos[lightbox].created_at)} · {author(photos[lightbox].owner_id)}</p><button onClick={() => void perform(async () => { const result = await media({ action: 'read', ids: [photos[lightbox].id], original: true }); window.open(result.urls[photos[lightbox].id], '_blank', 'noopener,noreferrer') })}><Download size={16}/> 打开原图</button></div></div>}
    {error && <div className="toast" role="alert">{error}<button aria-label="关闭提示" onClick={() => setError('')}><X size={16}/></button></div>}
  </div>
}

function PageTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) { return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}<span className="heading-star">✧</span></h1><p>{description}</p></div></div> }

function Login({ onError }: { onError: (s: string) => void }) {
  const [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); onError('')
    const data = new FormData(e.currentTarget)
    try { const { error } = await supabase.auth.signInWithPassword({ email: String(data.get('email')).trim(), password: String(data.get('password')) }); if (error) throw error } catch (e) { onError(explain(e)) } finally { setBusy(false) }
  }
  return <div className="login-page"><div className="login-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="planet"/><span className="login-star">✧</span><span className="eyebrow">OUR LITTLE UNIVERSE</span><h1>世界很大。<br/>这里，<span>只有我们。</span></h1><p>收藏心动，也收藏平凡。<br/>把每个「和你一起」，写成我们的故事。</p><small>JUST THE TWO OF US, ALWAYS.</small></div><div className="login-form"><span className="brand-symbol"><Sparkles/></span><p className="eyebrow">WELCOME HOME</p><h2>欢迎回到我们的小宇宙</h2><p>用自己的账号，打开属于两个人的时光。</p><form onSubmit={submit}><label>邮箱<input type="email" name="email" required autoComplete="username" placeholder="你的登录邮箱"/></label><label>密码<input type="password" name="password" required autoComplete="current-password" placeholder="输入密码"/></label><button className="button" disabled={busy}>{busy ? '正在打开小家…' : '回到小家'}<Heart size={17}/></button></form><div className="login-note"><LockKeyhole size={15}/><span>仅限两个受邀账号。忘记密码时，请由云项目持有人在后台协助重置。</span></div></div></div>
}

function SettingsPanel({ userId, title, startDate, me, onSave, onError, onRestore }: { userId: string; title: string; startDate: string; me: Member; onSave: (t: string, d: string, n: string) => void; onError: (e: string) => void; onRestore: () => void }) {
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [trash, setTrash] = useState<{ table: 'entries' | 'photos'; id: string; label: string }[]>([])
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setSaved(false)
    const f = new FormData(e.currentTarget); const t = String(f.get('title')).trim(); const d = String(f.get('date')); const n = String(f.get('name')).trim()
    try {
      const settings = await supabase.from('home_settings').update({ title: t, start_date: d || null }).eq('id', 1); if (settings.error) throw settings.error
      const profile = await supabase.from('members').update({ display_name: n }).eq('id', userId); if (profile.error) throw profile.error
      onSave(t, d, n); setSaved(true)
    } catch (e) { onError(explain(e)) } finally { setBusy(false) }
  }
  async function viewTrash() {
    setBusy(true)
    try {
      const values = await Promise.all((['entries','photos'] as const).map(async table => {
        const { data, error } = await supabase.from(table).select('*').not('deleted_at', 'is', null).eq('owner_id', userId)
        if (error) throw error
        return data.map(row => ({ table, id: row.id as string, label: String(row.title || row.caption) }))
      }))
      setTrash(values.flat()); if (!values.flat().length) window.alert('回收站是空的。这里只显示你自己创建的内容。')
    } catch (e) { onError(explain(e)) } finally { setBusy(false) }
  }
  async function restore(row: typeof trash[number]) {
    setBusy(true)
    try { const { error } = await supabase.from(row.table).update({ deleted_at: null }).eq('id', row.id); if (error) throw error; setTrash(rows => rows.filter(r => r.id !== row.id)); onRestore() } catch (e) { onError(explain(e)) } finally { setBusy(false) }
  }
  return <><section className="panel settings-panel"><h2>我们的故事，从这里开始</h2><form onSubmit={save}><label>小家的名字<input name="title" defaultValue={title} maxLength={30} required/></label><label>我的昵称<input name="name" defaultValue={me.display_name} maxLength={20} required/></label><label>在一起的日期<input name="date" type="date" max={today()} defaultValue={startDate}/></label><button className="button" disabled={busy}>{saved ? <><Check size={17}/> 已保存</> : '保存设置'}</button></form></section><section className="panel settings-panel"><h2>回收站</h2><p>恢复自己创建的日记、心愿、纪念日和照片。原文件仍保留在 OSS。</p><button className="button secondary" disabled={busy} onClick={() => void viewTrash()}>查看我的回收站</button>{trash.map(row => <div className="trash-row" key={row.id}><span>{row.label}</span><button disabled={busy} onClick={() => void restore(row)}>恢复</button></div>)}</section></>
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)
