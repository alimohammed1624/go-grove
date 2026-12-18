import test from 'node:test'
import assert from 'node:assert/strict'
import {
  advance,
  area,
  chain,
  coord,
  firstTurn,
  index,
  neighbors,
  play,
  result,
  setup,
  suggest,
  type Position,
  type Color,
  type Turn,
} from '../src/go.ts'
import { answers, attempt, course, initial, nextPuzzle, replyTo } from '../src/course.ts'

function move(p: Position, point: string, color: Color = 'B') {
  const res = play(p, index(p, point), color)
  assert.ok(res.ok, point + ' should be legal')
  return res
}

test('coordinates skip I, and edges do not wrap', () => {
  const pos = setup(9)
  assert.equal(coord(pos, 8), 'J9')
  for (let i = 0; i < 81; i++) assert.equal(index(pos, coord(pos, i)), i)
  assert.deepEqual(neighbors(pos, index(pos, 'J9')).sort(), [17, 7])
  assert.throws(() => index(pos, 'I3'))
  assert.throws(() => setup(5, 'A2', 'A2'))
})

test('connected chains share distinct liberties, diagonals stay separate', () => {
  const pos = setup(5, 'B3 B2 C2 D3')
  const g = chain(pos, index(pos, 'B3'))
  assert.equal(g.stones.size, 3)
  assert.equal(g.liberties.length, 7)
  assert.equal(new Set(g.liberties).size, 7)
  assert.equal(chain(pos, index(pos, 'D3')).stones.size, 1)
})

test('reject occupied and self-capture, allow capture before checking liberties', () => {
  const pos = setup(5, '', 'A2 B1')
  assert.deepEqual(play(pos, index(pos, 'A1'), 'B'), { ok: false, error: 'suicide' })
  assert.deepEqual(play(pos, index(pos, 'A2'), 'W'), { ok: false, error: 'occupied' })
  const corner = setup(5, 'A3 B2 C1', 'A2 B1')
  const m = move(corner, 'A1')
  assert.equal(m.captured.length, 2)
  assert.equal(chain(m.pos, index(m.pos, 'A1')).liberties.length, 2)
  assert.equal(corner.cells[index(corner, 'B1')], 'W')
})

test('ko forbids only the immediate recapture', () => {
  const pos = initial(course[18])
  assert.deepEqual(play(pos, index(pos, 'C3'), 'B'), { ok: false, error: 'ko' })
  const changed = move(move(pos, 'G6').pos, 'F7', 'W').pos
  assert.equal(move(changed, 'C3').captured.length, 1)
})

test('practice superko also rejects repeats beyond the immediately preceding board', () => {
  const ko = initial(course[17])
  const earlier = ko.previous!
  const afterPass = { ...ko, previous: ko.cells }
  const at = index(ko, 'C3')
  assert.equal(move(afterPass, 'C3').pos.cells, earlier)
  const turn = { ...firstTurn(7), pos: afterPass, past: new Set([earlier]) }
  assert.match(String(advance(turn, at)), /earlier board/)
  assert.notEqual(suggest(turn, 'capture'), at)
  assert.equal((advance(turn, null) as Turn).passes, 1)
})

test('area counts stones and surrounded regions, excluding open neutral space', () => {
  assert.equal(area(setup(7)).white, 0)
  const board = initial(course[30])
  assert.deepEqual([area(board).black, area(board).white], [10, 10])
  assert.equal(area(board).owners[index(board, 'C3')], '.')
  const final = move(initial(course[33]), 'C3').pos
  assert.deepEqual([area(final).black, area(final).white], [13, 12])
  assert.equal(result({ ...firstTurn(5), pos: final, passes: 2 }, 'area'), 'Black wins!')
})

test('both game types end at two passes, and a move breaks the sequence', () => {
  const turn = firstTurn(5)
  const next = advance(turn, null) as Turn
  assert.equal(result(next, 'area'), '')
  assert.equal((advance(next, 0) as Turn).passes, 0)
  const finish = advance(next, null) as Turn
  assert.equal(result(finish, 'area'), 'White wins!')
  assert.equal(result(finish, 'capture'), 'Draw!')
})

test('Mochi takes a winning capture and saves a threatened chain', () => {
  const pos = setup(7, 'C4 D5 D3', 'B6 D4 F2')
  const take = suggest({ ...firstTurn(7), pos }, 'capture', () => 0)
  assert.equal(take, index(pos, 'E4'))
  const ending = advance({ ...firstTurn(7), pos }, take) as Turn
  assert.equal(result(ending, 'capture'), 'Black wins!')
  assert.equal(
    suggest({ ...firstTurn(7), pos, color: 'W' }, 'capture', () => 0),
    index(pos, 'E4'),
  )
})

test('deterministic practice games return legal moves on every board', () => {
  let seed = 56
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  for (const size of [5, 7, 9])
    for (const mode of ['area', 'capture'] as const) {
      let turn = firstTurn(size)
      for (let ply = 0; ply < 250 && !result(turn, mode); ply++) {
        const next = advance(turn, suggest(turn, mode, random))
        assert.ok(typeof next !== 'string')
        turn = next
      }
      assert.ok(result(turn, mode))
    }
})

