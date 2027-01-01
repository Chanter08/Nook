import { useId } from "react";

const shades = ["#e9a13b", "#e38f3a", "#d97a38", "#cc6636"];
/** A loaded bar that loses a plate for every 2.5 kg lost. Plates come off from the outside in. */
export default function Barbell({ start, goal, now }: { start: number; goal: number; now: number }) {
  const uid = useId();
  const total = Math.max(.1, start - goal), lost = Math.max(0, Math.min(total, start - now));
  const each = Math.max(2.5, total / 16), count = Math.ceil(total / each - 1e-6), side = Math.ceil(count / 2), width = Math.min(26, 150 / side);
  const sizeOf = (i: number) => i === count - 1 ? total - each * (count - 1) : each;
  const off = lost >= total ? count : Math.floor(lost / each + 1e-6);
  return <figure className="overflow-hidden rounded-[1.25rem] bg-[#0f3b2a] px-4 pb-4 pt-5 text-white">
    <svg viewBox="0 0 600 192" role="img" aria-label={`Barbell: ${off} of ${count} plates are off`} className="mx-auto block w-full max-w-xl">
      <defs>
        <linearGradient id={uid + "lit"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".38" /><stop offset=".16" stopColor="#fff" stopOpacity=".08" /><stop offset=".55" stopOpacity="0" /><stop offset="1" stopColor="#3a1c08" stopOpacity=".34" /></linearGradient>
        <linearGradient id={uid + "steel"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fbfdfc" /><stop offset=".5" stopColor="#c6cfca" /><stop offset="1" stopColor="#75827b" /></linearGradient>
      </defs>
      <rect x="4" y="82" width="200" height="16" rx="5" fill={`url(#${uid}steel)`} /><rect x="396" y="82" width="200" height="16" rx="5" fill={`url(#${uid}steel)`} /><rect x="200" y="85" width="200" height="10" fill={`url(#${uid}steel)`} />
      {Array.from({ length: count }, (_, i) => {
        const gone = Math.max(0, Math.min(1, (lost - i * each) / sizeOf(i))), place = side - 1 - Math.floor(i / 2);
        const x = i % 2 ? 408 + place * (width + 2) : 192 - width - place * (width + 2), height = 164 * (.45 + .55 * sizeOf(i) / each), y = 90 - height / 2;
        const fill = shades[Math.min(3, Math.floor(Math.floor(i / 2) / Math.max(1, side - 1) * 3.99))];
        return <g key={i}>
          {gone > 0 && <rect x={x + 1} y={y + 1} width={width - 2} height={height - 2} rx="6" fill="none" stroke="#cfe6cf" strokeOpacity=".55" strokeWidth="1.5" strokeDasharray="3 5" strokeLinecap="round" />}
          {gone < .98 && <><clipPath id={uid + i}><rect x={x} y={y + height * gone} width={width} height={height} /></clipPath>
            <g clipPath={`url(#${uid}${i})`}><rect x={x} y={y} width={width} height={height} rx="7" fill={fill} /><rect x={x + width * .3} y={y} width={width * .4} height={height} opacity=".1" /><rect x={x} y={y} width={width} height={height} rx="7" fill={`url(#${uid}lit)`} /></g></>}
        </g>;
      })}
      {[193, 395].map(x => <rect key={x} x={x} y="68" width="12" height="44" rx="4" fill={`url(#${uid}steel)`} />)}
    </svg>
    <figcaption className="mt-3 text-center text-sm text-[#cfe6cf]"><span className="font-semibold text-white">{off} of {count} plates off.</span> Every {Number(each.toFixed(1))} kg takes one off.</figcaption>
  </figure>;
}
