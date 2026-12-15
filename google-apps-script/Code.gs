/**
 * PLAYMUSIC STATION - Google Apps Script database + remote API
 * Run initdatabase() once manually, then deploy as Web App.
 */
const DRIVE_FOLDER_ID = "1p0lkus6PRQfHurta1n37LTVhEVceVUhs";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const DB_PROP = "PLAYMUSIC_DB_ID";
const KEY_PROP = "PLAYMUSIC_REMOTE_KEY";

const DB_SCHEMA = {
  RemoteState: ["key","json","updatedAt"],
  SongLibrary: ["songId","title","channel","thumbnail","firstAddedAt","lastPlayedAt"],
  PlayQueue: ["position","songId","title","channel","thumbnail","updatedAt"],
  Settings: ["settingKey","settingValue","updatedAt"],
  ActivityLog: ["timestamp","action","songId","title","source"],
  DatabaseInfo: ["tableName","tableNameTH","description","columns"]
};

const DB_TABLE_INFO = [
  ["RemoteState","สถานะระบบ","เก็บเพลงปัจจุบัน คิวเพลง และเวลาซิงก์","key, json, updatedAt"],
  ["SongLibrary","คลังเพลง","เก็บประวัติเพลงที่เคยเพิ่มเข้าสู่ระบบ","songId, title, channel, thumbnail, firstAddedAt, lastPlayedAt"],
  ["PlayQueue","คิวเพลง","เก็บรายการเพลงที่รอเล่นตามลำดับ","position, songId, title, channel, thumbnail, updatedAt"],
  ["Settings","ตั้งค่าระบบ","เก็บค่ากำหนดของสถานีเพลง","settingKey, settingValue, updatedAt"],
  ["ActivityLog","ประวัติการทำงาน","บันทึกกิจกรรมและคำสั่งที่เกิดขึ้นในระบบ","timestamp, action, songId, title, source"],
  ["DatabaseInfo","คู่มือฐานข้อมูล","อธิบายชื่อตาราง หน้าที่ และชื่อคอลัมน์","tableName, tableNameTH, description, columns"]
];

/**
 * Create or repair all database tables.
 * Safe to run repeatedly: preserves existing data and only adds missing sheets/headers.
 */
