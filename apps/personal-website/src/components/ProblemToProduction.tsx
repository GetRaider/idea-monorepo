/**
 * Decorative illustration for "From problem to production": loose ideas at the top funnel into one
 * problem, then a single ember line runs through research, decision and build down to production.
 * It stretches to the height of its grid cell. SVG for the scatter, HTML for the line so it can grow.
 * Reduced motion hides the moving particles and stops the twinkle (globals.css).
 */

const SCATTER: [number, number, number][] = [
  [42, 24, 2.2],
  [88, 12, 1.6],
  [132, 38, 2.6],
  [176, 16, 1.8],
  [214, 44, 2.1],
  [262, 20, 1.5],
  [304, 40, 2.4],
  [60, 66, 1.7],
  [110, 80, 2.3],
  [158, 60, 1.5],
  [204, 86, 2],
  [248, 68, 2.6],
  [292, 84, 1.7],
  [30, 98, 1.9],
  [326, 106, 1.6],
  [138, 110, 1.8],
  [222, 118, 1.5],
  [78, 122, 2.2],
  [270, 126, 1.9],
];

const CX = 180;
const FUNNEL_END = 180;

const FLOWS = (
  [
    [42, 24],
    [176, 16],
    [304, 40],
    [110, 80],
    [248, 68],
    [30, 98],
    [326, 106],
  ] satisfies [number, number][]
).map(
  ([x, y]) =>
    `M${x} ${y} C ${x} ${y + 55}, ${CX} ${FUNNEL_END - 60}, ${CX} ${FUNNEL_END}`,
);

/** My build loop. Hover or focus a step to read what happens in it. */
const STAGES = [
  {
    label: "Explore",
    detail:
      "Research the problem, requirements and edge cases, and decide whether it is worth solving.",
  },
  {
    label: "Design",
    detail: "Inputs and outputs, the solution and its flows.",
  },
  {
    label: "Build",
    detail: "Happy path first, in vertical slices, end to end.",
  },
  {
    label: "Verify",
    detail: "Does it work? Does it meet the requirements? What is fragile?",
  },
  { label: "Improve", detail: "Fix, handle the edge cases, simplify." },
];

const SHIP = {
  label: "Ship",
  detail: "Expected result? Ship it to production. If not, repeat the loop.",
};

const tooltip =
  "pointer-events-none absolute z-20 w-56 whitespace-normal rounded-lg border border-ember/30 bg-[#111a26] px-3 py-2 font-sans text-xs normal-case leading-relaxed tracking-normal text-cream opacity-0 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.8)] transition-[opacity,transform] duration-300 group-hover:opacity-100 group-focus-visible:opacity-100";

/**
 * One chosen problem travels the line at a time: it leaves "Problems", lights up each step as it
 * passes and reaches production; only then does the next one start. Keep in sync with globals.css.
 */
const JOURNEY_S = 7;
const TRAVEL_SHARE = 0.86;
/** When the dot reaches a point that sits at `fraction` of the line's height. */
const arrivalDelay = (fraction: number) =>
  `${(JOURNEY_S * TRAVEL_SHARE * fraction).toFixed(2)}s`;

const mono = "ui-monospace, SFMono-Regular, Menlo, monospace";

