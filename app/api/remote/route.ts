import { NextRequest, NextResponse } from "next/server";
const GAS_URL = "https://script.google.com/macros/s/AKfycbyt1kZ2uTUlux6Q4MOseF4DzVvMIHw5v7ZBLjhHrHinbypBHAOEXrlpt89SoNmKMOn8/exec";
const GAS_TIMEOUT_MS = 15000;
async function gasFetch(url:string,init?:RequestInit){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),GAS_TIMEOUT_MS);
  try{return await fetch(url,{...init,signal:controller.signal,cache:"no-store",redirect:"follow"});}
  finally{clearTimeout(timer);}
}
async function readGasJson(response:Response){
  const raw=await response.text();
  try{return JSON.parse(raw);}catch{throw new Error("Google Apps Script ส่งข้อมูลกลับไม่ใช่ JSON: "+raw.slice(0,180));}
}
export async function GET(req:NextRequest){
  try {
    const params=new URLSearchParams(req.nextUrl.searchParams);
    const r=await gasFetch(GAS_URL+"?"+params.toString());
    const d=await readGasJson(r); return NextResponse.json(d,{status:r.ok?200:502});
  } catch(e){const message=e instanceof Error?(e.name==="AbortError"?"Google Apps Script ตอบสนองช้าเกิน 15 วินาที กรุณาตรวจสอบการ Deploy Web App และลองใหม่":e.message):"เชื่อมต่อ Google Apps Script ไม่สำเร็จ";return NextResponse.json({ok:false,error:message},{status:502});}
}
export async function POST(req:NextRequest){
  try {
    const body=await req.json();
    const r=await gasFetch(GAS_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(body)});
    const d=await readGasJson(r); return NextResponse.json(d,{status:r.ok&&d.ok!==false?200:502});
  } catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:"เชื่อมต่อ Google Apps Script ไม่สำเร็จ"},{status:502});}
}