function initdatabase() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    let ss = null;
    const savedId = props.getProperty(DB_PROP);

    // เปิดฐานข้อมูลเดิมก่อน หากยังไม่มีจึงสร้างไฟล์ใหม่
    if (savedId) {
      try {
        ss = SpreadsheetApp.openById(savedId);
      } catch (openError) {
        console.log("เปิดฐานข้อมูลเดิมไม่ได้ จะสร้างใหม่: " + openError);
      }
    }
    if (!ss) {
      ss = SpreadsheetApp.create("PLAYMUSIC STATION - Database");
      props.setProperty(DB_PROP, ss.getId());
    }

    // สร้างทุกชีตและหัวคอลัมน์ โดยไม่ลบข้อมูลเดิม
    Object.keys(DB_SCHEMA).forEach(function(name) {
      let sh = ss.getSheetByName(name);
      if (!sh) sh = ss.insertSheet(name);
      const headers = DB_SCHEMA[name];

      if (sh.getMaxColumns() < headers.length) {
        sh.insertColumnsAfter(sh.getMaxColumns(), headers.length - sh.getMaxColumns());
      }
      const currentHeaders = sh.getRange(1, 1, 1, headers.length).getDisplayValues()[0];
      headers.forEach(function(header, index) {
        if (String(currentHeaders[index] || "").trim() !== header) {
          sh.getRange(1, index + 1).setValue(header);
        }
      });
      formatDatabaseSheet_(sh, name, headers.length);
      console.log("พร้อมใช้งานตาราง: " + name);
    });

    // เตรียมสถานะเริ่มต้นของรีโมต
    const stateSheet = ss.getSheetByName("RemoteState");
    if (stateSheet.getLastRow() < 2) {
      stateSheet.getRange(2, 1, 1, 3).setValues([[
        "state", JSON.stringify({current:null, queue:[], volume:70, muted:false, announcement:null, updatedAt:Date.now()}), new Date()
      ]]);
    }

    // เพิ่มค่าตั้งต้นเฉพาะรายการที่ยังไม่มี
    const settings = ss.getSheetByName("Settings");
    const defaults = [
      ["stationName", "CM Music Station", new Date()],
      ["syncIntervalMs", "2500", new Date()]
    ];
    const existingKeys = settings.getLastRow() > 1
      ? settings.getRange(2, 1, settings.getLastRow() - 1, 1).getDisplayValues().flat()
      : [];
    defaults.forEach(function(row) {
      if (existingKeys.indexOf(row[0]) === -1) settings.appendRow(row);
    });

    // ใส่คำอธิบายตารางและหัวคอลัมน์
    const info = ss.getSheetByName("DatabaseInfo");
    if (info.getLastRow() > 1) {
      info.getRange(2, 1, info.getLastRow() - 1, 4).clearContent();
    }
    info.getRange(2, 1, DB_TABLE_INFO.length, 4).setValues(DB_TABLE_INFO);
    formatDatabaseSheet_(info, "DatabaseInfo", 4);

    // สร้าง Remote Key สำหรับ QR รีโมต
    let key = props.getProperty(KEY_PROP);
    if (!key) {
      key = Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
      props.setProperty(KEY_PROP, key);
    }

    // ซิงก์ข้อมูลเริ่มต้นแยกจากการสร้างตาราง เพื่อไม่ให้ความผิดพลาดส่วนนี้
    // ทำให้เข้าใจผิดว่าฐานข้อมูลไม่ได้ถูกสร้าง
    try {
      syncDatabaseTables_({current:null, queue:[], updatedAt:Date.now()}, "database_initialized");
    } catch (syncError) {
      console.log("สร้างตารางแล้ว แต่ซิงก์ข้อมูลเริ่มต้นไม่สำเร็จ: " + syncError);
    }

    SpreadsheetApp.flush();
    const result = {
      ok: true,
      message: "สร้างฐานข้อมูล PLAYMUSIC และหัวคอลัมน์ครบแล้ว",
      spreadsheetId: ss.getId(),
      spreadsheetUrl: ss.getUrl(),
      tables: Object.keys(DB_SCHEMA),
      remoteKey: key
    };

    // แสดง URL ใน Execution log เพื่อให้เปิดฐานข้อมูลได้ทันที
    console.log("========================================");
    console.log("PLAYMUSIC DATABASE CREATED SUCCESSFULLY");
    console.log("เปิดฐานข้อมูล: " + result.spreadsheetUrl);
    console.log("ตาราง: " + result.tables.join(", "));
    console.log("========================================");
    Logger.log(JSON.stringify(result));
    return result;
  } catch (error) {
    console.error("initdatabase() FAILED: " + (error.stack || error));
    Logger.log("ERROR initdatabase(): " + (error.stack || error));
    throw error;
  } finally {
    lock.releaseLock();
  }
}

/** จัดรูปแบบหัวตาราง ตัวกรอง ความกว้างคอลัมน์ และแช่แข็งแถวหัวตาราง */
function formatDatabaseSheet_(sh, name, columnCount) {
  sh.setFrozenRows(1);
  const header = sh.getRange(1,1,1,columnCount);
  header.setBackground("#182848").setFontColor("#FFFFFF")
    .setFontWeight("bold").setHorizontalAlignment("center")
    .setVerticalAlignment("middle").setWrap(true);
  sh.setRowHeight(1,34);
  sh.setTabColor(name === "RemoteState" ? "#4F46E5" : name === "PlayQueue" ? "#10B981" : "#64748B");
  if (!sh.getFilter() && sh.getLastRow() > 1) {
    try { sh.getRange(1,1,sh.getLastRow(),columnCount).createFilter(); } catch (err) {}
  }
  const widths = {
    RemoteState:[110,520,170],
    SongLibrary:[170,280,190,300,180,180],
    PlayQueue:[90,170,280,190,300,180],
    Settings:[190,280,180],
    ActivityLog:[180,180,170,280,140],
    DatabaseInfo:[170,170,330,480]
  }[name] || [];
  widths.forEach(function(width,i){ if(i<columnCount) sh.setColumnWidth(i+1,width); });
  if (name === "RemoteState" && sh.getLastRow() > 1) sh.getRange(2,2,sh.getLastRow()-1,1).setWrap(true);
  if (name === "DatabaseInfo" && sh.getLastRow() > 1) sh.getRange(2,1,sh.getLastRow()-1,columnCount).setWrap(true);
}

/** Backward-compatible function name. */
function init() {
  return initdatabase();
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.action === "bootstrap") return json_({ok:true,remoteKey:remoteKey_(),state:readState_()});
    if (p.action === "state") {
      auth_(p.key);
      return json_({ok:true,state:readStationState_(p.stationId)});
    }
    if (p.action === "favorites") {
      auth_(p.key);
      return json_({ok:true,favorites:readFavorites_()});
    }
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID), files = folder.getFiles(), items = [];
    while (files.hasNext()) {
      const f=files.next();
      if(!f.isTrashed() && f.getMimeType().startsWith("image/")) {
        items.push({id:f.getId(),name:f.getName(),mimeType:f.getMimeType(),url:"https://lh5.googleusercontent.com/d/"+f.getId()});
      }
    }
    items.sort((a,b)=>a.name.localeCompare(b.name));
    return json_({ok:true,items});
  } catch(err) { return json_({ok:false,error:String(err.message||err)}); }
}

