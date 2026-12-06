import {ossUploadError} from './oss-upload-error'
import {previewContentType} from '../supabase/functions/_shared/preview-format'
import {mediaPreview} from './media-preview'
import {uploadType,isVideoType} from '../supabase/functions/_shared/media-files'
import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { explain, media, supabase, today } from './lib'
import { runUploadQueue } from './upload-queue'
import { ProvinceSelect } from './ProvinceSelect'
import { VoiceEditor } from './VoiceNotes'
import { saveVoice, type VoiceDraft } from './voice'

type Task = {
  file: File; duration?:number; id?: string; preview?: Blob; originalDone?: boolean; previewDone?: boolean;
  photoReady?: boolean; metadataDone?: boolean; voice?: VoiceDraft;
  state: 'waiting' | 'running' | 'done' | 'failed'; stage: string; error?: string
}
type Props = { files: File[]; ownerId: string; onClose: () => void; onChanged: () => Promise<void> }

export function BatchUploader({ files, ownerId, onClose, onChanged }: Props) {
  const tasks = useRef<Task[]>(files.map(file => ({ file, state: 'waiting', stage: '等待上传' })))
  const [, render] = useState(0)
  const [running, setRunning] = useState(false)
  const [started, setStarted] = useState(false)
  const [date, setDate] = useState(today)
  const [story, setStory] = useState('')
  const [province, setProvince] = useState('320000')
  const [notice, setNotice] = useState('')
  const [voice,setVoice] = useState<VoiceDraft|null|undefined>()
  const [recording,setRecording] = useState(false)
  const active = useRef(false)
  const alive = useRef(true)
  const stopping = useRef(false)
  const unsaved = useRef(false)
  unsaved.current=recording||Boolean(voice)&&tasks.current.some(task=>task.state!=='done')
  const refresh = () => { if (alive.current) render(v => v + 1) }
  useEffect(() => {
    alive.current = true
    const beforeUnload = (event: BeforeUnloadEvent) => { if (active.current||unsaved.current) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', beforeUnload)
    return () => { alive.current = false; stopping.current = true; window.removeEventListener('beforeunload', beforeUnload) }
  }, [])

  async function ensureIdentity() {
    if (!alive.current) throw new Error('上传窗口已关闭')
    const { data } = await supabase.auth.getSession()
    if (data.session?.user.id !== ownerId) throw new Error('账号已切换，请重新选择照片')
  }
  async function one(task: Task) {
    task.state = 'running'; task.error = ''; refresh()
    try {
      await ensureIdentity()
      if (!task.photoReady) {
      task.stage = '生成预览图'; refresh()
      if(!task.preview){const result=await mediaPreview(task.file);task.preview=result.preview;task.duration=result.duration}
      // A failed attempt keeps its photo ID and successful object uploads.
      // Retry obtains fresh short-lived policies for the SAME objects.
      task.stage = '准备上传'; refresh()
      let spec = await media({ action: 'upload', ...(task.id ? { id: task.id } : {}), contentType: uploadType(task.file), duration:task.duration, size: task.file.size, previewSize: task.preview.size, previewContentType:previewContentType(task.preview.type), caption: task.file.name.replace(/\.[^.]+$/, '').slice(0,200) })
      let policyTime=Date.now()
      task.id = spec.id
      for (const [variant, blob] of [['original',task.file],['preview',task.preview]] as const) {
        if (variant === 'original' ? task.originalDone : task.previewDone) continue
        await ensureIdentity()
        task.stage = variant === 'original' ? '上传原文件' : '上传预览图'; refresh()
        if(Date.now()-policyTime>45000){spec=await media({action:'upload',id:task.id,contentType:uploadType(task.file),duration:task.duration,size:task.file.size,previewSize:task.preview.size,previewContentType:previewContentType(task.preview.type)});policyTime=Date.now()}
        const form = new FormData()
        Object.entries(spec[variant].fields).forEach(([k,v]) => form.append(k,String(v)))
        form.append('file',blob)
        let response: Response
        try {
          response = await fetch(spec[variant].url, { method: 'POST', body: form, signal: AbortSignal.timeout(isVideoType(uploadType(task.file))?600000:120000) })
        } catch {
          throw new Error(`无法连接 OSS：请在 Bucket 跨域规则中允许当前网站来源 ${window.location.origin}（POST 方法），并检查网络。Supabase 的允许来源不能代替 OSS 跨域配置。`)
        }
        if (!response.ok) throw new Error(ossUploadError(response.status,await response.text().catch(()=>'')))
        if (variant === 'original') task.originalDone = true; else task.previewDone = true
      }
      await ensureIdentity()
      task.stage = '验证文件'; refresh()
      await media({ action: 'finalize', id: task.id })
      task.photoReady = true
      }
      if (!task.metadataDone && (date || story.trim() || province)) {
        task.stage = '保存照片信息'; refresh()
        const { error } = await supabase.from('photos').update({ taken_on: date || null, story: story.trim(), province_code: province || null }).eq('id',task.id).eq('owner_id',ownerId).select('id').single()
        if (error) throw error
        task.metadataDone = true
      }
      if (voice) {
        await ensureIdentity()
        task.stage = '保存照片语音'; refresh()
        // Each photo has its own attachment and retry state, even for one batch recording.
        task.voice ||= { id: crypto.randomUUID(), blob: voice.blob, duration: voice.duration }
        await saveVoice({ photoId: task.id! }, task.voice)
      }
      task.state = 'done'; task.stage = '上传完成'; task.preview = undefined
    } catch (error) {
      const failedAt = task.stage
      task.state = 'failed'; task.error = `${failedAt}：${explain(error)}${task.photoReady && failedAt==='保存照片语音'?'。照片已保存，重试只继续保存语音，不会重复上传照片。':''}`; task.stage = task.photoReady && failedAt==='保存照片语音'?'照片已保存 · 语音待重试':'未完成'
    }
    refresh()
  }
  async function start() {
    if (active.current || recording) return
    active.current = true; stopping.current = false
    setRunning(true); setStarted(true); setNotice('')
    const queue = tasks.current.filter(t => t.state !== 'done')
    queue.forEach(t => { t.state = 'waiting'; t.stage = '等待上传'; t.error = '' })
    refresh()
    try {
      await runUploadQueue(queue, one, () => !alive.current || stopping.current)
      if (alive.current) {
        try { await onChanged() } catch (error) { setNotice(`文件处理结束，但相册刷新失败：${explain(error)}。请稍后刷新，不要重复上传。`) }
      }
    } finally { active.current = false; if (alive.current) setRunning(false) }
  }
  function dismiss(){
    if(active.current)return
    if(recording){setNotice('请先停止录音，再决定是否上传或关闭。');return}
    if(tasks.current.some(task=>task.state!=='done')&&(started||voice||story.trim())&&!window.confirm('还有未上传完成的照片或语音，关闭后待上传队列不会保留，确定关闭吗？'))return
    onClose()
  }
  const done = tasks.current.filter(t => t.state === 'done').length
  const savedPhotos = tasks.current.filter(t=>t.photoReady).length
  const pendingVoice = tasks.current.filter(t=>t.photoReady && t.state!=='done' && t.voice).length
  const failed = tasks.current.filter(t => t.state === 'failed').length
  const waiting = tasks.current.filter(t => t.state === 'waiting').length
  return <div className="modal-backdrop"><section className="modal batch-modal" role="dialog" aria-modal="true" aria-label="批量上传照片或视频" onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();dismiss()}}}>
    <button className="modal-close" aria-label="关闭" disabled={running} onClick={dismiss}><X/></button>
    <span className="eyebrow">MORE MOMENTS, ONE LITTLE STORY</span><h2>一起收藏这些瞬间</h2>
    <p className="muted">已选 {files.length} 个文件 · 同时上传 2 个。照片最大20MB；视频最大100MB、10分钟，支持 MP4、MOV、WebM。</p>
    <label>统一拍摄日期（可选）<input type="date" max={today()} value={date} disabled={started} onChange={e => setDate(e.target.value)}/></label>
    <ProvinceSelect value={province} onChange={setProvince} disabled={started}/><label>这一批照片的感想（可选）<textarea rows={3} maxLength={5000} value={story} disabled={started} onChange={e => setStory(e.target.value)} placeholder="同一天的约会或旅行，可以一起写下；之后可逐张编辑。"/></label>
    <VoiceEditor value={voice} onChange={setVoice} disabled={started} onRecording={setRecording}/>
    <p className="muted">可录一段话，保存到这一批的每张照片；上传后仍可逐张重录或删除。录音时请先停止，再开始上传。</p>
    <div className="batch-summary" aria-live="polite">文件已保存 {savedPhotos} / {files.length} 个{voice && ` · 语音已保存 ${done} / ${files.length} 段`}{pendingVoice>0 && ` · 语音待重试 ${pendingVoice} 段`}{failed > 0 && ` · 未完成 ${failed} 张`}{!running && waiting > 0 && started && ` · 待上传 ${waiting} 张`}</div>
    <progress max={files.length} value={savedPhotos} aria-label="已保存照片数量"/>
    <div className="batch-list">{tasks.current.map((t,i) => <div className={'batch-item '+t.state} key={i}><span className="batch-file" title={t.file.name}>{t.file.name}</span><span>{t.state === 'done' && <Check size={14}/>} {t.stage}</span>{t.error && <p role="alert">{t.error}</p>}</div>)}</div>
    {notice && <p role="alert" className="muted">{notice}</p>}
    <div className="batch-actions">{running ? <button className="button secondary" onClick={() => { stopping.current = true; setNotice('将在当前正在处理的照片完成后暂停。') }}>完成当前照片后暂停</button> : <>{done < files.length && <button className="button" disabled={recording} onClick={() => void start()}>{!started ? '开始上传' : '继续 / 重试未完成照片'}</button>}<button className="button secondary" onClick={dismiss}>{done === files.length ? '完成，查看相册' : '关闭'}</button></>}</div>
    <p className="muted">进度按完成张数统计。上传期间请保持页面打开；关闭窗口后队列不会保留，已完成照片仍在相册。</p>
  </section></div>
}


