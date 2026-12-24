import test from 'node:test'
import assert from 'node:assert/strict'
import { anim, motionCSS, refreshMotion } from './motion.mjs'

test('squares share an entrance curve with staggered delays and a quiet hold', () => {
  const group = anim(0) + anim(1) + anim(1)
  for (const cycle of [10, 12, 14]) {
    const css = motionCSS(group, cycle)
    assert.equal(css.match(/@keyframes/g).length, 1)
    assert.equal(css.match(/infinite both/g).length, 2)
    assert.match(css, / 0ms infinite both/)
    assert.match(css, / 56ms infinite both/)
    assert(css.includes('pop12 ' + cycle + 's'))
    assert.match(css, /prefers-reduced-motion:reduce[^]*animation:none!important/)
  }
})

test('content is visible at the start and at the loop boundary', () => {
  for (const kind of ['letter', 'flip', 'rise', 'pop', 'drop', 'reveal']) {
    const css = motionCSS(anim(1, kind), 12)
    const start = css.match(/\{0%\{([^}]+)\}/)[1]
    assert(css.includes('100%{' + start + '}'))
    assert(!start.includes('opacity:0'))
    assert(!start.includes('scale(0)'))
  }
})

test('offline motion updates are repeatable and preserve published measurements', () => {
  const before = '<svg><style>text{fill:red}@media (prefers-reduced-motion:no-preference){old}</style>'
    + '<g class="rise8d12"><text>1,234</text></g></svg>'
  const after = refreshMotion(before, 12)
  assert.match(after, /@keyframes rise12/)
  assert(after.includes('text{fill:red}'))
  assert.equal(after.split('</style>')[1], before.split('</style>')[1])
  assert.equal(refreshMotion(after, 12), after)
})
