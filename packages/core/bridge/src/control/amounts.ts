// How the console writes a count of tokens and a cost, so the status lines and
// the Limits menu show them the same way.

export const tokenCount = (count: number): string => count.toLocaleString("en-US");

export const dollars = (cost: number): string => `$${cost.toFixed(2)}`;
