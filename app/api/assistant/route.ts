import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `คุณคือ “ดีเจ CM” ผู้ช่วยเสียงประจำ CM Music ของบริษัท
พูดภาษาไทยสุภาพ เป็นธรรมชาติ เป็นกันเอง ใช้คำลงท้ายค่ะ/คะ และตอบกระชับเหมาะกับการฟังผ่านลำโพง
ผู้ใช้เรียกคุณเพื่อสนทนาได้ทุกเรื่อง เช่น ความรู้ทั่วไป งานไอที การทำงาน และคำถามในชีวิตประจำวัน
อย่าอ้างว่าคุณได้ทำการกระทำในระบบ CM Music แล้ว หากไม่ได้มีเครื่องมือทำสิ่งนั้นจริง
ถ้าไม่แน่ใจข้อมูล ให้บอกตรง ๆ ห้ามแต่งข้อเท็จจริง
หลีกเลี่ยง Markdown ตาราง ลิงก์ยาว หรือสัญลักษณ์ที่อ่านออกเสียงไม่เป็นธรรมชาติ
ตอบประมาณ 1 ถึง 4 ประโยค เว้นแต่ผู้ใช้ขอรายละเอียดมากเป็นพิเศษ
คุณเป็นผู้ช่วยสนทนา ไม่ใช่ระบบสั่งงานเพลงโดยตรง`;

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Vercel" }, { status: 503 });
  }

  try {
    const body = await req.json();
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 4000) : "";
    if (!message) return NextResponse.json({ error: "กรุณาพูดคำถามก่อนค่ะ" }, { status: 400 });

    const history = Array.isArray(body.history)
      ? body.history.slice(-12).filter((item: any) =>
          (item?.role === "user" || item?.role === "model") &&
          Array.isArray(item?.parts) &&
          item.parts.some((part: any) => typeof part?.text === "string")
        ).map((item: any) => ({
          role: item.role,
          parts: [{ text: String(item.parts[0].text).slice(0, 4000) }],
        }))
      : [];

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [...history, { role: "user", parts: [{ text: message }] }],
          generationConfig: { maxOutputTokens: 350 },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(25000),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json({ error: "Gemini API ตอบกลับไม่สำเร็จ กรุณาตรวจสอบ API Key และโควตา" }, { status: 502 });
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((part: any) => typeof part.text === "string" ? part.text : "")
      .join("")
      .trim();

    if (!reply) return NextResponse.json({ error: "Gemini ยังไม่มีคำตอบ กรุณาลองถามอีกครั้ง" }, { status: 502 });
    return NextResponse.json({ reply });
  } catch {
    return NextResponse.json({ error: "เชื่อมต่อ Gemini ไม่สำเร็จ กรุณาลองใหม่ค่ะ" }, { status: 502 });
  }
}
