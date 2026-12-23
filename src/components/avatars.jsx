// Color palette per color name
export const COLOR_MAP = {
  purple: { light: '#ddd6fe', mid: '#c4b5fd', dark: '#a78bfa', pupil: '#4c1d95', mouth: '#7c3aed' },
  blue:   { light: '#bfdbfe', mid: '#93c5fd', dark: '#60a5fa', pupil: '#1e3a8a', mouth: '#1d4ed8' },
  green:  { light: '#a7f3d0', mid: '#6ee7b7', dark: '#34d399', pupil: '#065f46', mouth: '#059669' },
  orange: { light: '#fed7aa', mid: '#fdba74', dark: '#fb923c', pupil: '#7c2d12', mouth: '#c2410c' },
  pink:   { light: '#fbcfe8', mid: '#f9a8d4', dark: '#ec4899', pupil: '#831843', mouth: '#be185d' },
}

// Every character is built from the same named parts so one set of CSS moves
// (App.css, "CHARACTER MOVES") works on all of them:
//
//   part-tilt > part-figure > part-leg-l/r, part-tail,
//                              part-upper > part-body, part-head, part-arm-l/r, part-book
//
// Arms draw over the head so they stay visible when raised (the ghost keeps its
// arm nubs behind its body).
//
// `o` is the pivot in viewBox units: shoulders for arms, hips for legs and the
// upper body, neck for the head. Standing still, nothing is transformed.
function P({ name, o, children }) {
  return (
    <g className={`part-${name}`} style={o ? { transformOrigin: `${o[0]}px ${o[1]}px` } : undefined}>
      {children}
    </g>
  )
}

// Closed eyes, shown by sleeping / yawning / rebooting moves.
function ShutEyes({ xs, y, c }) {
  return (
    <g className="part-eyes-shut">
      {xs.map(x => (
        <path key={x} d={`M ${x - 3} ${y} Q ${x} ${y + 2.5} ${x + 3} ${y}`} stroke={c.pupil} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      ))}
    </g>
  )
}

// Little open Bible held in front of the body.
function Book({ x, y }) {
  return (
    <g className="part-book">
      <rect x={x - 7} y={y - 4} width="14" height="9" rx="1.2" fill="#7c4a1e" />
      <rect x={x - 6.2} y={y - 3.3} width="5.9" height="7.6" rx="0.6" fill="#fffaf0" />
      <rect x={x + 0.3} y={y - 3.3} width="5.9" height="7.6" rx="0.6" fill="#fffaf0" />
      <line x1={x} y1={y - 3.3} x2={x} y2={y + 4.3} stroke="#7c4a1e" strokeWidth="0.6" />
      {[-1.5, 0, 1.5].map(dy => (
        <g key={dy} stroke="#c9b99a" strokeWidth="0.5">
          <line x1={x - 5.2} y1={y + dy} x2={x - 1.2} y2={y + dy} />
          <line x1={x + 1.2} y1={y + dy} x2={x + 5.2} y2={y + dy} />
        </g>
      ))}
      <path d={`M ${x + 3.5} ${y - 3.3} L ${x + 3.5} ${y + 1} L ${x + 4.2} ${y + 0.3} L ${x + 4.9} ${y + 1} L ${x + 4.9} ${y - 3.3} Z`} fill="#dc2626" />
    </g>
  )
}

function Zzz({ x, y }) {
  return (
    <g className="part-zzz" fill="white" fontFamily="'Fredoka One', cursive">
      <text x={x} y={y + 6} fontSize="5">z</text>
      <text x={x + 4} y={y + 1} fontSize="7">Z</text>
    </g>
  )
}

function Puff({ x, y }) {
  return (
    <g className="part-puff" fill="white" opacity="0.9">
      <circle cx={x} cy={y} r="2" />
      <circle cx={x + 3.2} cy={y - 2} r="1.5" />
      <circle cx={x + 3.8} cy={y + 2} r="1.3" />
    </g>
  )
}

