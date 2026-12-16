export const toggled = <T>(values: ReadonlySet<T>, value: T): ReadonlySet<T> =>
  values.has(value) ? new Set([...values].filter((v) => v !== value)) : new Set([...values, value]);
