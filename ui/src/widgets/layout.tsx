import type { ComponentChild, ComponentChildren } from "preact";
import { VStack } from "./stack";
import * as style from "./style";

export function Empty({ message = "No data" }: { message?: string | undefined }) {
  return <div class={style.empty}>{message}</div>;
}

export function BarList<T>({
  rows,
  render,
  message,
}: {
  rows: readonly T[];
  render: (item: T) => ComponentChild;
  message?: string | undefined;
}) {
  return <VStack>{rows.length ? rows.map(render) : <Empty message={message} />}</VStack>;
}

export function OrEmpty({ has, children }: { has: boolean; children: ComponentChildren }) {
  return (
    <>
      <div hidden={!has}>{children}</div>
      {has ? null : <Empty />}
    </>
  );
}
