"use client";
import { useEffect, useRef, useState } from "react";

type Song={id:string;title:string;channel:string;thumbnail:string;durationSeconds?:number};
type Ad={id:string;name:string;url:string;mimeType?:string};
const GAS_FOLDER="1p0lkus6PRQfHurta1n37LTVhEVceVUhs";
const EN_KEYS=["QWERTYUIOP","ASDFGHJKL","ZXCVBNM"];
const TH_KEYS=["ๆไำพะัีรนยบล","ฟหกดเ้่าสวง","ผปแอิืทมใฝ"];
function shuffleIds(ids:string[],avoidFirst?:string){const list=[...ids];for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}if(list.length>1&&avoidFirst&&list[0]===avoidFirst){const j=1+Math.floor(Math.random()*(list.length-1));[list[0],list[j]]=[list[j],list[0]];}return list;}
const formatPlayback=(seconds:number)=>{if(!Number.isFinite(seconds)||seconds<0)return "00:00";const n=Math.floor(seconds);return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");};
export default function Home(){
 const [tab,setTab]=useState<"music"|"ads">("music"),[keyboard,setKeyboard]=useState<"TH"|"EN">("TH"),[query,setQuery]=useState(""),[songs,setSongs]=useState<Song[]>([]),[current,setCurrent]=useState<Song|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState(""),[ads,setAds]=useState<Ad[]>([]),[adOrder,setAdOrder]=useState<string[]>([]),[adIndex,setAdIndex]=useState(0),[fullscreen,setFullscreen]=useState(false),[uploading,setUploading]=useState(false),[toast,setToast]=useState(""),[volume,setVolume]=useState(70),[zoom,setZoom]=useState(100),[slideshowPlaying,setSlideshowPlaying]=useState(true),[keyboardVisible,setKeyboardVisible]=useState(false),[favorites,setFavorites]=useState<Song[]>([]),[favoritesReady,setFavoritesReady]=useState(false),[songsReady,setSongsReady]=useState(false),[deleteTarget,setDeleteTarget]=useState<Ad|null>(null),[deleting,setDeleting]=useState(false),[festival,setFestival]=useState("original"),[festivalReady,setFestivalReady]=useState(false),[autoAdFullscreen,setAutoAdFullscreen]=useState(false); const [voiceListening,setVoiceListening]=useState(false); const [voiceMode,setVoiceMode]=useState<"wake"|"command">("wake"); const [voiceAssistantOpen,setVoiceAssistantOpen]=useState(false); const [voiceAssistantStage,setVoiceAssistantStage]=useState<"listening"|"processing"|"speaking">("listening"); const [voiceTranscript,setVoiceTranscript]=useState(""); const recognitionRef=useRef<any>(null); const assistantChatRef=useRef(false); const assistantHistoryRef=useRef<Array<{role:"user"|"model";parts:Array<{text:string}>}>>([]); const assistantIdleRef=useRef<any>(null); const voiceReplayRef=useRef<Song|null>(null); const voiceAutoEnabledRef=useRef(false); const voiceSpeakingRef=useRef(false); const voiceRestartTimerRef=useRef<any>(null); const voiceModeRef=useRef<"wake"|"command">("wake"); const pendingVolumeActionRef=useRef<"increase"|"decrease"|null>(null);
 const [assistantTestOpen,setAssistantTestOpen]=useState(false),[assistantTestInput,setAssistantTestInput]=useState(""),[assistantTestReply,setAssistantTestReply]=useState(""),[assistantTestError,setAssistantTestError]=useState(""),[assistantTestBusy,setAssistantTestBusy]=useState(false),[assistantVoiceHeard,setAssistantVoiceHeard]=useState("");
 const [playerInstance,setPlayerInstance]=useState(0); const player=useRef<HTMLIFrameElement>(null),fileRef=useRef<HTMLInputElement>(null),playerState=useRef(-1),resumeMusicAfterAnnouncement=useRef(false),pendingPlaybackRef=useRef<{id:string;until:number}|null>(null),favoriteShuffleHistoryRef=useRef<string[]>([]);
 const [clockTime,setClockTime]=useState("--:--:--"),[clockDate,setClockDate]=useState(""),[weather,setWeather]=useState<{temperature:number;code:number}|null>(null),[soundEnabled,setSoundEnabled]=useState(true); const [playbackTime,setPlaybackTime]=useState({currentTime:0,duration:0}); const playbackTelemetryRef=useRef(playbackTime); playbackTelemetryRef.current=playbackTime;
 const [remoteUrl,setRemoteUrl]=useState(""); const [remoteKey,setRemoteKey]=useState(""); const [stationId,setStationId]=useState(""); const [playMode,setPlayMode]=useState<"sync"|"separate">("sync"); const [isLeader,setIsLeader]=useState(false); const [remoteStatus,setRemoteStatus]=useState("กำลังเชื่อมต่อฐานข้อมูล..."); const [remoteStateVersion,setRemoteStateVersion]=useState(0); const [sharedPlaybackStatus,setSharedPlaybackStatus]=useState("ไม่ได้ใช้งาน"); const [sharedHeartbeatAt,setSharedHeartbeatAt]=useState(0); const [sharedPlaybackTime,setSharedPlaybackTime]=useState({currentTime:0,duration:0}); const [remoteQueue,setRemoteQueue]=useState<Song[]>([]); const [remoteMuted,setRemoteMuted]=useState(false);
 const announcementAudio=useRef<HTMLAudioElement|null>(null);
 const speakAnnouncement=async(message:string,force=false)=>{
  if(!soundEnabled&&!force)return;
  const wasPlaying=playerState.current===1;
  if(wasPlaying)player.current?.contentWindow?.postMessage(JSON.stringify({event:"command",func:"pauseVideo",args:[]}),"*");
  resumeMusicAfterAnnouncement.current=wasPlaying;
  const resumeMusic=()=>{
   if(resumeMusicAfterAnnouncement.current){
    player.current?.contentWindow?.postMessage(JSON.stringify({event:"command",func:"playVideo",args:[]}),"*");
    resumeMusicAfterAnnouncement.current=false;
   }
  };
  const waitForVoices=async()=>{
   let voices=window.speechSynthesis.getVoices();
   if(!voices.length)await new Promise<void>(resolve=>{
    let done=false;
    const finish=()=>{if(done)return;done=true;window.speechSynthesis.removeEventListener("voiceschanged",finish);resolve();};
    window.speechSynthesis.addEventListener("voiceschanged",finish);
    window.setTimeout(finish,1200);
   });
   return window.speechSynthesis.getVoices();
  };
  const speakWithBrowser=async(requireThai:boolean)=>{
   if(!("speechSynthesis" in window)||typeof SpeechSynthesisUtterance==="undefined")throw new Error("เบราว์เซอร์ไม่รองรับเสียงพูด");
   window.speechSynthesis.cancel();
   const voices=await waitForVoices();
   const thaiVoice=voices.find(v=>v.lang.toLowerCase()==="th-th")||voices.find(v=>v.lang.toLowerCase().startsWith("th"));
   if(requireThai&&!thaiVoice)throw new Error("ไม่พบเสียงภาษาไทยในเบราว์เซอร์");
   await new Promise<void>((resolve,reject)=>{
    const utterance=new SpeechSynthesisUtterance(message);
    utterance.lang="th-TH";utterance.rate=0.9;utterance.pitch=1;utterance.volume=1;
    if(thaiVoice)utterance.voice=thaiVoice;
    let settled=false;
    const finish=()=>{if(settled)return;settled=true;window.clearTimeout(timeout);resolve();};
    const timeout=window.setTimeout(()=>{if(settled)return;settled=true;window.speechSynthesis.cancel();reject(new Error("เสียงพูดจากเบราว์เซอร์ไม่เริ่มทำงาน"));},15000);
    utterance.onend=finish;
    utterance.onerror=(event:any)=>{if(settled)return;settled=true;window.clearTimeout(timeout);reject(new Error("เสียงเบราว์เซอร์ขัดข้อง: "+(event.error||"speech error")));};
    window.speechSynthesis.speak(utterance);
   });
  };
  const speakWithServer=async()=>{
   const response=await fetch("/api/tts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:message}),cache:"no-store",signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw new Error("บริการเสียงภาษาไทยตอบกลับ "+response.status);
   const blob=await response.blob();
   if(!blob.size)throw new Error("ไม่พบข้อมูลเสียงภาษาไทย");
   const url=URL.createObjectURL(blob);
   const audio=announcementAudio.current||new Audio();
   announcementAudio.current=audio;
   try{
    audio.pause();audio.currentTime=0;audio.src=url;audio.volume=1;
    await new Promise<void>((resolve,reject)=>{
     let settled=false;
     const cleanup=()=>{window.clearTimeout(timeout);audio.onended=null;audio.onerror=null;};
     const finish=()=>{if(settled)return;settled=true;cleanup();resolve();};
     const fail=()=>{if(settled)return;settled=true;cleanup();reject(new Error("ไม่สามารถเล่นไฟล์เสียงภาษาไทยได้"));};
     const timeout=window.setTimeout(fail,25000);
     audio.onended=finish;audio.onerror=fail;
     void audio.play().catch(fail);
    });
   }finally{
    audio.pause();audio.removeAttribute("src");audio.load();URL.revokeObjectURL(url);
    if(announcementAudio.current===audio)announcementAudio.current=null;
   }
  };
  try{
   // Prefer the browser's native Thai voice: it can speak scheduled announcements without delayed media autoplay.
   try{await speakWithBrowser(true);resumeMusic();return;}catch{}
   try{await speakWithServer();resumeMusic();return;}catch(serverError){
    try{await speakWithBrowser(false);resumeMusic();return;}catch(browserError){
     const detail=browserError instanceof Error?browserError.message:(serverError instanceof Error?serverError.message:"ไม่ทราบสาเหตุ");
     notify("เสียงตอบกลับไม่ทำงาน: "+detail+" · กรุณาตรวจสอบเสียงเครื่องหลักและกดทดสอบเสียง");
    }
   }
  }finally{resumeMusic();}
 };
 const speakRemoteAnnouncement=(message:string)=>{
  if(!isLeader)return;
  voiceSpeakingRef.current=true;
  try{recognitionRef.current?.stop();}catch{}
  void speakAnnouncement(message,true).finally(()=>{
   if(voiceAutoEnabledRef.current){
    if(voiceRestartTimerRef.current)window.clearTimeout(voiceRestartTimerRef.current);
    voiceRestartTimerRef.current=window.setTimeout(()=>{voiceSpeakingRef.current=false;startAlwaysOnVoice();},900);
   }else voiceSpeakingRef.current=false;
  });
 };
 useEffect(()=>{
  const updateClock=()=>{const now=new Date();const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Bangkok",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(now);const get=(type:string)=>parts.find(p=>p.type===type)?.value||"00";const hour=Number(get("hour")),minute=Number(get("minute")),second=Number(get("second"));const dayKey=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);setClockTime(`${get("hour")}:${get("minute")}:${get("second")}`);setClockDate(new Intl.DateTimeFormat("th-TH",{timeZone:"Asia/Bangkok",weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(now));if(minute===0&&second<10){const key=`cm-music-announced-${dayKey}-${hour}`;if(localStorage.getItem(key)!=="1"){localStorage.setItem(key,"1");if(hour===12)speakAnnouncement("ขณะนี้เวลาเที่ยงแล้ว กรุณาปิดไฟออฟฟิศด้วยค่ะ");else if(hour===17)speakAnnouncement("ขณะนี้เวลาเลิกงานแล้ว กรุณาปิดคอมพิวเตอร์ก่อนกลับบ้าน");else speakAnnouncement(`ขณะนี้เวลา ${hour} นาฬิกา`);}}};
  updateClock();const timer=window.setInterval(updateClock,1000);return()=>window.clearInterval(timer);
 },[soundEnabled]);
 useEffect(()=>{let alive=true;const loadWeather=async()=>{try{const response=await fetch("https://api.open-meteo.com/v1/forecast?latitude=18.85&longitude=99.02&current=temperature_2m,weather_code&timezone=Asia%2FBangkok");if(!response.ok)throw new Error("weather unavailable");const data=await response.json();if(alive&&data.current)setWeather({temperature:Math.round(data.current.temperature_2m),code:data.current.weather_code});}catch{if(alive)setWeather(null)}};loadWeather();const timer=window.setInterval(loadWeather,30*60*1000);return()=>{alive=false;window.clearInterval(timer)}},[]);
 const testSpeech=()=>{voiceAutoEnabledRef.current=true;try{recognitionRef.current?.stop();}catch{}voiceSpeakingRef.current=true;void speakAnnouncement("ขณะนี้ระบบพร้อมใช้งานแล้วค่ะ",true).finally(()=>scheduleVoiceRestart(900));};
 const activateVoiceAssistant=async()=>{
  voiceAutoEnabledRef.current=true;
  notify("กำลังขอสิทธิ์ไมโครโฟน...");
  // Unlock media from the direct click, then explicitly reset any recognizer
  // that may have been started automatically before the user granted permission.
  try{
   const audio=announcementAudio.current||new Audio();
   announcementAudio.current=audio;
   audio.src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
   const unlock=audio.play();
   if(unlock)void unlock.then(()=>{audio.pause();audio.currentTime=0;}).catch(()=>{});
  }catch{}
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error("เบราว์เซอร์ไม่รองรับการเปิดไมโครโฟน กรุณาใช้ Chrome หรือ Edge");
   try{recognitionRef.current?.stop();}catch{}
   recognitionRef.current=null;
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   stream.getTracks().forEach(track=>track.stop());
   // Speak the ready message and only then start a fresh recognition session.
   voiceSpeakingRef.current=true;
   setVoiceAssistantOpen(true);setVoiceAssistantStage("speaking");
   await speakAnnouncement("ระบบเสียงและไมโครโฟนพร้อมใช้งานแล้วค่ะ",true);
   voiceSpeakingRef.current=false;
   recognitionRef.current=null;
   startAlwaysOnVoice();
   notify("เปิดระบบโต้ตอบด้วยเสียงแล้วค่ะ พูดว่า ดีเจซีเอ็ม ช่วยด้วย ได้เลย");
  }catch(error){
   voiceSpeakingRef.current=false;
   voiceAutoEnabledRef.current=false;
   setVoiceListening(false);
   notify(error instanceof Error?error.message:"เปิดไมโครโฟนไม่สำเร็จ กรุณาตรวจสอบสิทธิ์ไมโครโฟน");
  }
 };
 const weatherDescription=(code:number)=>code===0?"ท้องฟ้าแจ่มใส":code<=3?"มีเมฆบางส่วน":code<=48?"มีหมอก":code<=57?"ฝนละออง":code<=67?"ฝนตก":code<=77?"หิมะ":code<=82?"ฝนตกเป็นช่วง":code<=86?"หิมะตก":code>=95?"ฝนฟ้าคะนอง":"สภาพอากาศเปลี่ยนแปลง";
 const notify=(s:string)=>{setToast(s);window.setTimeout(()=>setToast(""),3200)};
 function scheduleVoiceRestart(delay=900){
  if(voiceRestartTimerRef.current)window.clearTimeout(voiceRestartTimerRef.current);
  voiceRestartTimerRef.current=window.setTimeout(()=>{voiceSpeakingRef.current=false;startAlwaysOnVoice();},delay);
 }
 function finishVoiceReply(message:string,endSession=false){
  voiceSpeakingRef.current=true;
  setVoiceAssistantStage("speaking");
  void (async()=>{
   await speakAnnouncement(message,true);
   if(endSession){
    await speakAnnouncement("จบการขอเพลงค่ะ",true);
    setVoiceAssistantOpen(false);setVoiceTranscript("");
    voiceModeRef.current="wake";setVoiceMode("wake");
   }else setVoiceAssistantStage("listening");
   scheduleVoiceRestart(900);
  })();
 }
 function startAlwaysOnVoice(){
  const SpeechRecognition=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
  if(!SpeechRecognition){notify("เบราว์เซอร์นี้ไม่รองรับการฟังเสียงอัตโนมัติ กรุณาใช้ Google Chrome หรือ Microsoft Edge");return;}
  if(!voiceAutoEnabledRef.current||recognitionRef.current||voiceSpeakingRef.current)return;
  try{
   const recognition=new SpeechRecognition();
   recognition.lang="th-TH";recognition.continuous=true;recognition.interimResults=true;recognition.maxAlternatives=3;
   recognition.onstart=()=>{setVoiceListening(true);notify("ไมโครโฟนกำลังฟังคำปลุกอยู่ค่ะ");};
   recognition.onresult=(event:any)=>{
    const interim=Array.from(event.results as any).filter((r:any)=>!r.isFinal).map((r:any)=>String(r[0]?.transcript||"")).join(" ").trim();
    if(interim){
     setVoiceTranscript(interim);
     const partial=interim.replace(/[\s\u200b]/g,"").replace(/[.,!?】【。]/g,"");
     if(voiceModeRef.current==="wake"&&partial.includes("ดีเจซีเอ็มช่วย")){
      setVoiceAssistantOpen(true);setVoiceAssistantStage("listening");
     }
    }
    for(let i=event.resultIndex||0;i<event.results.length;i++){
     const result=event.results[i];if(!result.isFinal)continue;
     const alternatives=Array.from(result as any).map((alternative:any)=>String(alternative?.transcript||"").trim()).filter(Boolean);
     const wakeAlternative=alternatives.find((candidate:string)=>{const value=candidate.replace(/[\s\u200b]/g,"").replace(/[.,!?】【。]/g,"");return ((value.includes("ดีเจซีเอ็ม")||value.includes("ดีเจ")&&value.includes("ซีเอ็ม"))&&(value.includes("ช่วย")||value.includes("คุย")));});
     const heard=(voiceModeRef.current==="wake"?(wakeAlternative||alternatives[0]):alternatives[0])||"";if(!heard)continue;
     const normalized=heard.replace(/[\s\u200b]/g,"").replace(/[.,!?】【。]/g,"");
      // In standby mode, ignore every utterance except the explicit wake phrase.
      // No ambient speech or ordinary command is allowed to reach the assistant.
      if(!assistantChatRef.current){
       const wakeRequested=(normalized.includes("ดีเจซีเอ็ม")||normalized.includes("ดีเจ")&&normalized.includes("ซีเอ็ม"))&&normalized.includes("ช่วย")&&normalized.includes("ด้วย");
       if(!wakeRequested)continue;
       assistantChatRef.current=true;assistantHistoryRef.current=[];
       if(assistantIdleRef.current)window.clearTimeout(assistantIdleRef.current);
       setAssistantTestOpen(true);setAssistantVoiceHeard("");setAssistantTestInput("");
       setAssistantTestReply("ดีเจซีเอ็มพร้อมคุยแล้วค่ะ ถามได้ทุกเรื่องเลยนะคะ");setAssistantTestError("");setAssistantTestBusy(false);
       setVoiceAssistantOpen(false);setVoiceTranscript("");voiceModeRef.current="wake";setVoiceMode("wake");
       try{recognition.stop();}catch{}
       finishVoiceReply("ดีเจซีเอ็มพร้อมคุยแล้วค่ะ ถามได้ทุกเรื่องเลยนะคะ");
       assistantIdleRef.current=window.setTimeout(()=>{
        assistantChatRef.current=false;assistantHistoryRef.current=[];voiceModeRef.current="wake";setVoiceMode("wake");
        setVoiceAssistantOpen(false);setVoiceTranscript("");
        finishVoiceReply("ดีเจซีเอ็มขอจบการสนทนาก่อนนะคะ หากต้องการคุยอีกครั้ง เรียกดีเจซีเอ็มช่วยด้วยได้เลยค่ะ");
       },30000);
       return;
      }
      const addressed=normalized.replace(/^(สวัสดี)?ดีเจซีเอ็ม/,"").replace(/^ซีเอ็ม/,"");
      const commandText=addressed||normalized;
      if(normalized.includes("ทำลายตัวเอง")){
       try{recognition.stop();}catch{}
       setVoiceAssistantOpen(true);setVoiceAssistantStage("speaking");setVoiceTranscript("");
       finishVoiceReply("ฉันไม่สามารถทำลายตัวเองได้");
       continue;
      }
      if(normalized.includes("สวัสดี")&&normalized.includes("ดีเจซีเอ็ม")){
       voiceModeRef.current="wake";setVoiceMode("wake");setVoiceAssistantOpen(true);setVoiceTranscript("");setVoiceAssistantStage("speaking");try{recognition.stop();}catch{}
       finishVoiceReply("สวัสดีค่ะ ยินดีให้บริการค่ะ เรียกดีเจซีเอ็มแล้วสั่งงานได้เลยค่ะ");continue;
      }
      if(commandText.includes("ยกเลิก")||commandText.includes("ปิดหน้าต่าง")||commandText.includes("ปิดหน้าจอ")){
       assistantChatRef.current=false;assistantHistoryRef.current=[];if(assistantIdleRef.current)window.clearTimeout(assistantIdleRef.current);
       pendingVolumeActionRef.current=null;voiceModeRef.current="wake";setVoiceMode("wake");setVoiceAssistantOpen(false);setVoiceTranscript("");voiceSpeakingRef.current=false;
       try{recognition.stop();}catch{}scheduleVoiceRestart(300);continue;
      }
      if(commandText.includes("ปิดเสียง")||commandText.includes("mute")){
       pendingVolumeActionRef.current=null;setRemoteMuted(true);voiceModeRef.current="wake";setVoiceMode("wake");setVoiceAssistantOpen(true);setVoiceTranscript("");setVoiceAssistantStage("speaking");
       if(remoteKey&&stationId)void fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key:remoteKey,stationId,state:{volume,muted:true}})}).catch(()=>{});
       try{recognition.stop();}catch{}finishVoiceReply("ดีเจซีเอ็มปิดเสียงเพลงให้เรียบร้อยแล้วค่ะ");continue;
      }
      if(commandText.includes("เปิดเสียง")||commandText.includes("unmute")){
       pendingVolumeActionRef.current=null;setRemoteMuted(false);voiceModeRef.current="wake";setVoiceMode("wake");setVoiceAssistantOpen(true);setVoiceTranscript("");setVoiceAssistantStage("speaking");
       if(remoteKey&&stationId)void fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key:remoteKey,stationId,state:{volume,muted:false}})}).catch(()=>{});
       try{recognition.stop();}catch{}finishVoiceReply("ดีเจซีเอ็มเปิดเสียงเพลงให้แล้วค่ะ");continue;
      }
      if(commandText.includes("เพิ่มเสียง")||commandText.includes("เสียงดังขึ้น")){
       const match=normalized.match(/\\d{1,3}/);const amount=match?Math.min(100,Math.max(1,Number(match[0]))):10;const next=Math.min(100,volume+amount);
       pendingVolumeActionRef.current=null;setVolume(next);setRemoteMuted(false);voiceModeRef.current="wake";setVoiceMode("wake");setVoiceAssistantOpen(true);setVoiceTranscript("");setVoiceAssistantStage("speaking");
       if(remoteKey&&stationId)void fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key:remoteKey,stationId,state:{volume:next,muted:false}})}).catch(()=>{});
       try{recognition.stop();}catch{}finishVoiceReply("เพิ่มเสียงขึ้น "+amount+" เปอร์เซ็นต์แล้วค่ะ ตอนนี้เสียงอยู่ที่ "+next+" เปอร์เซ็นต์ค่ะ");continue;
      }
      if(commandText.includes("ลดเสียง")||commandText.includes("เสียงเบาลง")){
       const match=normalized.match(/\\d{1,3}/);const amount=match?Math.min(100,Math.max(1,Number(match[0]))):10;const next=Math.max(0,volume-amount);
       pendingVolumeActionRef.current=null;setVolume(next);setRemoteMuted(false);voiceModeRef.current="wake";setVoiceMode("wake");setVoiceAssistantOpen(true);setVoiceTranscript("");setVoiceAssistantStage("speaking");
       if(remoteKey&&stationId)void fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key:remoteKey,stationId,state:{volume:next,muted:false}})}).catch(()=>{});
       try{recognition.stop();}catch{}finishVoiceReply("ลดเสียงลง "+amount+" เปอร์เซ็นต์แล้วค่ะ ตอนนี้เสียงอยู่ที่ "+next+" เปอร์เซ็นต์ค่ะ");continue;
      }
      if(assistantChatRef.current){
       setAssistantTestOpen(true);setAssistantVoiceHeard(heard);setAssistantTestBusy(true);setAssistantTestError("");setAssistantTestReply("");setVoiceAssistantOpen(false);setVoiceAssistantStage("processing");setVoiceTranscript(heard);voiceSpeakingRef.current=true;
       try{recognition.stop();}catch{}
       void (async()=>{
        try{
         const history: Array<{role:"user"|"model";parts:Array<{text:string}>}>=assistantHistoryRef.current.slice(-12);
         const response=await fetch("/api/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:heard,history}),cache:"no-store",signal:AbortSignal.timeout(30000)});
         const data=await response.json();if(!response.ok)throw new Error(data.error||"Gemini ตอบกลับไม่สำเร็จ");
         const answer=String(data.reply||"ขออภัยค่ะ ยังคิดคำตอบไม่ออก").trim();setAssistantTestReply(answer);setAssistantTestBusy(false);setAssistantTestError("");
         assistantHistoryRef.current=[...history,{role:"user" as const,parts:[{text:heard}]},{role:"model" as const,parts:[{text:answer}]}].slice(-12);
         finishVoiceReply(answer);
         if(assistantIdleRef.current)window.clearTimeout(assistantIdleRef.current);
         assistantIdleRef.current=window.setTimeout(()=>{assistantChatRef.current=false;assistantHistoryRef.current=[];voiceModeRef.current="wake";setVoiceMode("wake");setVoiceAssistantOpen(false);setVoiceTranscript("");finishVoiceReply("ดีเจซีเอ็มขอจบการสนทนาก่อนนะคะ หากต้องการคุยอีกครั้ง เรียกดีเจซีเอ็มช่วยด้วยได้เลยค่ะ");},30000);
        }catch(error){const message=error instanceof Error?error.message:"ขออภัยค่ะ ระบบสนทนาขัดข้อง ลองใหม่อีกครั้งนะคะ";setAssistantTestBusy(false);setAssistantTestError(message);finishVoiceReply(message);}
       })();
       continue;
      }
      if(voiceModeRef.current==="wake"){
       const wakeRequested=(normalized.includes("ดีเจซีเอ็ม")&&(normalized.includes("ช่วย")||normalized.includes("คุย")))||(normalized.includes("ดีเจ")&&normalized.includes("ซีเอ็ม")&&normalized.includes("ช่วย"));
       if(wakeRequested||commandText.includes("ดีเจขอเพลงหน่อย")||commandText.includes("ขอเพลงหน่อย")||commandText.includes("ขอเพลงด้วยเสียง")){
        voiceModeRef.current="command";setVoiceMode("command");setVoiceAssistantOpen(true);setVoiceAssistantStage("speaking");setVoiceTranscript("");voiceSpeakingRef.current=true;
        notify("ดีเจซีเอ็มพร้อมรับคำขอเพลงแล้ว");
        try{recognition.stop();}catch{}
        if(wakeRequested){assistantChatRef.current=true;voiceModeRef.current="wake";setVoiceMode("wake");assistantHistoryRef.current=[];setAssistantTestOpen(true);setAssistantVoiceHeard("");setAssistantTestInput("");setAssistantTestReply("ดีเจซีเอ็มพร้อมคุยแล้วค่ะ ถามได้ทุกเรื่องเลยนะคะ");setAssistantTestError("");setAssistantTestBusy(false);setVoiceAssistantOpen(false);finishVoiceReply("ดีเจซีเอ็มพร้อมคุยแล้วค่ะ ถามได้ทุกเรื่องเลยนะคะ");if(assistantIdleRef.current)window.clearTimeout(assistantIdleRef.current);assistantIdleRef.current=window.setTimeout(()=>{assistantChatRef.current=false;assistantHistoryRef.current=[];voiceModeRef.current="wake";setVoiceMode("wake");setVoiceAssistantOpen(false);finishVoiceReply("ดีเจซีเอ็มขอจบการสนทนาก่อนนะคะ เรียกใหม่ได้ทุกเมื่อค่ะ");},30000);}
        else finishVoiceReply("ดีเจซีเอ็มพร้อมแล้วค่ะ บอกชื่อเพลงที่ต้องการได้เลยค่ะ");
       }
      }else{
       if(pendingVolumeActionRef.current){
        const action=pendingVolumeActionRef.current;
        pendingVolumeActionRef.current=null;
        const digits=normalized.match(/\d{1,3}/);
        const thaiTens:Record<string,number>={"สิบ":10,"ยี่สิบ":20,"สามสิบ":30,"สี่สิบ":40,"ห้าสิบ":50,"หกสิบ":60,"เจ็ดสิบ":70,"แปดสิบ":80,"เก้าสิบ":90,"หนึ่งร้อย":100,"ร้อย":100};
        const amount=digits?Number(digits[0]):(Object.entries(thaiTens).find(([word])=>normalized.includes(word))?.[1]||NaN);
        if(!Number.isFinite(amount)||amount<1||amount>100){
         voiceModeRef.current="wake";setVoiceMode("wake");
         finishVoiceReply("ขออภัยค่ะ กรุณาระบุจำนวนเปอร์เซ็นต์ตั้งแต่ 1 ถึง 100 ค่ะ");
        }else{
         const next=action==="increase"?Math.min(100,volume+amount):Math.max(0,volume-amount);
         setVolume(next);setRemoteMuted(false);
         voiceModeRef.current="wake";setVoiceMode("wake");
         finishVoiceReply(action==="increase"?"ดีเจซีเอ็มเพิ่มเสียงขึ้น "+amount+" เปอร์เซ็นต์แล้วค่ะ ตอนนี้เสียงอยู่ที่ "+next+" เปอร์เซ็นต์":"ดีเจซีเอ็มลดเสียงลง "+amount+" เปอร์เซ็นต์แล้วค่ะ ตอนนี้เสียงอยู่ที่ "+next+" เปอร์เซ็นต์");
        }
        continue;
       }
       if(normalized.includes("ปิดเสียง")){
        setRemoteMuted(true);voiceModeRef.current="wake";setVoiceMode("wake");
        setVoiceAssistantOpen(true);setVoiceTranscript("");setVoiceAssistantStage("speaking");
        try{recognition.stop();}catch{}
        finishVoiceReply("ปิดเสียงเพลงให้เรียบร้อยแล้วค่ะ");
        continue;
       }
       if(normalized.includes("เพิ่มเสียง")){
        pendingVolumeActionRef.current="increase";setVoiceAssistantOpen(true);setVoiceTranscript("");setVoiceAssistantStage("speaking");
        try{recognition.stop();}catch{}
        finishVoiceReply("ต้องการเพิ่มเสียงกี่เปอร์เซ็นต์คะ");
        continue;
       }
       if(normalized.includes("ลดเสียง")){
        pendingVolumeActionRef.current="decrease";setVoiceAssistantOpen(true);setVoiceTranscript("");setVoiceAssistantStage("speaking");
        try{recognition.stop();}catch{}
        finishVoiceReply("ต้องการลดเสียงกี่เปอร์เซ็นต์คะ");
        continue;
       }
       const searchText=commandText.replace(/^(ขอเพลงด้วยเสียง)/,"").trim()||heard.trim();
       voiceModeRef.current="wake";setVoiceMode("wake");setQuery(searchText);setVoiceTranscript(searchText);setVoiceAssistantOpen(true);setVoiceAssistantStage("processing");voiceSpeakingRef.current=true;
       try{recognition.stop();}catch{}
       notify("รับคำขอเพลงแล้ว · กำลังค้นหา "+searchText);
       void search(searchText,true);
      }
    }
   };
   recognition.onerror=(event:any)=>{
    setVoiceListening(false);recognitionRef.current=null;
    if(event.error==="not-allowed"||event.error==="service-not-allowed"){voiceAutoEnabledRef.current=false;notify("กรุณาอนุญาตไมโครโฟนให้ CM Music ในเบราว์เซอร์ แล้วรีเฟรชหน้าเว็บ");}
    else if(event.error==="audio-capture"){notify("ไม่พบไมโครโฟน กรุณาตรวจสอบการเชื่อมต่อ");}
    else if(event.error==="network"){notify("ระบบรู้จำเสียงเชื่อมต่อเครือข่ายไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต");}
    else if(event.error!=="no-speech"&&event.error!=="aborted"){notify("ระบบฟังเสียงขัดข้อง: "+event.error);}
   };
   recognition.onend=()=>{
    setVoiceListening(false);recognitionRef.current=null;
    if(voiceAutoEnabledRef.current&&!voiceSpeakingRef.current){
     if(voiceRestartTimerRef.current)window.clearTimeout(voiceRestartTimerRef.current);
     voiceRestartTimerRef.current=window.setTimeout(()=>startAlwaysOnVoice(),700);
    }
   };
   recognitionRef.current=recognition;recognition.start();
  }catch(error){recognitionRef.current=null;setVoiceListening(false);if(voiceAutoEnabledRef.current){notify("เริ่มฟังเสียงไม่สำเร็จ กรุณากดเปิดไมค์อีกครั้ง");voiceRestartTimerRef.current=window.setTimeout(()=>startAlwaysOnVoice(),1500);}}
 }
 useEffect(()=>{
  let alive=true;
  // Request microphone permission on page load. Once the site is authorized,
  // keep wake-word listening active without requiring the user to press the mic button.
  const enableWakeListening=async()=>{
   try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error("เบราว์เซอร์ไม่รองรับไมโครโฟน กรุณาใช้ Chrome หรือ Edge");
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    stream.getTracks().forEach(track=>track.stop());
    if(!alive)return;
    voiceAutoEnabledRef.current=true;
    startAlwaysOnVoice();
   }catch(error){
    if(!alive)return;
    voiceAutoEnabledRef.current=false;
    setVoiceListening(false);
    const message=error instanceof Error&&(/NotAllowedError|Permission denied/i.test(error.name+" "+error.message))
     ?"CM Music ยังไม่ได้รับอนุญาตใช้ไมโครโฟน กรุณาอนุญาตไมโครโฟนใน Chrome แล้วรีเฟรชหน้าเว็บ"
     :(error instanceof Error?error.message:"เริ่มไมโครโฟนอัตโนมัติไม่สำเร็จ");
    notify(message);
   }
  };
  void enableWakeListening();
  return()=>{alive=false;voiceAutoEnabledRef.current=false;if(voiceRestartTimerRef.current)window.clearTimeout(voiceRestartTimerRef.current);try{recognitionRef.current?.stop();}catch{}recognitionRef.current=null;};
 },[]);
 async function search(q=query,voiceResponse=false){
  if(!q.trim())return;
  setLoading(true);setError("");
  try{
   const r=await fetch("/api/youtube?q="+encodeURIComponent(q));
   const d=await r.json();
   if(!r.ok)throw new Error(d.error||"ค้นหาไม่สำเร็จ");
   setSongs(prev=>{const merged=[...(d.items||[]),...prev];const unique=merged.filter((song,index)=>merged.findIndex(x=>x.id===song.id)===index);return unique;});
   if(!d.items?.length){setError("ไม่พบเพลงที่ค้นหา");if(voiceResponse)finishVoiceReply("ขออภัยค่ะ ไม่พบเพลง "+q+" ลองพูดชื่อเพลงอีกครั้งได้นะคะ",true);}
   else{
    // Search success: automatically play the top YouTube result instead of waiting for a manual click.
    const requestedSong=(d.items.find((song:Song)=>Number(song.durationSeconds)>=120)||d.items[0]) as Song;
    if(voiceResponse){
     // Do not play a spoken confirmation over the requested song. Start playback
     // immediately, close the voice panel, and return to wake-word listening.
     playSong(requestedSong);
     notify("พบเพลงแล้ว · กำลังเปิด "+requestedSong.title);
     setVoiceAssistantOpen(false);setVoiceTranscript("");
     voiceModeRef.current="wake";setVoiceMode("wake");
     scheduleVoiceRestart(900);
    }else{
     playSong(requestedSong);
     notify("พบเพลงแล้ว · กำลังเปิด "+requestedSong.title);
    }
   }
  }catch(e){
   const message=e instanceof Error?e.message:"เกิดข้อผิดพลาด";setError(message);
   if(voiceResponse)finishVoiceReply("ขออภัยค่ะ ระบบค้นหาเพลงขัดข้อง กรุณาลองใหม่อีกครั้งนะคะ",true);
  }finally{setLoading(false);}
 }
 async function loadAds(){try{const r=await fetch("/api/ads",{cache:"no-store"});const d=await r.json();const items=(d.items||[]) as Ad[];setAds(items);setAdOrder(shuffleIds(items.map(ad=>ad.id)));setAdIndex(0);if(d.error)notify(d.error);}catch{notify("โหลดรายการโฆษณาไม่สำเร็จ")}}
 useEffect(()=>{try{let id=localStorage.getItem("cm-music-station-id");if(!id){id=typeof crypto!=="undefined"&&"randomUUID" in crypto?crypto.randomUUID():("station-"+Math.random().toString(36).slice(2)+Date.now().toString(36));localStorage.setItem("cm-music-station-id",id);}setStationId(id);}catch{setStationId("station-"+Math.random().toString(36).slice(2)+Date.now().toString(36));}},[]);
 useEffect(()=>{if(!stationId)return;let alive=true;let timer:number|undefined;const loadRemote=async()=>{try{const r=await fetch("/api/remote?action=bootstrap",{cache:"no-store"});const d=await r.json();if(!alive)return;if(!r.ok||!d.ok||!d.remoteKey){setRemoteStatus(d.error||"ยังไม่ได้ตั้งค่าฐานข้อมูล กรุณารัน initdatabase()");return;}const url=window.location.origin+"/remote?mode=remote&key="+encodeURIComponent(d.remoteKey)+"&stationId="+encodeURIComponent(stationId);setRemoteKey(d.remoteKey);setRemoteUrl(url);setPlayMode(d.state?.mode==="separate"?"separate":"sync");setRemoteStatus("REMOTE READY");}catch{if(alive)setRemoteStatus("เชื่อมต่อ Google Apps Script ไม่สำเร็จ · กำลังลองใหม่");}};loadRemote();timer=window.setInterval(()=>{if(alive&&!remoteKey)loadRemote();},5000);return()=>{alive=false;if(timer)window.clearInterval(timer);};},[remoteKey,stationId]);
 useEffect(()=>{if(!remoteKey||!stationId)return;let last="";let previousQueue:Song[]=[];let previousCurrentId="";let previousAnnouncementId="";let initialized=false;const sync=async()=>{try{const r=await fetch("/api/remote?action=state&key="+encodeURIComponent(remoteKey)+"&stationId="+encodeURIComponent(stationId),{cache:"no-store"});const d=await r.json();if(!d.ok||!d.state)return;const state=d.state;if(state.mode)setPlayMode(state.mode==="separate"?"separate":"sync");if(typeof state.playbackStatus==="string")setSharedPlaybackStatus(state.playbackStatus);if(typeof state.heartbeatAt==="number")setSharedHeartbeatAt(state.heartbeatAt);setSharedPlaybackTime({currentTime:Number(state.currentTime)||0,duration:Number(state.duration)||0});const stamp=JSON.stringify(state);if(stamp!==last){last=stamp;setRemoteStateVersion(v=>v+1);const nextCurrent=(state.current||null) as Song|null;const nextQueue=(state.queue||[]) as Song[];if(typeof state.volume==="number"){const syncedVolume=Math.max(0,Math.min(100,Math.round(state.volume)));setVolume(prev=>prev===syncedVolume?prev:syncedVolume);}setRemoteMuted(Boolean(state.muted));setRemoteQueue(nextQueue);if(nextCurrent?.id){const pending=pendingPlaybackRef.current;if(pending&&Date.now()<pending.until&&nextCurrent.id!==pending.id){/* Ignore an older database snapshot while a newly requested song is being committed. */}else{if(pending?.id===nextCurrent.id)pendingPlaybackRef.current=null;setCurrent((prev:Song|null)=>prev?.id===nextCurrent.id?prev:nextCurrent);}}let remoteAnnouncementHandled=false;if(!initialized){previousAnnouncementId=state.announcement?.id||"";}else if(state.announcement?.id&&state.announcement.id!==previousAnnouncementId){previousAnnouncementId=state.announcement.id;remoteAnnouncementHandled=true;notify(state.announcement.text||"ได้รับคำสั่งจากรีโมตแล้ว");if(state.announcement.text&&isLeader)speakRemoteAnnouncement(state.announcement.text);}if(initialized){const added=nextQueue.filter((song:Song)=>!previousQueue.some(prev=>prev.id===song.id));if(added.length&&!remoteAnnouncementHandled&&isLeader){const newest=added[added.length-1];const queueNumber=nextQueue.findIndex((song:Song)=>song.id===newest.id)+1;const queueLabel=queueNumber>0?`คิวที่ ${queueNumber}`:"เข้าคิวแล้ว";notify(`รับคิวเพลงเรียบร้อยแล้ว · ${queueLabel} : ${newest.title}`);speakRemoteAnnouncement(`รับคิวเพลงเรียบร้อยแล้ว ${queueLabel} เพลง ${newest.title} ค่ะ`);}else if(!remoteAnnouncementHandled&&isLeader&&nextCurrent?.id&&nextCurrent.id!==previousCurrentId){/* Do not interrupt a newly requested song with a spoken announcement. */}}previousQueue=nextQueue;previousCurrentId=nextCurrent?.id||"";initialized=true;}}catch{}};sync();const t=window.setInterval(sync,2000);return()=>window.clearInterval(t);},[remoteKey,stationId,isLeader]);
 useEffect(()=>{loadAds();},[]);
 useEffect(()=>{try{const saved=localStorage.getItem("cm-music-festival");const allowed=["original","christmas","chinese","valentine","songkran","loykrathong","halloween","newyear","mother","father"];if(saved&&allowed.includes(saved))setFestival(saved);}catch{}finally{setFestivalReady(true)}},[]);
 useEffect(()=>{if(!festivalReady)return;try{localStorage.setItem("cm-music-festival",festival);}catch{}},[festival,festivalReady]);
 useEffect(()=>{if(!remoteKey)return;let alive=true;let migrated=false;const syncFavorites=async()=>{try{const r=await fetch("/api/remote?action=favorites&key="+encodeURIComponent(remoteKey),{cache:"no-store"});const d=await r.json();if(!alive||!d.ok||!Array.isArray(d.favorites))return;if(d.favorites.length){setFavorites(d.favorites);setFavoritesReady(true);migrated=true;return;}if(!migrated&&!favoritesReady){let legacy:Song[]=[];try{const saved=localStorage.getItem("playmusic-favorites");if(saved)legacy=JSON.parse(saved);}catch{}if(legacy.length){const w=await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"favoritesUpdate",key:remoteKey,favorites:legacy})});const result=await w.json();if(w.ok&&result.ok&&alive){setFavorites(legacy);setFavoritesReady(true);migrated=true;return;}}migrated=true;}setFavorites([]);setFavoritesReady(true);}catch{}};syncFavorites();const timer=window.setInterval(syncFavorites,5000);return()=>{alive=false;window.clearInterval(timer)};},[remoteKey,favoritesReady]);
 useEffect(()=>{if(!remoteKey||!stationId)return;let alive=true;const claim=async()=>{try{const r=await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"claimLeader",key:remoteKey,stationId})});const d=await r.json();if(alive)setIsLeader(Boolean(d.ok&&d.isLeader));}catch{if(alive)setIsLeader(false);}};void claim();const claimTimer=window.setInterval(claim,5000);return()=>{alive=false;window.clearInterval(claimTimer);};},[remoteKey,stationId]);
 useEffect(()=>{
  if(!remoteKey||!stationId||!isLeader||playMode!=="sync")return;
  let alive=true,started=false,checking=false;
  const attempt=async()=>{
   if(!alive||started||checking)return;
   checking=true;
   try{
    const response=await fetch("/api/remote?action=state&key="+encodeURIComponent(remoteKey)+"&stationId="+encodeURIComponent(stationId),{cache:"no-store"});
    const data=await response.json();
    if(!alive||!response.ok||!data.ok||!data.state)return;
    const state=data.state;
    if(state.mode==="separate"||state.current?.id||(state.queue||[]).length){started=true;return;}
    const pool=favorites.filter((song:Song)=>song?.id);
    if(!pool.length){notify("รอรายการเพลงโปรด · เพิ่มเพลงโปรดอย่างน้อย 1 เพลงเพื่อเริ่มเล่นอัตโนมัติ");return;}
    const unseen=pool.filter((song:Song)=>!favoriteShuffleHistoryRef.current.includes(song.id));const bag=unseen.length?unseen:pool;const song=bag[Math.floor(Math.random()*bag.length)];favoriteShuffleHistoryRef.current=[...favoriteShuffleHistoryRef.current,song.id].slice(-Math.max(1,pool.length-1));
    const update=await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key:remoteKey,stationId,state:{current:song,queue:state.queue||[],volume:typeof state.volume==="number"?state.volume:volume,muted:typeof state.muted==="boolean"?state.muted:remoteMuted}})});
    const result=await update.json();
    if(!alive||!update.ok||!result.ok)throw new Error(result.error||"เริ่มเพลงอัตโนมัติไม่สำเร็จ");
    started=true;
    setCurrent(result.state?.current||song);
    setRemoteQueue(result.state?.queue||[]);
    notify("เปิด CM Music แล้ว · สุ่มเพลงโปรดมาเล่นอัตโนมัติ");
   }catch(error){if(alive)notify(error instanceof Error?error.message:"เริ่มเพลงอัตโนมัติไม่สำเร็จ");}
   finally{checking=false;}
  };
  void attempt();
  const timer=window.setInterval(()=>void attempt(),5000);
  return()=>{alive=false;window.clearInterval(timer);};
 },[remoteKey,stationId,isLeader,playMode,favoritesReady,favorites,volume,remoteMuted]);
 useEffect(()=>{if(!remoteKey||!stationId||!isLeader)return;let alive=true;const publish=async()=>{const state=playerState.current;const status=!current?"ไม่ได้ใช้งาน":state===1?"ใช้งานอยู่":state===2?"หยุดเพลง":state===0?"ปิดเพลง":"ไม่ได้ใช้งาน";try{await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key:remoteKey,stationId,state:{playbackStatus:status,currentTime:playbackTelemetryRef.current.currentTime,duration:playbackTelemetryRef.current.duration,heartbeatAt:Date.now()}})});}catch{}};void publish();const timer=window.setInterval(()=>{if(alive)void publish();},5000);return()=>{alive=false;window.clearInterval(timer);};},[remoteKey,current?.id,isLeader,stationId]);
 useEffect(()=>{if(tab!=="ads"||adOrder.length<2||!slideshowPlaying)return;const t=window.setInterval(()=>setAdIndex(i=>{if(i>=adOrder.length-1){setAdOrder(order=>shuffleIds(order,order[i]));return 0;}return i+1;}),7000);return()=>window.clearInterval(t)},[tab,adOrder.length,slideshowPlaying]);
 useEffect(()=>{if(autoAdFullscreen&&adOrder.length>1&&slideshowPlaying){const timer=window.setInterval(()=>setAdIndex(i=>(i+1)%adOrder.length),7000);return()=>window.clearInterval(timer);}},[autoAdFullscreen,adOrder.length,slideshowPlaying]);
 // If YouTube starts before Google Drive ads finish loading, the first PLAYING event
 // arrives while adOrder is still empty. Re-check once the slideshow items are ready.
 // This keeps the startup screen closed until music is actually playing.
 useEffect(()=>{if(adOrder.length>0&&playerState.current===1)setAutoAdFullscreen(true);},[adOrder.length]);
 useEffect(()=>{const sync=()=>setFullscreen(Boolean(document.fullscreenElement));document.addEventListener("fullscreenchange",sync);return()=>document.removeEventListener("fullscreenchange",sync)},[]);
 const advancingQueueRef=useRef(false),lastEndedSongRef=useRef("");
 useEffect(()=>{lastEndedSongRef.current="";},[current?.id]);
 useEffect(()=>{
  let alive=true;
  const playerMessageId="cm-music-player";
  const register=()=>{
   const target=player.current?.contentWindow;
   if(!target)return;
   // Complete the YouTube iframe API handshake before subscribing to player events.
   target.postMessage(JSON.stringify({event:"listening",id:playerMessageId,channel:"widget"}),"*");
   target.postMessage(JSON.stringify({event:"command",func:"addEventListener",args:["onStateChange"],id:playerMessageId,channel:"widget"}),"*");
   target.postMessage(JSON.stringify({event:"command",func:"getPlayerState",args:[],id:playerMessageId,channel:"widget"}),"*");
  };
  const onMessage=(event:MessageEvent)=>{
   let host="";try{host=new URL(event.origin).hostname;}catch{return;}
   if(!/(^|\.)youtube(-nocookie)?\.com$/i.test(host))return;
   // Ignore stale events from an old iframe after switching tracks.
   // A late ENDED event must not consume the active song queue.
   if(event.source!==player.current?.contentWindow)return;
   let data:any;try{data=typeof event.data==="string"?JSON.parse(event.data):event.data;}catch{return;}
   let reachedEndByTime=false;
   if(data?.event==="infoDelivery"&&data.info){
    const info=data.info;
    if(typeof info.currentTime==="number"&&Number.isFinite(info.currentTime)){
     const reportedTime=Math.max(0,info.currentTime);
     const knownDuration=typeof info.duration==="number"&&info.duration>0?info.duration:playbackTelemetryRef.current.duration;
     if(knownDuration>30&&reportedTime>=knownDuration-1.25)reachedEndByTime=true;
     setPlaybackTime(v=>({...v,currentTime:reportedTime,...(typeof info.duration==="number"&&info.duration>0?{duration:info.duration}:{})}));
    }
    if(typeof info.duration==="number"&&Number.isFinite(info.duration)&&info.duration>0)setPlaybackTime(v=>({...v,duration:info.duration}));
   }
   let state=data?.event==="onStateChange"&&typeof data.info==="number"?data.info:data?.event==="infoDelivery"&&typeof data.info?.playerState==="number"?data.info.playerState:null;
   // YouTube occasionally omits the ENDED event in an embedded player.
   // Treat the final playback second as an end signal as a backup.
   if(state!==0&&reachedEndByTime&&(playerState.current===1||playerState.current===2))state=0;
   if(state===null)return;
   playerState.current=state;
   if(state===1){lastEndedSongRef.current="";if(ads.length)setAutoAdFullscreen(true);}
   if(state!==0||!isLeader||!current?.id||lastEndedSongRef.current===current.id||advancingQueueRef.current)return;
   const endedSongId=current.id;
   lastEndedSongRef.current=endedSongId;
   advancingQueueRef.current=true;
   void (async()=>{
    try{
     // Always read the authoritative queue from the remote database before advancing.
     const stateResponse=await fetch("/api/remote?action=state&key="+encodeURIComponent(remoteKey)+"&stationId="+encodeURIComponent(stationId),{cache:"no-store"});
     const stateResult=await stateResponse.json();
     if(!stateResponse.ok||!stateResult.ok||!stateResult.state)throw new Error(stateResult.error||"อ่านคิวเพลงจากรีโมตไม่สำเร็จ");
     if(!alive)return;
     const latest=stateResult.state;
     const latestCurrent=(latest.current||null) as Song|null;
     const latestQueue=(latest.queue||[]) as Song[];
     // A remote user may have changed the current song while the previous one was ending.
     if(latestCurrent?.id&&latestCurrent.id!==endedSongId){
      setCurrent(latestCurrent);setRemoteQueue(latestQueue);return;
     }
     let nextSong:Song;
     let remainingQueue:Song[];
     if(latestQueue.length){
      [nextSong,...remainingQueue]=latestQueue;
     }else{
      // Remote queue must advance even while favorites are still loading on a fresh boot.
      // Wait for favorites only when the queue is empty and shuffle fallback is needed.
      if(!favoritesReady){lastEndedSongRef.current="";return;}
      const pool=favorites.filter((song:Song)=>song.id);
      if(!pool.length){setRemoteQueue([]);notify("คิวหมดแล้ว · ยังไม่มีเพลงโปรดให้เล่นต่อ");speakRemoteAnnouncement("เพลงจบแล้วค่ะ คิวเพลงหมดแล้ว และยังไม่มีเพลงโปรดให้เปิดต่อค่ะ");return;}
      const candidates=pool.length>1?pool.filter((song:Song)=>song.id!==endedSongId):pool;
      nextSong=candidates[Math.floor(Math.random()*candidates.length)];
      remainingQueue=[];
     }
     const response=await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key:remoteKey,stationId,state:{current:nextSong,queue:remainingQueue,volume:typeof latest.volume==="number"?latest.volume:volume,muted:typeof latest.muted==="boolean"?latest.muted:remoteMuted}})});
     const result=await response.json();
     if(!response.ok||!result.ok)throw new Error(result.error||"ส่งเพลงถัดไปไม่สำเร็จ");
     if(!alive)return;
     // Force a fresh YouTube iframe even when the next queued entry has the same video ID.
     setPlayerInstance(v=>v+1);
     setCurrent(result.state?.current||nextSong);
     setRemoteQueue(result.state?.queue||remainingQueue);
     notify(latestQueue.length?"รับเพลงถัดไปจากคิวรีโมต · "+nextSong.title:"คิวหมดแล้ว · สุ่มเพลงโปรดมาเล่นต่อ · "+nextSong.title);speakRemoteAnnouncement(latestQueue.length?"เพลงก่อนหน้าจบแล้วค่ะ กำลังเปิดเพลงถัดไป "+nextSong.title+" ค่ะ":"คิวเพลงหมดแล้วค่ะ กำลังสุ่มเปิดเพลงโปรด "+nextSong.title+" ค่ะ");
    }catch(error){
     lastEndedSongRef.current="";
     notify(error instanceof Error?error.message:"ไม่สามารถเล่นเพลงถัดไปจากรีโมตได้");
    }finally{advancingQueueRef.current=false;}
   })();
  };
  window.addEventListener("message",onMessage);
  register();const retry1=window.setTimeout(register,350),retry2=window.setTimeout(register,1000),retry3=window.setTimeout(register,2200);
  // Backup detection: poll YouTube player state in case onStateChange is missed.
  const poll=window.setInterval(()=>{const target=player.current?.contentWindow;if(target){target.postMessage(JSON.stringify({event:"listening",id:playerMessageId,channel:"widget"}),"*");for(const func of ["getPlayerState","getCurrentTime","getDuration"])target.postMessage(JSON.stringify({event:"command",func,args:[],id:playerMessageId,channel:"widget"}),"*");}},1000);
  return()=>{alive=false;window.removeEventListener("message",onMessage);window.clearTimeout(retry1);window.clearTimeout(retry2);window.clearTimeout(retry3);window.clearInterval(poll);};
 },[current,remoteQueue,remoteKey,stationId,volume,remoteMuted,favorites,isLeader]);
 useEffect(()=>{const applyVolume=()=>{const target=player.current?.contentWindow;if(!target)return;const send=(func:string,args:any[]=[])=>target.postMessage(JSON.stringify({event:"command",func,args}),"*");send("mute");send("setVolume",[volume]);window.setTimeout(()=>send(remoteMuted?"mute":"unMute"),900);};applyVolume();const retry1=window.setTimeout(applyVolume,500);const retry2=window.setTimeout(applyVolume,1500);return()=>{window.clearTimeout(retry1);window.clearTimeout(retry2);};},[volume,remoteMuted,current]);
 function addChar(c:string){setQuery(q=>q+c)}
 function playSong(song:Song){pendingPlaybackRef.current={id:song.id,until:Date.now()+30000};setPlayerInstance(v=>v+1);setCurrent(song);setSongs(prev=>[song,...prev.filter(x=>x.id!==song.id)]);if(remoteKey&&stationId){void fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key:remoteKey,stationId,state:{current:song}})}).then(async response=>{const result=await response.json().catch(()=>null);if(!response.ok||!result?.ok)throw new Error(result?.error||"บันทึกเพลงที่ขอไปยังระบบรีโมตไม่สำเร็จ");if(result.state?.current?.id===song.id)pendingPlaybackRef.current=null;}).catch(error=>{notify(error instanceof Error?error.message:"ซิงก์เพลงที่ขอไม่สำเร็จ");});}}
 async function toggleFavorite(song:Song){const exists=favorites.some(x=>x.id===song.id);const next=exists?favorites.filter(x=>x.id!==song.id):[song,...favorites];setFavorites(next);notify(exists?"นำเพลงออกจากรายการโปรดแล้ว":"บันทึกเพลงในรายการโปรดแล้ว");if(remoteKey){try{const r=await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"favoritesUpdate",key:remoteKey,favorites:next})});const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||"ซิงก์เพลงโปรดไม่สำเร็จ");}catch(e){notify(e instanceof Error?e.message:"ซิงก์เพลงโปรดไม่สำเร็จ");}}}
 async function deleteAd(ad:Ad){setDeleting(true);try{const r=await fetch("/api/ads",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"delete",id:ad.id})});const d=await r.json();if(!r.ok||d.ok===false)throw new Error(d.error||"ลบภาพไม่สำเร็จ");setAds(list=>list.filter(x=>x.id!==ad.id));setAdOrder(order=>order.filter(id=>id!==ad.id));setAdIndex(i=>Math.max(0,Math.min(i,adOrder.length-2)));setDeleteTarget(null);notify("ลบภาพออกจาก Google Drive แล้ว")}catch(e){notify(e instanceof Error?e.message:"ลบภาพไม่สำเร็จ")}finally{setDeleting(false)}}
 async function imagePayload(file:File){const bitmap=await createImageBitmap(file);const scale=Math.min(1,2560/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement("canvas");canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);const ctx=canvas.getContext("2d");if(!ctx)throw new Error("ไม่สามารถประมวลผลรูปภาพได้");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();let quality=.84;let blob:Blob|null=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));while(blob&&blob.size>2.8*1024*1024&&quality>.48){quality-=.08;blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality))}if(!blob)throw new Error("แปลงรูปภาพไม่สำเร็จ");if(blob.size>3.0*1024*1024)throw new Error("รูปมีขนาดใหญ่เกินไป แม้ลดขนาดแล้ว");const base64=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(blob)});return {base64,name:file.name.replace(/\\.[^.]+$/,"")+".jpg",mimeType:"image/jpeg"}}
 async function upload(e:React.ChangeEvent<HTMLInputElement>){const files=Array.from(e.target.files||[]);if(!files.length)return;setUploading(true);try{for(const file of files){if(!file.type.startsWith("image/"))throw new Error("รองรับเฉพาะไฟล์รูปภาพ");const payload=await imagePayload(file);const r=await fetch("/api/ads",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"upload",...payload})});const d=await r.json().catch(()=>({}));if(!r.ok||d.ok===false)throw new Error(d.error||"อัปโหลดไม่สำเร็จ ("+r.status+")");if(d.warning)notify(d.warning)}notify("อัปโหลดไฟล์เรียบร้อย");await loadAds()}catch(e){notify(e instanceof Error?e.message:"อัปโหลดไม่สำเร็จ")}finally{setUploading(false);e.target.value=""}}
 async function activateAssistantChatVoice(){
  // The mic button only enables wake-word listening; it must never bypass the wake phrase.
  assistantChatRef.current=false;assistantHistoryRef.current=[];
  voiceAutoEnabledRef.current=true;
  voiceModeRef.current="wake";setVoiceMode("wake");
  setAssistantTestOpen(true);setAssistantTestError("");
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error("เบราว์เซอร์ไม่รองรับไมโครโฟน กรุณาใช้ Chrome หรือ Edge");
   try{recognitionRef.current?.stop();}catch{}
   recognitionRef.current=null;
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   stream.getTracks().forEach(track=>track.stop());
   voiceSpeakingRef.current=false;
   startAlwaysOnVoice();
   notify("ไมโครโฟนพร้อมแล้วค่ะ เรียก “ดีเจซีเอ็ม ช่วยด้วย” ก่อนสั่งงานนะคะ");
  }catch(error){
   assistantChatRef.current=false;
   voiceAutoEnabledRef.current=false;
   setAssistantTestError(error instanceof Error?error.message:"เปิดไมโครโฟนไม่สำเร็จ กรุณาตรวจสอบสิทธิ์ไมโครโฟน");
  }
 }
 async function sendAssistantTest(e?:React.FormEvent<HTMLFormElement>){
  e?.preventDefault();
  const message=assistantTestInput.trim();
  if(!message||assistantTestBusy)return;
  if(!assistantChatRef.current){
   setAssistantTestError("กรุณาเรียก “ดีเจซีเอ็ม ช่วยด้วย” ก่อนส่งข้อความค่ะ");
   notify("กรุณาเรียก “ดีเจซีเอ็ม ช่วยด้วย” ก่อนนะคะ");
   return;
  }
  setAssistantTestBusy(true);setAssistantTestError("");setAssistantTestReply("");
  try{
   const history: Array<{role:"user"|"model";parts:Array<{text:string}>}>=assistantHistoryRef.current.slice(-12);
   const response=await fetch("/api/assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message,history}),cache:"no-store",signal:AbortSignal.timeout(30000)});
   const data=await response.json().catch(()=>({}));
   if(!response.ok||!data.success||typeof data.reply!=="string")throw new Error((data.error||"Gemini ไม่สามารถตอบกลับได้")+(data.requestId?" · รหัส "+data.requestId:"")+" · HTTP "+response.status);
   const answer=String(data.reply).trim();
   assistantHistoryRef.current=[...history,{role:"user" as const,parts:[{text:message}]},{role:"model" as const,parts:[{text:answer}]}].slice(-12);
   setAssistantTestReply(answer);setAssistantTestInput("");setAssistantVoiceHeard(message);
   // Stop recognition while the main station speaks, then resume it for the next turn.
   if(assistantChatRef.current){try{recognitionRef.current?.stop();}catch{}}
   finishVoiceReply(answer);
  }catch(error){const message=error instanceof Error?error.message:"เชื่อมต่อ Gemini ไม่สำเร็จ";setAssistantTestError(message);if(assistantChatRef.current)finishVoiceReply(message);}
  finally{setAssistantTestBusy(false);}
 }
 const activeAd=ads.find(ad=>ad.id===adOrder[adIndex]);
 const moveAd=(direction:number)=>{if(!adOrder.length)return;setAdIndex(i=>(i+direction+adOrder.length)%adOrder.length)};
 const adSrc=(ad?:Ad)=>ad?("https://lh5.googleusercontent.com/d/"+ad.id):"";
 return <main className="min-h-screen bg-[#080b14] text-slate-100">
  <div className="pointer-events-none fixed inset-0 overflow-hidden"><div className="absolute -top-48 left-1/4 h-[480px] w-[480px] rounded-full bg-indigo-600/15 blur-[130px]"/><div className="absolute right-0 top-1/3 h-[420px] w-[420px] rounded-full bg-fuchsia-600/10 blur-[130px]"/></div>
  <div className="relative mx-auto min-h-[1636px] w-full max-w-[961px] px-5 py-7 md:px-9">
   <header className="mb-8 grid grid-cols-1 items-center gap-5 min-[900px]:grid-cols-[1fr_410px]"><div className="flex min-w-0 flex-col gap-5"><div className="flex items-center gap-3"><div className="flex h-14 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white px-3 shadow-lg"><img src="https://mms.img.susercontent.com/th-11134216-81ztg-mpbqsq6itsle0c" alt="Company logo" className="h-11 max-w-[112px] object-contain" /></div><div><div className="text-xl font-black tracking-[.18em]">PLAY<span className="gradient-text">MUSIC</span></div><div className="text-[10px] tracking-[.18em] text-slate-500">CHIANGMAI FROZEN FOODS • MEDIA STATION</div><a href="https://www.facebook.com/ChiangmaiFrozenFoods/" target="_blank" rel="noreferrer" className="text-[10px] text-emerald-300 hover:underline">บริษัท เชียงใหม่โฟรเซ่นฟูดส์ จำกัด (มหาชน)</a></div></div><section className="mb-0"><p className="mb-2 text-xs font-semibold tracking-[.28em] text-indigo-300">YOUR ENTERTAINMENT HUB</p><h1 className="text-3xl font-black md:text-5xl"><span className="gradient-text">CM Music</span></h1><p className="mt-2 max-w-[440px] text-sm leading-6 text-slate-400">ค้นหาเพลงจาก YouTube พร้อมจัดแสดงสื่อประชาสัมพันธ์แบบอัตโนมัติ</p></section></div><div className="flex flex-col items-end gap-2"><div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-4 py-2 text-xs text-emerald-300"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400"/> STATION ONLINE</div><div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 rounded-2xl border border-white/10 bg-white/[.04] px-4 py-2 text-right"><div><div className="font-mono text-lg font-bold tracking-wider text-white tabular-nums">{clockTime}</div><div className="text-[10px] text-slate-400">{clockDate}</div></div><span className="h-8 w-px bg-white/10"/><div className="text-xs text-slate-300"><div className="font-semibold">{weather?weather.temperature+"°C":"สภาพอากาศ —"}</div><div className="text-[10px] text-slate-500">{weather?weatherDescription(weather.code):"โรงงาน 1 · สันทราย เชียงใหม่"}</div></div><button type="button" onClick={()=>{if(!soundEnabled){setSoundEnabled(true);void speakAnnouncement("เปิดระบบเสียงประกาศเรียบร้อยค่ะ",true);}else{setSoundEnabled(false);if(announcementAudio.current){announcementAudio.current.pause();announcementAudio.current=null;}if(resumeMusicAfterAnnouncement.current){player.current?.contentWindow?.postMessage(JSON.stringify({event:"command",func:"playVideo",args:[]}),"*");resumeMusicAfterAnnouncement.current=false;}}}} title={soundEnabled?"ปิดเสียงประกาศ":"เปิดเสียงประกาศ"} className="rounded-lg border border-white/10 px-2.5 py-2 text-xs text-slate-300 hover:bg-white/10">{soundEnabled?"🔊":"🔇"}</button><button type="button" onClick={activateVoiceAssistant} title="เปิดไมโครโฟนและปลดล็อกเสียงตอบกลับ" className="rounded-lg border border-emerald-300/20 px-2.5 py-2 text-[10px] text-emerald-200 hover:bg-emerald-500/10">เปิดไมค์ + เสียง</button><button type="button" onClick={testSpeech} title="ทดสอบเสียงประกาศ" className="rounded-lg border border-indigo-300/20 px-2.5 py-2 text-[10px] text-indigo-200 hover:bg-indigo-500/10">ทดสอบเสียง</button></div><div className="flex w-full max-w-[410px] items-center gap-4 rounded-2xl border border-indigo-300/30 bg-gradient-to-br from-indigo-500/20 via-[#111a35] to-fuchsia-500/10 p-3 shadow-xl shadow-indigo-950/30"><div className="grid h-[164px] w-[164px] shrink-0 place-items-center rounded-xl bg-white p-1.5 shadow-lg shadow-black/30">{remoteUrl?<img alt="QR รีโมตควบคุมเพลง" className="h-[152px] w-[152px]" src={"https://api.qrserver.com/v1/create-qr-code/?size=420x420&margin=8&data="+encodeURIComponent(remoteUrl)}/>:<div className="flex h-[152px] w-[152px] flex-col items-center justify-center text-center text-xs font-semibold leading-5 text-slate-500"><span className="text-4xl">▦</span>รอฐานข้อมูล</div>}</div><div className="min-w-0 flex-1 text-left"><div className="text-xl font-black tracking-wide text-white drop-shadow">SCAN TO CONTROL</div><div className="mt-2 flex items-center gap-2"><label className="text-[11px] text-slate-300">รูปแบบการเล่น</label><select aria-label="รูปแบบการเล่นเพลง" value={playMode} onChange={async e=>{const next=e.target.value==="separate"?"separate":"sync";setPlayMode(next);try{const r=await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"modeUpdate",key:remoteKey,mode:next})});const d=await r.json();if(!r.ok||!d.ok)throw new Error(d.error||"บันทึกโหมดไม่สำเร็จ");if(next==="separate"){await fetch("/api/remote",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"remoteUpdate",key:remoteKey,stationId,state:{current,queue:remoteQueue,volume,muted:remoteMuted}})});}notify(next==="sync"?"เปลี่ยนเป็นเล่นพร้อมกันทุกเครื่องแล้ว":"เปลี่ยนเป็นเล่นแยกอิสระแล้ว");}catch(err){notify(err instanceof Error?err.message:"บันทึกโหมดไม่สำเร็จ");}}} className="rounded-lg border border-white/10 bg-[#11182b] px-2 py-1.5 text-[11px] font-bold text-white"><option value="sync">เล่นพร้อมกันทุกเครื่อง</option><option value="separate">เล่นแยกอิสระ</option></select></div><div className="mt-1 text-[10px] text-slate-400">{playMode==="sync"?"ทุกเครื่องใช้เพลงและคิวร่วมกัน":"QR นี้ผูกกับเครื่องนี้ · รีโมตควบคุมเฉพาะเครื่อง"}</div><div className="mt-2 text-sm font-semibold leading-6 text-indigo-100">สแกน QR CODE เพื่อเปลี่ยนเพลงและจัดการคิวเพลงผ่านมือถือได้ทันที</div><div className={"mt-2 rounded-lg border px-2.5 py-1.5 text-xs font-bold leading-5 "+(remoteUrl?"border-emerald-300/20 bg-emerald-400/10 text-emerald-300":"border-amber-300/20 bg-amber-400/10 text-amber-200")}>{remoteUrl?remoteStatus:"กรุณารัน initdatabase() ก่อนใช้งาน"}</div></div></div></div></header>
   <nav className="glass mb-6 flex w-fit gap-2 rounded-2xl p-2"><button onClick={()=>setTab("music")} className={`rounded-xl px-5 py-3 text-sm font-bold transition ${tab==="music"?"bg-indigo-500 text-white shadow-lg shadow-indigo-500/20":"text-slate-400 hover:text-white"}`}>♫　เครื่องเล่นเพลง</button><button onClick={()=>setTab("ads")} className={`rounded-xl px-5 py-3 text-sm font-bold transition ${tab==="ads"?"bg-fuchsia-500 text-white shadow-lg shadow-fuchsia-500/20":"text-slate-400 hover:text-white"}`}>▣　สไลด์ภาพประชาสัมพันธ์</button></nav>
   <div className={tab==="music"?"grid gap-6 min-[900px]:grid-cols-[1.1fr_.9fr]":"hidden"}>
    <section className="glass soft-shadow rounded-3xl p-5 md:p-7"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-bold">ค้นหาเพลงจาก YouTube</h2><p className="mt-1 text-xs text-slate-500">พิมพ์ชื่อเพลงหรือกดแป้นคีย์บอร์ดด้านล่าง</p></div><span className="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-bold text-red-300">▶ YouTube</span></div>
     <form onSubmit={e=>{e.preventDefault();search()}} className="flex gap-2"><input value={query} onFocus={()=>setKeyboardVisible(true)} onChange={e=>setQuery(e.target.value)} placeholder="ค้นหาชื่อเพลง / ศิลปิน (ไทย / English)..." className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0b1020] px-4 py-3 text-sm outline-none focus:border-indigo-400"/><span className={"shrink-0 rounded-xl border px-3 py-3 text-xs font-semibold "+(voiceListening?"border-emerald-300/30 bg-emerald-500/10 text-emerald-200":"border-white/10 bg-white/5 text-slate-400")}>{voiceListening?(voiceMode==="wake"?"● รอคำว่า ดีเจซีเอ็ม ช่วยด้วย / ขอเพลงด้วยเสียง":"● รอฟังชื่อเพลง") :"กดเปิดไมค์เพื่อเริ่มใช้งาน"}</span><button type="button" onClick={activateVoiceAssistant} className={"shrink-0 rounded-xl border px-4 py-3 text-sm font-bold transition "+(voiceListening?"border-emerald-300/40 bg-emerald-500/15 text-emerald-200":"border-cyan-300/30 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25")} aria-label="เปิดไมโครโฟนและผู้ช่วยเสียง" title="กดเพื่ออนุญาตไมโฟนและเริ่มฟังคำปลุก">🎙️ {voiceListening?"กำลังฟัง":"เปิดไมค์"}</button><button disabled={loading} className="rounded-xl bg-indigo-500 px-5 text-sm font-bold hover:bg-indigo-400 disabled:opacity-50">{loading?"...":"ค้นหา"}</button></form>
     <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-slate-500">{voiceListening?"● กำลังฟังเสียงจากไมโครโฟน...":"แตะช่องค้นหาเพื่อเปิดคีย์บอร์ด หรือกด 🎙️ เพื่อพูดค้นหา"}</span><button type="button" onClick={()=>setKeyboardVisible(true)} className="rounded-lg border border-indigo-400/30 px-3 py-1.5 text-[11px] font-bold text-indigo-200">⌨ เปิดคีย์บอร์ด</button></div>
     <div className="mt-5 rounded-2xl border border-amber-300/15 bg-amber-300/5 p-4"><div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-amber-200">★ เพลงโปรดของฉัน</h3><span className="text-xs text-slate-500">{favorites.length} เพลง</span></div>{favorites.length?<div className="space-y-2">{favorites.map(song=><div key={song.id} className="flex items-center gap-3 rounded-xl bg-black/20 p-2"><button onClick={()=>playSong(song)} className="flex min-w-0 flex-1 items-center gap-3 text-left"><img src={song.thumbnail} alt="" className="h-11 w-20 rounded-lg object-cover"/><span className="min-w-0"><span className="block truncate text-xs font-semibold">{song.title}</span><span className="block truncate text-[11px] text-slate-500">{song.channel}</span></span></button><button onClick={()=>toggleFavorite(song)} className="px-2 text-amber-300" title="นำออกจากรายการโปรด">★</button></div>)}</div>:<p className="text-xs text-slate-500">กด ☆ ที่ผลการค้นหาเพื่อบันทึกเพลงไว้เปิดครั้งต่อไป</p>}</div><div className="mt-5 flex items-center justify-between"><h3 className="text-sm font-bold">ผลการค้นหาและเพลงที่เคยบันทึก</h3><span className="text-xs text-slate-500">{songs.length} รายการ</span></div>
     <div className="scrollbar mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">{songs.map(song=><button key={song.id} onClick={()=>playSong(song)} className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left transition hover:bg-white/5 ${current?.id===song.id?"border-indigo-400/60 bg-indigo-500/10":"border-white/5 bg-black/10"}`}><img src={song.thumbnail} alt="" className="h-14 w-24 rounded-lg object-cover"/><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{song.title}</span><span className="mt-1 block truncate text-xs text-slate-500">{song.channel}</span></span><span onClick={e=>{e.stopPropagation();toggleFavorite(song)}} className="px-2 text-lg text-amber-300" title="รายการโปรด">{favorites.some(x=>x.id===song.id)?"★":"☆"}</span><span className="text-lg text-indigo-300">▶</span></button>)}{error&&<p className="rounded-xl bg-amber-400/10 p-4 text-sm text-amber-200">{error}</p>}{!songs.length&&!error&&<div className="rounded-2xl border border-dashed border-white/10 py-12 text-center text-sm text-slate-500">♫　ค้นหาเพลงที่คุณต้องการได้เลย</div>}</div>
    </section>
    <section className="glass soft-shadow rounded-3xl p-5 md:p-7"><div className="mb-4 flex items-center justify-between"><div><h2 className="text-xl font-bold">Now Playing</h2><p className="mt-1 text-xs text-slate-500">เครื่องเล่นเพลงออนไลน์</p></div><div className="flex items-center gap-2"><button disabled={!current} onClick={()=>current&&toggleFavorite(current)} className="rounded-full bg-amber-300/10 px-3 py-1 text-[11px] font-bold text-amber-200 disabled:opacity-30">{current&&favorites.some(x=>x.id===current.id)?"★ บันทึกแล้ว":"☆ เพิ่มเพลงโปรด"}</button><span className="rounded-full bg-rose-500/10 px-3 py-1 text-[10px] font-bold tracking-wider text-rose-300">LIVE PLAYER</span></div></div>
     <div className="overflow-hidden rounded-2xl bg-black"><div className="aspect-video">{current?<iframe key={`${current.id}-${playerInstance}`} ref={player} className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${current.id}?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&origin=${encodeURIComponent(typeof window!=="undefined"?window.location.origin:"")}`} title={current.title} onLoad={()=>{const apply=()=>{const target=player.current?.contentWindow;if(!target)return;const send=(func:string,args:any[]=[])=>target.postMessage(JSON.stringify({event:"command",func,args}),"*");send("mute");send("setVolume",[volume]);send("playVideo");window.setTimeout(()=>send(remoteMuted?"mute":"unMute"),1000);};apply();window.setTimeout(apply,500);window.setTimeout(apply,1500);window.setTimeout(apply,3000);}} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen/>:<div className="grid h-full place-items-center bg-gradient-to-br from-[#171d35] to-[#10101c]"><div className="text-center"><div className="mb-4 text-6xl text-indigo-300">♫</div><p className="text-sm text-slate-400">เลือกเพลงจากผลการค้นหาเพื่อเริ่มเล่น</p></div></div>}</div></div>
     <div className="mt-4 min-h-[58px]"><p className="truncate font-bold">{current?.title||"ยังไม่ได้เลือกเพลง"}</p><p className="mt-1 truncate text-xs text-slate-500">{current?.channel||"YouTube Music Station"}</p></div>
     <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs"><span className={`rounded-full px-3 py-1 font-semibold ${playMode==="sync"?(sharedHeartbeatAt>0&&Date.now()-sharedHeartbeatAt<20000?(sharedPlaybackStatus==="ใช้งานอยู่"?"bg-emerald-400/15 text-emerald-300":sharedPlaybackStatus==="หยุดเพลง"?"bg-amber-400/15 text-amber-300":"bg-sky-400/15 text-sky-300"):"bg-rose-400/15 text-rose-300"):(!current?"bg-slate-500/15 text-slate-400":playerState.current===1?"bg-emerald-400/15 text-emerald-300":playerState.current===2?"bg-amber-400/15 text-amber-300":"bg-slate-400/15 text-slate-300")}`}>{playMode==="sync"?(sharedHeartbeatAt>0&&Date.now()-sharedHeartbeatAt<20000?(sharedPlaybackStatus==="ใช้งานอยู่"?"ใช้งานอยู่":sharedPlaybackStatus==="หยุดเพลง"?"หยุดเพลง":sharedPlaybackStatus==="ปิดเพลง"?"ปิดเพลง":"ออนไลน์ · พร้อมใช้งาน"):"ออฟไลน์"):( !current?"ไม่ได้ใช้งาน":playerState.current===1?"ใช้งานอยู่":playerState.current===2?"หยุดเพลง":playerState.current===0?"ปิดเพลง":"รอเล่นเพลง")}</span><span className="font-mono tabular-nums text-slate-400">{formatPlayback(playMode==="sync"?sharedPlaybackTime.currentTime:playbackTime.currentTime)} / {formatPlayback(playMode==="sync"?sharedPlaybackTime.duration:playbackTime.duration)}</span></div>
     <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4"><div className="flex items-center gap-2 text-xs text-slate-400">🔊 ระดับเสียง</div><div className="flex w-2/3 items-center gap-2"><button type="button" aria-label="ลดเสียง" title="ลดเสียง" onClick={()=>setVolume(v=>Math.max(0,v-10))} className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/10">−</button><input aria-label="ระดับเสียง" type="range" min="0" max="100" step="1" value={volume} onChange={e=>setVolume(Number(e.target.value))} className="range min-w-0 flex-1"/><button type="button" aria-label="เพิ่มเสียง" title="เพิ่มเสียง" onClick={()=>setVolume(v=>Math.min(100,v+10))} className="rounded-lg border border-white/10 px-3 py-2 text-sm hover:bg-white/10">＋</button><span className="w-9 text-right text-xs tabular-nums text-slate-400">{volume}%</span></div></div><p className="mt-3 text-[11px] leading-5 text-slate-500">ปรับระดับเสียงเพลงภายในเครื่องเล่นนี้ได้โดยตรง ส่วนเสียงหลักของ Windows ต้องปรับจากแถบเสียงของระบบ</p>
    </section><section className="glass soft-shadow rounded-3xl p-5 md:p-7 min-[900px]:col-span-2"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold">♫ คิวเพลงจากรีโมต</h2><p className="mt-1 text-xs text-slate-500">รายการเพลงที่รับจากมือถือ · ซิงก์อัตโนมัติ</p></div><span className="rounded-full border border-indigo-300/20 bg-indigo-500/10 px-3 py-1.5 text-xs font-bold text-indigo-200">{remoteQueue.length} เพลงในคิว</span></div>{remoteQueue.length?<div className="space-y-2">{remoteQueue.map((song,index)=><div key={song.id+"-"+index} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-500/15 text-xs font-bold text-indigo-200">{index+1}</span><img src={song.thumbnail} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover"/><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{song.title}</p><p className="truncate text-xs text-slate-500">{song.channel}</p></div><span className="text-[10px] font-semibold text-amber-200">รอเล่น</span></div>)}</div>:<div className="rounded-2xl border border-dashed border-white/10 py-8 text-center"><div className="mb-2 text-3xl text-slate-600">♫</div><p className="text-sm text-slate-400">ยังไม่มีเพลงในคิว</p><p className="mt-1 text-xs text-slate-600">เพิ่มเพลงจากมือถือผ่าน QR CODE เพื่อแสดงรายการที่นี่</p></div>}</section></div><div className={tab==="ads"?"":"hidden"}><section className="glass soft-shadow rounded-3xl p-5 md:p-7"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="min-w-0 flex-1"><h2 className="text-xl font-bold">Advertising Showcase</h2><p className="mt-1 text-xs text-slate-500">ระบบแสดงภาพโฆษณาจาก Google Drive แบบ SlideShow</p></div><div className="flex flex-wrap items-center gap-2"><label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs text-slate-300"><span>เทศกาล</span><select aria-label="เลือกธีมเทศกาล" value={festival} onChange={e=>setFestival(e.target.value)} className="max-w-[155px] bg-transparent text-xs font-semibold text-white outline-none"><option className="bg-slate-900" value="original">Original · ธีมเดิม</option><option className="bg-slate-900" value="christmas">🎄 Christmas</option><option className="bg-slate-900" value="chinese">🧧 ตรุษจีน</option><option className="bg-slate-900" value="valentine">❤️ Valentine</option><option className="bg-slate-900" value="songkran">💦 สงกรานต์</option><option className="bg-slate-900" value="loykrathong">🪷 ลอยกระทง</option><option className="bg-slate-900" value="halloween">🎃 Halloween</option><option className="bg-slate-900" value="newyear">🎆 ปีใหม่</option><option className="bg-slate-900" value="mother">💐 วันแม่</option><option className="bg-slate-900" value="father">💙 วันพ่อ</option></select></label><input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={upload}/><button onClick={()=>fileRef.current?.click()} disabled={uploading} className="rounded-xl bg-fuchsia-500 px-4 py-2.5 text-sm font-bold hover:bg-fuchsia-400 disabled:opacity-50">{uploading?"กำลังอัปโหลด...":"＋ Upload ป้ายโฆษณา"}</button><button onClick={loadAds} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm hover:bg-white/5">↻ Refresh</button><button onClick={()=>{if(!document.fullscreenElement){document.documentElement.requestFullscreen().catch(()=>notify("เบราว์เซอร์ไม่อนุญาตให้เปิดโหมดเต็มจอ"));}}} className="rounded-xl border border-indigo-300/30 bg-indigo-500/15 px-4 py-2.5 text-sm font-semibold text-indigo-100 hover:bg-indigo-500/25">⛶ เต็มจอ</button></div></div>
     <div data-festival={festival} className="festival-stage relative flex min-h-[900px] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#05070c] md:min-h-[1050px]"><div className="festival-atmosphere" aria-hidden="true"/><div className="festival-badge" aria-hidden="true"><span className="festival-badge-dot"/><span>{({original:"CM MUSIC ORIGINAL",christmas:"CHRISTMAS CELEBRATION",chinese:"LUNAR NEW YEAR",valentine:"VALENTINE’S DAY",songkran:"SONGKRAN FESTIVAL",loykrathong:"LOY KRATHONG",halloween:"HALLOWEEN NIGHT",newyear:"NEW YEAR CELEBRATION",mother:"MOTHER’S DAY",father:"FATHER’S DAY"} as Record<string,string>)[festival]}</span></div>{activeAd?<><img src={adSrc(activeAd)} alt={activeAd.name} style={{transform:`scale(${zoom/100})`}} className="max-h-[78vh] w-full object-contain transition-transform duration-300"/><div className="pointer-events-none absolute inset-0 overflow-hidden"><div key={activeAd.id} className="glass-sheen absolute inset-0"/></div><div className="absolute bottom-0 left-0 right-0 flex items-center justify-between bg-gradient-to-t from-black/90 to-transparent px-5 pb-4 pt-12"><span className="max-w-[70%] truncate text-sm font-semibold">{activeAd.name}</span><div className="flex items-center gap-2"><button onClick={()=>setZoom(z=>Math.max(50,z-10))} className="rounded-lg bg-white/15 px-3 py-2 text-sm">−</button><span className="text-xs tabular-nums">{zoom}%</span><button onClick={()=>setZoom(z=>Math.min(180,z+10))} className="rounded-lg bg-white/15 px-3 py-2 text-sm">＋</button></div></div><button onClick={()=>moveAd(-1)} className="absolute left-3 top-1/2 rounded-full bg-black/50 px-4 py-3 text-xl hover:bg-black/80">‹</button><button onClick={()=>moveAd(1)} className="absolute right-3 top-1/2 rounded-full bg-black/50 px-4 py-3 text-xl hover:bg-black/80">›</button></>:<div className="px-5 py-20 text-center"><div className="mb-4 text-6xl text-slate-700">▧</div><p className="font-semibold">ยังไม่มีภาพโฆษณา</p><p className="mt-2 text-sm text-slate-500">กด Upload เพื่อเพิ่มภาพจากเครื่องเข้าสู่ Google Drive</p></div>}</div>
     <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-slate-500">{adOrder.length?(`ภาพที่ ${adIndex+1} / ${adOrder.length}`):"ไม่มีรายการแสดง"}</span><div className="flex flex-wrap items-center gap-2"><button onClick={()=>moveAd(-1)} disabled={!ads.length} className="rounded-lg border border-white/10 px-3 py-2 text-xs">‹ ก่อนหน้า</button><button onClick={()=>setSlideshowPlaying(v=>!v)} disabled={ads.length<2} className="rounded-lg bg-fuchsia-500/20 px-3 py-2 text-xs font-semibold text-fuchsia-200">{slideshowPlaying?"Ⅱ หยุด Slide Show":"▶ เล่น Slide Show"}</button><button onClick={()=>moveAd(1)} disabled={!ads.length} className="rounded-lg border border-white/10 px-3 py-2 text-xs">ถัดไป ›</button><span className="text-xs text-slate-500">เปลี่ยนภาพทุก 7 วินาที</span></div></div><div className="scrollbar mt-4 flex gap-3 overflow-x-auto pb-2">{adOrder.map((id,i)=>{const ad=ads.find(item=>item.id===id);return ad?<button key={ad.id} onClick={()=>setAdIndex(i)} className={`w-32 shrink-0 overflow-hidden rounded-xl border text-left ${i===adIndex?"border-fuchsia-400":"border-white/10 opacity-70"}`}><img src={adSrc(ad)} alt="" className="h-20 w-full object-cover"/><span className="block truncate p-2 text-[11px]">{ad.name}</span><span onClick={e=>{e.stopPropagation();setDeleteTarget(ad)}} className="block border-t border-white/10 bg-red-500/10 p-2 text-center text-[11px] text-red-300 hover:bg-red-500/20">ลบภาพจาก Drive</span></button>:null;})}</div>
    </section></div>
   <footer className="mt-8 flex flex-wrap justify-between gap-2 border-t border-white/5 pt-5 text-[11px] text-slate-600"><div><span className="block">PLAYMUSIC STATION • INTERNAL MEDIA CENTER</span><span className="mt-1 block text-slate-500">พัฒนาโดย นายธีรพงศ์ พรหมวัง · แผนกเทคโนโลยีสารสนเทศ · โรงงาน 1</span></div><span>Powered by Next.js · Tailwind CSS · Google Drive</span></footer>
  </div>
  {autoAdFullscreen&&activeAd&&<div className="fixed inset-0 z-[100] grid h-[100dvh] w-screen place-items-center overflow-hidden bg-black"><img src={adSrc(activeAd)} alt={activeAd.name} className="h-full w-full object-contain"/><div className="pointer-events-none absolute inset-0 overflow-hidden"><div key={activeAd.id} className="glass-sheen absolute inset-0"/></div><div className="absolute right-4 top-4 flex items-center gap-2"><span className="rounded-full bg-black/50 px-3 py-2 text-xs text-white">CM MUSIC · SLIDESHOW</span><button onClick={()=>setAutoAdFullscreen(false)} className="rounded-full bg-white/15 px-4 py-3 text-white hover:bg-white/25">✕ กลับหน้าหลัก</button></div></div>}
  {fullscreen&&activeAd&&<div className="fixed inset-0 z-50 grid h-screen w-screen place-items-center overflow-hidden bg-black"><img src={adSrc(activeAd)} alt={activeAd.name} style={{transform:`scale(${zoom/100})`}} className="h-full w-full max-h-screen max-w-screen object-contain transition-transform duration-300"/><div className="pointer-events-none absolute inset-0 overflow-hidden"><div key={activeAd.id} className="glass-sheen absolute inset-0"/></div><div className="absolute right-5 top-5 flex items-center gap-2"><button onClick={()=>setZoom(z=>Math.max(50,z-10))} className="rounded-full bg-white/15 px-4 py-3 text-white">−</button><span className="rounded-full bg-black/60 px-3 py-2 text-xs text-white">{zoom}%</span><button onClick={()=>setZoom(z=>Math.min(180,z+10))} className="rounded-full bg-white/15 px-4 py-3 text-white">＋</button><button onClick={()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>notify("ไม่สามารถออกจากโหมดเต็มจอได้"));}} className="rounded-full bg-white/15 px-4 py-3 text-white hover:bg-white/25">✕ ออกจากเต็มจอ</button></div><button onClick={()=>setAdIndex(i=>(i-1+ads.length)%ads.length)} className="absolute left-4 top-1/2 rounded-full bg-white/15 px-4 py-3 text-2xl">‹</button><button onClick={()=>setAdIndex(i=>(i+1)%ads.length)} className="absolute right-4 top-1/2 rounded-full bg-white/15 px-4 py-3 text-2xl">›</button></div>}
  {keyboardVisible&&tab==="music"&&<div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={()=>setKeyboardVisible(false)}><div role="dialog" aria-modal="true" aria-label="On-screen keyboard" className="w-full max-w-[620px] rounded-3xl border border-indigo-300/25 bg-[#11182b] p-5 shadow-2xl shadow-indigo-950/60" onClick={e=>e.stopPropagation()}><div className="mb-4 flex items-center justify-between gap-3"><div><h3 className="font-bold text-white">คีย์บอร์ดบนหน้าจอ</h3><p className="mt-1 text-xs text-slate-400">พิมพ์คำค้นหาได้โดยไม่ต้องใช้คีย์บอร์ดจริง</p></div><div className="flex gap-2"><button type="button" onClick={()=>setKeyboard(k=>k==="TH"?"EN":"TH")} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-bold text-slate-200">{keyboard==="TH"?"TH · ไทย":"EN · English"}</button><button type="button" onClick={()=>setKeyboardVisible(false)} className="rounded-lg bg-white/10 px-3 py-2 text-sm text-white">✕ ปิด</button></div></div><div className="mb-4 rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-slate-100">{query||"พิมพ์คำค้นหา..."}</div><div className="space-y-2">{(keyboard==="TH"?TH_KEYS:EN_KEYS).map((line,i)=><div key={i} className="flex justify-center gap-1.5">{line.split("").map(c=><button key={c} type="button" className="key min-w-0 flex-1 text-sm font-semibold" onClick={()=>addChar(c)}>{c}</button>)}</div>)}<div className="flex gap-1.5"><button type="button" className="key flex-1 text-xs" onClick={()=>addChar(" ")}>SPACE</button><button type="button" className="key flex-1 text-xs" onClick={()=>setQuery(q=>q.slice(0,-1))}>⌫ ลบ</button><button type="button" className="key flex-1 text-xs" onClick={()=>setQuery("")}>CLEAR</button><button type="button" className="key flex-1 bg-indigo-500 text-xs font-bold text-white" onClick={()=>{search();setKeyboardVisible(false)}}>ค้นหา ↵</button></div></div></div></div>}
  {deleteTarget&&<div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" onClick={()=>!deleting&&setDeleteTarget(null)}><div role="alertdialog" aria-modal="true" aria-labelledby="delete-dialog-title" aria-describedby="delete-dialog-description" className="w-full max-w-[420px] overflow-hidden rounded-3xl border border-red-300/20 bg-[#11182b] shadow-2xl shadow-black/60" onClick={e=>e.stopPropagation()}><div className="px-6 pb-5 pt-7 text-center"><div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-red-300/20 bg-red-500/10 text-3xl text-red-300 shadow-lg shadow-red-950/30">⌫</div><h3 id="delete-dialog-title" className="text-xl font-black text-white">ยืนยันการลบภาพ?</h3><p id="delete-dialog-description" className="mt-2 text-sm leading-6 text-slate-400">คุณกำลังจะลบภาพนี้ออกจากรายการ และย้ายไฟล์ไปยังถังขยะใน Google Drive</p><div className="mt-4 rounded-xl border border-white/10 bg-black/25 p-3 text-left"><p className="truncate text-sm font-semibold text-slate-200">{deleteTarget.name}</p><p className="mt-1 text-[11px] text-slate-500">การดำเนินการนี้ไม่สามารถยกเลิกจากระบบได้</p></div></div><div className="flex gap-3 border-t border-white/10 bg-black/15 p-4"><button type="button" disabled={deleting} onClick={()=>setDeleteTarget(null)} className="flex-1 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/5 disabled:opacity-50">ยกเลิก</button><button type="button" disabled={deleting} onClick={()=>deleteAd(deleteTarget)} className="flex-1 rounded-xl bg-gradient-to-r from-red-600 to-rose-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-red-950/30 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60">{deleting?"กำลังลบ...":"ยืนยันลบภาพ"}</button></div></div></div>}
  {voiceAssistantOpen&&<div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#050816]/45 p-6 backdrop-blur-[3px]"><div className="relative flex w-full max-w-md flex-col items-center rounded-[2rem] border border-white/10 bg-[#0d1428]/95 px-7 py-10 text-center shadow-2xl shadow-indigo-950/50"><div className="relative mb-8 grid h-44 w-44 place-items-center"><div className={"absolute inset-0 rounded-full bg-indigo-500/20 blur-2xl "+(voiceAssistantStage==="listening"?"animate-pulse":"")}/><div className={"absolute inset-2 rounded-full border border-cyan-200/30 "+(voiceAssistantStage==="processing"?"animate-spin":"animate-pulse")}/><div className={"absolute inset-5 rounded-full border border-indigo-300/40 "+(voiceAssistantStage==="speaking"?"animate-ping":"animate-pulse")}/><div className="relative grid h-28 w-28 place-items-center rounded-full bg-gradient-to-br from-cyan-300 via-indigo-500 to-violet-700 shadow-[0_0_55px_rgba(99,102,241,.55)]"><div className="h-16 w-16 rounded-full bg-white/20 blur-xl"/><div className="absolute flex items-center gap-1.5">{[0,1,2,3,4].map((n)=><span key={n} className={"w-1.5 rounded-full bg-white/90 "+(voiceAssistantStage==="listening"?"animate-pulse":"animate-bounce")} style={{height:voiceAssistantStage==="processing"?`${12+(n%2)*8}px`:`${10+Math.abs(2-n)*8}px`,animationDelay:`${n*100}ms`}}/>)}</div></div></div><div className="text-[10px] font-bold tracking-[.32em] text-cyan-200/80">CM MUSIC · VOICE ASSISTANT</div><h2 className="mt-3 text-2xl font-bold text-white">{voiceAssistantStage==="processing"?"กำลังค้นหาเพลง":voiceAssistantStage==="speaking"?"กำลังตอบกลับ":"กำลังฟังคุณอยู่ค่ะ"}</h2><p className="mt-3 min-h-12 text-sm leading-6 text-slate-300">{voiceTranscript||"พูดชื่อเพลงหรือศิลปินที่ต้องการได้เลยค่ะ"}</p><div className="mt-5 flex items-center gap-2 text-xs text-slate-500"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400"/>{voiceAssistantStage==="listening"?"ไมโครโฟนพร้อมรับเสียง":voiceAssistantStage==="processing"?"กำลังประมวลผลคำขอ":"กำลังพูดตอบกลับ"}</div></div></div>}
  <div className="fixed bottom-5 left-5 z-[85] w-[min(360px,calc(100vw-2.5rem))]">
   {assistantTestOpen?<section className="overflow-hidden rounded-2xl border border-cyan-300/25 bg-[#0d1428]/95 shadow-2xl shadow-black/50 backdrop-blur-xl">
    <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-cyan-500/10 via-indigo-500/10 to-violet-500/10 px-4 py-3"><div className="flex min-w-0 items-center gap-3"><div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-200/25 bg-gradient-to-br from-cyan-300/20 via-indigo-500/25 to-violet-600/30 text-cyan-100 shadow-lg shadow-indigo-950/30"><svg viewBox="0 0 48 48" className="h-7 w-7" fill="none" aria-hidden="true"><path d="M8 25v-4a16 16 0 0 1 32 0v4" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/><rect x="6" y="23" width="8" height="13" rx="4" fill="currentColor"/><rect x="34" y="23" width="8" height="13" rx="4" fill="currentColor"/><path d="M38 35c0 4-4 7-9 7h-3" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/><circle cx="23" cy="42" r="2" fill="currentColor"/></svg><span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[#111a30] bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.8)]"/></div><div className="min-w-0"><div className="text-sm font-bold text-cyan-100">ดีเจซีเอ็ม</div><div className="text-[10px] text-slate-400">AI DJ · รอคำปลุก “ดีเจซีเอ็ม ช่วยด้วย”</div></div></div><button type="button" onClick={()=>setAssistantTestOpen(false)} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/10" aria-label="ย่อกล่องทดสอบ">−</button></div>
    <div className="max-h-56 space-y-2 overflow-y-auto p-3">
     {!assistantVoiceHeard&&!assistantTestReply&&!assistantTestError&&!assistantTestBusy&&<p className="text-xs leading-5 text-slate-400">ไมค์จะรอฟังเฉพาะคำปลุก เรียก “ดีเจซีเอ็ม ช่วยด้วย” ก่อนพูดหรือพิมพ์คำสั่งค่ะ</p>}
     {assistantVoiceHeard&&<div className="rounded-xl border border-sky-300/15 bg-sky-500/10 p-3"><div className="mb-1 text-[10px] font-bold text-sky-200">คุณพูดว่า</div><p className="whitespace-pre-wrap text-sm leading-6 text-slate-100">{assistantVoiceHeard}</p></div>}
     {assistantTestBusy&&<p className="text-xs text-cyan-200">กำลังส่งคำถามไปให้ AI คิดคำตอบ…</p>}
     {assistantTestReply&&<div className="rounded-xl border border-emerald-300/15 bg-emerald-500/10 p-3"><div className="mb-1 text-[10px] font-bold text-emerald-200">คำตอบจาก AI</div><p className="whitespace-pre-wrap text-sm leading-6 text-slate-100">{assistantTestReply}</p></div>}
     {assistantTestError&&<div className="rounded-xl border border-red-300/20 bg-red-500/10 p-3"><div className="mb-1 text-[10px] font-bold text-red-200">ส่งคำถามไม่สำเร็จ</div><p className="text-xs leading-5 text-red-100">{assistantTestError}</p></div>}
    </div>
    <form onSubmit={sendAssistantTest} className="flex gap-2 border-t border-white/10 p-3"><input value={assistantTestInput} onChange={e=>setAssistantTestInput(e.target.value)} placeholder="พิมพ์ข้อความถึงดีเจซีเอ็ม..." aria-label="ข้อความถึงดีเจซีเอ็ม" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-300/50"/><button type="button" onClick={activateAssistantChatVoice} disabled={assistantTestBusy} className="rounded-xl border border-cyan-300/30 bg-cyan-500/10 px-3 py-2.5 text-base text-cyan-100 disabled:opacity-40" aria-label="พูดถามดีเจซีเอ็ม" title="เปิดไมค์เพื่อรอคำปลุกดีเจซีเอ็ม">🎙️</button><button type="submit" disabled={assistantTestBusy||!assistantTestInput.trim()} className="rounded-xl bg-cyan-500 px-3 py-2.5 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">{assistantTestBusy?"รอ...":"ส่ง"}</button></form>
   </section>:<button type="button" onClick={()=>setAssistantTestOpen(true)} className="group relative grid h-14 w-14 place-items-center rounded-2xl border border-cyan-200/30 bg-gradient-to-br from-[#152c48] via-[#20245a] to-[#39215e] text-cyan-100 shadow-xl shadow-indigo-950/50 transition hover:-translate-y-0.5 hover:border-cyan-100/60 hover:shadow-cyan-900/30" aria-label="เปิดผู้ช่วยดีเจซีเอ็ม" title="เปิดผู้ช่วยดีเจซีเอ็ม"><span className="absolute -inset-1 rounded-[1.35rem] border border-cyan-300/15 opacity-70 transition group-hover:animate-pulse"/><svg viewBox="0 0 48 48" className="relative h-8 w-8 drop-shadow-[0_0_8px_rgba(103,232,249,.45)]" fill="none" aria-hidden="true"><path d="M8 25v-4a16 16 0 0 1 32 0v4" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/><rect x="6" y="23" width="8" height="13" rx="4" fill="currentColor"/><rect x="34" y="23" width="8" height="13" rx="4" fill="currentColor"/><path d="M38 35c0 4-4 7-9 7h-3" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/><circle cx="23" cy="42" r="2" fill="currentColor"/></svg><span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#0d1428] bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.9)]"/></button>}
  </div>
  {toast&&<div className="fixed bottom-6 right-6 z-[80] rounded-2xl border border-indigo-300/20 bg-[#171d31] px-5 py-4 text-sm shadow-2xl">{toast}</div>}
 </main>
}
