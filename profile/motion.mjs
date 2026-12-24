// Timings are encoded in the class names so an offline render can update
// animation CSS without reconstructing a single published metric.
const effects = {
  pop: ['opacity:.48;transform:scale(.77)', 'opacity:1;transform:scale(1)'],
  flip: ['opacity:.82;transform:scaleX(.96)', 'opacity:1;transform:scaleX(1)'],
  drop: ['opacity:.52;transform:translateY(-5px)', 'opacity:1;transform:translateY(0)'],
  rise: ['opacity:.84', 'opacity:1'],
  draw: ['stroke-dashoffset:1', 'stroke-dashoffset:0'],
  reveal: ['opacity:.55', 'opacity:1'],
  letter: ['opacity:.85;transform:scale(.93)', 'opacity:1;transform:scale(1)'],
  glow: ['opacity:0', 'opacity:.56'],
  mosaic: ['opacity:0', 'opacity:.19'],
}

export function anim(start = 0, kind = 'pop', duration = 3) {
  if (!Object.hasOwn(effects, kind)) throw Error('Unknown motion effect ' + kind)
  return ` class="${kind}${Math.round(start * 4)}d${Math.round(duration * 4)}"`
}

// A single curve per effect and duration. Delays ripple both the entrance
// and the reset. Keep the entrance speed independent of the long hold.
export function motionCSS(markup, cycle) {
  const frames = new Map()
  const rules = new Map()
  const pct = (ms) => +(ms / (cycle * 10)).toFixed(3)
  for (const [, id, kind, start, duration] of markup.matchAll(/class="(([a-z]+)(\d+)d(\d+))"/g)) {
    if (rules.has(id) || !Object.hasOwn(effects, kind)) continue
    const name = kind + duration
    const delay = Math.round(Number(start) * 14)
    const length = Number(duration) * 28
    const [from, to] = effects[kind]
    const pulse = kind === 'glow' || kind === 'mosaic'
    const states = pulse
      ? `0%{${from}}${pct(length * 0.46)}%{${to}}${pct(length)}%,100%{${from}}`
      : `0%{${from}}${pct(length)}%,${pct(cycle * 1000 - 420)}%{${to}}100%{${from}}`
    frames.set(name, `@keyframes ${name}{${states}}`)
    const ease = pulse ? 'ease-in-out' : 'cubic-bezier(.22,.68,.26,1)'
    rules.set(id, `.${id}{animation:${name} ${cycle}s ${ease} ${delay}ms infinite both}`)
  }
  return `@media (prefers-reduced-motion:no-preference){${[...frames.values(), ...rules.values()].join('\n')}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`
}

export function refreshMotion(svg, cycle) {
  return svg.replace(/@media \(prefers-reduced-motion:no-preference\)[\s\S]*?(?=<\/style>)/,
    () => motionCSS(svg, cycle))
}
