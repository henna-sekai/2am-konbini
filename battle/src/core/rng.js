// 32bit の決定的な乱数。状態は整数 1 個なので、そのまま保存・再開できる
export const rng = seed => ({s: (seed >>> 0) || 1});
export const next = r => { let x = r.s; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; r.s = x >>> 0; return r.s; };