function doPost(e) {
  try {
    const body=JSON.parse((e&&e.postData&&e.postData.contents)||"{}");
    if (body.action === "remoteState") {
      auth_(body.key);
      return json_({ok:true,state:readState_()});
    }
    if (body.action === "favoritesUpdate") {
      auth_(body.key);
      const lock=LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        const favorites=Array.isArray(body.favorites) ? body.favorites.filter(function(song){return song&&song.id;}).slice(0,500) : [];
        const id=PropertiesService.getScriptProperties().getProperty(DB_PROP);
        const ss=SpreadsheetApp.openById(id);
        const sh=ss.getSheetByName("Settings");
        if(!sh) throw new Error("ไม่พบตาราง Settings");
        const values=sh.getLastRow()>1?sh.getRange(2,1,sh.getLastRow()-1,3).getValues():[];
        let rowIndex=-1;
        for(let i=0;i<values.length;i++){if(String(values[i][0])==="sharedFavorites"){rowIndex=i+2;break;}}
        const row=["sharedFavorites",JSON.stringify(favorites),new Date()];
        if(rowIndex>0) sh.getRange(rowIndex,1,1,3).setValues([row]); else sh.appendRow(row);
        return json_({ok:true,favorites:favorites});
      } finally { lock.releaseLock(); }
    }
    if (body.action === "claimLeader") {
      auth_(body.key);
      const stationId=String(body.stationId||"").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,80);
      if(!stationId) throw new Error("ไม่พบรหัสเครื่อง");
      const lock=LockService.getScriptLock(); lock.waitLock(10000);
      try {
        const root=readState_(), separate=root.mode==="separate";
        const target=separate ? ((root.stations||{})[stationId]||seedStationState_(root)) : root;
        const now=Date.now(), owner=String(target.leaderId||""), at=Number(target.leaderAt)||0;
        const isLeader=!owner||owner===stationId||(now-at)>15000;
        if(isLeader){
          target.leaderId=stationId; target.leaderAt=now;
          if(separate){root.stations=root.stations||{};root.stations[stationId]=target;writeState_(root);}
          else{root.leaderId=stationId;root.leaderAt=now;writeState_(root);}
        }
        return json_({ok:true,isLeader:isLeader&&String(target.leaderId||"")===stationId,leaderId:target.leaderId||"",leaderAt:target.leaderAt||0});
      } finally { lock.releaseLock(); }
    }
    if (body.action === "modeUpdate") {
      auth_(body.key);
      const mode = body.mode === "separate" ? "separate" : "sync";
      const lock=LockService.getScriptLock(); lock.waitLock(15000);
      try {
        const root=readState_(); root.mode=mode; root.updatedAt=Date.now(); writeState_(root);
        return json_({ok:true,mode:mode});
      } finally { lock.releaseLock(); }
    }
    if (body.action === "remoteUpdate") {
      auth_(body.key);
      const lock=LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        const root=readState_();
        const stationId=String(body.stationId||"").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,80);
        const separate=root.mode==="separate" && stationId;
        const old=separate ? ((root.stations||{})[stationId] || seedStationState_(root)) : root;
        const incoming = body.state || {};
        const next={
          current:incoming.current !== undefined ? incoming.current : old.current,
          queue:Array.isArray(incoming.queue) ? incoming.queue : old.queue,
          volume:typeof incoming.volume === "number" ? Math.max(0, Math.min(100, Math.round(incoming.volume))) : (typeof old.volume === "number" ? old.volume : 70),
          muted:typeof incoming.muted === "boolean" ? incoming.muted : Boolean(old.muted),
          announcement:incoming.announcement !== undefined ? incoming.announcement : (old.announcement || null),
          playbackStatus:incoming.playbackStatus !== undefined ? String(incoming.playbackStatus) : (old.playbackStatus || "ไม่ได้ใช้งาน"),
          currentTime:typeof incoming.currentTime === "number" ? Math.max(0,incoming.currentTime) : (Number(old.currentTime)||0),
          duration:typeof incoming.duration === "number" ? Math.max(0,incoming.duration) : (Number(old.duration)||0),
          heartbeatAt:typeof incoming.heartbeatAt === "number" ? incoming.heartbeatAt : (Number(old.heartbeatAt)||0),
          leaderId:old.leaderId||"", leaderAt:Number(old.leaderAt)||0,
          updatedAt:Date.now()
        };
        if (separate) {
          root.stations=root.stations||{}; root.stations[stationId]=next; root.updatedAt=Date.now(); writeState_(root);
        } else {
          root.current=next.current; root.queue=next.queue; root.volume=next.volume; root.muted=next.muted;
          root.announcement=next.announcement; root.playbackStatus=next.playbackStatus;
          root.currentTime=next.currentTime; root.duration=next.duration; root.heartbeatAt=next.heartbeatAt;
          root.updatedAt=next.updatedAt; writeState_(root); syncDatabaseTables_(root, "remote_update");
        }
        next.mode=root.mode||"sync"; next.stationId=stationId;
        return json_({ok:true,state:next});
      } finally { lock.releaseLock(); }
    }
    const folder=DriveApp.getFolderById(DRIVE_FOLDER_ID);
    if(body.action==="delete") {
      if(!body.id) throw new Error("ไม่พบรหัสภาพที่ต้องการลบ");
      const files=folder.getFiles(); let target=null;
      while(files.hasNext()){const f=files.next();if(f.getId()===String(body.id)){target=f;break;}}
      if(!target) throw new Error("ไม่พบไฟล์นี้ในโฟลเดอร์โฆษณา");
      target.setTrashed(true);
      return json_({ok:true,id:target.getId()});
    }
    if(body.action!=="upload") throw new Error("Unsupported action");
    if(!body.name||!body.base64) throw new Error("ข้อมูลไฟล์ไม่ครบ");
    const bytes=Utilities.base64Decode(body.base64);
    if(bytes.length>MAX_FILE_BYTES) throw new Error("ไฟล์ต้องมีขนาดไม่เกิน 10 MB");
    const mime=String(body.mimeType||"image/jpeg");
    if(!mime.startsWith("image/")) throw new Error("รองรับเฉพาะไฟล์รูปภาพ");
    const blob=Utilities.newBlob(bytes,mime,String(body.name).replace(/[\\\\/:*?"<>|]/g,"_"));
    const file=folder.createFile(blob); let warning="";
    try{file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);}catch(err){warning=String(err.message||err);}
    return json_({ok:true,id:file.getId(),name:file.getName(),url:"https://lh5.googleusercontent.com/d/"+file.getId(),warning});
  } catch(err) { return json_({ok:false,error:String(err.message||err)}); }
}


