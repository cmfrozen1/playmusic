import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const apiKey = process.env.GOOGLE_TTS_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "ยังไม่ได้ตั้งค่า GOOGLE_TTS_API_KEY ใน Vercel กรุณาตั้งค่าก่อนใช้งานเสียงประกาศ" },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลคำประกาศไม่ถูกต้อง" }, { status: 400 });
  }

  const text = typeof body === "object" && body !== null && "text" in body
    ? (body as { text?: unknown }).text
    : undefined;

  if (typeof text !== "string" || !text.trim() || text.length > 500) {
    return NextResponse.json(
      { error: "กรุณาระบุข้อความประกาศ 1–500 ตัวอักษร" },
      { status: 400 },
    );
  }

  try {
    const googleResponse = await fetch(
      `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          input: { text: text.trim() },
          voice: {
            languageCode: "th-TH",
            name: "th-TH-Chirp3-HD-Sulafat",
          },
          audioConfig: {
            audioEncoding: "MP3",
          },
        }),
      },
    );

    const result = await googleResponse.json();
    if (!googleResponse.ok) {
      const message =
        result?.error?.message || "Google Cloud Text-to-Speech ไม่สามารถสร้างเสียงได้";
      return NextResponse.json({ error: message }, { status: googleResponse.status });
    }

    if (typeof result.audioContent !== "string") {
      return NextResponse.json(
        { error: "Google Cloud TTS ไม่ส่งข้อมูลเสียงกลับมา" },
        { status: 502 },
      );
    }

    const audio = Buffer.from(result.audioContent, "base64");
    return new Response(new Uint8Array(audio), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audio.byteLength),
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error && error.name === "TimeoutError"
        ? "Google Cloud TTS ใช้เวลาตอบสนองนานเกินไป กรุณาลองอีกครั้ง"
        : "เชื่อมต่อ Google Cloud Text-to-Speech ไม่สำเร็จ";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
