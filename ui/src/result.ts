export type Result<T> = { ok: true; value: T } | { ok: false; problem: string };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });

export const err = (problem: string): Result<never> => ({ ok: false, problem });