export function ProblemToProduction({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      className={`relative flex h-full w-full max-w-[22rem] flex-col ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 360 ${FUNNEL_END}`}
        className="block w-full shrink-0"
        fill="none"
      >
        <defs>
          <linearGradient id="ptp-funnel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9ba7b9" stopOpacity="0.12" />
            <stop offset="1" stopColor="#f2a25a" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        {SCATTER.map(([x, y, r], index) => (
          <circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r={r}
            className="ptp-twinkle"
            fill={index % 4 === 0 ? "#f2a25a" : "#9ba7b9"}
            style={{ animationDelay: `${(index * 0.37) % 3}s` }}
          />
        ))}

        {FLOWS.map((d) => (
          <path key={d} d={d} stroke="url(#ptp-funnel)" strokeWidth="1" />
        ))}

        <text
          x={CX - 16}
          y={FUNNEL_END - 6}
          textAnchor="end"
          fill="#9ba7b9"
          fontSize="11"
          letterSpacing="1.8"
          fontFamily={mono}
        >
          PROBLEMS
        </text>

        {FLOWS.map((d, index) => (
          <circle
            key={`p-${d}`}
            r="2.2"
            fill="#ffbb7c"
            className="ptp-particle"
            opacity="0"
          >
            <animateMotion
              dur="3.5s"
              begin={`${index * 0.5}s`}
              repeatCount="indefinite"
              path={d}
            />
            <animate
              attributeName="opacity"
              dur="3.5s"
              begin={`${index * 0.5}s`}
              repeatCount="indefinite"
              values="0;1;1;0"
              keyTimes="0;0.15;0.85;1"
            />
          </circle>
        ))}
      </svg>

      {/* The line: from the problem down to production, grows with the cell. */}
      <div
        className="relative min-h-[22rem] flex-1"
        style={{ marginLeft: `calc(${(CX / 360) * 100}% - 1px)`, width: 2 }}
      >
        <div className="ptp-spine absolute inset-0 rounded-full" />
        <span
          aria-hidden="true"
          className="ptp-drop absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ember-strong shadow-[0_0_12px_4px_rgba(255,187,124,0.7)]"
        />
        <ol
          aria-label="How I take a problem to production"
          className="absolute inset-0 flex flex-col justify-evenly"
        >
          {STAGES.map(({ label, detail }, index) => (
            <li
              key={label}
              tabIndex={0}
              className="group relative h-0 outline-none hover:z-30 focus-visible:z-30"
            >
              <span className="absolute left-1/2 top-0 flex size-[18px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-ember/70 bg-ink shadow-[0_0_14px_rgba(242,162,90,0.35)] transition-transform duration-300 group-hover:scale-125 group-focus-visible:scale-125">
                {/* justify-evenly puts step k of 5 at k/6 of the line. */}
                <span
                  className="ptp-node size-1.5 rounded-full bg-ember"
                  style={{
                    animationDelay: arrivalDelay(
                      (index + 1) / (STAGES.length + 1),
                    ),
                  }}
                />
              </span>
              <span className="absolute left-[22px] top-0 -translate-y-1/2 cursor-default whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.16em] text-mist transition-colors duration-300 group-hover:text-ember-strong group-focus-visible:text-ember-strong">
                {label}
                <span
                  className={`${tooltip} left-full top-1/2 ml-3 -translate-y-1/2 translate-x-1 group-hover:translate-x-0 group-focus-visible:translate-x-0`}
                >
                  {detail}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>

      <div
        tabIndex={0}
        className="group relative z-10 w-[200px] outline-none"
        style={{ marginLeft: `calc(${(CX / 360) * 100}% - 100px)` }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-12 -inset-y-10 rounded-full bg-ember/25 blur-2xl"
        />
        <div
          style={{ animationDelay: arrivalDelay(1) }}
          className="ptp-arrive relative cursor-default rounded-xl border border-ember/60 bg-[linear-gradient(180deg,rgba(255,255,255,0.09),rgba(255,255,255,0.02))] py-3 text-center font-mono text-[12px] uppercase tracking-[0.2em] text-ember-strong transition-colors duration-300 group-hover:border-ember group-focus-visible:border-ember"
        >
          {SHIP.label} <span className="text-mist">→</span> Production
        </div>
        <span
          className={`${tooltip} bottom-full left-1/2 mb-3 -translate-x-1/2 translate-y-1 group-hover:translate-y-0 group-focus-visible:translate-y-0`}
        >
          {SHIP.detail}
        </span>
      </div>
    </div>
  );
}
