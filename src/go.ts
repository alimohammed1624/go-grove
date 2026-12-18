export type Color = 'B' | 'W'
export type Position = Readonly<{ cells: string; size: number; previous?: string }>
export type Move =
  { ok: true; pos: Position; captured: number[] } | { ok: false; error: 'occupied' | 'suicide' | 'ko' }

const columns = 'ABCDEFGHJKLMNOPQRST'
export const nameOf = (color: Color) => (color === 'B' ? 'Black' : 'White')
export const other = (color: Color) => (color === 'B' ? 'W' : 'B')
export function coord(p: Position, at: number) {
  return columns[at % p.size] + (p.size - Math.floor(at / p.size))
}
export function index(p: Position, point: string) {
  const x = columns.indexOf(point[0])
  const y = p.size - Number(point.slice(1))
  if (x < 0 || x >= p.size || y < 0 || y >= p.size || !Number.isInteger(y))
    throw Error('Bad point ' + point)
  return y * p.size + x
}

export function setup(size: number, black = '', white = ''): Position {
  const cells = Array<string>(size * size).fill('.')
  for (const [list, color] of [
    [black, 'B'],
    [white, 'W'],
  ]) {
    for (const point of list.split(' ').filter(Boolean)) {
      const at = index({ size, cells: '' }, point)
      if (cells[at] !== '.') throw Error('Duplicate stone at ' + point)
      cells[at] = color
    }
  }
  return { cells: cells.join(''), size }
}

export function neighbors({ size, cells }: Position, at: number) {
  const out: number[] = []
  if (at >= size) out.push(at - size)
  if (at < cells.length - size) out.push(at + size)
  if (at % size) out.push(at - 1)
  if (at % size !== size - 1) out.push(at + 1)
  return out
}

// A flood fill also works for empty regions. In that case the rim is the
// surrounding stones instead of the liberties of a chain.
export function region(p: Position, at: number) {
  const points = new Set([at])
  const rim = new Set<number>()
  for (const i of points) {
    for (const j of neighbors(p, i)) {
      if (p.cells[i] === p.cells[j]) points.add(j)
      else rim.add(j)
    }
  }
  return { points, rim }
}

export function chain(p: Position, at: number) {
  const { points, rim } = region(p, at)
  return { stones: points, liberties: [...rim].filter((i) => p.cells[i] === '.') }
}

export function play(p: Position, at: number, color: Color): Move {
  if (p.cells[at] !== '.') return { ok: false, error: 'occupied' }
  let cells = p.cells.slice(0, at) + color + p.cells.slice(at + 1)
  const captured: number[] = []
  // Remove opposing chains before testing our own liberties. A surrounded
  // move that takes a stone is legal, unless it repeats the previous board.
  for (const i of neighbors(p, at)) {
    if (cells[i] !== other(color)) continue
    const group = chain({ cells, size: p.size }, i)
    if (group.liberties.length) continue
    for (const s of group.stones) {
      cells = cells.slice(0, s) + '.' + cells.slice(s + 1)
      captured.push(s)
    }
  }
  const pos = { cells, size: p.size, previous: p.cells }
  if (!chain(pos, at).liberties.length) return { ok: false, error: 'suicide' }
  if (cells === p.previous) return { ok: false, error: 'ko' }
  return { ok: true, pos, captured }
}

export function area(p: Position) {
  const owners = [...p.cells]
  const seen = new Set<number>()
  for (let i = 0; i < p.cells.length; i++) {
    if (seen.has(i) || p.cells[i] !== '.') continue
    const { points, rim } = region(p, i)
    const colors = new Set([...rim].map((j) => p.cells[j]))
    for (const j of points) {
      seen.add(j)
      if (colors.size === 1) owners[j] = [...colors][0]
    }
  }
  const count = (color: Color) => owners.filter((v) => v === color).length
  return { black: count('B'), white: count('W'), owners }
}

export type Mode = 'capture' | 'area'
export const komi = 0.5
export interface Turn {
  pos: Position
  color: Color
  last?: number
  passes: number
  captured: number[]
  past: ReadonlySet<string>
}
export const firstTurn = (size: number): Turn => ({
  pos: setup(size),
  color: 'B',
  passes: 0,
  captured: [],
  past: new Set(),
})
export function advance(turn: Turn, at: number | null): Turn | string {
  const { pos, color } = turn
  if (at === null)
    return {
      ...turn,
      last: undefined,
      pos: { ...pos, previous: pos.cells },
      color: other(color),
      passes: turn.passes + 1,
      captured: [],
    }
  const move = play(pos, at, color)
  if (!move.ok) return errors[move.error]
  // Practice uses positional superko. Passes remain legal in every position.
  if (turn.past.has(move.pos.cells)) return 'That recreates an earlier board. Try another point or pass.'
  return {
    pos: move.pos,
    color: other(color),
    passes: 0,
    last: at,
    captured: move.captured,
    past: new Set(turn.past).add(pos.cells),
  }
}
export const errors = {
  occupied: 'There’s already a stone here. Play on an empty crossing.',
  suicide:
    'That move leaves your stones with no liberties and captures nothing. Try a point with room to breathe.',
  ko: 'Ko! That would repeat the last board. Play somewhere else first.',
}

export function result(turn: Turn, mode: Mode) {
  if (mode === 'capture' && turn.captured.length) return nameOf(other(turn.color)) + ' wins!'
  if (turn.passes < 2) return ''
  if (mode === 'capture') return 'Draw!'
  const score = area(turn.pos)
  return (score.black > score.white + komi ? 'Black' : 'White') + ' wins!'
}

// A small, deliberately fallible sparring partner. Prefer captures and
// rescues, avoid self-atari and filling settled eyes, and leave some variety.
export function suggest({ pos: p, color, past }: Turn, mode: Mode, random = Math.random) {
  let best = 0
  let choice: number | null = null
  for (let i = 0; i < p.cells.length; i++) {
    if (p.cells[i] !== '.') continue
    const move = play(p, i, color)
    if (!move.ok || past.has(move.pos.cells)) continue
    const adjacent = neighbors(p, i)
    const own = chain(move.pos, i)
    const alone = own.liberties.length === 1
    let score = random() * 3 + Math.min(4, own.liberties.length) * 0.45
    const visited = new Set<number>()
    for (const n of adjacent) {
      if (p.cells[n] === '.' || visited.has(n)) continue
      const g = chain(p, n)
      for (const s of g.stones) visited.add(s)
      if (p.cells[n] === color) {
        if (g.liberties.length === 1 && !alone) score += 32 + g.stones.size * 4
        else if (g.liberties.length === 2 && own.liberties.length > 2) score += 4
      } else if (g.liberties.length === 2) score += 6 + g.stones.size
      else score += 0.3
    }
    if (alone) score -= 20 + 4 * own.stones.size
    if (move.captured.length) score += (mode === 'capture' ? 1000 : 50) + move.captured.length * 9
    if (adjacent.every((n) => p.cells[n] === color)) score -= 45
    if (mode === 'area' && !move.captured.length) {
      const empty = region(p, i)
      if (empty.points.size < 7 && [...empty.rim].every((s) => p.cells[s] === color)) score -= 12
    }
    if (score > best) {
      best = score
      choice = i
    }
  }
  return choice
}
