import { NextResponse } from "next/server";
export async function GET() {
 const url = process.env.GAS_WEB_APP_URL || "https://script.google.com/macros/s/AKfycbzTi7zZjq7-Z0I9st3pHiPTJ6zU0SHIUkiGUsqp3OOduc2iVoqUawajfgqh56eG4ARO/exec";
 if (!url) return NextResponse.json({ items: [], configured:false });
 try { const r = await fetch(url, { cache:"no-store" }); const data = await r.json(); return NextResponse.json({ items:data.items || [], configured:true }); }
 catch { return NextResponse.json({ items:[], configured:true, error:"ไม่สามารถอ่านรายการโฆษณาจาก Google Drive ได้" }, {status:502}); }
}
export async function POST(req: Request) {
 const url = process.env.GAS_WEB_APP_URL;
 if (!url) return NextResponse.json({error:"ยังไม่ได้ตั้งค่า GAS_WEB_APP_URL"},{status:503});
 const body = await req.json();
 try { const r = await fetch(url, { method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(body), redirect:"follow" }); const data = await r.json(); if (!r.ok || data.ok === false) return NextResponse.json({error:data.error || "อัปโหลดไม่สำเร็จ"},{status:502}); return NextResponse.json(data); }
 catch { return NextResponse.json({error:"เชื่อมต่อ Google Apps Script ไม่สำเร็จ ตรวจสอบ URL และสิทธิ์การ Deploy"},{status:502}); }
}