export function MushroomHead({ c }) {
  return (
    <svg className="avatar-svg" viewBox="0 0 44 62" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="22" cy="60" rx="9" ry="2.5" fill={c.dark} opacity="0.3" />
      <P name="tilt" o={[22, 46]}>
        <P name="figure" o={[22, 46]}>
          <P name="leg-l" o={[19, 54]}><line x1="19" y1="54" x2="17" y2="63" stroke={c.dark} strokeWidth="2.5" strokeLinecap="round" /></P>
          <P name="leg-r" o={[25, 54]}><line x1="25" y1="54" x2="27" y2="63" stroke={c.dark} strokeWidth="2.5" strokeLinecap="round" /></P>
          <P name="upper" o={[22, 54]}>
            <P name="body" o={[22, 54]}><rect x="15" y="38" width="14" height="16" rx="4" fill={c.mid} /></P>
            <P name="head" o={[22, 38]}>
              <ellipse cx="22" cy="27" rx="14" ry="13" fill={c.light} />
              <g className="part-eyes">
                <circle cx="17" cy="26" r="4" fill="white" />
                <circle cx="27" cy="26" r="4" fill="white" />
                <circle cx="18" cy="26.5" r="2" fill={c.pupil} />
                <circle cx="28" cy="26.5" r="2" fill={c.pupil} />
              </g>
              <ShutEyes xs={[17, 27]} y={26} c={c} />
              <path d="M 17 33 Q 22 37 27 33" stroke={c.mouth} strokeWidth="1.5" fill="none" strokeLinecap="round" />
              <Puff x={31} y={34} />
            </P>
            <P name="arm-l" o={[15, 44]}><line x1="15" y1="44" x2="6" y2="51" stroke={c.dark} strokeWidth="2.5" strokeLinecap="round" /></P>
            <P name="arm-r" o={[29, 44]}><line x1="29" y1="44" x2="38" y2="51" stroke={c.dark} strokeWidth="2.5" strokeLinecap="round" /></P>
            <Book x={22} y={47} />
          </P>
        </P>
      </P>
      <Zzz x={33} y={4} />
    </svg>
  )
}

export function Robot({ c }) {
  return (
    <svg className="avatar-svg" viewBox="0 0 44 62" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="22" cy="60" rx="9" ry="2.5" fill={c.dark} opacity="0.3" />
      <P name="tilt" o={[22, 46]}>
        <P name="figure" o={[22, 46]}>
          <P name="leg-l" o={[17.5, 54]}><rect x="15" y="53" width="5" height="9" rx="2.5" fill={c.dark} /></P>
          <P name="leg-r" o={[26.5, 54]}><rect x="24" y="53" width="5" height="9" rx="2.5" fill={c.dark} /></P>
          <P name="upper" o={[22, 54]}>
            <P name="body" o={[22, 54]}>
              <rect x="13" y="36" width="18" height="18" rx="3" fill={c.mid} />
              <rect x="17" y="40" width="10" height="6" rx="2" fill={c.light} opacity="0.6" />
              <circle cx="20" cy="43" r="1.5" fill={c.dark} />
              {/* intentional fixed red status light */}
              <circle cx="24" cy="43" r="1.5" fill="#f87171" />
            </P>
            <P name="head" o={[22, 37]}>
              <rect x="10" y="17" width="24" height="20" rx="5" fill={c.light} />
              <line x1="22" y1="17" x2="22" y2="10" stroke={c.dark} strokeWidth="2" strokeLinecap="round" />
              <circle cx="22" cy="8" r="3" fill="#ffd700" />
              <g className="part-eyes">
                <rect x="14" y="22" width="7" height="7" rx="1.5" fill="white" />
                <rect x="23" y="22" width="7" height="7" rx="1.5" fill="white" />
                <rect x="16" y="23.5" width="3" height="4" rx="1" fill={c.pupil} />
                <rect x="25" y="23.5" width="3" height="4" rx="1" fill={c.pupil} />
              </g>
              <ShutEyes xs={[17.5, 26.5]} y={25.5} c={c} />
              <rect x="16" y="32" width="12" height="2.5" rx="1.5" fill={c.dark} opacity="0.5" />
              <Puff x={30} y={33} />
            </P>
            <P name="arm-l" o={[8.5, 38]}><rect x="5" y="37" width="7" height="10" rx="3" fill={c.dark} /></P>
            <P name="arm-r" o={[35.5, 38]}><rect x="32" y="37" width="7" height="10" rx="3" fill={c.dark} /></P>
            <Book x={22} y={47} />
          </P>
        </P>
      </P>
      <Zzz x={33} y={2} />
    </svg>
  )
}

