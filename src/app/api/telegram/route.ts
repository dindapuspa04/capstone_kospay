import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { notifyTenant } from "@/lib/telegram";

// Webhook Telegram Bot KosPay:
// 1. Mendukung kode verifikasi sekali pakai: "/start <KODE>", "/link <KODE>", atau "<KODE>"
// 2. Fallback lama: "/start" mencocokkan msg.from.username dengan profiles.telegram_username
// Set webhook: setWebhook?url=.../api/telegram&secret_token=$TELEGRAM_WEBHOOK_SECRET
function extractVerificationCode(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (/^\/(start|link)\s+/i.test(trimmed)) {
    const parts = trimmed.split(/\s+/);
    const candidate = parts[1]?.trim().toUpperCase();
    return candidate && /^[A-Z0-9-]{6,20}$/.test(candidate) ? candidate : null;
  }

  if (!trimmed.startsWith("/") && /^[A-Z0-9-]{6,20}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  return null;
}

export async function POST(req: NextRequest) {
  if (
    req.headers.get("x-telegram-bot-api-secret-token") !==
    process.env.TELEGRAM_WEBHOOK_SECRET
  ) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const msg = body?.message;
  const chatId = msg?.chat?.id;
  const text: string | undefined = msg?.text;

  if (!chatId || !text) {
    return NextResponse.json({ ok: true });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  const sb = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const code = extractVerificationCode(text);
  const tgUsername: string | undefined = msg.from?.username;

  if (code) {
    const nowIso = new Date().toISOString();
    const { data: linkRow, error: linkErr } = await sb
      .from("telegram_link_codes")
      .select("id, tenant_id, expires_at, used_at")
      .eq("code", code)
      .maybeSingle();

    if (!linkErr && linkRow) {
      if (linkRow.used_at !== null) {
        await notifyTenant(
          chatId,
          "⚠️ Kode verifikasi ini sudah pernah digunakan. Silakan buat kode baru di halaman Kamar & Akun Portal Penghuni."
        );
        return NextResponse.json({ ok: true });
      }

      if (new Date(linkRow.expires_at) <= new Date()) {
        await notifyTenant(
          chatId,
          "⏰ Kode verifikasi sudah kedaluwarsa (berlaku 10 menit). Silakan buat kode baru di halaman Kamar & Akun Portal Penghuni."
        );
        return NextResponse.json({ ok: true });
      }

      const { data: claimed } = await sb
        .from("telegram_link_codes")
        .update({ used_at: nowIso })
        .eq("id", linkRow.id)
        .is("used_at", null)
        .gt("expires_at", nowIso)
        .select("id, tenant_id")
        .maybeSingle();

      if (!claimed) {
        await notifyTenant(
          chatId,
          "⚠️ Kode verifikasi tidak valid atau baru saja kedaluwarsa. Silakan buat kode baru di Portal Penghuni."
        );
        return NextResponse.json({ ok: true });
      }

      const updateFields: Record<string, unknown> = {
        telegram_chat_id: chatId,
      };
      if (tgUsername) {
        updateFields.telegram_username = tgUsername;
      }

      await sb
        .from("profiles")
        .update(updateFields)
        .eq("id", claimed.tenant_id);

      await notifyTenant(
        chatId,
        "✅ Akun Telegram Anda berhasil tertaut dengan KosPay! Anda akan menerima pengingat tagihan dan info verifikasi pembayaran di sini."
      );
      return NextResponse.json({ ok: true });
    }

    // Jika format mirip kode tetapi tidak ditemukan di DB
    if (!text.trim().startsWith("/start")) {
      await notifyTenant(
        chatId,
        "❌ Kode verifikasi tidak ditemukan. Periksa kembali kode di halaman Kamar & Akun Portal Penghuni."
      );
      return NextResponse.json({ ok: true });
    }
  }

  // Fallback lama untuk "/start" tanpa kode atau pencocokan username Telegram
  if (text.trim().startsWith("/start")) {
    if (tgUsername) {
      const { data: matched } = await sb
        .from("profiles")
        .update({ telegram_chat_id: chatId })
        .eq("telegram_username", tgUsername)
        .select("id")
        .maybeSingle();

      if (matched) {
        await notifyTenant(
          chatId,
          "Halo! Akun Telegram Anda tertaut dengan KosPay."
        );
        return NextResponse.json({ ok: true });
      }
    }

    await notifyTenant(
      chatId,
      "Halo! Untuk menautkan akun KosPay, buka menu Kamar & Akun di Portal Penghuni, klik \"Hubungkan Telegram\", lalu kirim kode verifikasi ke bot ini."
    );
  }

  return NextResponse.json({ ok: true });
}
