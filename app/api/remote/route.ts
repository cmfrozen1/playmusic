import { NextRequest, NextResponse } from "next/server";
const GAS_URL = "https://script.google.com/macros/s/AKfycbwnUefnH-DWITcm_DrOpz32wl8_QxmaO4O4FXU4tPREF4r5fF6QFmEzbRaDh--q9ekn/exec";
export async function GET(req:NextRequest){
  try {
    const params=new URLSearchParams(req.nextUrl.searchParams);
    const r=await fetch(GAS_URL+"?"+params.toString(),{cache:"no-store",redirect:"follow"});
    const d=await r.json(); return NextResponse.json(d,{status:r.ok?200:502});
  } catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:"เชื่อมต่อ Google Apps Script ไม่สำเร็จ"},{status:502});}
}
export async function POST(req:NextRequest){
  try {
    const body=await req.json();
    const r=await fetch(GAS_URL,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(body),cache:"no-store",redirect:"follow"});
    const d=await r.json(); return NextResponse.json(d,{status:r.ok&&d.ok!==false?200:502});
  } catch(e){return NextResponse.json({ok:false,error:e instanceof Error?e.message:"เชื่อมต่อ Google Apps Script ไม่สำเร็จ"},{status:502});}
}
