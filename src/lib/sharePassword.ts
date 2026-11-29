/** Generate a uniformly distributed six-digit password using secure randomness. */
export function generateSharePassword(): string {
  const range = 900_000;
  const limit = Math.floor(2 ** 32 / range) * range;
  const sample = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(sample);
    const value = sample[0];
    if (value !== undefined && value < limit) return String(100_000 + value % range);
  }
}