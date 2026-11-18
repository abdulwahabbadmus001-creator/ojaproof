type ArtProps = { title: string }

export function HeroIllustration({ title }: ArtProps) {
  return (
    <svg aria-labelledby="landing-hero-art-title" className="landing-hero-art" role="img" viewBox="0 0 520 520">
      <title id="landing-hero-art-title">{title}</title>
      <circle className="art-glow" cx="265" cy="254" r="205" />
      <rect className="art-back-card" x="102" y="106" width="270" height="330" rx="28" transform="rotate(-8 102 106)" />
      <rect className="art-phone" x="142" y="56" width="244" height="418" rx="38" />
      <rect className="art-screen" x="157" y="82" width="214" height="366" rx="27" />
      <rect className="art-earpiece" x="225" y="68" width="78" height="6" rx="3" />
      <rect className="art-paper" x="177" y="132" width="174" height="244" rx="16" />
      <path className="art-rule" d="M197 171h88M197 188h130M197 205h101M197 255h130M197 274h89M197 293h122" />
      <path className="art-dash" d="M197 229h130" />
      <rect className="art-qr" x="197" y="317" width="44" height="44" rx="4" />
      <path className="art-qr-lines" d="M204 324h11v11h-11zM223 324h8v8h-8zM204 343h8v11h-8zM218 341h13v13h-13z" />
      <g className="art-verified">
        <circle cx="353" cy="351" r="49" />
        <path d="m329 351 16 16 32-35" />
      </g>
      <circle className="art-spark" cx="119" cy="159" r="7" />
      <circle className="art-spark" cx="415" cy="190" r="10" />
      <path className="art-spark" d="M421 293v20m-10-10h20" />
    </svg>
  )
}

export function StoryIllustration({ title, variant }: ArtProps & { variant: number }) {
  return (
    <svg aria-labelledby={`landing-story-title-${variant}`} className="landing-story-art" role="img" viewBox="0 0 300 190">
      <title id={`landing-story-title-${variant}`}>{title}</title>
      <rect className="art-scene" x="8" y="8" width="284" height="174" rx="24" />
      <path className="art-scene-line" d="M28 144h244" />
      {variant === 0 && (
        <g className="art-figure">
          <circle cx="110" cy="65" r="23" />
          <path d="M72 145c2-35 16-52 38-52s37 17 39 52M88 118l-22 20m64-20 19 18" />
          <rect className="art-paper" x="156" y="98" width="43" height="46" rx="7" />
          <path className="art-rule" d="M166 98v-7h23v7m-18 17h13m-13 9h13" />
          <circle className="art-accent-fill" cx="177" cy="134" r="3" />
        </g>
      )}
      {variant === 1 && (
        <g className="art-figure">
          <circle cx="91" cy="71" r="19" />
          <path d="M61 145c3-30 13-46 30-46s28 16 31 46m34-60h64m-64 14h49" />
          <path className="art-question" d="M173 55c0-11 20-12 20 0 0 8-10 8-10 17m0 9v1" />
        </g>
      )}
      {variant === 2 && (
        <g>
          <rect className="art-phone" x="101" y="24" width="98" height="140" rx="17" />
          <rect className="art-screen" x="109" y="36" width="82" height="118" rx="11" />
          <path className="art-rule" d="M120 59h60m-60 12h51m-51 12h55" />
          <circle className="art-check-circle" cx="151" cy="119" r="16" />
          <path className="art-check" d="m143 119 6 6 11-13" />
        </g>
      )}
    </svg>
  )
}

export function StepIllustration({ title, variant }: ArtProps & { variant: number }) {
  return (
    <svg aria-labelledby={`landing-step-title-${variant}`} className="landing-step-art" role="img" viewBox="0 0 180 130">
      <title id={`landing-step-title-${variant}`}>{title}</title>
      <rect className="art-scene" x="8" y="8" width="164" height="114" rx="22" />
      {variant === 0 && (
        <g className="art-rule">
          <rect x="50" y="31" width="80" height="68" rx="9" />
          <path d="M64 49h52m-52 14h42m-42 14h48" />
          <circle className="art-accent-fill" cx="64" cy="34" r="5" />
        </g>
      )}
      {variant === 1 && (
        <g className="art-figure">
          <rect className="art-paper" x="34" y="38" width="70" height="52" rx="8" />
          <path className="art-rule" d="M48 53h42m-42 13h31" />
          <path d="m100 82 30-30m-7-8 15 15" />
          <path className="art-accent-stroke" d="m122 44 14 14" />
        </g>
      )}
      {variant === 2 && (
        <g className="art-rule">
          <path d="M57 39v-7h25v25h-7M123 39v-7H98v25h7M57 91v7h25V73h-7M123 91v7H98V73h7" />
          <path className="art-accent-stroke" d="m75 67 10 10 21-24" />
        </g>
      )}
      {variant === 3 && (
        <g className="art-rule">
          <rect x="47" y="31" width="86" height="68" rx="10" />
          <path d="M61 49h58m-58 14h40m-40 14h49" />
          <path className="art-accent-stroke" d="m107 81 8 8 17-20" />
        </g>
      )}
    </svg>
  )
}

export function DeviceIllustration({ title, device }: ArtProps & { device: 'phone' | 'tablet' | 'desktop' }) {
  const isPhone = device === 'phone'
  const isTablet = device === 'tablet'
  const screen = isPhone
    ? { x: 65, y: 25, width: 110, height: 190, rx: 18 }
    : isTablet
      ? { x: 24, y: 35, width: 212, height: 145, rx: 16 }
      : { x: 15, y: 24, width: 250, height: 145, rx: 12 }
  return (
    <svg aria-labelledby={`landing-device-title-${device}`} className={`landing-device-art landing-device-${device}`} role="img" viewBox={isPhone ? '0 0 240 240' : '0 0 280 220'}>
      <title id={`landing-device-title-${device}`}>{title}</title>
      <rect className="art-device-shell" x={isPhone ? 55 : 8} y={isPhone ? 12 : 12} width={isPhone ? 130 : 264} height={isPhone ? 216 : 184} rx={isPhone ? 27 : 21} />
      <rect className="art-screen" {...screen} />
      <path className="art-device-header" d={isPhone ? 'M78 53h80' : 'M43 58h174'} />
      <circle className="art-accent-fill" cx={isPhone ? 83 : 47} cy={isPhone ? 52 : 58} r="5" />
      <rect className="art-device-card" x={isPhone ? 78 : 45} y={isPhone ? 70 : 76} width={isPhone ? 84 : 93} height={isPhone ? 43 : 43} rx="8" />
      <rect className="art-device-card" x={isPhone ? 78 : 147} y={isPhone ? 122 : 76} width={isPhone ? 84 : 88} height={isPhone ? 43 : 43} rx="8" />
      <path className="art-rule" d={isPhone ? 'M87 82h54m-54 9h42m-42 42h54m-54 9h42' : 'M55 89h60m-60 9h46m58-9h55m-55 9h42'} />
      <path className="art-accent-stroke" d={isPhone ? 'M93 184h44m-22-12v24' : 'M69 145h142'} />
      {device === 'desktop' && <path className="art-device-stand" d="M126 196h40m-20-12v12m-47 8h134" />}
    </svg>
  )
}
