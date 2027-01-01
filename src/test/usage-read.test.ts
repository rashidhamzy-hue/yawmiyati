import { describe, expect, it } from "vitest";
// @ts-expect-error a plain script without types
import { QUESTIONS, backupMbSince, missingFigures, trafficMb } from "../../scripts/usage-read.mjs";
describe("the daily reading of the free limits", () => {
  it("is red when one figure is missing, never a green run with a hole", () => {
    const row = (item: string, used = 1) => ({ item, used });
    expect(missingFigures([row("backup_space"), row("function_calls"), row("traffic")])).toEqual([]);
    expect(missingFigures([row("backup_space")])).toEqual(["function_calls", "traffic"]);
    expect(missingFigures([row("backup_space"), row("function_calls", NaN), row("traffic")])).toEqual(["function_calls"]);
  });
  it("asks the one table of logs, and no longer the closed tables", () => {
    for (const q of Object.values(QUESTIONS) as string[]) expect(q).toMatch(/ from logs where source = /);
  });
  it("weighs a backup by its file and comes near Supabase's own page (0.61 GB from 29 December to 1 January)", () => {
    const at = Date.parse("2027-01-01T00:00:00Z"), file = (h: number) => ({ LastModified: new Date(at + h * 3_600_000).toISOString(), Size: 42 * 1048576 });
    expect(backupMbSince([file(-30), file(1), file(2)], at)).toBe(84);
    expect(trafficMb({ bytes: 1048576 * 10, unsaid: 0 }, 42)).toBe(52);
    const days = trafficMb({ bytes: 0, unsaid: 3 * 5500 }, 8 * 42);
    expect(days).toBeGreaterThan(500); expect(days).toBeLessThan(700);
  });
});
