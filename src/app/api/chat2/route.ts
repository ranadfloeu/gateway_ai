import { NextResponse } from "next/server"
export const dynamic = "force-dynamic"
export async function GET() {
  return NextResponse.json({ status: "chat2 works!" })
}
export async function POST() {
  return NextResponse.json({ status: "chat2 POST works!" })
}
