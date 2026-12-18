import { area, chain, coord, errors, index, neighbors, play, setup, type Position } from './go.ts'

type Goal =
  | { kind: 'capture'; count: number }
  | { kind: 'surround'; target: string }
  | { kind: 'save'; target: string; min: number }
  | { kind: 'connect'; a: string; b: string }
  | { kind: 'atari'; targets: string[]; leave?: string }
  | { kind: 'play'; points: string[] }
  | { kind: 'suicide' | 'ko' | 'territory' | 'neutral' }

export type Step = {
  title: string
  prompt: string
  hint: string
  goal: Goal
  reply?: string | Record<string, string>
  guide?: boolean
  demo?: string
  explain?: string
  revealArea?: boolean
}
export type Puzzle = {
  black: string
  white: string
  steps: Step[]
  success: string
  size?: number
  lastWhite?: string
  review?: Puzzle
}
export type Lesson = { name: string; puzzles: Puzzle[] }
const capture = (count = 1): Goal => ({ kind: 'capture', count })
const save = (target: string, min = 2): Goal => ({ kind: 'save', target, min })
const connect = (a: string, b: string): Goal => ({ kind: 'connect', a, b })
const atari = (target: string, leave?: string): Goal => ({
  kind: 'atari',
  targets: target.split(' '),
  leave,
})
const place = (...points: string[]): Goal => ({ kind: 'play', points })
const step = (
  title: string,
  prompt: string,
  hint: string,
  goal: Goal,
  extra: Partial<Step> = {},
): Step => ({ title, prompt, hint, goal, ...extra })
const puzzle = (black: string, white: string, success: string, ...steps: Step[]): Puzzle => ({
  black,
  white,
  success,
  steps,
})

