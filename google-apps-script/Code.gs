/**
 * PLAYMUSIC STATION - Google Apps Script database + remote API
 * Run initdatabase() once manually, then deploy as Web App.
 */
const DRIVE_FOLDER_ID = "1p0lkus6PRQfHurta1n37LTVhEVceVUhs";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const DB_PROP = "PLAYMUSIC_DB_ID";
const KEY_PROP = "PLAYMUSIC_REMOTE_KEY";

const DB_SCHEMA = {
  RemoteState: [["key","json","updatedAt"]],
  SongLibrary: [["songId","title","channel","thumbnail","firstAddedAt","lastPlayedAt"]],
  PlayQueue: [["position","songId","title","channel","thumbnail","updatedAt"]],
  Settings: [["settingKey","settingValue","updatedAt"]],
  ActivityLog: [["timestamp","action","songId","title","source"]]
};

/**
 * Create or repair all database tables.
 * Safe to run repeatedly: preserves existing data and only adds missing sheets/headers.
 */
function initdatabase() {
  const props = PropertiesService.getScriptProperties();
  let ss = null;
  const savedId = props.getProperty(DB_PROP);
  if (savedId) {
    try { ss = SpreadsheetApp.openById(savedId); } catch (err) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create("PLAYMUSIC STATION - Database");
    props.setProperty(DB_PROP, ss.getId());
  }

  Object.keys(DB_SCHEMA).forEach(function(name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const headers = DB_SCHEMA[name][0];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    } else {
      // Repair missing/changed header labels without clearing user data.
      const existing = sh.getRange(1, 1, 1, headers.length).getValues()[0];
      headers.forEach(function(h, i) {
        if (!existing[i]) sh.getRange(1, i + 1).setValue(h);
      });
      sh.setFrozenRows(1);
    }
  });

  const stateSheet = ss.getSheetByName("RemoteState");
  if (stateSheet.getLastRow() < 2) {
    stateSheet.getRange(2, 1, 1, 3).setValues([[
      "state", JSON.stringify({current:null,queue:[],updatedAt:Date.now()}), new Date()
    ]]);
  } else {
    const existingState = stateSheet.getRange(2, 2).getValue();
    if (!existingState) stateSheet.getRange(2, 2).setValue(JSON.stringify({current:null,queue:[],updatedAt:Date.now()}));
  }

  const settings = ss.getSheetByName("Settings");
  if (settings.getLastRow() < 2) {
    settings.getRange(2, 1, 2, 3).setValues([
      ["stationName","CM Music Station",new Date()],
      ["syncIntervalMs","2500",new Date()]
    ]);
  }

  let key = props.getProperty(KEY_PROP);
  if (!key) {
    key = Utilities.getUuid().replace(/-/g,"") + Utilities.getUuid().replace(/-/g,"");
    props.setProperty(KEY_PROP,key);
  }

  // Rebuild derived tables from the current state, preserving the state itself.
  const state = readState_();
  syncDatabaseTables_(state, "database_initialized");
  return {
    ok:true,
    message:"สร้าง/ตรวจสอบฐานข้อมูล PLAYMUSIC ครบทุกตารางแล้ว",
    spreadsheetId:ss.getId(),
    spreadsheetUrl:ss.getUrl(),
    tables:Object.keys(DB_SCHEMA),
    remoteKey:key
  };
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
      return json_({ok:true,state:readState_()});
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
    if (body.action === "remoteUpdate") {
      auth_(body.key);
      const lock=LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        const old=readState_();
        const next={
          current:body.state && body.state.current !== undefined ? body.state.current : old.current,
          queue:Array.isArray(body.state && body.state.queue) ? body.state.queue : old.queue,
          updatedAt:Date.now()
        };
        writeState_(next);
        syncDatabaseTables_(next, "remote_update");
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
  return raw ? JSON.parse(raw) : {current:null,queue:[],updatedAt:0};
}

function writeState_(state){
  const id=PropertiesService.getScriptProperties().getProperty(DB_PROP);
  if(!id) throw new Error("ยังไม่ได้สร้างฐานข้อมูล กรุณารัน initdatabase()");
  const ss=SpreadsheetApp.openById(id);
  let sh=ss.getSheetByName("RemoteState");
  if(!sh) throw new Error("ไม่พบตาราง RemoteState กรุณารัน initdatabase()");
  if(sh.getLastRow()<1) sh.getRange(1,1,1,3).setValues([DB_SCHEMA.RemoteState[0]]);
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
