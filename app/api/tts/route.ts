import { EdgeTTS } from "@andresaya/edge-tts";
export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TEXT_LENGTH = 500;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) return Response.json({ error: "กรุณาระบุข้อความที่ต้องการประกาศ" }, { status: 400 });
    if (text.length > MAX_TEXT_LENGTH) {
      return Response.json({ error: "ข้อความยาวเกินกำหนด" }, { status: 413 });
    }

    const tts = new EdgeTTS({ timeout: 45000, voicesCacheTtl: 3600000 });
    const result = await tts.generate(text, "th-TH-PremwadeeNeural", {
      rate: "-5%",
      pitch: "+0Hz",
      volume: "100%",
      outputFormat: "audio-24khz-96kbitrate-mono-mp3",
      timeout: 45000
    });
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
  } catch (error) {
    console.error("Thai TTS error:", error);
    return Response.json({
      error: error instanceof Error ? error.message : "เชื่อมต่อระบบเสียงภาษาไทยไม่สำเร็จ"
    }, { status: 502 });
  }
}
