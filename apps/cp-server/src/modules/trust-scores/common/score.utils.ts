import type { CurrencyCode } from "@packages/core/enums";
import { AppError, StatusCodes } from "@packages/core/res-config";
import Decimal from "decimal.js";
import { exchangeRates } from "./exchange-rates";

export const ScoreDecimal = Decimal.clone({ precision: 34 });

export function calculatePoolPoints(amount: number, currency: CurrencyCode, turns: number) {
  const rate = exchangeRates.rates[currency];
  if (!rate || !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(turns) || turns < 1) {
    throw new AppError(StatusCodes.BAD_REQUEST, "Pool must have a positive amount, supported currency and at least one slot");
  }
  const weight = new ScoreDecimal(amount).div(rate).div(100).toDecimalPlaces(12);
  if (weight.isZero()) throw new AppError(StatusCodes.BAD_REQUEST, "Pool contribution is too small to score");
  return {
    weight: weight.toFixed(),
    achievable: weight.mul(turns - 1).toFixed(),
    rate,
    baseCurrency: exchangeRates.baseCurrency,
  };
}
