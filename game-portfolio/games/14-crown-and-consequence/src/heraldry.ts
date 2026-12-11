export function principalPower(delta: number[]) {
  return delta.reduce((best, n, i) => (Math.abs(n) > Math.abs(delta[best]) ? i : best), 0);
}
