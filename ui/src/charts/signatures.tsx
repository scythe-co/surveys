import { type Entry, fraction } from "@/ui/data/tally";
import { count } from "@/ui/format";
import { tooltip } from "@/ui/shell/tooltip";
import { tw } from "@/ui/tw";
import { Card } from "@/ui/widgets/card";
import { BarList } from "@/ui/widgets/layout";
import { HStack } from "@/ui/widgets/stack";
import { EVERYONE, legendKey } from "./legend";
import { ShareTip } from "./tip";

interface Word {
  word: string;
  count: number;
  fans: number;
  people: number;
  writers: number;
}

interface SignaturesOptions {
  title: string;
  rows: readonly { entry: Entry; words: readonly Word[] }[];
}

function Chip({ entry, word }: { entry: Entry; word: Word }) {
  const tip = tooltip(() => (
    <ShareTip
      title={`${entry.label}: ${word.word}`}
      share={{
        count: word.count,
        n: word.fans,
        share: fraction(word.count, word.fans),
        base: fraction(word.people, word.writers),
      }}
    />
  ));
  return (
    <span
      class={tw`rounded-sm bg-accent-wash px-item text-ink-strong`}
      onPointerMove={tip.move}
      onPointerLeave={tip.leave}
    >
      {word.word}
    </span>
  );
}

export function Signatures({ title, rows }: SignaturesOptions) {
  const writers = rows[0]?.words[0]?.writers ?? 0;
  return (
    <Card title={title} subtitle={`${EVERYONE} (${count(writers)})`}>
      <BarList
        rows={rows}
        render={({ entry, words }) => (
          <div
            key={entry.value}
            class={tw`grid grid-cols-[min(12rem,40%)_1fr] items-baseline gap-cluster text-md`}
          >
            <span class="truncate text-ink-label">
              <span
                class={legendKey("fill")}
                style={{ background: entry.colour ?? "var(--color-accent)" }}
              />
              {entry.label}
            </span>
            <HStack spacing="line" wrap>
              {words.map((word) => (
                <Chip key={word.word} entry={entry} word={word} />
              ))}
            </HStack>
          </div>
        )}
      />
    </Card>
  );
}
