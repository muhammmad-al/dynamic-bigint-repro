/**
 * Reproduction of RangeError: Not an integer
 * Bug location: createNonNativeTokenTransfer in @dynamic-labs solana-core
 * Line: BigInt(Number(amount) * 10 ** tokenDecimals)
 *
 * When amount has decimal places, IEEE 754 floating-point multiplication
 * produces a non-integer, and BigInt() rejects it.
 */

console.log('=== Dynamic SDK BigInt Crash Reproduction ===\n');

// This is exactly what the SDK does in createNonNativeTokenTransfer.ts:81
function sdkInternalConversion(amount, tokenDecimals) {
  return BigInt(Number(amount) * 10 ** tokenDecimals);
}

// Customer case 1: SPX token, 8 decimals
const case1 = { amount: 18.32405849, decimals: 8, token: 'SPX' };
console.log(`Case 1: ${case1.token} — amount=${case1.amount}, decimals=${case1.decimals}`);
console.log(`  Raw math: ${case1.amount} * 10^${case1.decimals} = ${case1.amount * 10 ** case1.decimals}`);
try {
  sdkInternalConversion(case1.amount, case1.decimals);
  console.log('  Result: OK (no crash)');
} catch (e) {
  console.log(`  CRASH: ${e.name}: ${e.message}`);
}

// Customer case 2: EURC token, 6 decimals
const case2 = { amount: 0.250016, decimals: 6, token: 'EURC' };
console.log(`\nCase 2: ${case2.token} — amount=${case2.amount}, decimals=${case2.decimals}`);
console.log(`  Raw math: ${case2.amount} * 10^${case2.decimals} = ${case2.amount * 10 ** case2.decimals}`);
try {
  sdkInternalConversion(case2.amount, case2.decimals);
  console.log('  Result: OK (no crash)');
} catch (e) {
  console.log(`  CRASH: ${e.name}: ${e.message}`);
}

// Additional edge cases that also crash
const edgeCases = [
  { amount: 1.1, decimals: 1 },      // 1.1 * 10 = 11 (OK — some work)
  { amount: 0.1, decimals: 1 },      // 0.1 * 10 = 1 (OK)
  { amount: 0.1, decimals: 18 },     // crashes
  { amount: 1.23, decimals: 8 },     // crashes
  { amount: 99.99, decimals: 6 },    // crashes
];

console.log('\n=== Additional edge cases ===');
for (const { amount, decimals } of edgeCases) {
  const raw = amount * 10 ** decimals;
  const isInteger = Number.isInteger(raw);
  try {
    sdkInternalConversion(amount, decimals);
    console.log(`  amount=${amount}, decimals=${decimals} → ${raw} — OK`);
  } catch (e) {
    console.log(`  amount=${amount}, decimals=${decimals} → ${raw} — CRASH (not integer: ${!isInteger})`);
  }
}

console.log('\n=== Conclusion ===');
console.log('The SDK line `BigInt(Number(amount) * 10 ** tokenDecimals)` crashes');
console.log('whenever floating-point multiplication produces a non-integer result.');
console.log('This is a bug in the SDK, not in the customer code.');
