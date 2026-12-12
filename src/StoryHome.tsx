import {HomeArchive} from './MemoryDates'
import {HomeMoments} from './HomeMoments'
import { useEffect, useState } from 'react'
import { ArrowUpRight, BookHeart, CalendarHeart, Camera, Check, Heart, ImagePlus, MessageCircle, Plus, Settings, Sparkles } from 'lucide-react'
import type { Entry, Message, Photo } from './lib'
import { daysBetween, today } from './lib'
import { relationshipClock } from './photo-universe'
import { HomeUniverse } from './HomeUniverse'
import './home-info.css'

type Props={
 stageDecor?:React.ReactNode;
 editPhoto:(photo:Photo)=>void;photos:Photo[];openPhoto:(index:number)=>void;upload:()=>void;busy:boolean;
 names:string[];startDate:string;line:string;entries:Entry[];latestMessage?:Message;future?:Entry;
 author:(id:string)=>string;write:()=>void;openPhotos:()=>void;openDiary:()=>void;openChat:()=>void;
 openPlans:()=>void;openPlan:(entry:Entry)=>void;addPlan:()=>void;settings:()=>void;
}
const longDate=(date:string)=>`${date.slice(0,4)}年${Number(date.slice(5,7))}月${Number(date.slice(8,10))}日`
const pad=(value:number)=>String(value).padStart(2,'0')
function TogetherCard({names,startDate,settings}:{names:string[];startDate:string;settings:()=>void}){
 const [now,setNow]=useState(Date.now)
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[])
 const clock=startDate?relationshipClock(startDate,now):null
 return <section className="home-together" aria-labelledby="home-together-title"><span className="home-info-kicker">YOU & ME, EVERY DAY</span><div className="home-name-pair">{names.length?names.map((name,index)=><span key={index}>{index>0 && <Heart size={14}/>}<strong>{name}</strong></span>):<strong>我们的小宇宙</strong>}</div><h2 id="home-together-title">相爱这件小事</h2>{clock?<><p className="home-day-label">今天，是我们在一起的</p><div className="home-day-number"><span>第</span><strong>{clock.days}</strong><span>天</span></div><div className="home-day-clock" aria-label="相爱时长"><span>{pad(clock.hours)}<small>时</small></span><i>:</i><span>{pad(clock.minutes)}<small>分</small></span><i>:</i><span>{pad(clock.seconds)}<small>秒</small></span></div></>:<div className="home-date-empty"><Heart size={26}/><p>给我们的故事，记下一个起点。</p></div>}<button className="home-start-date" onClick={settings}><CalendarHeart size={14}/><span>{startDate?longDate(startDate):'设置在一起的日期'}</span><Settings size={12}/></button><span className="home-date-footnote">{startDate?'故事从这里开始，一直未完待续。':'把以后的每一天，好好收藏。'}</span></section>
}
export function StoryHome(p:Props){
 const [date,setDate]=useState(today)
 useEffect(()=>{const timer=setInterval(()=>setDate(today()),30000);return()=>clearInterval(timer)},[])
 const sharedDiaries=p.entries.filter(entry=>entry.kind==='diary' && !entry.private)
 const completed=p.entries.filter(entry=>entry.kind!=='diary' && entry.done && !entry.private)
 const wishes=p.entries.filter(entry=>entry.kind==='wish' && !entry.done && !entry.private)
 const remaining=p.future?.event_date?Math.max(0,daysBetween(date,p.future.event_date)):null
 const otherWishes=wishes.filter(entry=>entry.id!==p.future?.id).slice(0,3)
 return <div className="photo-only-home home-with-info">
  <header className="home-brand-banner"><div className="home-brand-title"><span>OUR EVERYDAY, IN FULL COLOR</span><h1>普通日子，也要一起发光。</h1></div><div className="home-brand-stamp"><span className="home-brand-flower" aria-hidden="true">✳</span><p>YOU + ME<br/><strong>把喜欢，过成每一天。</strong></p></div></header>
  <div className="home-info-layout">
  <aside className="home-info-left" aria-label="我们的相爱时光">
   <TogetherCard names={p.names} startDate={p.startDate} settings={p.settings}/>
   <section className="home-little-records" aria-labelledby="home-records-title"><span className="home-info-kicker" id="home-records-title">一点一点，攒成我们的日常</span><div className="home-record-grid"><button onClick={p.openPhotos}><Camera size={16}/><strong>{p.photos.length}</strong><span>近期照片</span></button><button onClick={p.openDiary}><BookHeart size={16}/><strong>{sharedDiaries.length}</strong><span>共享日记</span></button><button onClick={p.openPlans}><Check size={16}/><strong>{completed.length}</strong><span>完成约定</span></button></div></section>
   <p className="home-personal-line">{p.line || '不用每一天都特别，和你一起，就很好。'}</p>
   <HomeArchive edit={p.editPhoto}><HomeMoments entries={p.entries} startDate={p.startDate} upload={p.upload}/></HomeArchive>
   <div className="home-record-actions"><button onClick={p.write} disabled={p.busy}><Plus size={15}/>记下今天</button><button onClick={p.upload} disabled={p.busy}><ImagePlus size={15}/>上传照片</button></div>
  </aside>
  <div className="home-info-stage">{p.stageDecor}<HomeUniverse photos={p.photos} openPhoto={p.openPhoto} upload={p.upload} busy={p.busy}/></div>
  <aside className="home-info-right" aria-label="下一件期待和小纸条">
   <section className="home-next-ticket"><div className="home-side-heading"><CalendarHeart size={17}/><h2>下一件期待</h2></div><h3>{p.future?.title || '下一次，想和你一起……'}</h3><div className="home-expect-count">{remaining===null?<Heart size={35}/>:remaining===0?<strong className="home-expect-today">就是今天</strong>:<><small>还有</small><strong>{remaining}</strong><span>天</span></>}</div><p>{p.future?.event_date?longDate(p.future.event_date):'一次约会，一场旅行，或者一顿一起做的晚饭。'}</p>{p.future?.content && <p className="home-expect-note">{p.future.content}</p>}<button onClick={()=>p.future?p.openPlan(p.future):p.addPlan()}>{p.future?'打开我们的约定':'写下一个期待'}<ArrowUpRight size={14}/></button></section>
   <section className="home-side-wishes"><div className="home-side-heading"><Sparkles size={16}/><h2>还想和你一起</h2><span>{wishes.length}</span></div>{otherWishes.length?otherWishes.map(entry=><button className="home-side-wish" key={entry.id} onClick={()=>p.openPlan(entry)}><Heart size={12}/><span>{entry.title}</span><ArrowUpRight size={12}/></button>):<p>还有好多想一起做的小事，等我们慢慢写。</p>}<button className="home-small-link" onClick={p.addPlan}><Plus size={13}/>再许一个小心愿</button></section>
   <section className="home-side-note"><span className="home-note-tape"/><div className="home-side-heading"><MessageCircle size={16}/><h2>留给你的小纸条</h2></div><p>{p.latestMessage?.content || '今天，也有一点点想你。'}</p><span className="home-note-author">{p.latestMessage?p.author(p.latestMessage.owner_id)+' 留下的话':'等一句你的悄悄话。'}</span><button className="home-small-link" onClick={p.openChat}>{p.latestMessage?'回一句悄悄话':'写一句想你'}<Heart size={12}/></button></section>
  </aside>
 </div></div>
}