test('skipping ahead fills earlier gaps and never silently skips an unsolved puzzle', () => {
  assert.equal(nextPuzzle(4, [4]), 0)
  assert.equal(nextPuzzle(0, [4, 0, 1]), 2)
  assert.equal(nextPuzzle(3, [4, 0, 1, 2, 3]), 5)
  assert.equal(nextPuzzle(33, [33]), 30)
  assert.equal(
    nextPuzzle(
      33,
      course.map((_, i) => i),
    ),
    0,
  )
})

test('a suggested snapback can start from either point', () => {
  const pos = initial(course[22])
  const s = course[22].steps[0]
  for (const [first, defense] of [
    ['A1', 'B1'],
    ['B1', 'A1'],
  ]) {
    assert.equal(replyTo(s, pos, index(pos, first)), defense)
    const reply = move(move(pos, first).pos, defense, 'W')
    assert.equal(reply.captured.length, 1)
    assert.equal(move(reply.pos, first).captured.length, 5)
  }
})

test('all six opening paths capture just the center stone on the fourth move', () => {
  const intro = course[0]
  const empty = initial(intro)
  assert.equal(empty.size, 5)
  assert.equal(empty.cells, '.'.repeat(25))
  const center = index(empty, 'C3')
  const orders = ['C2 D3 C4', 'C2 C4 D3', 'D3 C2 C4', 'D3 C4 C2', 'C4 C2 D3', 'C4 D3 C2']
  for (const order of orders) {
    let pos = empty
    const moves = ['B3', ...order.split(' ')]
    for (const [i, point] of moves.entries()) {
      const step = intro.steps[i]
      const at = index(pos, point)
      const chosen = attempt(pos, step, at)
      assert.ok(chosen.ok)
      assert.deepEqual(chosen.captured, i === 3 ? [center] : [])
      pos = chosen.pos
      if (i < 3) {
        const reply = move(pos, replyTo(step, pos, at)!, 'W')
        assert.deepEqual(reply.captured, [])
        pos = reply.pos
        assert.equal(pos.cells[center], 'W')
        assert.equal(chain(pos, center).liberties.length, 3 - i)
      }
    }
    assert.equal(pos.cells[center], '.')
    assert.ok(neighbors(pos, center).every((at) => pos.cells[at] === 'B'))
    assert.equal([...pos.cells].filter((v) => v === 'W').length, 2)
  }
  const review = intro.review!
  const reviewBoard = initial(review)
  assert.deepEqual(answers(reviewBoard, review.steps[0]), [index(reviewBoard, 'E4')])
})

// Independently enumerated goal fixtures catch both unintended extra answers
// and legal alternatives that an overly specific validator might reject.
const expected = [
  'B3 C2,C4,D3 C2,C4,D3 C2,C4,D3',
  'D4',
  'E2',
  'B1',
  'D5',
  'E3',
  'D5',
  'D4',
  'A5',
  'E5',
  'E4,D3',
  'E4',
  'D4',
  'F4',
  'B4 A2',
  'C3',
  'A1',
  'C3',
  'G6 C3',
  'F6',
  'D4 E3',
  'B2',
  'A1,B1 A1,B1',
  'E6 G5 F7 G7',
  'E2 G3 F1 G1',
  'F6',
  'B1',
  'G6',
  'B1 C1',
  'A1',
  'A5,A4,A3,A2,A1',
  'B3',
  'A3,B3,C3,D3,E3',
  'C3',
]
assert.equal(expected.length, course.length)
course.forEach((puzzle, id) => {
  test('Puzzle ' + (id + 1) + ' · ' + puzzle.steps[0].title, () => {
    function check(p: Position, t: number, branch?: string) {
      const s = puzzle.steps[t]
      for (const [i, v] of [...p.cells].entries()) {
        if (v !== '.') assert.ok(chain(p, i).liberties.length, 'dead stone on ' + coord(p, i))
        const m = attempt(p, s, i)
        if (!m.ok) assert.ok(m.note, 'missing feedback for ' + coord(p, i))
      }
      const accepted = answers(p, s)
      const fixture = expected[id]
        .split(' ')
        [t].split(',')
        .filter((point) => s.goal.kind !== 'surround' || p.cells[index(p, point)] === '.')
      assert.deepEqual(accepted.map((at) => coord(p, at)).sort(), branch ? [branch] : fixture.sort())
      for (const at of accepted) {
        const m = attempt(p, s, at)
        const reply = replyTo(s, p, at)
        assert.equal(Boolean(reply), t < puzzle.steps.length - 1)
        if (reply) check(move(m.pos, reply, 'W').pos, t + 1, id === 22 ? coord(p, at) : undefined)
      }
    }
    check(initial(puzzle), 0)
  })
})
