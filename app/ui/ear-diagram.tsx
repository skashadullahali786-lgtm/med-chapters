import { useId } from "react";
export const landmarks = [
  { name: "Helix", cx: 305, cy: 61, line: "M305 61 L370 46 H445", x: 453, y: 50 },
  { name: "Antihelix", cx: 245, cy: 116, line: "M245 116 L174 92 H107", x: 25, y: 96 },
  { name: "Concha", cx: 267, cy: 164, line: "M267 164 L178 168 H107", x: 44, y: 172 },
  { name: "Tragus", cx: 295, cy: 163, line: "M295 163 L373 156 H447", x: 454, y: 161 },
  { name: "Lobule", cx: 260, cy: 247, line: "M260 247 L367 252 H445", x: 452, y: 257 },
];
export default function Diagram({
  active = -1,
  labels = true,
}: {
  active?: number;
  labels?: boolean;
}) {
  const gradient = useId();
  return (
    <svg
      viewBox="0 0 600 300"
      role="img"
      aria-label={
        labels
          ? "Pinna showing helix, antihelix, concha, tragus and lobule"
          : "Pinna with five numbered landmarks"
      }
      className="ear"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={gradient} x2="1" y2="1">
          <stop stopColor="#f5d0bd" />
          <stop offset="1" stopColor="#e5a88d" />
        </linearGradient>
      </defs>
      <path
        d="M277 258 C244 273 218 249 219 216 C184 182 181 121 205 74 C228 22 295 20 324 58 C352 94 326 137 309 170 C297 194 309 241 277 258Z"
        fill={"url(#" + gradient + ")"}
        stroke="#bc7d66"
        strokeWidth="3"
      />
      <path
        d="M233 210 C207 175 204 116 228 77 C246 48 288 43 309 72 C330 104 300 130 294 157"
        fill="none"
        stroke="#bf806b"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M246 184 C224 159 232 127 253 117 L270 82 M253 117 L292 93"
        fill="none"
        stroke="#c68b74"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <ellipse cx="273" cy="164" rx="21" ry="29" fill="#ce917a" />
      <path d="M298 153 Q265 151 281 181" fill="#e9b59b" stroke="#ba7c66" strokeWidth="3" />
      {landmarks.map((mark, index) => (
        <g key={mark.name}>
          <path
            d={mark.line}
            fill="none"
            stroke={active === index ? "#244d36" : "#687f7b"}
            strokeWidth={active === index ? 2 : 1}
          />
          <circle
            cx={mark.cx}
            cy={mark.cy}
            r={active === index ? 7 : 3}
            fill={active === index ? "#244d36" : "#477c70"}
          />
          <text
            data-landmark={mark.name}
            x={mark.x}
            y={mark.y}
            fill="#304d48"
            fontSize="14"
            fontFamily="sans-serif"
            fontWeight={active === index ? 700 : 400}
          >
            {labels ? mark.name : index + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}
