/**
 * Section 03 on /: three stalks, each taller than the last, under a dotted
 * arc, labelled with the three seasons. Drawn inline (no image file), gold
 * strokes on the dark green band. The labels are real text.
 */

const GROUND = 176;
const STALKS = [
  { x: 110, height: 30, leaves: 1, head: false },
  { x: 300, height: 70, leaves: 2, head: false },
  { x: 490, height: 112, leaves: 3, head: true },
];

function Stalk({ x, height, leaves, head }: (typeof STALKS)[number]) {
  const top = GROUND - height;
  // Leaves sit on the lower part of the stem; a ripe stalk keeps its top for the head.
  const span = head ? height - 44 : height - 10;
  const marks = Array.from({ length: leaves }, (_, i) => GROUND - 12 - (span * i) / Math.max(leaves, 1));
  const grains = head ? [0, 1, 2, 3] : [];
  return (
    <g>
      <path d={`M${x} ${GROUND}V${top}`} />
      {marks.map((y, i) => (
        <path
          key={y}
          d={
            i % 2 === 0
              ? `M${x} ${y}c-10 -2 -17 -9 -19 -20c11 1 17 8 19 20Z`
              : `M${x} ${y}c10 -2 17 -9 19 -20c-11 1 -17 8 -19 20Z`
          }
        />
      ))}
      {grains.map((g) => {
        const y = top + 34 - g * 9;
        return <path key={g} d={`M${x} ${y}l-8 -9M${x} ${y}l8 -9`} />;
      })}
      {head ? <path d={`M${x} ${top}v-9`} /> : null}
    </g>
  );
}

export default function HarvestIllustration({ seasons }: { seasons: string[] }) {
  return (
    <svg
      className="d-harvest-art"
      viewBox="0 0 600 228"
      role="img"
      aria-label="Three stalks, each taller than the last, under one arc"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* The arc of the season, dotted. */}
      <path d="M40 150C150 6 450 6 560 150" strokeWidth="2" strokeDasharray="0.1 9" />
      {/* The ground. */}
      <path d={`M24 ${GROUND}H576`} opacity="0.45" />
      {STALKS.map((s) => (
        <Stalk key={s.x} {...s} />
      ))}
      {STALKS.map((s, i) =>
        seasons[i] ? (
          <text key={s.x} x={s.x} y={210} textAnchor="middle" stroke="none" fill="currentColor">
            {seasons[i]}
          </text>
        ) : null
      )}
    </svg>
  );
}
