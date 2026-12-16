import type { ComponentChildren } from "preact";
import { count, percent } from "@/ui/format";
import { EVERYONE } from "./legend";

interface Share {
  count: number;
  n: number;
  share: number;
  base?: number | undefined;
}

export function Everyone({ base }: { base: number | undefined }) {
  return base === undefined ? null : (
    <>
      <br />
      <small>
        {EVERYONE}: {percent(base)}
      </small>
    </>
  );
}

export function ShareLine({ share, extra }: { share: Share; extra?: ComponentChildren }) {
  return (
    <>
      {count(share.count)} of {count(share.n)} ({percent(share.share)}){extra}
      <Everyone base={share.base} />
    </>
  );
}

export function ShareTip({
  title,
  share,
  extra,
}: {
  title: ComponentChildren;
  share: Share;
  extra?: ComponentChildren;
}) {
  return (
    <>
      <b>{title}</b>
      <br />
      <ShareLine share={share} extra={extra} />
    </>
  );
}
