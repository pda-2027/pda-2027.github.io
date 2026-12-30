export interface PlanStep {
  readonly time: string;
  readonly text: string;
}

const LINE = /^(\d{1,2}[:h]\d{0,2})\s*[-–:]?\s*(.*)$/;

/** One step per line. "21:00 Jantar" gets its hour apart; any other line stays as it was written. */
export function readPlan(plan: string): PlanStep[] {
  const lines = plan.split("\n").map((line) => line.trim()).filter((line) => line !== "");
  return lines.map((line) => {
    const [, time = "", text = line] = LINE.exec(line) ?? [];
    return { time, text };
  });
}