// No legs: the leg parts are empty, so leg moves just don't show.
export function Ghost({ c }) {
  return (
    <svg className="avatar-svg" viewBox="0 0 44 66" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="22" cy="64" rx="10" ry="3" fill={c.dark} opacity="0.15" />
      <P name="tilt" o={[22, 34]}>
        <P name="figure" o={[22, 34]}>
          <P name="leg-l" o={[16, 52]} />
          <P name="leg-r" o={[28, 52]} />
          <P name="upper" o={[22, 52]}>
            <P name="arm-l" o={[8, 30]}><ellipse cx="5" cy="34" rx="4" ry="6" fill={c.mid} /></P>
            <P name="arm-r" o={[36, 30]}><ellipse cx="39" cy="34" rx="4" ry="6" fill={c.mid} /></P>
            <P name="body" o={[22, 52]}>
              <path d="M 8 22 Q 8 4 22 4 Q 36 4 36 22 L 36 52 Q 32 48 28 52 Q 24 56 22 52 Q 20 48 16 52 Q 12 56 8 52 Z" fill={c.light} />
            </P>
            <P name="head" o={[22, 40]}>
              <g className="part-eyes">
                <circle cx="16" cy="26" r="5" fill="white" />
                <circle cx="28" cy="26" r="5" fill="white" />
                <circle cx="17" cy="27" r="2.5" fill={c.pupil} />
                <circle cx="29" cy="27" r="2.5" fill={c.pupil} />
                <circle cx="18" cy="25.5" r="1" fill="white" opacity="0.9" />
                <circle cx="30" cy="25.5" r="1" fill="white" opacity="0.9" />
              </g>
              <ShutEyes xs={[16, 28]} y={26} c={c} />
              <circle cx="22" cy="36" r="3" fill={c.mouth} opacity="0.5" />
              <Puff x={30} y={37} />
            </P>
            <Book x={22} y={45} />
          </P>
        </P>
      </P>
      <Zzz x={33} y={0} />
    </svg>
  )
}

export function Cat({ c }) {
  return (
    <svg className="avatar-svg" viewBox="0 0 44 62" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="22" cy="60" rx="9" ry="2.5" fill={c.dark} opacity="0.3" />
      <P name="tilt" o={[22, 46]}>
        <P name="figure" o={[22, 46]}>
          <P name="leg-l" o={[18, 54]}><line x1="18" y1="54" x2="16" y2="63" stroke={c.dark} strokeWidth="2.5" strokeLinecap="round" /></P>
          <P name="leg-r" o={[26, 54]}><line x1="26" y1="54" x2="28" y2="63" stroke={c.dark} strokeWidth="2.5" strokeLinecap="round" /></P>
          <P name="tail" o={[30, 50]}><path d="M 30 50 Q 42 46 40 38" stroke={c.dark} strokeWidth="2.5" fill="none" strokeLinecap="round" /></P>
          <P name="upper" o={[22, 54]}>
            <P name="body" o={[22, 54]}><rect x="14" y="37" width="16" height="17" rx="5" fill={c.mid} /></P>
            <P name="head" o={[22, 38]}>
              <ellipse cx="22" cy="27" rx="13" ry="12" fill={c.light} />
              <polygon points="10,20 8,8 17,16" fill={c.mid} />
              <polygon points="34,20 36,8 27,16" fill={c.mid} />
              <polygon points="11,19 10,11 16,16" fill={c.light} opacity="0.6" />
              <polygon points="33,19 34,11 28,16" fill={c.light} opacity="0.6" />
              <g className="part-eyes">
                <circle cx="17" cy="27" r="4" fill="white" />
                <circle cx="27" cy="27" r="4" fill="white" />
                <ellipse cx="17.5" cy="27.5" rx="2" ry="2.5" fill={c.pupil} />
                <ellipse cx="27.5" cy="27.5" rx="2" ry="2.5" fill={c.pupil} />
                <circle cx="18" cy="26.5" r="1" fill="white" opacity="0.8" />
                <circle cx="28" cy="26.5" r="1" fill="white" opacity="0.8" />
              </g>
              <ShutEyes xs={[17, 27]} y={27} c={c} />
              <ellipse cx="22" cy="32" rx="2" ry="1.5" fill={c.mid} />
              <line x1="10" y1="31" x2="19" y2="32" stroke={c.dark} strokeWidth="1" opacity="0.5" />
              <line x1="25" y1="32" x2="34" y2="31" stroke={c.dark} strokeWidth="1" opacity="0.5" />
              <path d="M 19 34 Q 22 37 25 34" stroke={c.mouth} strokeWidth="1.5" fill="none" strokeLinecap="round" />
              <Puff x={30} y={34} />
            </P>
            <P name="arm-l" o={[14, 43]}><line x1="14" y1="43" x2="5" y2="49" stroke={c.dark} strokeWidth="2.5" strokeLinecap="round" /></P>
            <P name="arm-r" o={[30, 43]}><line x1="30" y1="43" x2="39" y2="49" stroke={c.dark} strokeWidth="2.5" strokeLinecap="round" /></P>
            <Book x={22} y={47} />
          </P>
        </P>
      </P>
      <Zzz x={33} y={2} />
    </svg>
  )
}

export const CHAR_MAP = { mushroom: MushroomHead, robot: Robot, ghost: Ghost, cat: Cat }

// Values map to .avatar-anim-{value} CSS classes in App.css
// Ghost drifts, others bob
export const IDLE_ANIM = { mushroom: 'bob', robot: 'bob', ghost: 'drift', cat: 'bob' }
