import { describe, expect, it } from "vitest";
import {
  buildReceiptStoragePath,
  buildTransferTimestampWib,
  canUploadForInvoice,
  detectImageFormatFromBytes,
  validateTransferDateWib,
} from "./payment-upload";

describe("Validasi tanggal transfer (WIB)", () => {
  const issuedDate = "2026-12-01";
  const todayWib = "2026-12-04";

  it("menolak tanggal kosong atau tidak valid", () => {
    expect(validateTransferDateWib("", issuedDate, todayWib)).toBeTruthy();
    expect(validateTransferDateWib("2026-02-30", issuedDate, todayWib)).toBeTruthy();
  });

  it("menolak tanggal sebelum tanggal terbit tagihan", () => {
    expect(validateTransferDateWib("2026-11-30", issuedDate, todayWib)).toContain(
      "lebih awal"
    );
  });

  it("menolak tanggal melebihi hari ini (WIB)", () => {
    expect(validateTransferDateWib("2026-12-05", issuedDate, todayWib)).toContain(
      "melebihi hari ini"
    );
  });

  it("menerima tanggal antara tanggal terbit hingga hari ini (inklusif)", () => {
    expect(validateTransferDateWib("2026-12-01", issuedDate, todayWib)).toBeNull();
    expect(validateTransferDateWib("2026-12-03", issuedDate, todayWib)).toBeNull();
    expect(validateTransferDateWib("2026-12-04", issuedDate, todayWib)).toBeNull();
  });
});

describe("Validasi magic bytes gambar & path storage", () => {
  it("mendeteksi format JPG dan PNG serta menolak berkas lain", () => {
    expect(
      detectImageFormatFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))
    ).toBe("jpg");
    expect(
      detectImageFormatFromBytes(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      )
    ).toBe("png");
    expect(
      detectImageFormatFromBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46]))
    ).toBeNull();
  });

  it("membentuk path storage terstruktur <tenant_id>/<invoice_id>/<timestamp>.<ext>", () => {
    expect(
      buildReceiptStoragePath("tenant-1", "inv-2", "jpg", 1733300000000)
    ).toBe("tenant-1/inv-2/1733300000000.jpg");
  });

  it("membentuk timestamp transfer WIB siang agar tanggal UTC & WIB konsisten", () => {
    expect(buildTransferTimestampWib("2026-12-04")).toBe(
      "2026-12-04T12:00:00+07:00"
    );
  });
});

describe("Aturan izin akses halaman upload", () => {
  it("mengizinkan upload saat belum_bayar tanpa attempt menunggu", () => {
    expect(canUploadForInvoice("belum_bayar", [])).toBe(true);
    expect(canUploadForInvoice("belum_bayar", [{ status: "ditolak" }])).toBe(
      true
    );
  });

  it("menolak upload saat ada payment menunggu, menunggu_verifikasi, atau lunas", () => {
    expect(canUploadForInvoice("belum_bayar", [{ status: "menunggu" }])).toBe(
      false
    );
    expect(canUploadForInvoice("menunggu_verifikasi", [])).toBe(false);
    expect(canUploadForInvoice("lunas", [])).toBe(false);
  });
});
