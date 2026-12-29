import { describe, it, expect } from "vitest";
import { calculateInterest } from "./interest-engine";

describe("DebtSync Interest Engine", () => {
  it("calculates simple monthly interest accurately (20000 @ 2% for 4 months)", () => {
    const res = calculateInterest({
      principal: 20000,
      interestType: "percent_monthly",
      method: "simple",
      rate: 2,
      months: 4,
    });
    expect(res.totalInterest).toBe(1600);
    expect(res.totalPayable).toBe(21600);
  });

  it("handles 0% no interest", () => {
    const res = calculateInterest({
      principal: 15000,
      interestType: "none",
      method: "simple",
      rate: 0,
      months: 3,
    });
    expect(res.totalInterest).toBe(0);
    expect(res.totalPayable).toBe(15000);
  });
});
