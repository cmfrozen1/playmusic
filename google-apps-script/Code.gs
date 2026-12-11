/**
 * PLAYMUSIC STATION - Google Apps Script backend
 * Deploy as Web App: Execute as Me; access Anyone.
 * Run init() once manually to create the shared remote-control database.
 */
const DRIVE_FOLDER_ID = "1p0lkus6PRQfHurta1n37LTVhEVceVUhs";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const DB_PROP = "PLAYMUSIC_DB_ID";
const KEY_PROP = "PLAYMUSIC_REMOTE_KEY";

function init() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty(DB_PROP);
  let ss;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) { ss = SpreadsheetApp.create("PLAYMUSIC STATION - Remote Database"); props.setProperty(DB_PROP, ss.getId()); }
  let state = ss.getSheetByName("RemoteState");
  if (!state) state = ss.insertSheet("RemoteState");
  state.clear();
  state.getRange(1,1,2,3).setValues([["key","json","updatedAt"],["state",JSON.stringify({current:null,queue:[],updatedAt:Date.now()}),new Date()]]);
  state.setFrozenRows(1);
  let key = props.getProperty(KEY_PROP);
  if (!key) { key = Utilities.getUuid().replace(/-/g,"") + Utilities.getUuid().replace(/-/g,""); props.setProperty(KEY_PROP,key); }
  return {ok:true,spreadsheetUrl:ss.getUrl(),message:"สร้างฐานข้อมูลเรียบร้อยแล้ว",remoteKey:key};
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    if (p.action === "bootstrap") return json_({ok:true,remoteKey:remoteKey_(),state:readState_()});
    if (p.action === "state") { auth_(p.key); return json_({ok:true,state:readState_()}); }
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID), files = folder.getFiles(), items = [];
    while (files.hasNext()) { const f=files.next(); if(!f.isTrashed()&&f.getMimeType().startsWith("image/")) items.push({id:f.getId(),name:f.getName(),mimeType:f.getMimeType(),url:"https://lh5.googleusercontent.com/d/"+f.getId()}); }
    items.sort((a,b)=>a.name.localeCompare(b.name));
    return json_({ok:true,items});
  } catch(err) { return json_({ok:false,error:String(err.message||err)}); }
}

function doPost(e) {
  try {
    const body=JSON.parse((e&&e.postData&&e.postData.contents)||"{}");
    if (body.action === "remoteState") { auth_(body.key); return json_({ok:true,state:readState_()}); }
    if (body.action === "remoteUpdate") {
      auth_(body.key);
      const lock=LockService.getScriptLock(); lock.waitLock(10000);
      try {
        const old=readState_();
        const next={current:body.state&&body.state.current!==undefined?body.state.current:old.current,
          queue:Array.isArray(body.state&&body.state.queue)?body.state.queue:old.queue,updatedAt:Date.now()};
        writeState_(next); return json_({ok:true,state:next});
      } finally { lock.releaseLock(); }
    }
    const folder=DriveApp.getFolderById(DRIVE_FOLDER_ID);
    if(body.action==="delete") {
      if(!body.id) throw new Error("ไม่พบรหัสภาพที่ต้องการลบ");
      const files=folder.getFiles(); let target=null;
      while(files.hasNext()){const f=files.next();if(f.getId()===String(body.id)){target=f;break;}}
      if(!target) throw new Error("ไม่พบไฟล์นี้ในโฟลเดอร์โฆษณา");
      target.setTrashed(true); return json_({ok:true,id:target.getId()});
    }
    if(body.action!=="upload") throw new Error("Unsupported action");
    if(!body.name||!body.base64) throw new Error("ข้อมูลไฟล์ไม่ครบ");
    const bytes=Utilities.base64Decode(body.base64);
    if(bytes.length>MAX_FILE_BYTES) throw new Error("ไฟล์ต้องมีขนาดไม่เกิน 10 MB");
    const mime=String(body.mimeType||"image/jpeg"); if(!mime.startsWith("image/")) throw new Error("รองรับเฉพาะไฟล์รูปภาพ");
    const blob=Utilities.newBlob(bytes,mime,String(body.name).replace(/[\\\\/:*?"<>|]/g,"_"));
    const file=folder.createFile(blob); let warning="";
    try{file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);}catch(err){warning=String(err.message||err);}
    return json_({ok:true,id:file.getId(),name:file.getName(),url:"https://lh5.googleusercontent.com/d/"+file.getId(),warning});
  } catch(err) { return json_({ok:false,error:String(err.message||err)}); }
}

function remoteKey_(){let k=PropertiesService.getScriptProperties().getProperty(KEY_PROP);if(!k) throw new Error("กรุณารัน init() ก่อนใช้งาน");return k;}
function auth_(key){if(!key||key!==remoteKey_()) throw new Error("ลิงก์รีโมตไม่ถูกต้องหรือหมดอายุ");}
function readState_(){const id=PropertiesService.getScriptProperties().getProperty(DB_PROP);if(!id) throw new Error("ยังไม่ได้สร้างฐานข้อมูล กรุณารัน init()");const sh=SpreadsheetApp.openById(id).getSheetByName("RemoteState");const raw=sh.getRange(2,2).getValue();return raw?JSON.parse(raw):{current:null,queue:[],updatedAt:0};}
function writeState_(state){const id=PropertiesService.getScriptProperties().getProperty(DB_PROP);if(!id) throw new Error("ยังไม่ได้สร้างฐานข้อมูล กรุณารัน init()");SpreadsheetApp.openById(id).getSheetByName("RemoteState").getRange(2,2,1,2).setValues([[JSON.stringify(state),new Date()]]);}
function json_(data){return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);}
