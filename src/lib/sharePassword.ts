/** Unambiguous alphabet: no 0/O/1/I/L so the password can be read aloud or typed safely. */
const DIGITS = "23456789";
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz";
const ALPHABET = DIGITS + LETTERS;

export const SHARE_PASSWORD_LENGTH = 10;

function randomIndex(max: number): number {
  const limit = Math.floor(2 ** 32 / max) * max;
  const sample = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(sample);
    const value = sample[0];
    if (value !== undefined && value < limit) return value % max;
  }
}

/** Generate a uniformly distributed mixed digit + letter password using secure randomness. */
export function generateSharePassword(): string {
  while (true) {
    let out = "";
    for (let i = 0; i < SHARE_PASSWORD_LENGTH; i++) {
      out += ALPHABET[randomIndex(ALPHABET.length)] ?? "";
    }
    if (/[0-9]/.test(out) && /[a-zA-Z]/.test(out)) return out;
  }
}