export const lessons: Lesson[] = [
  {
    name: 'First captures',
    puzzles: [
      {
        size: 5,
        black: '',
        white: '',
        steps: [
          step(
            'Your first stone',
            'In Go, you take turns placing stones where lines cross. Control more of the board to win. You’re Black. Tap the red ring.',
            'Place one stone just left of the center. It stays where you put it. White plays next.',
            place('B3'),
            {
              guide: true,
              reply: 'C3',
              explain:
                'You can play there in a game. For this example, place your stone on the red ring.',
              demo: 'The black stone sits where two lines cross. Try placing it there yourself, then watch White reply.',
            },
          ),
          step(
            'What is a capture?',
            'Surround a stone to remove it from the board. That’s a capture. Tap one of the three red dots beside White’s stone.',
            'Your first stone already blocks one side. Add a new black stone on any red dot to block another.',
            { kind: 'surround', target: 'C3' },
            {
              reply: 'E5',
              demo: 'Your two stones block two sides. The white stone stays on the board because it still has two open sides.',
            },
          ),
          step(
            'Two liberties',
            'Each red dot is a liberty, an empty spot one step up, down, left or right from the center stone. Fill either one.',
            'White played in a corner. Keep surrounding the stone in the middle. Diagonals don’t count.',
            { kind: 'surround', target: 'C3' },
            {
              reply: 'A1',
              demo: 'Three sides are blocked. The center stone still has one liberty at the red dot, so it stays on the board.',
            },
          ),
          step(
            'One liberty left',
            'White played in the corner. Fill the last red dot beside the center stone. Watch what happens to that stone.',
            'With no liberties left, a stone comes off the board. Play on the empty crossing beside the center stone.',
            { kind: 'surround', target: 'C3' },
            {
              demo: 'The white stone in the middle had no liberties left, so it came off the board. Now try the capture yourself.',
            },
          ),
        ],
        success:
          'You blocked all four sides, so White’s stone came off. Keep that spot surrounded until the end to score one point.',
        // Review tests the capture without asking the player to repeat the guided setup.
        review: puzzle(
          'C4 D5 D3',
          'B6 D4 F2',
          'The white stone in the center came off the board because you filled its last liberty.',
          step(
            'Your first capture',
            'Capture the white stone in the center by filling its last liberty.',
            'Look directly above, below, left and right of the center stone. Which side is still open?',
            capture(),
          ),
        ),
      },
      {
        size: 5,
        ...puzzle(
          'C3 D2 E3',
          'D3',
          'You filled the last liberty above the stone. Empty diagonal crossings couldn’t keep it on the board.',
          step(
            'The last liberty',
            'Try it without the dots. Which side of the white stone is still open? Play there to take it off the board.',
            'Follow the lines from the white stone. The crossing directly above it is empty.',
            capture(),
          ),
        ),
      },
      {
        size: 5,
        ...puzzle(
          'D3 E4',
          'E3',
          'You blocked the third side. The edge of the board leaves no space for a fourth liberty.',
          step(
            'Along the edge',
            'On the edge, only three lines lead away from the white stone. Fill its last liberty to capture it.',
            'Two black stones block the paths up and left. Look just below the white stone.',
            capture(),
          ),
        ),
      },
      {
        size: 5,
        ...puzzle(
          'A2',
          'A1 D4',
          'The corner stone had just two neighbors. Blocking both was enough to take it off the board.',
          step(
            'In the corner',
            'Count the lines that lead out of the bottom left corner. Where can you play to capture the white stone there?',
            'The black stone blocks the way up. Fill the crossing to the right of the corner.',
            capture(),
          ),
        ),
      },
      puzzle(
        'B5 C6 C4 E4 F5 F3 G4',
        'C5 F6 B2',
        'You found the stone with just one liberty. A stone or group with one liberty left is in atari.',
        step(
          'Spot the capture',
          'The board is bigger now. Only one white stone has just one liberty. Find it and capture it in one move.',
          'Compare the two white stones near the top. Which one already has three sides blocked?',
          capture(),
        ),
      ),
    ],
  },
  {
    name: 'Connected stones',
    puzzles: [
      puzzle(
        'C4 D3 D5 E5 F4',
        'D4 E4 B6',
        'Connected stones share all their liberties. When the last one goes, the whole group comes off.',
        step(
          'Capture a pair',
          'Stones of the same color touching along a line form a group. Capture the white pair.',
          'Look around the outside of both stones. There’s a gap below the one on the right.',
          capture(2),
        ),
      ),
      puzzle(
        'B5 C6 C4 E4',
        'C5 D4',
        'The stones touched only on a diagonal, so taking one left the other on the board.',
        step(
          'Diagonal neighbors',
          'A diagonal touch doesn’t connect stones. Capture the upper white stone.',
          'You don’t have to surround both stones. Close the gap beside the higher one.',
          capture(),
        ),
      ),
      puzzle(
        'C4 E4',
        'C3 D5 E3',
        'Now the stones form one chain. White has to surround the entire chain to capture any part of it.',
        step(
          'Build a bridge',
          'Join the two black stones into one connected group with a single move.',
          'Play on the crossing that touches both black stones along a line.',
          connect('C4', 'E4'),
        ),
      ),
      puzzle(
        'B6 B7 D2 D4 F3',
        'A6 A7 E3',
        'The edge did some of the work. Both white stones came off together.',
        step(
          'A pair on the edge',
          'Find the group along the left edge. Take both stones at once.',
          'Look for the gap between the pair and the bottom of the board.',
          capture(2),
        ),
      ),
      puzzle(
        'C4 C5 D3 D6 E3 F4',
        'D4 D5 E4 B2',
        'Even a bent chain shares liberties. You surrounded all three stones with one last move.',
        step(
          'Around the bend',
          'Groups can turn corners. Capture three connected white stones.',
          'Trace the outline of the white L. Look to the right of the highest stone.',
          capture(3),
        ),
      ),
    ],
  },
  {
    name: 'Atari and escape',
    puzzles: [
      puzzle(
        'C4 D5',
        'D4 B2',
        'White is in atari. With only one liberty left, the stone could be captured on your next move.',
        step(
          'Give atari',
          'A group with one liberty is in atari. Take away either of the center stone’s two liberties.',
          'Play directly below or to the right of the center stone.',
          atari('D4'),
        ),
      ),
      puzzle(
        'D4',
        'C4 D5 D3',
        'Extending gave the group three liberties. Now it takes more than one move to capture it.',
        step(
          'Save your stone',
          'This time Black is in atari. Extend your stone so it has at least two liberties.',
          'Extend to the one open crossing next to Black. Count the new exits.',
          save('D4'),
        ),
      ),
      puzzle(
        'C3 C4 E4 E5',
        'B3 C2 D3 B4 C5 F4',
        'Linking to a stronger group gave the pair room to breathe.',
        step(
          'Rescue the pair',
          'The black pair on the left is in atari. Join it to your other pair.',
          'There’s one empty crossing between the two groups.',
          connect('C4', 'E4'),
        ),
      ),
      puzzle(
        'D4 E5 E3',
        'C4 D5 E4',
        'Capturing the attacker freed your stone. Always look for a counterattack before running.',
        step(
          'Capture to escape',
          'The middle black stone is in danger. Capture a white stone to open an exit.',
          'Find an adjacent white stone with a single liberty.',
          capture(),
        ),
      ),
      puzzle(
        'A5 B3 B2',
        'A4',
        'You gave atari toward a blocked edge. Even after extending, the pair still had just one liberty.',
        step(
          'Force a reply',
          'Give atari from the right. Push White down the edge.',
          'Play to the right of White to leave just the lower exit.',
          atari('A4', 'A3'),
          { reply: 'A3' },
        ),
        step(
          'Finish the catch',
          'White ran down the edge. Capture both stones before they escape.',
          'Follow the edge down one more crossing.',
          capture(2),
        ),
      ),
    ],
  },
  {
    name: 'Legal moves and ko',
    puzzles: [
      puzzle(
        'F5 E5',
        'B3 C2 D3 C4',
        'Black would have no liberties and would capture nothing. That move is called self-capture.',
        step(
          'No way out',
          'Find the empty point where Black can’t legally play. Tap it to inspect the rule.',
          'Look inside the four white stones. A new black stone there would have no air.',
          { kind: 'suicide' },
        ),
      ),
      puzzle(
        'A3 B2 C1',
        'A2 B1',
        'Captures happen first. Both white stones disappear, leaving the corner stone two liberties.',
        step(
          'A legal surprise',
          'The bottom-left corner looks sealed. Play there and capture two separate white stones.',
          'Both white stones depend on the same empty corner. Taking them opens space.',
          capture(2),
        ),
      ),
      {
        ...puzzle(
          'B4 C5 D4 C3',
          'C2 B3 D3',
          'This is ko. Taking back immediately would recreate the previous position, so Black must play elsewhere first.',
          step(
            'The ko rule',
            'White just took a stone. Tap the empty crossing where Black would repeat the previous board.',
            'The last move has a small ring. Find the single liberty of that white stone.',
            { kind: 'ko' },
          ),
        ),
        lastWhite: 'C4',
      },
      {
        ...puzzle(
          'B4 C5 D4 C3 E6 F5',
          'C2 B3 D3 F6',
          'White answered your threat. The board changed elsewhere, so taking the ko is legal again.',
          step(
            'Make a ko threat',
            'Before taking back, threaten the upper-right stone. Leave it only the liberty above.',
            'Play directly to the right of the upper-right white stone.',
            atari('F6', 'F7'),
            { reply: 'F7' },
          ),
          step(
            'Take it back',
            'White answered. The board has changed, so you can now retake the ko.',
            'Capture the middle white stone that took your stone earlier.',
            capture(),
          ),
        ),
        lastWhite: 'C4',
      },
    ],
  },
  {
    name: 'Choosing your move',
    puzzles: [
      puzzle(
        'B4 C3 B2 D5 E4 F4 G5 E6',
        'B3 E5 F5',
        'In this position you could take one stone or two. Checking the whole board helped you find the larger capture.',
        step(
          'The bigger catch',
          'Two captures are possible. Choose the one that removes more stones right now.',
          'The white pair on the right shares just one liberty.',
          capture(2),
        ),
      ),
      puzzle(
        'C3 B4 F4 E5',
        'C4 E4',
        'Both groups were in atari at once. White saved one, leaving you the other.',
        step(
          'Double atari',
          'Put both white stones in atari with one move. White can save only one.',
          'Find the liberty that both stones share.',
          atari('C4 E4'),
          { reply: 'C5' },
        ),
        step(
          'Take the other',
          'White escaped on the left. Finish the capture on the right.',
          'Look just below the lone white stone.',
          capture(),
        ),
      ),
      puzzle(
        'B3 B4 E3 F2 G3',
        'A3 A4 B5 C4 C3 F3',
        'Extending gave your pair three liberties. Taking one stone on the right would let White take your pair.',
        step(
          'Save or take?',
          'You can take a stone or save two. Give the black pair on the left three liberties.',
          'Extend below the black pair. Count all the exits after you play.',
          save('B4', 3),
        ),
      ),
      puzzle(
        'A3 B3 C3 D2 D1',
        'A2 B2 C2 C1',
        'That’s a snapback. You offered one stone and immediately recaptured a larger group, so this wasn’t ko.',
        step(
          'Set a snapback',
          'Offer one stone inside White’s group. Watch what happens when White takes it.',
          'Either open point in the bottom-left corner works. Leave White just one liberty.',
          place('A1', 'B1'),
          { reply: { A1: 'B1', B1: 'A1' } },
        ),
        step(
          'Snap back',
          'White took your stone. Capture the five-stone group in return.',
          'The point you just lost is now White’s only liberty.',
          capture(5),
        ),
      ),
    ],
  },
  {
    name: 'The ladder',
    puzzles: [
      puzzle(
        'D5 E4 F4',
        'E5',
        'From below, your supporting stone blocked an escape. White ran into the edge.',
        step(
          'Read ahead',
          'Start a chase. Put White in atari so the only escape is to the right.',
          'Block the point above White. That forces it toward the right edge.',
          atari('E5', 'F5'),
          { reply: 'F5' },
        ),
        step(
          'Turn the corner',
          'Keep White in atari. Force the chain to run upward.',
          'Block the right side of the new stone.',
          atari('E5', 'F6'),
          { reply: 'F6' },
        ),
        step(
          'Toward the edge',
          'Turn again. Force the white stones to run right, onto the edge.',
          'Play above the last white stone.',
          atari('E5', 'G6'),
          { reply: 'G6' },
        ),
        step(
          'End the ladder',
          'White has run out of room. Capture all four stones.',
          'The top-right corner is their only liberty.',
          capture(4),
        ),
      ),
      puzzle(
        'D3 E4 F4',
        'E3',
        'The same staircase works upside down. Each turn closed one of two liberties.',
        step(
          'A mirror chase',
          'Try the ladder again. Start by forcing White to the right.',
          'Take the lower liberty first.',
          atari('E3', 'F3'),
          { reply: 'F3' },
        ),
        step(
          'Stay close',
          'Give atari so White must turn downward.',
          'Play on the right edge, beside the last stone.',
          atari('E3', 'F2'),
          { reply: 'F2' },
        ),
        step(
          'One more turn',
          'Send White right toward the edge once more.',
          'Close the lower exit.',
          atari('E3', 'G2'),
          { reply: 'G2' },
        ),
        step(
          'Collect the chain',
          'Capture the chain in the corner.',
          'Check the corner below the last stone.',
          capture(4),
        ),
      ),
      puzzle(
        'E5 F5 F7',
        'D5 E4 F4 E6 G5',
        'A friendly stone in the path of a chase is a ladder breaker. Joining it gave your chain three liberties.',
        step(
          'Break the ladder',
          'Now White is chasing you. Escape atari by connecting to the waiting stone on the top edge.',
          'Extend upward into the gap to make a connection.',
          connect('F5', 'F7'),
        ),
      ),
    ],
  },
  {
    name: 'Two eyes',
    puzzles: [
      puzzle(
        'A2 B2 C2 D2 D1',
        'A3 B3 C3 D3 E2 E1',
        'Two separate one-point eyes keep this chain alive. White can’t fill either without self-capture.',
        step(
          'Make two eyes',
          'An eye is a space inside a group. Divide Black’s three empty points into two separate eyes.',
          'Play in the middle of the three empty bottom points.',
          place('B1'),
          { explain: 'Playing at an end leaves one connected space. Split it down the middle.' },
        ),
      ),
      puzzle(
        'F7 F6 F5 F4 G4',
        'E7 E6 E5 E4 F3 G3',
        'The edge can form part of each eye. The black chain can’t be captured.',
        step(
          'Turn the shape',
          'Make two eyes for Black in the upper-right corner.',
          'Use the middle crossing of the vertical space along the edge.',
          place('G6'),
        ),
      ),
      puzzle(
        'A3 B3 C3 D3 E2 E1',
        'A2 B2 C2 D2 D1',
        'The vital point for making eyes is often the point that prevents them. Neither reply could save White.',
        step(
          'Deny two eyes',
          'Now White has the same shape. Play inside to stop White from making two eyes.',
          'Take the middle point that would split the space.',
          place('B1'),
          { reply: 'A1' },
        ),
        step(
          'One eye left',
          'White can no longer make two eyes. Finish the capture by taking the last liberty.',
          'Both groups now need the same point.',
          capture(6),
        ),
      ),
      puzzle(
        'A3 B3 C2 C1',
        'A2 B2 B1',
        'A single eye wasn’t enough. Playing inside it was legal because it took the whole white group.',
        step(
          'One eye can fall',
          'White has only one eye and no outside liberties. Capture the group.',
          'Look inside the white group. The corner is the last liberty.',
          capture(3),
        ),
      ),
    ],
  },
  {
    name: 'Territory and scoring',
    puzzles: [
      {
        ...puzzle(
          'B1 B2 B3 B4 B5',
          'D1 D2 D3 D4 D5',
          'The five empty points left of the black wall are Black’s territory. Add five black stones for 10 points of area.',
          step(
            'Find your territory',
            'Go is about controlling space. Tap any empty point enclosed by Black and the board edge.',
            'Look along the left edge, behind the black wall.',
            { kind: 'territory' },
            { revealArea: true },
          ),
        ),
        size: 5,
      },
      {
        ...puzzle(
          'B1 B2 B4 B5',
          'D1 D2 D3 D4 D5',
          'The solid wall encloses five points of territory. The edge does the rest.',
          step(
            'Close the gap',
            'Complete Black’s wall to enclose the whole left column.',
            'There’s a break in the black wall. Connect the two halves.',
            connect('B2', 'B4'),
            { revealArea: true },
          ),
        ),
        size: 5,
      },
      {
        ...puzzle(
          'A2 B2 C2 D2 E2',
          'A4 B4 C4 D4 E4',
          'That row touches both colors. It’s neutral. Neither side scores these crossings while they’re empty.',
          step(
            'Neutral ground',
            'Find an empty crossing that neither side controls. Tap any such point.',
            'Look at the row between the two walls.',
            { kind: 'neutral' },
            { revealArea: true },
          ),
        ),
        size: 5,
      },
      {
        ...puzzle(
          'B1 B2 B3 B4 B5 C1 C2',
          'D1 D2 D3 D4 D5 C4 C5',
          'Black has 8 stones plus 5 enclosed points. White has 7 plus 5, with a ½-point bonus for going second. Black wins 13 to 12½!',
          step(
            'Win by half a point',
            'Each stone and enclosed point counts as one. Take the last neutral point to win.',
            'Playing in your area just replaces a point. Play between the two colors.',
            place('C3'),
            { revealArea: true },
          ),
        ),
        size: 5,
      },
    ],
  },
]

