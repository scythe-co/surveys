export const tw = String.raw;

export const classes = (...names: readonly (string | false | undefined)[]) =>
  names.filter(Boolean).join(" ");
