import * as style from "./style";

export interface Option<T> {
  value: T;
  label: string;
}

interface ChoiceProps<T> {
  options: readonly Option<T>[];
  current: T;
  pick: (value: T) => void;
  size?: style.TabSize;
  label?: string | undefined;
  inert?: boolean;
}

export function Choice<T>({
  options,
  current,
  pick,
  size = "md",
  label,
  inert = false,
}: ChoiceProps<T>) {
  return (
    <fieldset class={style.tabs(size)} aria-label={label} inert={inert}>
      {options.map((option) => (
        <button
          key={option.label}
          class={style.tab(size)}
          type="button"
          aria-pressed={option.value === current}
          onClick={() => pick(option.value)}
        >
          {option.label}
        </button>
      ))}
    </fieldset>
  );
}
