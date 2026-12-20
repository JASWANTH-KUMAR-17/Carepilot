import { NextRequest, NextResponse } from "next/server";

import { ConfiguredAiProvider } from "@/lib/ai/provider";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const body = (await request.json()) as {
    organizationId?: string;
    message?: string;
  };
  const organizationId = body.organizationId?.trim();
  const message = body.message?.trim();

  if (!organizationId || !message) {
    return NextResponse.json(
      { error: "Organization and message are required" },
      { status: 400 },
    );
  }

  if (message.length > 20000) {
    return NextResponse.json(
      { error: "Message is too long" },
      { status: 400 },
    );
  }

  const { data: membership } = await supabase
    .from("organization_memberships")
    .select("organization_id")
    .eq("organization_id", organizationId)
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) {
    return NextResponse.json(
      { error: "Organization membership required" },
      { status: 403 },
    );
  }

  const provider =
    process.env.AI_PROVIDER === "anthropic"
      ? "anthropic"
      : process.env.AI_PROVIDER === "compatible"
        ? "compatible"
        : "openai";
  const model =
    process.env.AI_MODEL ||
    (provider === "anthropic" ? "claude-3-5-haiku-latest" : "gpt-4o-mini");

  let conversationId: string | null = null;
  const { data: conversation } = await supabase
    .from("ai_conversations")
    .insert({
      organization_id: organizationId,
      user_id: user.id,
      title: message.slice(0, 80),
    })
    .select("id")
    .single();

  if (conversation) {
    conversationId = conversation.id;
  }

  if (conversationId) {
    await supabase.from("ai_messages").insert({
      conversation_id: conversationId,
      organization_id: organizationId,
      role: "user",
      content: message,
    });
  }

  try {
    const adapter = new ConfiguredAiProvider({ provider, model });
    const response = await adapter.chat([{ role: "user", content: message }]);

    if (conversationId) {
      await supabase.from("ai_messages").insert({
        conversation_id: conversationId,
        organization_id: organizationId,
        role: "assistant",
        content: response,
      });
    }

    return NextResponse.json({ response });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "AI provider request failed",
      },
      { status: 502 },
    );
  }
}
