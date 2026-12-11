// How the front ends write a count of tokens and a cost, so the console's
// status lines, its Limits menu, and the bridge window show them the same way.
// It imports nothing, so the bridge window's page can bundle it.

export const tokenCount = (count: number): string => count.toLocaleString("en-US");

export const dollars = (cost: number): string => `$${cost.toFixed(2)}`;
