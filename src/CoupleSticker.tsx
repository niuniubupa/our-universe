import { useEffect, useRef, useState } from 'react'
import './couple-sticker.css'

/** A reusable couple sticker; its parent controls placement and optional motion pause. */
export function CoupleSticker({ paused = false, className = '' }: { paused?: boolean; className?: string }) {
  const [greeting, setGreeting] = useState(0)
  const [active, setActive] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  function greet() {
    clearTimeout(timer.current)
    setGreeting(value => value + 1)
    setActive(true)
    timer.current = setTimeout(() => setActive(false), 3200)
  }
  return <div className={`couple-sticker ${paused ? 'couple-sticker-paused' : ''} ${className}`}>
    <span className="couple-sticker-message" role="status">{active ? ['今天也要好好相爱 ♡', '等你一起，回我们的小家。', '抱一下，今天辛苦啦。'][(greeting - 1) % 3] : '把喜欢，藏进每一天。'}</span>
    <button type="button" className="couple-sticker-button" onClick={greet} aria-label="和我们打个招呼" title="点一下，收下今天的喜欢">
      <img src={`${import.meta.env.BASE_URL}assets/couple-sticker.png`} alt="我们戴着眼镜一起比耶的双人手绘贴纸" width="1348" height="1156" draggable={false}/>
      {active && <span className="couple-sticker-hearts" aria-hidden="true" key={greeting}>{['♡', '♥', '♡', '♥', '♡'].map((heart, i) => <i key={i} style={{ '--heart-index': i } as import('react').CSSProperties}>{heart}</i>)}</span>}
    </button>
    <span className="couple-sticker-caption" aria-hidden="true">you + me = home</span>
  </div>
}