/** Shared favorites are stored in Settings so every station/browser sees the same list. */
function readFavorites_() {
  const id=PropertiesService.getScriptProperties().getProperty(DB_PROP);
  if(!id) throw new Error("ยังไม่ได้สร้างฐานข้อมูล");
  const ss=SpreadsheetApp.openById(id);
  const sh=ss.getSheetByName("Settings");
  if(!sh||sh.getLastRow()<2) return [];
  const rows=sh.getRange(2,1,sh.getLastRow()-1,2).getValues();
  for(let i=0;i<rows.length;i++){
    if(String(rows[i][0])==="sharedFavorites"){
      try { const value=JSON.parse(rows[i][1]||"[]"); return Array.isArray(value)?value:[]; }
      catch(err) { return []; }
    }
  }
  return [];
}

function emptyStationState_(){return {current:null,queue:[],volume:70,muted:false,announcement:null,playbackStatus:"ไม่ได้ใช้งาน",currentTime:0,duration:0,heartbeatAt:0,updatedAt:0};}
function seedStationState_(root){return {current:root.current||null,queue:Array.isArray(root.queue)?root.queue:[],volume:typeof root.volume==="number"?root.volume:70,muted:Boolean(root.muted),announcement:root.announcement||null,playbackStatus:root.playbackStatus||"ไม่ได้ใช้งาน",currentTime:Number(root.currentTime)||0,duration:Number(root.duration)||0,heartbeatAt:0,updatedAt:Date.now()};}
function readStationState_(stationId){
  const root=readState_();
  const id=String(stationId||"").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,80);
  if(root.mode!=="separate"||!id) return Object.assign({},root,{mode:root.mode||"sync",stationId:id});
  const station=(root.stations||{})[id]||seedStationState_(root);
  return Object.assign({},station,{mode:"separate",stationId:id});
}

function remoteKey_(){
  const k=PropertiesService.getScriptProperties().getProperty(KEY_PROP);
  if(!k) throw new Error("กรุณารัน initdatabase() ก่อนใช้งาน");
  return k;
}
function auth_(key){if(!key||key!==remoteKey_()) throw new Error("ลิงก์รีโมตไม่ถูกต้องหรือหมดอายุ");}

