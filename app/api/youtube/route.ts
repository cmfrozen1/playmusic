import { NextRequest, NextResponse } from "next/server";
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ items: [] });
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return NextResponse.json({ error: "กรุณาตั้งค่า YOUTUBE_API_KEY ใน Environment Variables" }, { status: 503 });
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.search = new URLSearchParams({ part:"snippet", type:"video", maxResults:"12", q, key }).toString();
  const res = await fetch(url, { next: { revalidate: 60 } });
  const data = await res.json();
  if (!res.ok) return NextResponse.json({ error: data.error?.message || "ค้นหา YouTube ไม่สำเร็จ" }, { status: res.status });
  return NextResponse.json({ items: (data.items || []).map((v: any) => ({ id:v.id.videoId, title:v.snippet.title, channel:v.snippet.channelTitle, thumbnail:v.snippet.thumbnails?.high?.url || v.snippet.thumbnails?.medium?.url })) });
}
