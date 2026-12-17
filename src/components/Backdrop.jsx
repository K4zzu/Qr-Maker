const BLOBS = [
  { '--c': 'var(--b1)', '--d': '17s', '--tx': '22vw', '--ty': '14vh', left: '-8%', top: '-12%' },
  { '--c': 'var(--b2)', '--d': '23s', '--tx': '-26vw', '--ty': '18vh', right: '-10%', top: '-6%' },
  { '--c': 'var(--b3)', '--d': '19s', '--tx': '18vw', '--ty': '-22vh', left: '6%', bottom: '-18%' },
  { '--c': 'var(--b4)', '--d': '27s', '--tx': '-20vw', '--ty': '-16vh', right: 0, bottom: '-20%' },
];

/** Fondo de manchas de color que se mueven despacio y siguen al mouse. */
export default function Backdrop() {
  return (
    <div className="backdrop" aria-hidden="true">
      {BLOBS.map((style, i) => (
        <i key={i} style={style} />
      ))}
    </div>
  );
}
