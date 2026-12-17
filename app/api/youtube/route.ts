import { NextRequest, NextResponse } from "next/server";

type VideoResult = {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationSeconds?: number;
};

function extractInitialData(html: string): unknown {
  const marker = "ytInitialData";
  const markerIndex = html.indexOf(marker);
  if (markerIndex < 0) return null;

  const equalsIndex = html.indexOf("=", markerIndex + marker.length);
  const start = html.indexOf("{", equalsIndex);
  if (equalsIndex < 0 || start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < html.length; i++) {
    const char = html[i];

    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }

    if (char === '"') inString = true;
    else if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

function textOf(value: any): string {
  if (!value) return "";
  if (typeof value.simpleText === "string") return value.simpleText;
  if (Array.isArray(value.runs)) return value.runs.map((run: any) => run.text || "").join("");
  return "";
}

function parseDuration(value: any): number | undefined {\n  const label = textOf(value).trim();\n  if (!label || label.toUpperCase() === "LIVE") return undefined;\n  const parts = label.split(":").map((part) => Number(part));\n  if (parts.length < 2 || parts.length > 3 || parts.some((part) => !Number.isFinite(part))) return undefined;\n  return parts.reduce((total, part) => total * 60 + part, 0);\n}\n\nfunction collectVideos(root: unknown): VideoResult[] {
  const results: VideoResult[] = [];
  const seen = new Set<string>();

  function visit(node: any) {
    if (!node || typeof node !== "object") return;

    if (node.videoRenderer?.videoId) {
      const video = node.videoRenderer;
      const id = String(video.videoId);
      if (!seen.has(id)) {
        seen.add(id);
        const thumbnails = video.thumbnail?.thumbnails || [];
        results.push({
          id,
          title: textOf(video.title) || "YouTube video",
          channel: textOf(video.ownerText) || textOf(video.shortBylineText) || "YouTube",
          thumbnail: thumbnails[thumbnails.length - 1]?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,\n          durationSeconds: parseDuration(video.lengthText),
        });
      }
    }

    if (Array.isArray(node)) node.forEach(visit);
    else Object.values(node).forEach(visit);
  }

  visit(root);
  return results.slice(0, 12);
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ items: [] });

  try {
    const url = new URL("https://www.youtube.com/results");
    url.searchParams.set("search_query", q);

    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "th-TH,th;q=0.9,en;q=0.8",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: "YouTube ไม่อนุญาตให้ดึงผลการค้นหาในขณะนี้ กรุณาลองใหม่ภายหลัง" },
        { status: 502 },
      );
    }

    const html = await res.text();
    const initialData = extractInitialData(html);
    if (!initialData) {
      return NextResponse.json(
        { error: "ไม่สามารถอ่านผลการค้นหาจาก YouTube ได้ในขณะนี้" },
        { status: 502 },
      );
    }

    const items = collectVideos(initialData);
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      { error: "เชื่อมต่อ YouTube ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" },
      { status: 502 },
    );
  }
}
