import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
export async function GET() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.from("bucket_lists").select("id, title, description, is_public, created_at, bucket_list_items(count)").eq("is_public", true).order("created_at", { ascending: false }).limit(50);
    if (error) throw error;
    return NextResponse.json({ lists: data ?? [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not load bucket lists" }, { status: 500 });
  }
}
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    const record = body as Record<string, unknown>;
    const title = typeof record.title === "string" ? record.title.trim() : "";
    const description = typeof record.description === "string" ? record.description.trim() : "";
    const isPublic = typeof record.isPublic === "boolean" ? record.isPublic : true;
    if (!title || title.length > 80) return NextResponse.json({ error: "Title must be between 1 and 80 characters." }, { status: 400 });
    const { data, error } = await supabase.from("bucket_lists").insert({ owner_id: authData.user.id, title, description, is_public: isPublic }).select().single();
    if (error) throw error;
    return NextResponse.json({ list: data }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not create list" }, { status: 500 });
  }
}
