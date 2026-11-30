// Decorative abstract citation graph for the hero.
const nodes = [
  [260, 220, 18, 3], [140, 120, 9, 2], [390, 110, 11, 2], [430, 260, 8, 1], [330, 360, 10, 2], [160, 330, 7, 1], [70, 220, 6, 1],
  [230, 60, 5, 1], [480, 170, 5, 1], [470, 370, 6, 1], [240, 430, 5, 1], [60, 380, 4, 1], [350, 30, 4, 1], [90, 60, 4, 1],
] as const;
const edges = [[0,1],[0,2],[0,3],[0,4],[0,5],[1,6],[1,7],[2,8],[2,12],[3,9],[4,9],[4,10],[5,11],[5,6],[1,13],[2,3],[4,5]] as const;
const fill = ["", "fill-lilac", "fill-primary", "fill-violet"];

export function NetworkArt() {
  return (
    <svg viewBox="0 0 520 460" className="h-full w-full" aria-hidden>
      <g className="stroke-lilac/60" strokeWidth="1">
        {edges.map(([a, b], i) => <line key={i} x1={nodes[a][0]} y1={nodes[a][1]} x2={nodes[b][0]} y2={nodes[b][1]} />)}
      </g>
      <circle cx={260} cy={220} r={46} className="fill-primary/10" /><circle cx={260} cy={220} r={80} className="fill-none stroke-lilac/40" strokeDasharray="2 5" />
      {nodes.map(([x, y, r, t], i) => (
        <g key={i} className="animate-float" style={{ animationDelay: `${i * 0.4}s` }}>
          <circle cx={x} cy={y} r={r} className={`${fill[t]} stroke-background`} strokeWidth="2" />
        </g>
      ))}
      <g className="fill-muted-foreground font-mono" fontSize="10">
        <text x={286} y={214}>cited by 611</text><text x={404} y={98}>2023</text><text x={78} y={214}>ref.</text>
      </g>
    </svg>
  );
}