function readState_(){
  const id=PropertiesService.getScriptProperties().getProperty(DB_PROP);
  if(!id) throw new Error("ยังไม่ได้สร้างฐานข้อมูล กรุณารัน initdatabase()");
  const ss=SpreadsheetApp.openById(id);
  const sh=ss.getSheetByName("RemoteState");
  if(!sh) throw new Error("ไม่พบตาราง RemoteState กรุณารัน initdatabase()");
  const raw=sh.getRange(2,2).getValue();
  const state=raw ? JSON.parse(raw) : {};
  // RemoteState.queue is the source of truth. An explicit empty array means
  // the queue was consumed and must stay empty; never resurrect stale mirror rows.
  let queue=Array.isArray(state.queue) ? state.queue : [];
  // Only recover from PlayQueue for legacy state records that have no queue field.
  if(!Array.isArray(state.queue)){
    const queueSheet=ss.getSheetByName("PlayQueue");
    if(queueSheet && queueSheet.getLastRow()>1){
      queue=queueSheet.getRange(2,1,queueSheet.getLastRow()-1,6).getValues()
        .filter(function(row){return row[1] && row[2];})
        .sort(function(a,b){return (Number(a[0])||0)-(Number(b[0])||0);})
        .map(function(row){return {id:String(row[1]),title:String(row[2]),channel:String(row[3]||""),thumbnail:String(row[4]||"")};});
    }
  }
  return Object.assign({}, state, {
    current:state.current || null,
    queue:queue,
    volume:typeof state.volume === "number" ? Math.max(0, Math.min(100, state.volume)) : 70,
    muted:typeof state.muted === "boolean" ? state.muted : false,
    announcement:state.announcement || null,
    playbackStatus:state.playbackStatus || "ไม่ได้ใช้งาน",
    currentTime:Number(state.currentTime)||0,
    duration:Number(state.duration)||0,
    heartbeatAt:Number(state.heartbeatAt)||0,
    updatedAt:state.updatedAt || 0
  });
}
function writeState_(state){
  const id=PropertiesService.getScriptProperties().getProperty(DB_PROP);
  if(!id) throw new Error("ยังไม่ได้สร้างฐานข้อมูล กรุณารัน initdatabase()");
  const ss=SpreadsheetApp.openById(id);
  let sh=ss.getSheetByName("RemoteState");
  if(!sh) throw new Error("ไม่พบตาราง RemoteState กรุณารัน initdatabase()");
  if(sh.getLastRow()<1) sh.getRange(1,1,1,3).setValues([DB_SCHEMA.RemoteState]);
  sh.getRange(2,1,1,3).setValues([["state",JSON.stringify(state),new Date()]]);
}

/** Keep the library, queue, and activity tables synchronized with RemoteState. */
function syncDatabaseTables_(state, action) {
  const id=PropertiesService.getScriptProperties().getProperty(DB_PROP);
  const ss=SpreadsheetApp.openById(id);
  const now=new Date();
  const library=ss.getSheetByName("SongLibrary");
  const queueSheet=ss.getSheetByName("PlayQueue");
  const log=ss.getSheetByName("ActivityLog");

  const songs=[state.current].concat(state.queue||[]).filter(Boolean);
  const existing={};
  if(library.getLastRow()>1) {
    library.getRange(2,1,library.getLastRow()-1,6).getValues().forEach(function(row){existing[String(row[0])]=row;});
  }
  songs.forEach(function(song){
    if(!song.id)return;
    const prev=existing[String(song.id)];
    const row=[song.id,song.title||"",song.channel||"",song.thumbnail||"",prev?prev[4]:now,
      state.current && state.current.id===song.id ? now : (prev?prev[5]:"")];
    existing[String(song.id)]=row;
  });
  const libRows=Object.keys(existing).map(function(k){return existing[k];});
  if(library.getLastRow()>1) library.getRange(2,1,library.getLastRow()-1,6).clearContent();
  if(libRows.length) library.getRange(2,1,libRows.length,6).setValues(libRows);

  if(queueSheet.getLastRow()>1) queueSheet.getRange(2,1,queueSheet.getLastRow()-1,6).clearContent();
  const queueRows=(state.queue||[]).map(function(song,i){
    return [i+1,song.id,song.title||"",song.channel||"",song.thumbnail||"",now];
  });
  if(queueRows.length) queueSheet.getRange(2,1,queueRows.length,6).setValues(queueRows);

  log.appendRow([now,action||"state_sync",state.current&&state.current.id||"",
    state.current&&state.current.title||"","remote"]);
}

function json_(data){
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
