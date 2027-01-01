import { describe, expect, it } from "vitest";
// @ts-expect-error a plain script without types
import { QUESTIONS, missingFigures, trafficMb } from "../../scripts/usage-read.mjs";
describe("the daily reading of the free limits", () => {
  it("is red when one figure is missing, never a green run with a hole", () => {
    const row = (item: string, used = 1) => ({ item, used });
    expect(missingFigures([row("backup_space"), row("function_calls"), row("traffic")])).toEqual([]);
    expect(missingFigures([row("backup_space")])).toEqual(["function_calls", "traffic"]);
    expect(missingFigures([row("backup_space"), row("function_calls", NaN), row("traffic")])).toEqual(["function_calls"]);
  });
  it("asks the one table of logs, and no longer the closed tables", () => {
    for (const q of Object.values(QUESTIONS) as string[]) expect(q).toMatch(/ from logs where source = /);
    expect(trafficMb({ bytes: 1048576 * 10, unsaid: 0 }, 1)).toBe(240);
  });
});
