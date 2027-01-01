import type { Pain } from "@/types/fitness";

/** The body drawing: one outline, and the areas a tap can land on. Coordinates are in the drawing's own 200 by 440 box. */
export type Side = "l" | "r";
type Point = [number, number];
interface Zone { area: string; from: Point; to: Point; r: number; paired?: boolean }

export const bodyWidth = 200, bodyHeight = 440;

// One half of each view, on the right of the drawing. Each zone is a line with a thickness.
const arm: Zone[] = [
  { area: "shoulder", from: [131, 82], to: [141, 90], r: 12, paired: true }, { area: "upperarm", from: [144, 108], to: [148, 131], r: 10, paired: true },
  { area: "elbow", from: [151, 146], to: [152, 153], r: 9, paired: true }, { area: "forearm", from: [155, 168], to: [160, 191], r: 9, paired: true },
  { area: "wrist", from: [163, 204], to: [164, 210], r: 7, paired: true }, { area: "hand", from: [166, 222], to: [167, 242], r: 9, paired: true },
];
const zones: Record<"front" | "back", Zone[]> = {
  front: [...arm,
    { area: "head", from: [100, 24], to: [100, 42], r: 17 }, { area: "neck", from: [100, 60], to: [100, 67], r: 11 },
    { area: "chest", from: [86, 99], to: [114, 99], r: 18 }, { area: "stomach", from: [100, 134], to: [100, 170], r: 24 },
    { area: "hip", from: [126, 188], to: [129, 204], r: 11, paired: true }, { area: "groin", from: [100, 206], to: [100, 212], r: 13 },
    { area: "thigh", from: [119, 232], to: [117, 276], r: 16, paired: true }, { area: "knee", from: [117, 301], to: [117, 312], r: 12, paired: true },
    { area: "shin", from: [117, 334], to: [115, 374], r: 12, paired: true }, { area: "ankle", from: [114, 394], to: [114, 401], r: 9, paired: true }, { area: "foot", from: [114, 416], to: [119, 424], r: 9, paired: true },
  ],
  back: [...arm,
    { area: "head", from: [100, 24], to: [100, 42], r: 17 }, { area: "neck", from: [100, 60], to: [100, 69], r: 11 },
    { area: "upperback", from: [88, 102], to: [112, 102], r: 21 }, { area: "lowerback", from: [92, 152], to: [108, 152], r: 20 },
    { area: "glute", from: [116, 200], to: [119, 210], r: 17, paired: true },
    { area: "hamstring", from: [119, 240], to: [117, 278], r: 16, paired: true }, { area: "knee", from: [117, 301], to: [117, 310], r: 12, paired: true },
    { area: "calf", from: [118, 330], to: [116, 368], r: 12, paired: true }, { area: "ankle", from: [114, 394], to: [114, 401], r: 9, paired: true }, { area: "foot", from: [114, 416], to: [119, 424], r: 9, paired: true },
  ],
};

export interface Spot { id: string; from: Point; to: Point; r: number }
const mirror = ([x, y]: Point): Point => [bodyWidth - x, y];
/** Facing you, the person's left is on the right of the drawing. From behind it is on the left. */
function spotsOf(view: "front" | "back"): Spot[] {
  const near: Side = view === "front" ? "l" : "r", far: Side = view === "front" ? "r" : "l";
  return zones[view].flatMap(({ area, from, to, r, paired }) => paired
    ? [{ id: `${area}-${near}`, from, to, r }, { id: `${area}-${far}`, from: mirror(from), to: mirror(to), r }] : [{ id: area, from, to, r }]);
}
export const spots = { front: spotsOf("front"), back: spotsOf("back") };
export const middle = ({ from, to }: Spot): Point => [Math.round((from[0] + to[0]) / 2), Math.round((from[1] + to[1]) / 2)];

/** How far a point is outside a spot, in drawing units. Negative is inside. */
function outside({ from, to, r }: Spot, x: number, y: number) {
  const dx = to[0] - from[0], dy = to[1] - from[1], length = dx * dx + dy * dy;
  const along = length ? Math.max(0, Math.min(1, ((x - from[0]) * dx + (y - from[1]) * dy) / length)) : 0;
  return Math.hypot(x - from[0] - along * dx, y - from[1] - along * dy) - r;
}
/** The closest area, so a thumb beside a wrist still finds it. Null when the tap is well away from the body. */
export function spotAt(view: "front" | "back", x: number, y: number): Spot | null {
  const nearest = spots[view].map(spot => ({ spot, distance: outside(spot, x, y) })).sort((a, b) => a.distance - b.distance)[0];
  return nearest.distance <= 14 ? nearest.spot : null;
}

export interface Mark { id: string; x: number; y: number; back: boolean }
export const spotIn = (view: "front" | "back", id: string) => spots[view].find(spot => spot.id === id);
/** Where an area's pin goes: the tapped point, or the middle of the area when it was picked from the list. */
export function markFor(id: string, pain?: Pain): Mark {
  const back = pain?.b ?? !spotIn("front", id), [x, y] = middle((spotIn(back ? "back" : "front", id) ?? spotIn(back ? "front" : "back", id))!);
  return { id, x: pain?.x ?? x, y: pain?.y ?? y, back };
}

// ---------- Outline ----------
/** A smooth curve through the points (Catmull-Rom). */
function curve(points: Point[]) {
  let path = `M${points[0]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] ?? points[i], b = points[i], c = points[i + 1], d = points[i + 2] ?? c;
    const n = (value: number) => Math.round(value * 10) / 10;
    path += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (d[0] - b[0]) / 6)} ${n(c[1] - (d[1] - b[1]) / 6)} ${c[0]} ${c[1]}`;
  }
  return path;
}
const half: Point[] = [[109, 46], [109, 60], [113, 67], [126, 72], [141, 77], [151, 88], [154, 106], [157, 128], [161, 146], [166, 164], [169, 186], [170, 203], [175, 216], [176, 232], [172, 247], [166, 250], [161, 240], [158, 224],
  [157, 206], [152, 188], [145, 166], [142, 148], [138, 128], [134, 110], [135, 128], [131, 152], [131, 170], [136, 188], [139, 212], [138, 240], [133, 274], [129, 298], [130, 314], [131, 338], [126, 368], [121, 394], [122, 406], [129, 420], [127, 429], [112, 430], [106, 424], [107, 408], [107, 392], [104, 362], [105, 334], [105, 312], [105, 296], [103, 262], [100, 222]];
export const bodyOutline = curve([...half, ...half.slice(0, -1).reverse().map(mirror)]) + "Z";
export const headOutline = "M100 10C111 10 118 18 118 30C118 42 110 54 100 54C90 54 82 42 82 30C82 18 89 10 100 10Z";

const both = (lines: Point[][]) => lines.flatMap(line => [curve(line), curve(line.map(mirror))]).join("");
/** A few quiet lines that tell the front from the back. */
export const bodyLines = {
  front: both([[[104, 76], [116, 78], [130, 80]], [[101, 114], [114, 119], [128, 111], [133, 104]], [[134, 198], [122, 210], [108, 219]], [[111, 300], [117, 296], [123, 300]], [[111, 314], [117, 318], [123, 314]]]) + curve([[100, 92], [100, 113]]) + "M100 163v4",
  back: both([[[108, 92], [121, 98], [123, 112], [113, 122]], [[101, 220], [112, 225], [126, 221], [133, 212]], [[110, 306], [117, 309], [124, 306]], [[117, 340], [116, 356], [114, 370]]]) + curve([[100, 74], [100, 130], [100, 176]]) + curve([[100, 188], [100, 222]]),
};
