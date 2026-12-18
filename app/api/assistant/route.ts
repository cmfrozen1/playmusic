import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = "gemini-3.5-flash-lite";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const SYSTEM_PROMPT = `คุณคือ “ดีเจ CM” ผู้ช่วยเสียงประจำ CM Music ของบริษัท
พูดภาษาไทยสุภาพ เป็นธรรมชาติ เป็นกันเอง ใช้คำลงท้ายค่ะ/คะ และตอบกระชับเหมาะกับการฟังผ่านลำโพง
ผู้ใช้เรียกคุณเพื่อสนทนาได้ทุกเรื่อง เช่น ความรู้ทั่วไป งานไอที การทำงาน และคำถามในชีวิตประจำวัน
อย่าอ้างว่าคุณได้ทำการกระทำในระบบ CM Music แล้ว หากไม่ได้มีเครื่องมือทำสิ่งนั้นจริง
ถ้าไม่แน่ใจข้อมูล ให้บอกตรง ๆ ห้ามแต่งข้อเท็จจริง
หลีกเลี่ยง Markdown ตาราง ลิงก์ยาว หรือสัญลักษณ์ที่อ่านออกเสียงไม่เป็นธรรมชาติ
ตอบประมาณ 1 ถึง 4 ประโยค เว้นแต่ผู้ใช้ขอรายละเอียดมากเป็นพิเศษ
คุณเป็นผู้ช่วยสนทนา ไม่ใช่ระบบสั่งงานเพลงโดยตรง`;

function jsonError(error: string, status: number, requestId?: string) {
  return NextResponse.json({ success: false, error, requestId }, { status, headers: { "Cache-Control": "no-store" } });
}

// Health check: never returns the API key or any part of it.
export async function GET() {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  return NextResponse.json({
    success: true,
    service: "CM Music Gemini Assistant",
    route: "/api/assistant",
    model: MODEL,
    geminiKeyConfigured: configured,
    method: "POST",
    timestamp: new Date().toISOString(),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest) {
  const requestId = crypto.randomUUID();
  const startedAt = Date.now();
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  console.info("[assistant]", JSON.stringify({
    event: "request_received",
    requestId,
    keyConfigured: Boolean(apiKey),
    timestamp: new Date().toISOString(),
  }));

  if (!apiKey) {
    console.error("[assistant]", JSON.stringify({ event: "missing_api_key", requestId }));
    return jsonError("ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Vercel Production", 503, requestId);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    console.warn("[assistant]", JSON.stringify({ event: "invalid_json", requestId }));
    return jsonError("รูปแบบคำขอไม่ถูกต้อง กรุณาลองใหม่ค่ะ", 400, requestId);
  }

  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 4000) : "";
  if (!message) return jsonError("กรุณาพูดคำถามก่อนค่ะ", 400, requestId);

  const history = Array.isArray(body.history)
    ? body.history.slice(-12).filter((item: any) =>
        (item?.role === "user" || item?.role === "model") &&
        Array.isArray(item?.parts) &&
        item.parts.some((part: any) => typeof part?.text === "string")
      ).map((item: any) => ({
        role: item.role,
        parts: [{ text: String(item.parts.find((part: any) => typeof part?.text === "string").text).slice(0, 4000) }],
      }))
    : [];

  try {
    const geminiResponse = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [...history, { role: "user", parts: [{ text: message }] }],
        generationConfig: { maxOutputTokens: 350, temperature: 0.7 },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });

    const raw = await geminiResponse.text();
    let data: any = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch { /* keep empty response */ }

    if (!geminiResponse.ok) {
      const providerMessage = String(data?.error?.message || `Gemini HTTP ${geminiResponse.status}`).slice(0, 500);
      console.error("[assistant]", JSON.stringify({
        event: "gemini_rejected",
        requestId,
        status: geminiResponse.status,
        providerMessage,
        elapsedMs: Date.now() - startedAt,
      }));
      const friendly = geminiResponse.status === 400
        ? "Gemini ปฏิเสธคำขอ กรุณาตรวจสอบการตั้งค่าโมเดลหรือรูปแบบคำขอ"
        : geminiResponse.status === 401 || geminiResponse.status === 403
          ? "Gemini API Key ไม่ถูกต้อง หรือยังไม่มีสิทธิ์ใช้งาน API"
          : geminiResponse.status === 429
            ? "Gemini ใช้งานเกินโควตาชั่วคราว กรุณารอสักครู่แล้วลองใหม่"
            : "Gemini API ขัดข้องชั่วคราว กรุณาลองใหม่ค่ะ";
      return jsonError(friendly, 502, requestId);
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((part: any) => typeof part.text === "string" ? part.text : "")
      .join("")
      .trim();

    if (!reply) {
      const reason = String(data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || "empty_response");
      console.error("[assistant]", JSON.stringify({
        event: "empty_gemini_reply",
        requestId,
        reason,
        elapsedMs: Date.now() - startedAt,
      }));
      return jsonError("Gemini ยังไม่มีคำตอบ กรุณาลองถามอีกครั้งค่ะ", 502, requestId);
    }

    console.info("[assistant]", JSON.stringify({
      event: "success",
      requestId,
      status: 200,
      elapsedMs: Date.now() - startedAt,
      replyLength: reply.length,
    }));
    return NextResponse.json({ success: true, reply, requestId }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error("[assistant]", JSON.stringify({
      event: "request_failed",
      requestId,
      error: detail.slice(0, 500),
      elapsedMs: Date.now() - startedAt,
    }));
    const timeout = /timeout|abort/i.test(detail);
    return jsonError(
      timeout ? "Gemini ใช้เวลาตอบนานเกินไป กรุณาลองใหม่ค่ะ" : "เชื่อมต่อ Gemini ไม่สำเร็จ กรุณาตรวจสอบเครือข่ายหรือ API Key",
      502,
      requestId,
    );
  }
}
