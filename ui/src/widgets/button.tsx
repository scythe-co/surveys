import type { ButtonHTMLAttributes } from "preact";
import { classes } from "@/ui/tw";
import * as style from "./style";

interface ButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "class" | "className" | "type"
> {
  variant?: style.ButtonVariant;
  class?: string;
}

export function Button({ variant = "neutral", class: extra, ...rest }: ButtonProps) {
  return <button {...rest} type="button" class={classes(style.button(variant), extra)} />;
}
