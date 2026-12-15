import { describe, expect, it } from "vitest";
import {
  calcFine,
  calculateFineBreakdown,
  clampDueDay,
  inGracePeriod,
  isOverdue,
  rupiah,
  calculateInvoiceTotal,
} from "./fine";
import { getIssueDate, getTodayWIB } from "./date";

describe("Perhitungan Denda KosPay (Jatuh Tempo 6 Oktober, Sewa Rp600.000)", () => {
  const dueDate = "2026-10-06";
  const baseRent = 600_000;

  const cases: Array<{
    transferDate: string;
    expectedChargeableDays: number;
    expectedFine: number;
    expectedTotal: number;
    expectedTotalFormatted: string;
  }> = [
    {
      transferDate: "2026-10-06",
      expectedChargeableDays: 0,
      expectedFine: 0,
      expectedTotal: 600_000,
      expectedTotalFormatted: "Rp600.000",
    },
    {
      transferDate: "2026-10-13",
      expectedChargeableDays: 0,
      expectedFine: 0,
      expectedTotal: 600_000,
      expectedTotalFormatted: "Rp600.000",
    },
    {
      transferDate: "2026-10-14",
      expectedChargeableDays: 1,
      expectedFine: 10_000,
      expectedTotal: 610_000,
      expectedTotalFormatted: "Rp610.000",
    },
    {
      transferDate: "2026-10-20",
      expectedChargeableDays: 7,
      expectedFine: 70_000,
      expectedTotal: 670_000,
      expectedTotalFormatted: "Rp670.000",
    },
    {
      transferDate: "2026-10-28",
      expectedChargeableDays: 15,
      expectedFine: 150_000,
      expectedTotal: 750_000,
      expectedTotalFormatted: "Rp750.000",
    },
    {
      transferDate: "2026-10-29",
      expectedChargeableDays: 15,
      expectedFine: 150_000,
      expectedTotal: 750_000,
      expectedTotalFormatted: "Rp750.000",
    },
  ];

  it.each(cases)(
    "transfer $transferDate -> $expectedChargeableDays hari denda, total $expectedTotalFormatted",
    ({
      transferDate,
      expectedChargeableDays,
      expectedFine,
      expectedTotal,
      expectedTotalFormatted,
    }) => {
      const fine = calcFine(new Date(`${dueDate}T00:00:00+07:00`), new Date(`${transferDate}T00:00:00+07:00`));
      const breakdown = calculateFineBreakdown(dueDate, transferDate);
      const total = baseRent + fine;

      expect(fine).toBe(expectedFine);
      expect(breakdown.fineAmount).toBe(expectedFine);
      expect(breakdown.chargeableDays).toBe(expectedChargeableDays);
      expect(total).toBe(expectedTotal);
      expect(rupiah(total)).toBe(expectedTotalFormatted);
    }
  );
});

describe("Helper isOverdue, inGracePeriod, dan tanggal WIB", () => {
  const dueDate = "2026-10-06";

  it("tidak overdue dan tidak dalam masa tenggang pada atau sebelum jatuh tempo", () => {
    expect(isOverdue(dueDate, "2026-10-05")).toBe(false);
    expect(isOverdue(dueDate, "2026-10-06")).toBe(false);
    expect(inGracePeriod(dueDate, "2026-10-06")).toBe(false);
  });

  it("overdue dan dalam masa tenggang pada hari ke-1 sampai ke-7 setelah jatuh tempo", () => {
    expect(isOverdue(dueDate, "2026-10-07")).toBe(true);
    expect(inGracePeriod(dueDate, "2026-10-07")).toBe(true);
    expect(isOverdue(dueDate, "2026-10-13")).toBe(true);
    expect(inGracePeriod(dueDate, "2026-10-13")).toBe(true);
  });

  it("overdue dan keluar dari masa tenggang mulai hari ke-8", () => {
    expect(isOverdue(dueDate, "2026-10-14")).toBe(true);
    expect(inGracePeriod(dueDate, "2026-10-14")).toBe(false);
  });

  it("menghitung tanggal terbit = due_date - 5 hari", () => {
    expect(getIssueDate("2026-10-06")).toBe("2026-10-01");
    expect(getIssueDate("2026-10-03")).toBe("2026-09-28");
  });

  it("mengonversi UTC malam ke hari berikutnya di WIB", () => {
    // 2026-10-06T18:00:00Z = 2026-10-07T01:00:00+07:00 (WIB)
    const utcEvening = new Date("2026-10-06T18:00:00.000Z");
    expect(getTodayWIB(utcEvening)).toBe("2026-10-07");
  });

  it("membatasi due_day antara 1 dan 28", () => {
    expect(clampDueDay(0)).toBe(1);
    expect(clampDueDay(15)).toBe(15);
    expect(clampDueDay(31)).toBe(28);
  });
});

describe("Komposisi total invoice KosPay", () => {
  it("menjumlahkan sewa, add-on, dan denda tanggal transfer", () => {
    const principal = 600_000 + 150_000 + 50_000;
    expect(calculateInvoiceTotal(principal, 70_000)).toBe(870_000);
  });

  it("tetap stabil saat fine bernilai nol", () => {
    expect(calculateInvoiceTotal(650_000 + 75_000, 0)).toBe(725_000);
  });
});
