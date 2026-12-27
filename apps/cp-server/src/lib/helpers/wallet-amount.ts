export const MAX_WALLET_AMOUNT = 9223372036854775807n;

export const validateWalletAmount = (value: bigint) => value >= 0n && value <= MAX_WALLET_AMOUNT;

export const castWalletAmount = (value: unknown) => {
  if (typeof value === "number" && !Number.isSafeInteger(value)) {
    throw new TypeError("Wallet amounts must not be unsafe numbers");
  }
  return value;
};
