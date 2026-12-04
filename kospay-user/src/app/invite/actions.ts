"use server";

import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export interface ActivateInvitationState {
  error?: string;
}

async function findAuthUserByEmail(
  admin: ReturnType<typeof supabaseAdmin>,
  email: string
) {
  const target = email.trim().toLowerCase();
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) throw new Error(error.message);

    const users = data?.users ?? [];
    const match = users.find((u) => u.email?.toLowerCase() === target);
    if (match) return match;

    if (users.length < perPage) break;
    page += 1;
  }

  return null;
}

export async function activateInvitationAction(
  formData: FormData
): Promise<ActivateInvitationState> {
  const token = String(formData.get("token") || "").trim();
  const password = String(formData.get("password") || "");
  const confirmPassword = String(formData.get("confirmPassword") || "");

  if (!token || token.length < 32) {
    return { error: "Token undangan tidak valid." };
  }
  if (password.length < 8) {
    return { error: "Kata sandi minimal 8 karakter." };
  }
  if (password !== confirmPassword) {
    return { error: "Konfirmasi kata sandi tidak cocok." };
  }

  let admin: ReturnType<typeof supabaseAdmin>;
  try {
    admin = supabaseAdmin();
  } catch (err: any) {
    return {
      error: err?.message || "Konfigurasi server aktivasi belum lengkap.",
    };
  }

  const { data: invitation, error: invErr } = await admin
    .from("tenant_invitations")
    .select(
      "id, contract_id, email, expires_at, used_at, contracts(id, contract_no, tenant_id, active, profiles(id, full_name, phone, telegram_username))"
    )
    .eq("token", token)
    .maybeSingle();

  if (invErr || !invitation) {
    return {
      error:
        "Tautan undangan tidak ditemukan atau sudah tidak berlaku. Hubungi pemilik kos untuk meminta undangan baru.",
    };
  }

  if (invitation.used_at !== null) {
    return {
      error:
        "Tautan undangan ini sudah pernah digunakan. Silakan masuk melalui halaman Login.",
    };
  }

  if (new Date(invitation.expires_at) <= new Date()) {
    return {
      error:
        "Tautan undangan sudah kedaluwarsa. Hubungi pemilik kos untuk mengirim ulang undangan.",
    };
  }

  const contract = invitation.contracts as unknown as {
    id: string;
    contract_no: string;
    tenant_id: string;
    active: boolean;
    profiles: {
      id: string;
      full_name: string;
      phone: string | null;
      telegram_username: string | null;
    } | null;
  } | null;

  if (!contract || !contract.active) {
    return {
      error:
        "Kontrak sewa untuk undangan ini sudah tidak aktif. Hubungi pemilik kos.",
    };
  }

  const cleanEmail = invitation.email.trim().toLowerCase();
  const oldTenantId = contract.tenant_id;
  const fullName = contract.profiles?.full_name || "Penghuni KosPay";
  const phone = contract.profiles?.phone ?? null;
  const telegramUsername = contract.profiles?.telegram_username ?? null;

  let authUserId: string;
  let createdNewAuthUser = false;
  let alreadySignedIn = false;

  const existingAuthUser = await findAuthUserByEmail(admin, cleanEmail);

  if (!existingAuthUser) {
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email: cleanEmail,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

    if (createErr || !created.user) {
      return {
        error:
          "Gagal membuat akun autentikasi: " +
          (createErr?.message || "Unknown error"),
      };
    }

    authUserId = created.user.id;
    createdNewAuthUser = true;
  } else {
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", existingAuthUser.id)
      .maybeSingle();

    if (existingProfile?.role === "owner") {
      return {
        error:
          "Email ini terdaftar sebagai akun pemilik kos dan tidak dapat digunakan sebagai penghuni. Hubungi pemilik kos.",
      };
    }

    if (existingProfile?.role === "tenant") {
      const sb = supabaseServer();
      const { error: verifyErr } = await sb.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (verifyErr) {
        return {
          error:
            "Email ini sudah terdaftar sebagai akun penghuni. Masukkan password akun Anda yang sudah ada untuk menautkan kontrak, atau login di halaman Masuk / hubungi pemilik kos jika lupa password.",
        };
      }

      authUserId = existingAuthUser.id;
      alreadySignedIn = true;
    } else {
      // Auth user exists without a profile row -> set password & confirm email safely
      const { error: updateAuthErr } =
        await admin.auth.admin.updateUserById(existingAuthUser.id, {
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });

      if (updateAuthErr) {
        return {
          error: "Gagal memperbarui akun autentikasi: " + updateAuthErr.message,
        };
      }

      authUserId = existingAuthUser.id;
    }
  }

  // Upsert profiles row with id = authUserId and role = 'tenant'
  const { error: profileUpsertErr } = await admin.from("profiles").upsert(
    {
      id: authUserId,
      full_name: fullName,
      role: "tenant",
      phone,
      telegram_username: telegramUsername,
    },
    { onConflict: "id" }
  );

  if (profileUpsertErr) {
    if (createdNewAuthUser) {
      await admin.auth.admin.deleteUser(authUserId);
    }
    return {
      error: "Gagal menyimpan profil penghuni: " + profileUpsertErr.message,
    };
  }

  // Atomically claim the invitation token
  const nowIso = new Date().toISOString();
  const { data: claimedInv, error: claimErr } = await admin
    .from("tenant_invitations")
    .update({ used_at: nowIso })
    .eq("id", invitation.id)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .select("id")
    .maybeSingle();

  if (claimErr || !claimedInv) {
    if (createdNewAuthUser) {
      await admin.from("profiles").delete().eq("id", authUserId);
      await admin.auth.admin.deleteUser(authUserId);
    }
    return {
      error:
        "Tautan undangan sudah digunakan atau baru saja kedaluwarsa. Hubungi pemilik kos.",
    };
  }

  // Link contract to authUserId
  const { error: linkContractErr } = await admin
    .from("contracts")
    .update({ tenant_id: authUserId })
    .eq("id", contract.id);

  if (linkContractErr) {
    return {
      error: "Gagal menautkan kontrak ke akun baru: " + linkContractErr.message,
    };
  }

  // Clean up temporary offline profile if it differs from authUserId and has no other references
  if (oldTenantId && oldTenantId !== authUserId) {
    await admin
      .from("tickets")
      .update({ reporter_id: authUserId })
      .eq("reporter_id", oldTenantId);
    await admin
      .from("notification_logs")
      .update({ tenant_id: authUserId })
      .eq("tenant_id", oldTenantId);

    const { count: remainingContracts } = await admin
      .from("contracts")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", oldTenantId);

    if ((remainingContracts ?? 0) === 0) {
      const oldAuth = await admin.auth.admin
        .getUserById(oldTenantId)
        .catch(() => ({ data: { user: null } }));
      if (!oldAuth?.data?.user) {
        await admin.from("profiles").delete().eq("id", oldTenantId);
      }
    }
  }

  // Sign in automatically to establish browser session cookies
  if (!alreadySignedIn) {
    const sb = supabaseServer();
    const { error: signInErr } = await sb.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (signInErr) {
      return {
        error:
          "Akun berhasil diaktivasi, tetapi login otomatis gagal. Silakan masuk melalui halaman Login.",
      };
    }
  }

  redirect("/");
}