export const course = lessons.flatMap((lesson, chapter) =>
  lesson.puzzles.map((item, number) => ({ ...item, chapter, number })),
)

export function replyTo(s: Step, p: Position, at: number) {
  return typeof s.reply === 'string' ? s.reply : s.reply?.[coord(p, at)]
}

export function initial(puzzle: Puzzle) {
  const pos = setup(puzzle.size ?? 7, puzzle.black, puzzle.white)
  if (!puzzle.lastWhite) return pos
  const move = play(pos, index(pos, puzzle.lastWhite), 'W')
  if (!move.ok) throw Error('Illegal setup')
  return move.pos
}
export const isQuiz = ({ goal }: Step) => ['ko', 'suicide', 'territory', 'neutral'].includes(goal.kind)
export type Attempt = {
  ok: boolean
  pos: Position
  captured: number[]
  note: string
  marks: number[]
  illegal?: boolean
}
const qty = (n: number) => (n === 1 ? '1 liberty' : n + ' liberties')
export function attempt(p: Position, s: Step, at: number): Attempt {
  const goal = s.goal
  const move = play(p, at, 'B')
  const feedback = (ok: boolean, note = '', marks: number[] = [], illegal = false): Attempt => ({
    ok,
    note,
    marks,
    illegal,
    pos: move.ok && !isQuiz(s) ? move.pos : p,
    captured: move.ok && !isQuiz(s) ? move.captured : [],
  })
  if (!move.ok && move.error === 'occupied') {
    if (goal.kind === 'surround') {
      const note =
        p.cells[at] === 'B'
          ? 'Your stones stay where you place them. Add a new black stone on a red dot.'
          : 'You capture a stone by surrounding it. Play beside the center stone on a red dot.'
      return feedback(false, note, [], true)
    }
    return feedback(false, errors.occupied, [], true)
  }
  if (goal.kind === 'suicide' || goal.kind === 'ko') {
    return feedback(
      !move.ok && move.error === goal.kind,
      goal.kind === 'ko'
        ? 'That point doesn’t recreate the board. Look beside White’s last move.'
        : 'Black could play here. Look for a point with no way to breathe.',
    )
  }
  if (goal.kind === 'territory' || goal.kind === 'neutral') {
    const owner = area(p).owners[at]
    return feedback(
      owner === (goal.kind === 'neutral' ? '.' : 'B'),
      owner === '.'
        ? 'This region touches both sides, so it’s neutral.'
        : 'That point is inside ' + (owner === 'B' ? 'Black’s' : 'White’s') + ' area.',
    )
  }
  if (!move.ok) return feedback(false, errors[move.error], [], true)
  const after = move.pos
  const group = (point: string) => chain(after, index(after, point))
  switch (goal.kind) {
    case 'surround': {
      const target = index(p, goal.target)
      const open = chain(p, target).liberties
      if (open.includes(at)) return feedback(true)
      const diagonal =
        Math.abs(Math.floor(at / p.size) - Math.floor(target / p.size)) === 1 &&
        Math.abs((at % p.size) - (target % p.size)) === 1
      return feedback(
        false,
        diagonal
          ? 'A diagonal doesn’t block a side. Follow a line from the center stone to a red dot.'
          : 'That move is too far away to block a side. Play on a red dot next to the center stone.',
        open,
      )
    }
    case 'capture': {
      if (move.captured.length >= goal.count) return feedback(true)
      if (move.captured.length)
        return feedback(
          false,
          'That takes ' +
            move.captured.length +
            '. Look for a way to capture ' +
            goal.count +
            ' at once.',
        )
      const nearby = neighbors(after, at).filter((n) => after.cells[n] === 'W')
      if (nearby.length) {
        const libs = nearby.map((n) => chain(after, n).liberties).sort((a, b) => a.length - b.length)[0]
        return feedback(
          false,
          'White still has ' +
            qty(libs.length) +
            ' here. Find a group with only one left before you play.',
          libs,
        )
      }
      const target = [...p.cells].findIndex((v, i) => {
        if (v !== 'W') return false
        const libs = chain(p, i).liberties
        if (libs.length !== 1) return false
        const take = play(p, libs[0], 'B')
        return take.ok && take.captured.length >= goal.count
      })
      return feedback(
        false,
        target < 0
          ? 'Look for a white stone or group with only one open side.'
          : 'White still has an open side. Play on the red dot to fill the last liberty.',
        target < 0 ? [] : chain(p, target).liberties,
      )
    }
    case 'connect': {
      const connected = group(goal.a).stones.has(index(p, goal.b))
      return feedback(
        connected,
        'A connection needs an unbroken line of stones. Look for the gap between the groups.',
      )
    }
    case 'save': {
      const libs = group(goal.target).liberties
      return feedback(
        libs.length >= goal.min,
        move.captured.length
          ? 'That takes one, but White can take your pair next. Try saving the pair.'
          : 'Your group still has just ' + qty(libs.length) + '. Extend from its open side.',
        libs,
      )
    }
    case 'atari': {
      for (const point of goal.targets) {
        const libs = group(point).liberties
        if (libs.length !== 1)
          return feedback(
            false,
            'White still has ' + qty(libs.length) + ' here. Atari means exactly one.',
            libs,
          )
        if (goal.leave && libs[0] !== index(p, goal.leave))
          return feedback(
            false,
            'That gives atari, but White can run to ' +
              coord(p, libs[0]) +
              '. Try forcing the other direction.',
            libs,
          )
      }
      return feedback(true)
    }
    case 'play':
      return feedback(goal.points.includes(coord(p, at)), s.explain ?? s.hint)
  }
}

export function answers(p: Position, s: Step) {
  return [...p.cells].flatMap((v, i) => (v === '.' && attempt(p, s, i).ok ? [i] : []))
}

// If the learner jumped ahead, fill holes in this lesson before moving on.
// After the whole course is complete, let them replay in order.
export function nextPuzzle(id: number, solved: number[]) {
  const chapter = course[id].chapter
  const missing = (n: number) => !solved.includes(n)
  const later = course.findIndex((p, n) => n > id && p.chapter === chapter && missing(n))
  if (later >= 0) return later
  const earlier = course.findIndex((p, n) => p.chapter === chapter && missing(n))
  if (earlier >= 0) return earlier
  const next = course.findIndex((_, n) => n > id && missing(n))
  if (next >= 0) return next
  const gap = course.findIndex((_, n) => missing(n))
  if (gap >= 0) return gap
  return (id + 1) % course.length
}
