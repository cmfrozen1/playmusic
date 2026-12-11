/**
 * PLAYMUSIC STATION - Google Apps Script backend
 * 1) Create a standalone Apps Script project.
 * 2) Paste this file into Code.gs.
 * 3) Set DRIVE_FOLDER_ID to your advertising folder.
 * 4) Deploy > New deployment > Web app; Execute as Me; Who has access: Anyone.
 * 5) Copy the /exec URL into GAS_WEB_APP_URL in the Next.js environment.
 */
const DRIVE_FOLDER_ID = "1p0lkus6PRQfHurta1n37LTVhEVceVUhs";
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per image
function doGet() {
  const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
  const files = folder.getFiles();
  const items = [];
  while (files.hasNext()) {
    const f = files.next();
    if (!f.getMimeType().startsWith("image/")) continue;
    items.push({ id: f.getId(), name: f.getName(), mimeType: f.getMimeType(), url: "https://lh5.googleusercontent.com/d/" + f.getId() });
  }
  items.sort((a,b) => a.name.localeCompare(b.name));
  return json_({ ok:true, items });
}
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (body.action !== "upload") throw new Error("Unsupported action");
    if (!body.name || !body.base64) throw new Error("ข้อมูลไฟล์ไม่ครบ");
    const bytes = Utilities.base64Decode(body.base64);
    if (bytes.length > MAX_FILE_BYTES) throw new Error("ไฟล์ต้องมีขนาดไม่เกิน 10 MB");
    const mime = String(body.mimeType || "image/jpeg");
    if (!mime.startsWith("image/")) throw new Error("รองรับเฉพาะไฟล์รูปภาพ");
    const blob = Utilities.newBlob(bytes, mime, String(body.name).replace(/[\\/:*?"<>|]/g, "_"));
    const file = DriveApp.getFolderById(DRIVE_FOLDER_ID).createFile(blob);
    let shareWarning = "";\n    try {\n      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);\n    } catch (shareErr) {\n      // Upload may still succeed when the Workspace administrator blocks public link sharing.\n      shareWarning = "อัปโหลดแล้ว แต่ระบบไม่สามารถเปิดสิทธิ์ Anyone with link ได้: " + String(shareErr.message || shareErr);\n    }
    // lh5-style image URL used by the slideshow renderer.
    return json_({ ok:true, id:file.getId(), name:file.getName(), url:"https://lh5.googleusercontent.com/d/" + file.getId(), warning:shareWarning });
  } catch (err) { return json_({ ok:false, error:String(err.message || err) }); }
}
function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
