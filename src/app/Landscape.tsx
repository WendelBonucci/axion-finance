export default function Landscape() {
	return (
		<svg
			className="vt-land"
			aria-hidden="true"
			viewBox="0 0 600 260"
			fill="none"
		>
			{Array.from({ length: 54 }, (_, i) => (
				<path
					key={i}
					d={`M-10 ${195 + i} C180 ${-85 + i * 6} 285 ${370 - i * 7} 410 ${110 + i * 2} S570 ${60 - i * 3} 640 ${45 + i * 3}`}
					stroke="#59edbb"
					strokeOpacity={0.22 + i / 160}
					strokeWidth=".85"
				/>
			))}
		</svg>
	);
}
