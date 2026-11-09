"use client";

import { useState } from "react";

const colours = ["#32634c", "#f2b705", "#d9412b", "#2b5797", "#6f42c1", "#3d9b35"];

/** A short burst of confetti for a perfect score or a streak milestone (skipped for reduced motion). */
export default function Confetti({ pieces = 40 }: { pieces?: number }) {
  // Random positions are chosen once, on the client, after the first render.
  const [bits] = useState(() =>
    Array.from({ length: pieces }, (_, index) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.4,
      duration: 1.6 + Math.random() * 1.2,
      rotate: Math.random() * 360,
      colour: colours[index % colours.length],
    })),
  );
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((bit, index) => (
        <span
          key={index}
          style={{
            left: bit.left + "%",
            background: bit.colour,
            animationDelay: bit.delay + "s",
            animationDuration: bit.duration + "s",
            transform: `rotate(${bit.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}
