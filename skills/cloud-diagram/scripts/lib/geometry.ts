export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Segment {
  from: Point;
  to: Point;
}

export const right = (rect: Rect): number => rect.x + rect.width;
export const bottom = (rect: Rect): number => rect.y + rect.height;

export const inflate = (rect: Rect, by: number): Rect => ({
  x: rect.x - by,
  y: rect.y - by,
  width: rect.width + by * 2,
  height: rect.height + by * 2,
});

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);

export const contains = (outer: Rect, inner: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  right(inner) <= right(outer) &&
  bottom(inner) <= bottom(outer);

export const union = (rects: Rect[]): Rect => {
  const x = Math.min(...rects.map((rect) => rect.x));
  const y = Math.min(...rects.map((rect) => rect.y));
  return {
    x,
    y,
    width: Math.max(...rects.map(right)) - x,
    height: Math.max(...rects.map(bottom)) - y,
  };
};

export const toSegments = (points: Point[]): Segment[] =>
  points.slice(1).flatMap((to, index) => {
    const from = points[index];
    return from && (from.x !== to.x || from.y !== to.y) ? [{ from, to }] : [];
  });

export const lengthOf = ({ from, to }: Segment): number =>
  Math.hypot(to.x - from.x, to.y - from.y);

export const clipToRect = (
  { from, to }: Segment,
  rect: Rect,
): { start: number; end: number } | undefined => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let start = 0;
  let end = 1;
  for (const [delta, distance] of [
    [-dx, from.x - rect.x],
    [dx, right(rect) - from.x],
    [-dy, from.y - rect.y],
    [dy, bottom(rect) - from.y],
  ] as const) {
    if (delta === 0) {
      if (distance <= 0) return undefined;
      continue;
    }
    const at = distance / delta;
    if (delta < 0) start = Math.max(start, at);
    else end = Math.min(end, at);
    if (start >= end) return undefined;
  }
  return { start, end };
};

export const crossesRect = (segment: Segment, rect: Rect): boolean =>
  clipToRect(segment, rect) !== undefined;

const range = (a: number, b: number): [number, number] =>
  a < b ? [a, b] : [b, a];

/** 手で引いた線は、小数の端数だけ傾いていることがある */
const isAlong = ({ from, to }: Segment, fixed: "x" | "y"): boolean =>
  Math.abs(from[fixed] - to[fixed]) < 1;

export const parallelOverlapLength = (
  a: Segment,
  b: Segment,
  maxDistance: number,
): number => {
  const along = (axis: "x" | "y", other: "x" | "y"): number => {
    if (!isAlong(a, other) || !isAlong(b, other)) return 0;
    if (Math.abs(a.from[other] - b.from[other]) >= maxDistance) return 0;
    const [aStart, aEnd] = range(a.from[axis], a.to[axis]);
    const [bStart, bEnd] = range(b.from[axis], b.to[axis]);
    return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
  };
  return Math.max(along("x", "y"), along("y", "x"));
};

export const crossEachOther = (a: Segment, b: Segment): boolean => {
  const side = (p: Point, q: Point, r: Point): number =>
    Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return (
    side(a.from, a.to, b.from) * side(a.from, a.to, b.to) < 0 &&
    side(b.from, b.to, a.from) * side(b.from, b.to, a.to) < 0
  );
};

/** draw.io の相対座標と同じ。along は始まり -1・真ん中 0・終わり 1、aside は線から直角に離れる長さ */
export const pointOnPath = (points: Point[], along = 0, aside = 0): Point => {
  const segments = toSegments(points);
  const total = segments.reduce((sum, segment) => sum + lengthOf(segment), 0);
  let rest = total * (along / 2 + 0.5);
  for (const [index, segment] of segments.entries()) {
    const length = lengthOf(segment);
    if (rest <= length || index === segments.length - 1) {
      const dx = (segment.to.x - segment.from.x) / length;
      const dy = (segment.to.y - segment.from.y) / length;
      return {
        x: segment.from.x + dx * rest + dy * aside,
        y: segment.from.y + dy * rest - dx * aside,
      };
    }
    rest -= length;
  }
  return points[0] ?? { x: 0, y: 0 };
};

export const centerOf = ({ x, y, width, height }: Rect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});

export const add = (a: Point, b: Point): Point => ({
  x: a.x + b.x,
  y: a.y + b.y,
});

export const borderSegments = (rect: Rect): Segment[] =>
  toSegments([
    { x: rect.x, y: rect.y },
    { x: right(rect), y: rect.y },
    { x: right(rect), y: bottom(rect) },
    { x: rect.x, y: bottom(rect) },
    { x: rect.x, y: rect.y },
  ]);

export const edgesOf = ({ x, y, width, height }: Rect): Rect[] => [
  { x, y, width, height: 0 },
  { x, y: y + height, width, height: 0 },
  { x, y, width: 0, height },
  { x: x + width, y, width: 0, height },
];

export const countCrossings = (paths: Point[][]): number => {
  const lines = paths.map(toSegments);
  return lines.reduce(
    (total, line, index) =>
      total +
      lines
        .slice(index + 1)
        .flat()
        .reduce(
          (sum, other) =>
            sum + line.filter((one) => crossEachOther(one, other)).length,
          0,
        ),
    0,
  );
};
