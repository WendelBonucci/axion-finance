export default function Landscape() {
  return (
    <svg className="vt-land" viewBox="0 0 720 560" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#c9ffdd" />
          <stop offset="1" stopColor="#22cf91" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hill" x2="0" y2="1">
          <stop stopColor="#084a37" /><stop offset="1" stopColor="#041610" />
        </linearGradient>
      </defs>
      <circle cx="468" cy="226" r="114" fill="url(#sun)" />
      {[0,1,2,3].map((layer) => (
        <g key={layer}>
          {Array.from({length: 48}, (_, i) => {
            const y = 221 + layer * 64 + i * 4;
            const slope = (layer % 2 ? -1 : 1) * (105 - i);
            return <path key={i} d={`M-5 ${y+slope} C190 ${y-slope*1.7} 320 ${y+slope*1.7} 530 ${y-slope*.25} S710 ${y-slope} 780 ${y-slope} V700 H-5Z`}
              fill={i ? "none" : "url(#hill)"} stroke="#54ffc0" strokeWidth=".85" strokeOpacity={i ? .52/(1+i*.12) : .85} />;
          })}
        </g>
      ))}
    </svg>
  );
}

