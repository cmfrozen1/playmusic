import { EdgeTTS } from "@andresaya/edge-tts";
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TEXT_LENGTH = 500;

async function synthesizeThai(text: string) {
  const tts = new EdgeTTS({ timeout: 45000, voicesCacheTtl: 3600000 });
  return tts.generate(text, "th-TH-PremwadeeNeural", {
    rate: "-5%",
    pitch: "+0Hz",
    volume: "100%",
    outputFormat: "audio-24khz-96kbitrate-mono-mp3",
    timeout: 45000
  });
}

async function audioResponse(text: string) {
  const result = await synthesizeThai(text);
  if (!result.audio || result.audio.length === 0) {
    return Response.json({ error: "ไม่พบข้อมูลเสียงจากบริการเสียงภาษาไทย" }, { status: 502 });
  }
  return new Response(Buffer.from(result.audio), {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Content-Length": String(result.audio.length),
      "Cache-Control": "no-store",
      "X-TTS-Voice": "th-TH-PremwadeeNeural"
    }
  });
}

export async function GET() {
  try {
    return await audioResponse("ทดสอบเสียงประกาศ ขณะนี้ระบบพร้อมใช้งานแล้วค่ะ");
  } catch (error) {
    console.error("Thai TTS test error:", error);
    return Response.json({ error: error instanceof Error ? error.message : "ทดสอบเสียงไม่สำเร็จ" }, { status: 502 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return Response.json({ error: "กรุณาระบุข้อความที่ต้องการประกาศ" }, { status: 400 });
    if (text.length > MAX_TEXT_LENGTH) {
      return Response.json({ error: "ข้อความยาวเกินกำหนด" }, { status: 413 });
    }
    return await audioResponse(text);
  } catch (error) {
    console.error("Thai TTS error:", error);
    return Response.json({
      error: error instanceof Error ? error.message : "เชื่อมต่อระบบเสียงภาษาไทยไม่สำเร็จ"
    }, { status: 502 });
  }
}
