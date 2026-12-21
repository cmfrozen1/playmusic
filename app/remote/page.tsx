"use client";
import {useCallback,useEffect,useRef,useState} from "react";

type Song={id:string;title:string;channel:string;thumbnail:string};
export default function Remote(){
 const [key,setKey]=useState("");
 const [stationId,setStationId]=useState("");
 const [playMode,setPlayMode]=useState<"sync"|"separate">("sync");
 const [queue,setQueue]=useState<Song[]>([]);
 const [current,setCurrent]=useState<Song|null>(null);
 const [query,setQuery]=useState("");
 const [results,setResults]=useState<Song[]>([]);
 const [searchBusy,setSearchBusy]=useState(false);
 const searchRequestRef=useRef(0);
 const [favorites,setFavorites]=useState<Song[]>([]);
 const [favoritesBusy,setFavoritesBusy]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("กำลังเชื่อมต่อสถานี...");
 const [lastSync,setLastSync]=useState("");
 const [stationConnected,setStationConnected]=useState(false);
 const [volume,setVolume]=useState(70);
 const [muted,setMuted]=useState(false);
 const [playback,setPlayback]=useState({status:"ไม่ได้ใช้งาน",currentTime:0,duration:0,heartbeatAt:0});
 const [statusClock,setStatusClock]=useState(Date.now());
 useEffect(()=>{const timer=window.setInterval(()=>setStatusClock(Date.now()),1000);return()=>window.clearInterval(timer);},[]);
 const heartbeatOnline=playback.heartbeatAt>0&&(statusClock-playback.heartbeatAt)<20000;
 const stationStatus=!stationConnected?"ออฟไลน์":heartbeatOnline&&playback.status==="ใช้งานอยู่"?"ใช้งานอยู่":heartbeatOnline&&playback.status==="หยุดเพลง"?"หยุดเพลง":heartbeatOnline&&playback.status==="ปิดเพลง"?"ปิดเพลง":"ออนไลน์ · พร้อมใช้งาน";
 const savingRef=useRef(false);
 const adjustingVolumeRef=useRef(false);
 const volumeRevisionRef=useRef(0);
 const load=useCallback(async(k:string,sid:string)=>{
  if(savingRef.current)return;
  const volumeRevisionAtRequest=volumeRevisionRef.current;
  const r=await fetch("/api/remote?action=state&key="+encodeURIComponent(k)+"&stationId="+encodeURIComponent(sid),{cache:"no-store"});
  const d=await r.json();
  if(!r.ok||!d.ok)throw new Error(d.error||"เชื่อมต่อไม่สำเร็จ");
  setPlayMode(d.state.mode==="separate"?"separate":"sync");setCurrent(d.state.current||null);setQueue(d.state.queue||[]);setPlayback({status:d.state.playbackStatus||"ไม่ได้ใช้งาน",currentTime:Number(d.state.currentTime)||0,duration:Number(d.state.duration)||0,heartbeatAt:Number(d.state.heartbeatAt)||0});if(typeof d.state.volume==="number"&&!adjustingVolumeRef.current&&volumeRevisionAtRequest===volumeRevisionRef.current&&!savingRef.current)setVolume(Math.max(0,Math.min(100,Math.round(d.state.volume))));setMuted(Boolean(d.state.muted));
  setStationConnected(true);
  setLastSync(new Date().toLocaleTimeString("th-TH"));
  setMessage("เชื่อมต่อสถานีแล้ว · ซิงก์อัตโนมัติ");
 },[]);
 const loadFavorites=useCallback(async(k:string)=>{const r=await fetch("/api/remote?action=favorites&key="+encodeURIComponent(k),{cache:"no-store"});const d=await r.json();if(!r.ok||!d.ok||!Array.isArray(d.favorites))throw new Error(d.error||"โหลดเพลงโปรดไม่สำเร็จ");setFavorites(d.favorites);},[]);
 async function toggleFavorite(song:Song){if(!key||favoritesBusy)return;const exists=favorites.some(x=>x.id===song.id);const next=exists?favorites.filter(x=>x.id!==song.id):[song,...favorites];setFavorites(next);setFavoritesBusy(true);try{const r=await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"favoritesUpdate",key,favorites:next})});const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||"บันทึกเพลงโปรดไม่สำเร็จ");setFavorites(d.favorites||next);setMessage(exists?"นำเพลงออกจากรายการโปรดแล้ว · ซิงก์ทุกเครื่อง":"เพิ่มเพลงโปรดแล้ว · ซิงก์ทุกเครื่อง");}catch(e){setFavorites(favorites);setMessage(e instanceof Error?e.message:"บันทึกเพลงโปรดไม่สำเร็จ");}finally{setFavoritesBusy(false);}}
 useEffect(()=>{
  let alive=true;
  let timer:number|undefined;
  const connect=async()=>{
   try{
    let params=new URLSearchParams(location.search);let k=params.get("key")||"";let sid=params.get("stationId")||"";
    if(!k){
     setMessage("กำลังขอรหัสเชื่อมต่อจากสถานีหลัก...");
     const bootstrap=await fetch("/api/remote?action=bootstrap",{cache:"no-store"});
     const data=await bootstrap.json();
     if(!bootstrap.ok||!data.ok||!data.remoteKey)throw new Error(data.error||"ไม่พบรหัสรีโมต กรุณาตรวจสอบฐานข้อมูลสถานีหลัก");
     k=data.remoteKey;
    }
    if(!alive)return;
    if(!sid){sid="unpaired-"+Math.random().toString(36).slice(2);}
    setStationId(sid);setKey(k);
    await load(k,sid);
    await loadFavorites(k);
    if(!alive)return;
    timer=window.setInterval(()=>{load(k,sid).catch(()=>setMessage("กำลังพยายามเชื่อมต่อใหม่..."));loadFavorites(k).catch(()=>{});},5000);
   }catch(e){
    if(alive){setStationConnected(false);setMessage(e instanceof Error?e.message:"เชื่อมต่อสถานีไม่สำเร็จ");}
   }
  };
  void connect();
  return()=>{alive=false;if(timer)clearInterval(timer);};
 },[load,loadFavorites]);
 async function save(nextCurrent:Song|null,nextQueue:Song[],successMessage="ส่งคำสั่งไปยังสถานีหลักแล้ว",announcement?:string,nextVolume=volume,nextMuted=muted){
  if(!key||savingRef.current)return;
  savingRef.current=true;setBusy(true);setMessage("กำลังส่งข้อมูลไปยังสถานีหลัก...");
  try{
   const r=await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key,stationId,state:{current:nextCurrent,queue:nextQueue,volume:nextVolume,muted:nextMuted,...(announcement?{announcement:{id:Date.now().toString(36)+"-"+Math.random().toString(36).slice(2),text:announcement}}:{})}})});
   const d=await r.json().catch(()=>({ok:false,error:"เซิร์ฟเวอร์ตอบกลับไม่ใช่ JSON"}));
   if(!r.ok||!d.ok)throw new Error(d.error||"ส่งคำสั่งไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อฐานข้อมูล");
   let confirmed=d.state;
   if(!confirmed){
    const check=await fetch("/api/remote?action=state&key="+encodeURIComponent(key),{cache:"no-store"});
    const latest=await check.json();
    if(!check.ok||!latest.ok||!latest.state)throw new Error("ส่งคำสั่งแล้ว แต่ยืนยันข้อมูลจากสถานีไม่ได้");
    confirmed=latest.state;
   }
   setCurrent(confirmed.current||null);setQueue(confirmed.queue||[]);
   const confirmedVolume=typeof confirmed.volume==="number"?Math.max(0,Math.min(100,Math.round(confirmed.volume))):nextVolume;
   if(!adjustingVolumeRef.current)setVolume(confirmedVolume);
   setLastSync(new Date().toLocaleTimeString("th-TH"));setMessage(successMessage);
   
  }catch(e){setMessage(e instanceof Error?e.message:"เกิดข้อผิดพลาดในการส่งคำสั่ง");}
  finally{savingRef.current=false;adjustingVolumeRef.current=false;setBusy(false);}
 }
 function add(song:Song){
  if(queue.some(x=>x.id===song.id)){void save(current,queue,"เพลงนี้อยู่ในคิวแล้ว","เพลงนี้อยู่ในคิวแล้วค่ะ");return;}
  const number=queue.length+1;
  void save(current,[...queue,song],"รับชื่อเพลงเรียบร้อยแล้ว · เพิ่มเข้าคิวสำเร็จ",`เพิ่มเพลง ${song.title} เข้าคิวแล้วค่ะ คิวที่ ${number} ค่ะ`);
 }
 function play(song:Song){void save(song,queue.filter(x=>x.id!==song.id),"ส่งเพลงไปเล่นที่สถานีหลักแล้ว",`กำลังเล่นเพลง ${song.title} ค่ะ`);}
 function move(index:number,delta:number){
  const target=index+delta;if(target<0||target>=queue.length)return;
  const next=[...queue];[next[index],next[target]]=[next[target],next[index]];
  void save(current,next,"ปรับลำดับคิวเพลงแล้ว",`เลื่อนเพลง ${queue[index].title}${delta<0?"ขึ้น":"ลง"}แล้วค่ะ`);
 }
 function changeVolumeTo(nextValue:number){
  const next=Math.max(0,Math.min(100,Math.round(nextValue)));if(next===volume){adjustingVolumeRef.current=false;return;}
  const direction=next>volume?"เพิ่มเสียงแล้ว":"ลดเสียงแล้ว";
  volumeRevisionRef.current+=1;
  adjustingVolumeRef.current=true;
  setVolume(next);
  void save(current,queue,"ปรับระดับเสียงแล้ว",`${direction}ค่ะ ระดับเสียง ${next} เปอร์เซ็นต์`,next);
 }
 function changeVolume(delta:number){changeVolumeTo(volume+delta);}
 function toggleMute(){const nextMuted=!muted;void save(current,queue,nextMuted?"ปิดเสียงชั่วคราวแล้ว":"เปิดเสียงกลับมาแล้ว",nextMuted?"ปิดเสียงเพลงชั่วคราวแล้วค่ะ":"เปิดเสียงเพลงกลับมาแล้วค่ะ",volume,nextMuted);}
 function removeSong(song:Song){
  void save(current,queue.filter(x=>x.id!==song.id),"ลบเพลงออกจากคิวแล้ว",`ลบเพลง ${song.title} ออกจากคิวแล้วค่ะ`);
 }
 function clearQueue(){
  if(!queue.length)return;
  if(window.confirm("ยืนยันล้างคิวเพลงทั้งหมดหรือไม่?"))void save(current,[],"ล้างคิวเพลงเรียบร้อยแล้ว","ล้างคิวเพลงทั้งหมดเรียบร้อยแล้วค่ะ");
 }
 const search=useCallback(async(term:string)=>{
  const requestId=++searchRequestRef.current;
  setSearchBusy(true);
  try{
   const r=await fetch("/api/youtube?q="+encodeURIComponent(term),{cache:"no-store"});
   const d=await r.json();
   if(!r.ok)throw new Error(d.error||"ค้นหาไม่สำเร็จ");
   if(requestId!==searchRequestRef.current)return;
   setResults(d.items||[]);
   setMessage(d.items?.length?"พบเพลง "+d.items.length+" รายการ":"ไม่พบเพลงที่ค้นหา");
  }catch(e){
   if(requestId===searchRequestRef.current){setResults([]);setMessage(e instanceof Error?e.message:"ค้นหาไม่สำเร็จ");}
  }finally{
   if(requestId===searchRequestRef.current)setSearchBusy(false);
  }
 },[]);
 useEffect(()=>{
  const term=query.trim();
  if(Array.from(term).length<2){
   searchRequestRef.current+=1;
   setResults([]);
   setSearchBusy(false);
   return;
  }
  const timer=window.setTimeout(()=>{void search(term);},350);
  return()=>{window.clearTimeout(timer);searchRequestRef.current+=1;};
 },[query,search]);
 return <main className="min-h-screen bg-[#070b16] text-white">
  <div className="pointer-events-none fixed inset-0 overflow-hidden"><div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-indigo-600/20 blur-[120px]"/><div className="absolute right-0 top-1/3 h-96 w-96 rounded-full bg-fuchsia-600/10 blur-[120px]"/></div>
  <div className="relative mx-auto max-w-2xl px-4 py-6 sm:px-7 sm:py-9">
   <header className="mb-6 flex items-center justify-between gap-3">
    <div><p className="text-[10px] font-bold tracking-[.28em] text-indigo-300">PLAYMUSIC STATION</p><h1 className="mt-1 text-2xl font-black sm:text-3xl">รีโมตควบคุมเพลง</h1><p className="mt-1 text-xs text-slate-500">{playMode==="separate"?"ควบคุมเครื่องที่แสดง QR นี้โดยเฉพาะ":"ควบคุมทุกเครื่องที่อยู่ในโหมดเล่นพร้อมกัน"}</p></div>
    <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-right"><div className="flex items-center gap-2 text-xs font-bold text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400"/> LIVE</div><p className="mt-1 text-[9px] text-slate-400">{lastSync||"รอซิงก์ข้อมูล"}</p></div>
   </header>
   <section className="mb-5 overflow-hidden rounded-3xl border border-indigo-300/20 bg-gradient-to-br from-indigo-500/15 to-fuchsia-500/5 p-4 shadow-xl shadow-black/20 sm:p-5">
    <div className="mb-3 flex items-center justify-between"><span className="text-xs font-bold tracking-wider text-indigo-200">{playMode==="separate"?"NOW PLAYING · เครื่องนี้":"NOW PLAYING · สถานีร่วม"}</span><span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] text-slate-300">{queue.length} เพลงในคิว</span></div>
    <div className="flex items-center gap-3">
     {current?.thumbnail?<img src={current.thumbnail} alt="" className="h-16 w-24 rounded-xl object-cover shadow-lg"/>:<div className="grid h-16 w-24 place-items-center rounded-xl bg-white/5 text-3xl text-indigo-200">♫</div>}
     <div className="min-w-0 flex-1"><p className="line-clamp-2 text-sm font-bold sm:text-base">{current?.title||"ยังไม่มีเพลงที่กำลังเล่น"}</p><p className="mt-1 truncate text-xs text-slate-400">{current?.channel||"เลือกเพลงเพื่อเริ่มเล่นบนสถานี"}</p></div>
    </div>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3"><span className={`rounded-full px-3 py-1 text-[11px] font-bold ${!stationConnected?"bg-rose-400/15 text-rose-300":stationStatus==="ใช้งานอยู่"?"bg-emerald-400/15 text-emerald-300":stationStatus==="หยุดเพลง"?"bg-amber-400/15 text-amber-300":"bg-sky-400/15 text-sky-300"}`}>{stationStatus}</span><span className="font-mono text-xs tabular-nums text-slate-300">{String(Math.floor(playback.currentTime/60)).padStart(2,"0")}:{String(Math.floor(playback.currentTime%60)).padStart(2,"0")} / {String(Math.floor(playback.duration/60)).padStart(2,"0")}:{String(Math.floor(playback.duration%60)).padStart(2,"0")}</span></div>
    <p className="mt-2 text-[11px] text-slate-400">{message}</p>
   </section>
   <section className="mb-5 rounded-3xl border border-white/10 bg-white/[.045] p-4 sm:p-5">
    <div className="mb-3 flex items-center justify-between"><div><h2 className="font-bold">ค้นหาเพลง</h2><p className="mt-1 text-[11px] text-slate-500">พิมพ์อย่างน้อย 2 ตัวอักษร ระบบค้นหาให้อัตโนมัติ</p></div><span className="rounded-lg bg-red-500/10 px-2.5 py-1.5 text-[10px] font-bold text-red-300">▶ YOUTUBE</span></div>
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();if(Array.from(query.trim()).length>=2)void search(query.trim());}}>
     <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="ชื่อเพลง / ศิลปิน..." className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#090e1c] px-4 py-3 text-sm outline-none transition focus:border-indigo-400"/>
     <button disabled={busy||searchBusy||Array.from(query.trim()).length<2} className="rounded-xl bg-indigo-500 px-4 text-sm font-bold transition hover:bg-indigo-400 disabled:opacity-40">{searchBusy?"กำลังค้นหา...":"ค้นหา"}</button>
    </form>
    {results.length>0&&<div className="mt-4 space-y-2">{results.map(song=><article key={song.id} className="flex items-center gap-3 rounded-2xl border border-white/5 bg-black/20 p-2.5">
     <img src={song.thumbnail} alt="" className="h-12 w-[76px] rounded-lg object-cover"/>
     <button type="button" disabled={busy} onClick={()=>add(song)} aria-label={"เพิ่มเพลง "+song.title+" เข้าคิว"} className="min-w-0 flex-1 rounded-lg py-1 text-left transition hover:bg-indigo-500/10 disabled:cursor-wait disabled:opacity-40"><p className="line-clamp-2 text-xs font-semibold">{song.title}</p><p className="mt-1 truncate text-[10px] text-slate-500">{song.channel}</p><p className="mt-1 text-[9px] font-semibold text-indigo-300">แตะชื่อเพลงเพื่อเพิ่มเข้าคิว</p></button>
     <div className="flex shrink-0 flex-col gap-1.5"><button disabled={busy||favoritesBusy} onClick={()=>void toggleFavorite(song)} className={"rounded-lg border px-2.5 py-1.5 text-[10px] font-bold disabled:opacity-40 "+(favorites.some(x=>x.id===song.id)?"border-amber-300/30 bg-amber-400/10 text-amber-200":"border-white/10 hover:bg-white/10")}>{favorites.some(x=>x.id===song.id)?"★ โปรด":"☆ โปรด"}</button><button disabled={busy} onClick={()=>add(song)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-bold hover:bg-white/10 disabled:opacity-40">＋ คิว</button><button disabled={busy} onClick={()=>play(song)} className="rounded-lg bg-indigo-500 px-2.5 py-1.5 text-[10px] font-bold hover:bg-indigo-400 disabled:opacity-40">▶ เล่นเลย</button></div>
    </article>)}</div>}
   </section>
   <section className="mb-5 rounded-3xl border border-amber-300/20 bg-gradient-to-br from-amber-400/10 to-orange-400/5 p-4 sm:p-5"><div className="mb-3 flex items-center justify-between"><div><h2 className="font-bold text-amber-200">★ เพลงโปรดของฉัน</h2><p className="mt-1 text-[11px] text-slate-400">รายการเดียวกับหน้าสถานีหลัก · ซิงก์ทุกเครื่อง</p></div><span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-3 py-1 text-[10px] font-bold text-amber-200">{favorites.length} เพลง</span></div>{favorites.length?<div className="space-y-2">{favorites.map(song=><article key={song.id} className="flex items-center gap-3 rounded-2xl border border-white/5 bg-black/20 p-2.5"><img src={song.thumbnail} alt="" className="h-12 w-[76px] rounded-lg object-cover"/><div className="min-w-0 flex-1"><p className="line-clamp-2 text-xs font-semibold">{song.title}</p><p className="mt-1 truncate text-[10px] text-slate-500">{song.channel}</p></div><div className="flex shrink-0 flex-col gap-1"><button disabled={busy} onClick={()=>play(song)} className="rounded-lg bg-indigo-500 px-3 py-1.5 text-[10px] font-bold">▶ เล่น</button><button disabled={favoritesBusy} onClick={()=>void toggleFavorite(song)} className="rounded-lg border border-rose-300/20 px-3 py-1.5 text-[10px] text-rose-200 disabled:opacity-40">ลบออก</button></div></article>)}</div>:<div className="rounded-2xl border border-dashed border-white/10 py-6 text-center text-xs text-slate-500">ยังไม่มีเพลงโปรด · ค้นหาเพลงแล้วกด ☆ โปรด เพื่อเพิ่ม</div>}</section>
   <section className="mb-5 rounded-3xl border border-indigo-300/20 bg-gradient-to-r from-indigo-500/15 to-fuchsia-500/10 p-4 sm:p-5">
    <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="font-bold">🔊 ควบคุมระดับเสียง</h2><p className="mt-1 text-[11px] text-slate-400">ปรับเสียงเครื่องเล่นเพลงบนสถานีหลัก</p></div><div className="flex items-center gap-2"><span className="rounded-xl border border-indigo-300/20 bg-black/20 px-3 py-2 text-lg font-black tabular-nums text-indigo-100">{muted?"ปิดเสียง":volume+"%"}</span><button type="button" disabled={busy} onClick={toggleMute} className={"rounded-xl border px-3 py-2 text-xs font-bold "+(muted?"border-amber-300/30 bg-amber-400/15 text-amber-200":"border-white/10 bg-black/20 text-slate-200")} aria-label={muted?"เปิดเสียง":"ปิดเสียงชั่วคราว"}>{muted?"🔈 เปิดเสียง":"🔇 ปิดเสียง"}</button></div></div>
    <div className="flex items-center gap-3"><button type="button" disabled={busy||volume<=0} onClick={()=>changeVolume(-10)} className="grid h-12 w-14 place-items-center rounded-xl border border-white/10 bg-black/20 text-2xl font-bold hover:bg-white/10 disabled:opacity-30" aria-label="ลดเสียง">−</button><input type="range" min="0" max="100" step="1" value={volume} disabled={busy} onPointerDown={()=>{adjustingVolumeRef.current=true;}} onPointerUp={e=>changeVolumeTo(Number(e.currentTarget.value))} onPointerCancel={e=>changeVolumeTo(Number(e.currentTarget.value))} onBlur={e=>{if(adjustingVolumeRef.current)changeVolumeTo(Number(e.currentTarget.value));}} onKeyDown={()=>{adjustingVolumeRef.current=true;}} onKeyUp={e=>changeVolumeTo(Number(e.currentTarget.value))} onChange={e=>{adjustingVolumeRef.current=true;setVolume(Number(e.target.value));}} aria-label="เลื่อนเพื่อปรับระดับเสียง" style={{touchAction:"pan-y"}} className="h-3 min-w-0 flex-1 cursor-pointer accent-indigo-400 disabled:opacity-40"/><button type="button" disabled={busy||volume>=100} onClick={()=>changeVolume(10)} className="grid h-12 w-14 place-items-center rounded-xl bg-indigo-500 text-2xl font-bold hover:bg-indigo-400 disabled:opacity-30" aria-label="เพิ่มเสียง">＋</button></div>
    <p className="mt-2 text-center text-[10px] text-slate-500">ลากแถบเลื่อนเพื่อปรับเสียงได้ละเอียด หรือกด − / ＋ ทีละ 10%</p>
   </section>
   <section className="rounded-3xl border border-white/10 bg-white/[.045] p-4 sm:p-5">
    <div className="mb-4 flex items-center justify-between gap-2"><div><h2 className="font-bold">จัดการคิวเพลง</h2><p className="mt-1 text-[11px] text-slate-500">เลื่อนลำดับเพลง เล่นทันที หรือลบออกจากคิว</p></div><button disabled={busy||!queue.length} onClick={clearQueue} className="rounded-lg border border-rose-400/20 px-3 py-2 text-[10px] font-bold text-rose-300 hover:bg-rose-500/10 disabled:opacity-30">ล้างคิวทั้งหมด</button></div>
    {queue.length===0?<div className="rounded-2xl border border-dashed border-white/10 py-9 text-center"><div className="text-3xl text-slate-600">♫</div><p className="mt-2 text-xs text-slate-500">ยังไม่มีเพลงในคิว</p><p className="mt-1 text-[10px] text-slate-600">ค้นหาเพลงแล้วกด ＋ คิว เพื่อเพิ่มเพลง</p></div>:<div className="space-y-2">{queue.map((song,i)=><article key={song.id} className="flex items-center gap-2 rounded-2xl border border-white/5 bg-black/20 p-2.5">
     <div className="w-5 text-center text-xs font-bold tabular-nums text-slate-500">{i+1}</div><img src={song.thumbnail} alt="" className="h-11 w-[68px] rounded-lg object-cover"/>
     <div className="min-w-0 flex-1"><p className="line-clamp-2 text-xs font-semibold">{song.title}</p><p className="mt-1 truncate text-[10px] text-slate-500">{song.channel}</p></div>
     <div className="flex shrink-0 flex-col gap-1"><div className="flex gap-1"><button title="เลื่อนขึ้น" disabled={busy||i===0} onClick={()=>move(i,-1)} className="rounded-md border border-white/10 px-2 py-1 text-xs disabled:opacity-20">↑</button><button title="เลื่อนลง" disabled={busy||i===queue.length-1} onClick={()=>move(i,1)} className="rounded-md border border-white/10 px-2 py-1 text-xs disabled:opacity-20">↓</button></div><div className="flex gap-1"><button disabled={busy} onClick={()=>play(song)} className="rounded-md bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300 disabled:opacity-30">เล่น</button><button disabled={busy} onClick={()=>removeSong(song)} className="rounded-md bg-rose-500/10 px-2 py-1 text-[10px] text-rose-300 disabled:opacity-30">ลบ</button></div></div>
    </article>)}</div>}
   </section>
   <footer className="mt-6 text-center text-[10px] text-slate-600">PLAYMUSIC STATION · ควบคุมผ่าน QR CODE · AUTO SYNC 2.5 SEC</footer>
  </div>
 </main>;
}
