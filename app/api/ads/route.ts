import { NextResponse } from "next/server";

const GAS_URL = process.env.GAS_WEB_APP_URL || "https://script.google.com/macros/s/AKfycbwnUefnH-DWITcm_DrOpz32wl8_QxmaO4O4FXU4tPREF4r5fF6QFmEzbRaDh--q9ekn/exec";

export async function GET() {
  try {
    const response = await fetch(GAS_URL, { cache: "no-store", redirect: "follow" });
    const data = await response.json();
    if (!response.ok || data.ok === false) {
      return NextResponse.json({ items: [], error: data.error || "Google Drive ตอบกลับไม่สำเร็จ" }, { status: 502 });
    }
    return NextResponse.json({ items: data.items || [], configured: true });
  } catch (error) {
    return NextResponse.json({
      items: [],
      configured: true,
      error: error instanceof Error ? error.message : "ไม่สามารถอ่านรายการโฆษณาจาก Google Drive ได้"
    }, { status: 502 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (body.action === "delete" && !body.id) {
      return NextResponse.json({ error: "ไม่พบรหัสภาพที่ต้องการลบ" }, { status: 400 });
    }
    if (body.action === "upload" && (!body.base64 || !body.name)) {
      return NextResponse.json({ error: "ข้อมูลอัปโหลดไม่ครบ" }, { status: 400 });
    }
    if (body.action !== "upload" && body.action !== "delete") {
      return NextResponse.json({ error: "คำสั่งไม่ถูกต้อง" }, { status: 400 });
    }
    const response = await fetch(GAS_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow",
      cache: "no-store"
    });
    const data = await response.json();
    if (!response.ok || data.ok === false) {
      return NextResponse.json({ error: data.error || "Google Apps Script ปฏิเสธคำสั่ง" }, { status: 502 });
    }
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "เชื่อมต่อ Google Apps Script ไม่สำเร็จ"
    }, { status: 502 });
  }
}
