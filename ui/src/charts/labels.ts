interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface Dot {
  x: number;
  y: number;
  r: number;
}

interface Spot {
  x: number;
  y: number;
  align: "left" | "right" | "center";
}

const LETTER = 6;
const LINE = 13;
const GAP = 3;

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function around({ x, y, r }: Dot): Box {
  return { left: x - r, right: x + r, top: y - r, bottom: y + r };
}

interface Label {
  dot: Dot;
  text: string;
  always: boolean;
}

const inside = (box: Box, bounds: Box) =>
  box.left >= bounds.left &&
  box.right <= bounds.right &&
  box.top >= bounds.top &&
  box.bottom <= bounds.bottom;

function spotFor({ dot: { x, y, r }, text, always }: Label, bounds: Box, taken: readonly Box[]) {
  const size = text.length * LETTER;
  const candidates: (Spot & { left: number })[] = [
    { align: "left", x: x + r + GAP, y, left: x + r + GAP },
    { align: "right", x: x - r - GAP, y, left: x - r - GAP - size },
    { align: "center", x, y: y + r + LINE / 2, left: x - size / 2 },
    { align: "center", x, y: y - r - LINE / 2, left: x - size / 2 },
  ];
  return candidates
    .map(({ left, ...spot }) => ({
      spot,
      box: { left, right: left + size, top: spot.y - LINE / 2, bottom: spot.y + LINE / 2 },
    }))
    .find(
      ({ box }) => inside(box, bounds) && (always || !taken.some((other) => overlaps(box, other))),
    );
}

export const labelAt = (dot: Dot, spot: Spot | undefined) =>
  spot
    ? {
        show: true,
        position: [spot.x - dot.x + dot.r, spot.y - dot.y + dot.r],
        align: spot.align,
        verticalAlign: "middle",
      }
    : { show: false };

export const placeLabels = (
  dots: readonly Dot[],
  labels: readonly Label[],
  bounds: Box,
): (Spot | undefined)[] =>
  labels.reduce<{ taken: readonly Box[]; spots: (Spot | undefined)[] }>(
    ({ taken, spots }, label) => {
      const found = spotFor(label, bounds, taken);
      return found
        ? { taken: [...taken, found.box], spots: [...spots, found.spot] }
        : { taken, spots: [...spots, undefined] };
    },
    { taken: dots.map(around), spots: [] },
  ).spots;
