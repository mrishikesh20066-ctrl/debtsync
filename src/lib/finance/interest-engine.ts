import Decimal from "decimal.js";

export type InterestType =
  | "none"
  | "fixed_monthly"
  | "percent_monthly"
  | "percent_annual"
  | "custom";

export type CalculationMethod = "simple" | "compound";

export interface InterestInput {
  principal: number;
  interestType: InterestType;
  method: CalculationMethod;
  rate: number; // % per month or % per year depending on interestType
  fixedMonthlyAmount?: number;
  months: number;
}

export interface InterestBreakdown {
  principal: number;
  totalInterest: number;
  totalPayable: number;
  monthlyAverageInterest: number;
  schedule: Array<{
    month: number;
    openingBalance: number;
    interest: number;
    closingBalance: number;
  }>;
}

export function calculateInterest(input: InterestInput): InterestBreakdown {
  const P = new Decimal(Math.max(0, input.principal));
  const months = Math.max(0, Math.round(input.months));
  const rate = new Decimal(Math.max(0, input.rate));
  const fixed = new Decimal(Math.max(0, input.fixedMonthlyAmount ?? 0));

  if (P.isZero() || months === 0 || input.interestType === "none") {
    return {
      principal: P.toNumber(),
      totalInterest: 0,
      totalPayable: P.toNumber(),
      monthlyAverageInterest: 0,
      schedule: [],
    };
  }

  let balance = P;
  let totalInterest = new Decimal(0);
  const schedule: InterestBreakdown["schedule"] = [];

  for (let m = 1; m <= months; m++) {
    let monthlyInterest = new Decimal(0);

    if (input.interestType === "fixed_monthly") {
      monthlyInterest = fixed;
    } else {
      const monthlyRate =
        input.interestType === "percent_annual"
          ? rate.div(12).div(100)
          : rate.div(100);

      monthlyInterest =
        input.method === "compound"
          ? balance.mul(monthlyRate)
          : P.mul(monthlyRate);
    }

    monthlyInterest = monthlyInterest.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const opening = balance;
    totalInterest = totalInterest.plus(monthlyInterest);
    balance = input.method === "compound" ? balance.plus(monthlyInterest) : balance;

    schedule.push({
      month: m,
      openingBalance: opening.toNumber(),
      interest: monthlyInterest.toNumber(),
      closingBalance:
        input.method === "compound"
          ? balance.toNumber()
          : P.plus(totalInterest).toNumber(),
    });
  }

  const totalPayable = P.plus(totalInterest).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    principal: P.toNumber(),
    totalInterest: totalInterest.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber(),
    totalPayable: totalPayable.toNumber(),
    monthlyAverageInterest:
      months > 0 ? totalInterest.div(months).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber() : 0,
    schedule,
  };
}
