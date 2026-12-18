import type { Step } from './course.ts'
import { chain, index, neighbors, type Position } from './go.ts'

// Derive dots from the position being viewed. Multiple groups can share a liberty.
export function libertyDots(pos: Position, points: string) {
  return [
    ...new Set(
      points.split(' ').flatMap((point) => {
        const at = index(pos, point)
        return pos.cells[at] === '.' ? [] : chain(pos, at).liberties
      }),
    ),
  ]
}

export type View = 'prompt' | 'before' | 'result'
export function annotations(pos: Position, step: Step, view: View, selection?: number) {
  const { goal, show } = step
  const result = view === 'result'
  let focus: number[] = []
  let dots: number[] = []
  if (goal.kind === 'surround') dots = libertyDots(pos, goal.target)
  if (!result || goal.kind === 'inspect') {
    if (show?.stones) focus = show.stones.split(' ').map((p) => index(pos, p))
    if (show?.liberties) dots = libertyDots(pos, show.liberties)
  }
  if (result) {
    if (goal.kind === 'inspect') {
      if (selection !== undefined && pos.cells[selection] === 'W') dots = chain(pos, selection).liberties
    }
    if (step.after) dots = libertyDots(pos, step.after)
    if (goal.kind === 'atari') dots = libertyDots(pos, goal.targets.join(' '))
    if (goal.kind === 'save') dots = libertyDots(pos, goal.target)
    if (goal.kind === 'suicide' && selection !== undefined) {
      // The illegal stone never lands. Show the outside liberties White would keep.
      dots = outsideLiberties(pos, selection)
    }
  } else {
    if (goal.kind === 'suicide' && selection !== undefined && pos.cells[selection] === 'W') {
      focus = [selection]
      dots = chain(pos, selection).liberties
    }
    if (view === 'before') {
      if (goal.kind === 'play' && step.after) dots = libertyDots(pos, step.after)
      if (goal.kind === 'atari') dots = libertyDots(pos, goal.targets.join(' '))
      if (goal.kind === 'save') dots = libertyDots(pos, goal.target)
      if (goal.kind === 'connect') focus = [index(pos, goal.a), index(pos, goal.b)]
      if (goal.kind === 'capture' && selection !== undefined && !dots.length) dots = [selection]
    }
  }
  return { focus, dots }
}

function outsideLiberties(pos: Position, at: number) {
  return [...new Set(neighbors(pos, at).flatMap((i) => chain(pos, i).liberties))].filter((i) => i !== at)
}
