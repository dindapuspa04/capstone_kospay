import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import type { TenantProfile, UserRole } from "@/types/portal";

export type TenantAuthResult =
  | {
      status: "ok";
      userId: string;
      email: string | null;
      profile: TenantProfile;
    }
  | {
      status: "forbidden_owner";
      userId: string;
      email: string | null;
    }
  | {
      status: "missing_profile";
      userId: string;
      email: string | null;
    };

export async function getTenantAuth(): Promise<TenantAuthResult> {
  const sb = supabaseServer();
  const {
    data: { user },
  } = await sb.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profileRow } = await sb
    .from("profiles")
    .select("id, full_name, role, phone, telegram_username, telegram_chat_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profileRow) {
    return {
      status: "missing_profile",
      userId: user.id,
      email: user.email ?? null,
    };
  }

  const role = profileRow.role as UserRole;
  if (role === "owner") {
    return {
      status: "forbidden_owner",
      userId: user.id,
      email: user.email ?? null,
    };
  }

  if (role !== "tenant") {
    return {
      status: "missing_profile",
      userId: user.id,
      email: user.email ?? null,
    };
  }

  return {
    status: "ok",
    userId: user.id,
    email: user.email ?? null,
    profile: {
      id: profileRow.id,
      fullName: profileRow.full_name,
      role,
      phone: profileRow.phone ?? null,
      telegramUsername: profileRow.telegram_username ?? null,
      telegramChatId:
        profileRow.telegram_chat_id !== null &&
        profileRow.telegram_chat_id !== undefined
          ? Number(profileRow.telegram_chat_id)
          : null,
    },
  };
}
