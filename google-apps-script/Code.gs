/**
 * PLAYMUSIC STATION - Google Apps Script backend
 * Deploy as Web app: Execute as Me; Who has access: Anyone.
 */
const DRIVE_FOLDER_ID = "1p0lkus6PRQfHurta1n37LTVhEVceVUhs";
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function doGet() {
  try {
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
    const files = folder.getFiles();
    const items = [];
    while (files.hasNext()) {
      const f = files.next();
      if (!f.isTrashed() && f.getMimeType().startsWith("image/")) {
        items.push({ id: f.getId(), name: f.getName(), mimeType: f.getMimeType(), url: "https://lh5.googleusercontent.com/d/" + f.getId() });
      }
    }
    items.sort((a,b) => a.name.localeCompare(b.name));
    return json_({ ok:true, items:items });
  } catch (err) {
    return json_({ ok:false, error:String(err.message || err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);

    if (body.action === "delete") {
      if (!body.id) throw new Error("ไม่พบรหัสภาพที่ต้องการลบ");
      const files = folder.getFiles();
      let target = null;
      while (files.hasNext()) {
        const f = files.next();
        if (f.getId() === String(body.id)) { target = f; break; }
      }
      if (!target) throw new Error("ไม่พบไฟล์นี้ในโฟลเดอร์โฆษณา");
      target.setTrashed(true);
      return json_({ ok:true, id:target.getId(), message:"ย้ายไฟล์ไปถังขยะ Google Drive แล้ว" });
    }

    if (body.action !== "upload") throw new Error("Unsupported action");
    if (!body.name || !body.base64) throw new Error("ข้อมูลไฟล์ไม่ครบ");
    const bytes = Utilities.base64Decode(body.base64);
    if (bytes.length > MAX_FILE_BYTES) throw new Error("ไฟล์ต้องมีขนาดไม่เกิน 10 MB");
    const mime = String(body.mimeType || "image/jpeg");
    if (!mime.startsWith("image/")) throw new Error("รองรับเฉพาะไฟล์รูปภาพ");
    const blob = Utilities.newBlob(bytes, mime, String(body.name).replace(/[\\\\/:*?"<>|]/g, "_"));
    const file = folder.createFile(blob);
    let shareWarning = "";
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      shareWarning = "อัปโหลดแล้ว แต่ระบบไม่สามารถเปิดสิทธิ์ Anyone with link ได้: " + String(shareErr.message || shareErr);
    }
    return json_({ ok:true, id:file.getId(), name:file.getName(), url:"https://lh5.googleusercontent.com/d/" + file.getId(), warning:shareWarning });
  } catch (err) {
    return json_({ ok:false, error:String(err.message || err) });
  }
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
