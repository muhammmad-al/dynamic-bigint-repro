# dynamic-bigint-repro

Minimal reproduction of a `RangeError: The number ... cannot be converted to a BigInt because it is not an integer` crash in [`@dynamic-labs/solana`](https://www.npmjs.com/package/@dynamic-labs/solana).

## The bug

`createNonNativeTokenTransfer` (in `@dynamic-labs` solana-core) converts a human-readable token amount to base units like this:

```js
BigInt(Number(amount) * 10 ** tokenDecimals)
```

IEEE 754 floating-point multiplication can produce a non-integer result for inputs that look perfectly fine on paper. `BigInt()` then throws, and the SPL token transfer never gets built.

## Reproduce

```bash
npm install
node repro.mjs
```

### Expected output (abridged)

```
Case 1: SPX — amount=18.32405849, decimals=8
  Raw math: 18.32405849 * 10^8 = 1832405848.9999998
  CRASH: RangeError: The number 1832405848.9999998 cannot be converted to a BigInt because it is not an integer

Case 2: EURC — amount=0.250016, decimals=6
  Raw math: 0.250016 * 10^6 = 250015.99999999997
  CRASH: RangeError: ...
```

## Real-world inputs that trigger this

| Token | Amount        | Decimals | `amount * 10^decimals`      |
|-------|---------------|----------|-----------------------------|
| SPX   | `18.32405849` | 8        | `1832405848.9999998`        |
| EURC  | `0.250016`    | 6        | `250015.99999999997`        |
| —     | `0.1`         | 18       | non-integer                 |
| —     | `1.23`        | 8        | non-integer                 |
| —     | `99.99`       | 6        | non-integer                 |

These are not adversarial inputs — `0.1` cannot be represented exactly in binary floating point, so any multiplication that surfaces that error pushes the result off an integer.

## Suggested fix

Do the conversion in a way that never goes through `Number * 10**n`. Options:

1. **String-based scaling** — split the decimal at `.`, pad/truncate to `tokenDecimals`, then `BigInt(string)`.
2. **Use a decimal library** (`decimal.js`, `bignumber.js`) and call `.toFixed(0)` before `BigInt()`.
3. **Round before converting**: `BigInt(Math.round(Number(amount) * 10 ** tokenDecimals))` — works for amounts within safe-integer range but silently loses precision for large values, so option 1 is preferred.

The crash is in the SDK, not in caller code. Any user passing a fractional amount whose scaled representation isn't exactly representable as a `Number` will hit it.
