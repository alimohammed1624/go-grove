import { attempt, initial, replyTo, type Puzzle, type Step } from './course.ts'
import { index, play, type Position } from './go.ts'

const key = 'go-grove-turn-v1'

type Line = { base: Position; moves: number[]; lastWhite?: string }
type Bookmark = { id: number; moves: number[]; inspected?: number; helped: boolean }

export function startLine(puzzle: Puzzle): Line {
  return { base: initial(puzzle), moves: [], lastWhite: puzzle.lastWhite }
}

// The same validation and White reply drive live play and a restored turn.
// Only completed exchanges are saved. A hint or a demonstration is never a move.
export function extendLine(line: Line, step: Step, at: number) {
  const move = attempt(line.base, step, at)
  const reply = replyTo(step, line.base, at)
  if (!move.ok || !reply) return
  const white = play(move.pos, index(move.pos, reply), 'W')
  if (!white.ok) return
  return {
    line: { base: white.pos, moves: [...line.moves, at], lastWhite: reply },
    captured: white.captured,
  }
}

export function resumeLine(id: number, puzzle: Puzzle, opening?: Step) {
  try {
    const saved: Bookmark | null = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (saved?.id !== id || !Array.isArray(saved.moves) || saved.moves.length >= puzzle.steps.length)
      return
    let line = startLine(puzzle)
    const { inspected, helped } = saved
    const valid = (at: unknown): at is number =>
      typeof at === 'number' && Number.isInteger(at) && at >= 0 && at < line.base.cells.length
    if (inspected !== undefined) {
      if (!opening || !valid(inspected) || !attempt(line.base, opening, inspected).ok) return
    } else if (opening && saved.moves.length) return
    for (const at of saved.moves) {
      if (!valid(at)) return
      const next = extendLine(line, puzzle.steps[line.moves.length], at)
      if (!next) return
      line = next.line
    }
    return { line, inspected, helped: helped === true }
  } catch {
    // Blocked storage or a stale bookmark starts a fresh puzzle.
  }
}

export function saveTurn(bookmark?: Bookmark) {
  try {
    if (bookmark) sessionStorage.setItem(key, JSON.stringify(bookmark))
    else sessionStorage.removeItem(key)
  } catch {
    // The current position remains playable in memory.
  }
}
