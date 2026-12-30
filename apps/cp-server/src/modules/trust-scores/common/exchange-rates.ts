import { CurrencyCode } from "@packages/core/enums";

// Temporary rates for testing; replace with reviewed rates before production use.
export const exchangeRates = {
  baseCurrency: CurrencyCode.USD,
  rates: {
    [CurrencyCode.USD]: "1",
    [CurrencyCode.NGN]: "1500",
    [CurrencyCode.EUR]: "0.92",
    [CurrencyCode.GBP]: "0.79",
  } satisfies Record<CurrencyCode, string>,
} as const;
