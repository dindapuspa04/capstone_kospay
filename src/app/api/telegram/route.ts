import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { notifyTenant } from "@/lib/telegram";
// Webhook: pengguna kirim "/link <username-profil>" untuk menautkan chat_id.
// Set webhook: setWebhook?url=.../api/telegram&secret_token=$TELEGRAM_WEBHOOK_SECRET
export async function POST(req: NextRequest) {
  if (req.headers.get("x-telegram-bot-api-secret-token") !== process.env.TELEGRAM_WEBHOOK_SECRET)
    return NextResponse.json({ ok: false }, { status: 401 });
  const msg = (await req.json()).message;
  if (!msg?.text?.startsWith("/start")) return NextResponse.json({ ok: true });
  // Pakai service role HANYA di server (tambahkan SUPABASE_SERVICE_ROLE_KEY ke env)
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const username = msg.from?.username;
  if (username) await sb.from("profiles").update({ telegram_chat_id: msg.chat.id }).eq("telegram_username", username);
  await notifyTenant(msg.chat.id, "Halo! Akun Telegram Anda tertaut dengan KosPay.");
  return NextResponse.json({ ok: true });
}
