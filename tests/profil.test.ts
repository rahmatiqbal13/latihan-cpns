import { describe, expect, it } from "vitest";
import { kurikulumTuntas, sisaHariUjian, streakHari } from "@/lib/progres";
import type { AttemptAnswer } from "@/lib/types";

// 2026-12-01 10:00 WIB
const NOW = new Date("2026-12-01T03:00:00Z");

describe("streakHari", () => {
  it("menghitung hari berturut-turut sampai hari ini", () => {
    expect(streakHari(new Set(["2026-11-29", "2026-11-30", "2026-12-01"]), NOW)).toBe(3);
  });
  it("tetap berlaku bila hari ini belum belajar tapi kemarin ya", () => {
    expect(streakHari(new Set(["2026-11-29", "2026-11-30"]), NOW)).toBe(2);
  });
  it("putus bila ada hari bolong", () => {
    expect(streakHari(new Set(["2026-11-28", "2026-12-01"]), NOW)).toBe(1);
    expect(streakHari(new Set(["2026-11-28"]), NOW)).toBe(0);
  });
});

describe("sisaHariUjian", () => {
  it("selisih hari kalender Jakarta", () => {
    expect(sisaHariUjian("2027-01-12", NOW)).toBe(42);
    expect(sisaHariUjian("2026-12-01", NOW)).toBe(0);
    expect(sisaHariUjian("2026-11-30", NOW)).toBe(-1);
  });
  it("kosong/tidak valid → null", () => {
    expect(sisaHariUjian("", NOW)).toBeNull();
    expect(sisaHariUjian("12-01-2027", NOW)).toBeNull();
  });
});

describe("kurikulumTuntas", () => {
  it("porsi soal bank yang pernah dijawab", () => {
    const a = [{ question_id: "a" }, { question_id: "a" }, { question_id: "c" }, {}] as AttemptAnswer[];
    expect(kurikulumTuntas(a, ["a", "b", "c", "d"])).toBe(0.5);
    expect(kurikulumTuntas(a, [])).toBe(0);
  });
});
