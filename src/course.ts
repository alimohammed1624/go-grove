import { area, chain, coord, errors, index, neighbors, play, setup, type Position } from './go.ts'

type Goal =
  | { kind: 'capture'; count: number }
  | { kind: 'surround'; target: string }
  | { kind: 'inspect'; points: string[]; countLiberties?: boolean }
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
  before?: string
  recall?: string
  show?: { stones?: string; liberties?: string }
  after?: string
  check?: 'eyes' | 'area'
  explain?: string
  alternative?: { points: string[]; note: string }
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
export type Lesson = { name: string; opening?: Step; puzzles: Puzzle[] }
const capture = (count = 1): Goal => ({ kind: 'capture', count })
const save = (target: string, min = 2): Goal => ({ kind: 'save', target, min })
const connect = (a: string, b: string): Goal => ({ kind: 'connect', a, b })
const atari = (target: string, leave?: string): Goal => ({
  kind: 'atari',
  targets: target.split(' '),
  leave,
})
const inspect = (points: string): Goal => ({ kind: 'inspect', points: points.split(' ') })
const place = (...points: string[]): Goal => ({ kind: 'play', points })
const filledEnd = 'You filled one end. The two remaining points still touch, so they form only one eye.'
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
    opening: step(
      'Find a group',
      'Same-color stones touching along a line form a group. Tap either stone in the white pair.',
      'Look for two white stones side by side. The single stone near the top is separate.',
      inspect('D4 E4'),
      {
        explain: 'Look for two white stones next to each other on the same line. Tap either one.',
        alternative: {
          points: ['B6'],
          note: 'That white stone stands alone. Look for two white stones touching along a line. Tap either one.',
        },
        demo: 'These two white stones touch directly. Even if one has no open sides of its own, the pair shares its liberties.',
        show: { stones: 'D4 E4' },
      },
    ),
    puzzles: [
      puzzle(
        'C4 D3 D5 E5 F4',
        'D4 E4 B6',
        'Both stones came off together. A group survives as long as any stone in it has a liberty.',
        step(
          'Capture a pair',
          'The pair shares one liberty. Even the stone on the left depends on the red dot under its neighbor. Fill it.',
          'The pair has just one gap. Look below the white stone on the right.',
          capture(2),
          {
            before:
              'The left stone has no empty neighbor of its own. The open point under its partner keeps both stones on the board.',
            show: { stones: 'D4 E4', liberties: 'D4' },
            recall: 'Find the white pair and capture both stones in one move.',
          },
        ),
      ),
      puzzle(
        'B5 C6 C4 E4',
        'C5 D4',
        'The same empty point touched both stones. Filling it took only the higher one. The lower stone still had a liberty.',
        step(
          'Diagonal neighbors',
          'Diagonal stones don’t form a group. Count each stone’s liberties separately and capture the higher one.',
          'Trace just the four sides of the higher stone. Which side is still open?',
          capture(),
          {
            explain: 'The higher stone is the one to capture this turn.',
            before:
              'There’s no chain of white stones joining these two. Only the higher stone is down to one liberty.',
          },
        ),
      ),
      puzzle(
        'C4 E4',
        'C3 D5 E3',
        'The three stones now share the five liberties shown in red. White would have to close all five to capture them.',
        step(
          'Build a bridge',
          'Connect your two black stones. Place a stone that touches both along a line to make one group.',
          'Play where the new stone touches both black stones along a line.',
          connect('C4', 'E4'),
          {
            before:
              'An empty crossing separates the two black stones. They can each be captured separately.',
            after: 'C4',
          },
        ),
      ),
      puzzle(
        'B6 B7 D2 D4 F3',
        'A6 A7 E3',
        'The edge did some of the work. Both white stones came off together.',
        step(
          'A pair on the edge',
          'The edge blocks one side of the white pair. Capture both stones with one move.',
          'Check the border below the pair. The upper stone is already in the corner.',
          capture(2),
          {
            before:
              'White’s whole pair depends on the single gap below it. The board ends on the other two sides.',
          },
        ),
      ),
      puzzle(
        'C4 C5 D3 D6 E3 F4',
        'D4 D5 E4 B2',
        'Even a bent chain shares liberties. You surrounded all three stones with one last move.',
        step(
          'Around the bend',
          'A group can turn a corner. Follow the connected white stones and take all three at once.',
          'Trace the outline of the white L. Look to the right of the highest stone.',
          capture(3),
          {
            before:
              'The three stones bend around a corner but still share just one liberty. The other white stone is separate.',
          },
        ),
      ),
    ],
  },
  {
    name: 'Atari and escape',
    opening: step(
      'One move earlier',
      'A group with two liberties is one move away from danger. Tap the white stone with exactly two liberties.',
      'Count the empty neighbors of each white stone. Which one already has two sides blocked?',
      { kind: 'inspect', points: ['D4'], countLiberties: true },
      {
        explain: 'Tap a white stone to count its open sides. Look for one with exactly two liberties.',
        demo: 'The center stone has two liberties. Fill one and you’ll threaten a capture on your next turn.',
      },
    ),
    puzzles: [
      puzzle(
        'C4 D5',
        'D4 B2',
        'The red dot is White’s last liberty. White can still escape, but if White ignores the threat, you can capture there.',
        step(
          'Give atari',
          'With just one liberty left, a stone is in atari. Fill either red dot to put the center stone in atari.',
          'Play below or to the right of the center stone. Leave the other point empty.',
          atari('D4'),
          {
            before:
              'White has two liberties. You can close either one, but you can’t capture the stone in a single move.',
            show: { liberties: 'D4' },
            recall: 'Put the center white stone in atari. Leave it exactly one liberty.',
          },
        ),
      ),
      puzzle(
        'D4',
        'C4 D5 D3',
        'The new stone brought three open sides into the group. Count the three red dots. Black is out of atari.',
        step(
          'Save your stone',
          'Now Black is in atari. Extend by adding a stone on your last liberty. Aim for at least two liberties after the move.',
          'Look to the right of Black. Check which new empty points your stone would touch.',
          save('D4'),
          {
            before:
              'Black has just one liberty. White could take it next turn unless Black gains more space.',
          },
        ),
      ),
      puzzle(
        'C3 C4 E4 E5',
        'B3 C2 D3 B4 C5 F4',
        'The two pairs now form one group with four liberties. Connecting gave the trapped stones room to survive.',
        step(
          'Rescue the pair',
          'The black pair on the left has one liberty. Use it to connect to the safer pair and share its liberties.',
          'Look for the single empty crossing between the pairs.',
          connect('C4', 'E4'),
          {
            before:
              'The left pair has one way out. The other pair has five liberties, including the gap between them.',
            after: 'C4',
          },
        ),
      ),
      puzzle(
        'D4 E5 E3',
        'C4 D5 E4',
        'Capturing the stone on the right opened a second liberty for Black. You escaped without extending.',
        step(
          'Capture to escape',
          'Running is one defense. Another is to take an attacker. Capture a white stone to free the black stone in the center.',
          'Both the center stone and the white stone to its right are in atari. Which move takes White first?',
          capture(),
          {
            explain: 'The outlined attacker can be captured to free Black.',
            alternative: {
              points: ['D3'],
              note: 'Extending works! Black now has four liberties. This time, try escaping by capturing an attacker.',
            },
            before:
              'Black’s only liberty is below the center stone. Removing a white neighbor would open another one.',
            after: 'D4',
          },
        ),
      ),
      puzzle(
        'A5 B3 B2',
        'A4',
        'You gave atari toward a blocked edge. Even after extending, the pair still had just one liberty.',
        step(
          'Force a reply',
          'An atari can steer a reply. Leave White only the exit down the edge, toward your two black stones.',
          'Block the right side. If you block the lower exit instead, White can run into the open.',
          atari('A4', 'A3'),
          {
            reply: 'A3',
            before:
              'White can run right or down. The black stones below will block the pair if White runs down.',
            demo: 'The right exit is closed. White must extend down the edge to keep this stone on the board for another turn.',
          },
        ),
        step(
          'Finish the catch',
          'White extended, but your stones block the way out. What move takes the pair now?',
          'Follow the edge down one more crossing.',
          capture(2),
          {
            before:
              'Even after extending, White still has one liberty. Black blocks every turn away from the edge.',
          },
        ),
      ),
    ],
  },
  {
    name: 'Legal moves and ko',
    opening: step(
      'Can Black fit?',
      'Can Black play between four white stones? First, tap any white stone to see its liberties.',
      'Choose any of the four white stones around the empty crossing.',
      inspect('B3 C2 D3 C4'),
      {
        explain: 'First inspect a white stone. Could Black take it by playing between the four stones?',
        demo: 'Each white stone has other liberties. Filling the space between them would leave all four on the board.',
      },
    ),
    puzzles: [
      puzzle(
        'F5 E5',
        'B3 C2 D3 C4',
        'White keeps the liberties marked in red. Black would take nothing and have no liberties. That’s illegal self-capture.',
        step(
          'No way out',
          'Black needs a liberty after captures. Red dots show that white stone’s liberties. Tap the point Black can’t play.',
          'Find the point touching all four white stones. None of those stones would be captured there.',
          { kind: 'suicide' },
          {
            before:
              'The four stones have liberties outside the surround. A stone between them would have no liberty of its own.',
            recall: 'Find where Black would have no liberty after captures. Select that illegal move.',
          },
        ),
      ),
      puzzle(
        'A3 B2 C1',
        'A2 B1',
        'Both white stones came off first. Their empty points became Black’s two liberties, so the corner move was legal.',
        step(
          'A legal surprise',
          'Captures happen first. Find a move that looks like self-capture but actually takes two white stones.',
          'Both white stones have the same last liberty. Check the bottom-left corner.',
          capture(2),
          {
            before:
              'The two white stones are separate, but both depend on the same corner. Filling it will remove both stones.',
            after: 'A1',
          },
        ),
      ),
      {
        ...puzzle(
          'B4 C5 D4 C3',
          'C2 B3 D3',
          'Taking back here would repeat the previous board. Ko forbids that move for now. Change the position elsewhere first.',
          step(
            'The ko rule',
            'Ko forbids immediately repeating the board. Where could Black take White’s new stone right back? Tap that point.',
            'The small ring marks White’s last move. Where was the black stone that White took?',
            { kind: 'ko' },
            {
              before:
                'This was the board before White captured. An immediate recapture would put every stone right back here.',
            },
          ),
        ),
        lastWhite: 'C4',
      },
      {
        ...puzzle(
          'B4 C5 D4 C3 E6 F5',
          'C2 B3 D3 F6',
          'You recaptured legally because of the exchange above. Now White can’t take back immediately for the same reason.',
          step(
            'Make a ko threat',
            'A ko threat gives White a reason to reply elsewhere. Put the upper-right stone in atari, leaving only the exit above.',
            'Close the right exit of the upper-right stone. If White ignores this threat, you can take it.',
            atari('F6', 'F7'),
            {
              reply: 'F7',
              before:
                'Taking back immediately would repeat the board. The upper-right white stone has two liberties.',
              demo: 'White risks losing the upper-right stone. Answering this threat would change the board and let Black take back.',
            },
          ),
          step(
            'Take it back',
            'White chose to save the threatened stone. The board is different now. Take back the stone that started the ko.',
            'Look at the lower fight. Play where your captured stone used to be.',
            capture(),
            {
              explain: 'Can you take the outlined ko stone back now?',
              before:
                'Both sides added a stone near the top right. Taking back below can no longer recreate the original position.',
            },
          ),
        ),
        lastWhite: 'C4',
      },
    ],
  },
  {
    name: 'Choosing your move',
    opening: step(
      'Look both ways',
      'A single white stone and a pair are both in atari. Tap either point where you could capture.',
      'Look at the left edge and above the white pair. Find a last liberty.',
      inspect('A3 F6'),
      {
        explain:
          'Look for a last liberty. The single stone and the pair each have one. Tap either liberty.',
        demo: 'The left move takes one stone. The right move takes both stones of the pair. You can only play once.',
        show: { liberties: 'B3 E5' },
      },
    ),
    puzzles: [
      puzzle(
        'B4 C3 B2 D5 E4 F4 G5 E6',
        'B3 E5 F5',
        'You took two instead of one. Count what each move gains, then check what your opponent might take in return.',
        step(
          'The bigger catch',
          'Each red dot captures a different group. If your aim is to take more stones this turn, which dot should you fill?',
          'Count the stones depending on each dot. Look at the pair on the right.',
          capture(2),
          {
            before:
              'The liberty on the left is worth one stone. The one above the pair is worth two if you capture now.',
            show: { liberties: 'B3 E5' },
            recall: 'Two captures are possible. Take as many stones as you can in one move.',
          },
        ),
      ),
      puzzle(
        'C3 B4 F4 E5',
        'C4 E4',
        'Both groups were in atari at once. White saved one, leaving you the other.',
        step(
          'Double atari',
          'One move can threaten two groups. Give both white stones atari at once. White gets just one reply.',
          'Both white stones have two liberties. Look for the empty point they share.',
          atari('C4 E4'),
          {
            reply: 'C5',
            before:
              'Each white stone has two liberties. One empty crossing belongs to both sets of liberties.',
            demo: 'Both stones now have one liberty. This is double atari. If White extends one, you can take the other.',
          },
        ),
        step(
          'Take the other',
          'White saved the left stone. Use your second threat to make a capture on the right.',
          'Look just below the remaining single white stone.',
          capture(),
          { before: 'The left group escaped. The stone on the right still has only one liberty.' },
        ),
      ),
      puzzle(
        'B3 B4 E3 F2 G3',
        'A3 A4 B5 C4 C3 F3',
        'Extending gave your pair three liberties. Taking one stone on the right would let White take your pair.',
        step(
          'Save or take?',
          'You can take one stone, but White could then take two. Save the black pair on the left by giving it three liberties.',
          'Extend below the pair. Count all the exits after your move.',
          save('B4', 3),
          {
            before:
              'Both the black pair and the lone white stone on the right are in atari. Saving the pair protects two stones.',
          },
        ),
      ),
      puzzle(
        'A3 B3 C3 D2 D1',
        'A2 B2 C2 C1',
        'That’s a snapback. You gave up one stone for five. This capture changes the board, so ko doesn’t prevent it.',
        step(
          'Set a snapback',
          'A snapback trades one stone for a larger group. Offer a black stone on either open point inside the corner group.',
          'The white group has two liberties near the bottom left. Play on either to tempt White to capture.',
          place('A1', 'B1'),
          {
            reply: { A1: 'B1', B1: 'A1' },
            explain:
              'White still has two liberties. Offer a stone inside the group so White can take it right away.',
            before:
              'White has two liberties. Playing inside will leave both White’s group and your new stone with one liberty.',
            after: 'A2',
            demo: 'If White takes your stone, the spot it leaves will be White’s last liberty. That sets up a bigger capture.',
          },
        ),
        step(
          'Snap back',
          'White took the stone you offered. Use the opening it left to capture all five white stones.',
          'The crossing where your stone just disappeared is White’s only liberty.',
          capture(5),
          {
            before:
              'White used one liberty to capture your stone. The point where it stood is the group’s only liberty now.',
          },
        ),
      ),
    ],
  },
  {
    name: 'The ladder',
    opening: step(
      'Predict the reply',
      'A ladder is a chase made of repeated ataris. If Black blocks the exit above White, where must White run? Tap that point.',
      'The dots mark White’s two liberties. Imagine Black filling the upper one. Which exit stays open?',
      inspect('F5'),
      {
        explain:
          'Imagine a black stone on the upper red dot. Tap the liberty White could still use to escape.',
        demo: 'The right exit leads toward the edge. To make White run there, Black will close the other exit.',
        show: { liberties: 'E5' },
      },
    ),
    puzzles: [
      puzzle(
        'D5 E4 F4',
        'E5',
        'Each atari forced another turn. The chase traced a staircase to the edge. That pattern is called a ladder.',
        step(
          'Read ahead',
          'Steer White toward the right edge. Give atari by blocking the other liberty, leaving the right exit open.',
          'Cover the upper liberty. White will have to run right to escape.',
          atari('E5', 'F5'),
          {
            reply: 'F5',
            before:
              'White has two exits. Black’s stones below the right exit will stop White from turning downward.',
            demo: 'The stone above closes one exit. The group has to run right or Black can take it next turn.',
            show: { liberties: 'E5' },
          },
        ),
        step(
          'Turn the corner',
          'White ran right. Your stones below stopped it gaining a third liberty. Which move forces White upward?',
          'Block the right side of the new white stone.',
          atari('E5', 'F6'),
          {
            reply: 'F6',
            before: 'The pair has two exits again. Closing the right one leaves only the point above.',
            demo: 'White has one liberty above the new stone. If White extends, check for two exits again.',
            show: { liberties: 'E5' },
          },
        ),
        step(
          'Toward the edge',
          'White turned up. Repeat the pattern. Close one liberty so White has to run right onto the edge.',
          'Play above the last white stone.',
          atari('E5', 'G6'),
          {
            reply: 'G6',
            before: 'The chain’s two exits are above and to the right. The edge is one step away.',
            demo: 'There’s one way out, onto the right edge. There White will run out of room to turn.',
            show: { liberties: 'E5' },
          },
        ),
        step(
          'End the ladder',
          'The edge stopped White gaining a second liberty. Finish the ladder by taking all four stones.',
          'The top-right corner is their only liberty.',
          capture(4),
          {
            before:
              'White reached the right edge with just one liberty. There is no room for the next turn.',
            show: { liberties: 'E5' },
          },
        ),
      ),
      puzzle(
        'D3 E4 F4',
        'E3',
        'The same staircase works upside down. Each turn closed one of two liberties.',
        step(
          'A mirror chase',
          'Try the ladder without the dots. Steer White to the right, this time along the lower half of the board.',
          'Block the lower liberty first.',
          atari('E3', 'F3'),
          {
            reply: 'F3',
            before:
              'This time your supporting stones sit above White. You want the chase to run below them.',
            demo: 'The lower exit is closed. White must run right to save the threatened stone.',
          },
        ),
        step(
          'Stay close',
          'White ran right. Keep the chain in atari and force it to turn downward.',
          'Play on the right edge, beside the newest white stone.',
          atari('E3', 'F2'),
          {
            reply: 'F2',
            before: 'The black stones above the pair prevent White from turning upward.',
            demo: 'Blocking the right exit leaves only the point below. Watch White turn down.',
          },
        ),
        step(
          'One more turn',
          'The chain grew again. Send White toward the right edge one more time.',
          'Close the lower exit.',
          atari('E3', 'G2'),
          {
            reply: 'G2',
            before: 'White has two liberties but only one leads to the right edge.',
            demo: 'White can only extend onto the right edge. That will leave one last liberty.',
          },
        ),
        step(
          'Collect the chain',
          'White reached the edge. Capture the chain in the corner.',
          'Check the corner below the last stone.',
          capture(4),
          { before: 'The four white stones share one liberty. The edge cuts off their other escape.' },
        ),
      ),
      puzzle(
        'E5 F5 F7',
        'D5 E4 F4 E6 G5',
        'You reached a ladder breaker. With three liberties now, White can’t put the group back in atari in one move.',
        step(
          'Break the ladder',
          'Another black stone can break the chase. Connect the trapped pair to the stone on the top edge.',
          'Extend upward into the gap to join the waiting stone.',
          connect('F5', 'F7'),
          {
            before:
              'The pair has just one liberty. The waiting stone on the edge has two more that the pair can share.',
            after: 'F5',
          },
        ),
      ),
    ],
  },
  {
    name: 'Two eyes',
    opening: step(
      'Inside the group',
      'An eye is a space enclosed by one group. Black has no outside liberties. Tap any empty point inside Black’s eye.',
      'The bottom edge helps Black enclose three empty crossings. Choose any of them.',
      inspect('A1 B1 C1'),
      {
        explain:
          'Look inside the black wall. The three empty crossings along the bottom form one open space.',
        demo: 'These three empty points form one space. White could play here and still have a liberty.',
        show: { stones: 'A2 B2 C2 D2 D1', liberties: 'A2' },
      },
    ),
    puzzles: [
      puzzle(
        'A2 B2 C2 D2 D1',
        'A3 B3 C3 D3 E2 E1',
        'Black keeps a liberty in the other eye. A white stone here would have no liberties and capture nothing. That’s self-capture.',
        step(
          'Make two eyes',
          'The three red dots form one eye. White can play inside it. Use one black stone to split the space into two eyes.',
          'Play in the middle of the three empty bottom points.',
          place('B1'),
          {
            explain:
              'The three red dots still form one connected space. How can you separate the two ends?',
            alternative: { points: ['A1', 'C1'], note: filledEnd },
            before:
              'These three liberties touch. White could play in this open space. A stone in the middle would split it.',
            demo: 'Black now has two separate eyes. If White tried to fill one, the other would still keep Black alive.',
            show: { liberties: 'A2' },
            after: 'A2',
            check: 'eyes',
            recall: 'Split the bottom space into two separate eyes to keep Black alive.',
          },
        ),
      ),
      puzzle(
        'F7 F6 F5 F4 G4',
        'E7 E6 E5 E4 F3 G3',
        'The two red dots are separate eyes. The edge closes one side of each, just as the bottom edge did before.',
        step(
          'Turn the shape',
          'The edge can form part of an eye. Keep the black group alive by making two separate eyes in the upper right.',
          'Use the middle crossing of the vertical space along the edge.',
          place('G6'),
          {
            before:
              'There is just one connected space along the right edge. The middle point separates the two ends.',
            after: 'F5',
            explain: 'The space is still connected. Separate the upper and lower ends to make two eyes.',
            alternative: { points: ['G5', 'G7'], note: filledEnd },
          },
        ),
      ),
      puzzle(
        'A3 B3 C3 D3 E2 E1',
        'A2 B2 C2 D2 D1',
        'You blocked White’s only way to make two eyes. After White replied, you filled the last liberty and took the group.',
        step(
          'Deny two eyes',
          'Now Black is attacking. Play inside White’s space to stop White making two eyes.',
          'Find the point White would use to split the space.',
          place('B1'),
          {
            reply: 'A1',
            explain: 'White could still divide this space into two eyes. Which point would White need?',
            alternative: {
              points: ['A1', 'C1'],
              note: 'White can play in the middle to capture your stone and make two eyes. How could you prevent that?',
            },
            before:
              'The middle crossing would split White’s space into two eyes. It is also the point Black needs.',
            after: 'A2',
            demo: 'Black occupies the dividing point. White can take one end, but can no longer form two separate eyes.',
          },
        ),
        step(
          'One eye left',
          'White filled one end. Both groups now depend on the same empty point. Capture White before your stone is taken.',
          'The last liberty is beside the black stone you just placed.',
          capture(6),
          {
            before:
              'The white group has just one liberty left. Playing there also saves Black’s stone inside.',
          },
        ),
      ),
      puzzle(
        'A3 B3 C2 C1',
        'A2 B2 B1',
        'A single eye wasn’t enough. Playing inside it was legal because it took the whole white group.',
        step(
          'One eye can fall',
          'White has only one eye and no outside liberties. Use what you know about self-capture to take the whole group.',
          'Look inside the white group. The corner is the last liberty.',
          capture(3),
          {
            before:
              'White has no second eye. A black stone in the corner will capture first and gain liberties.',
          },
        ),
      ),
    ],
  },
  {
    name: 'Territory and scoring',
    opening: step(
      'Find the wall',
      'You win by controlling more of the board. Stones can fence off space with an edge. Tap a stone in Black’s wall.',
      'Black has a vertical line of five stones. Select any one of them.',
      inspect('B1 B2 B3 B4 B5'),
      {
        explain:
          'Find the solid line of black stones. Choose a stone in the wall before counting the space behind it.',
        demo: 'These five black stones run from edge to edge. White can’t reach the left column along empty lines.',
        show: { stones: 'B1 B2 B3 B4 B5' },
      },
    ),
    puzzles: [
      {
        ...puzzle(
          'B1 B2 B3 B4 B5',
          'D1 D2 D3 D4 D5',
          'Five stones plus five points of territory give Black 10 points of area. The middle column belongs to neither side.',
          step(
            'Find your territory',
            'At the end, an empty region touching only one color is its territory. Tap a point in Black’s territory.',
            'Follow the empty column between the black wall and the left edge.',
            { kind: 'territory' },
            {
              revealArea: true,
              before:
                'The walls separate three empty columns. Only the one on the left touches Black alone.',
              demo: 'The five black squares show territory. The middle column touches both colors, so neither side owns it.',
              check: 'area',
              show: { stones: 'B1 B2 B3 B4 B5' },
            },
          ),
        ),
        size: 5,
      },
      {
        ...puzzle(
          'B1 B2 B4 B5',
          'D1 D2 D3 D4 D5',
          'The left column now touches only Black. You added one stone and enclosed five points of territory.',
          step(
            'Close the gap',
            'A hole in a wall connects two empty regions. Seal Black’s wall so the entire left column becomes territory.',
            'Look for a break in the black wall. Connect the two halves.',
            connect('B2', 'B4'),
            {
              revealArea: true,
              before:
                'Through the gap, the space on the left reaches White. The whole open region touches both colors.',
            },
          ),
        ),
        size: 5,
      },
      {
        ...puzzle(
          'A2 B2 C2 D2 E2',
          'A4 B4 C4 D4 E4',
          'The blank row is neutral. You can still play there or pass (skip your turn). Two passes in a row end the game.',
          step(
            'Neutral ground',
            'An empty region touching both colors is neutral. It scores for neither player. Select a neutral point.',
            'Look at the row between the two walls.',
            { kind: 'neutral' },
            {
              revealArea: true,
              before: 'The outer rows each touch only one color. The middle row touches both.',
            },
          ),
        ),
        size: 5,
      },
      {
        ...puzzle(
          'B1 B2 B3 B4 B5 C1 C2',
          'D1 D2 D3 D4 D5 C4 C5',
          'If both pass, count stones and territory. Black has 8 + 5. White has 7 + 5 and a ½-point bonus. Black wins 13 to 12½!',
          step(
            'Win by half a point',
            'Each side has 12 points of area. White gets ½ extra for going second. Take the last neutral point to win by ½.',
            'Playing inside your territory just replaces a point. Look between the two colors.',
            place('C3'),
            {
              revealArea: true,
              explain:
                'That stone replaces a point of your own territory. Black still has 12. Try a neutral point.',
              alternative: {
                points: ['E1', 'E2', 'E3', 'E4', 'E5'],
                note: 'That starts a fight in White’s territory. Finish captures before counting. Try the neutral point instead.',
              },
              before:
                'Black and White each have seven stones and five enclosed points. White’s half-point bonus breaks the tie.',
            },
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
export const isQuiz = ({ goal }: Step) =>
  ['inspect', 'ko', 'suicide', 'territory', 'neutral'].includes(goal.kind)
export type Attempt = {
  ok: boolean
  pos: Position
  captured: number[]
  note: string
  marks: number[]
  focus?: number[]
  illegal?: boolean
}
const qty = (n: number) => (n === 1 ? '1 liberty' : n + ' liberties')
export function attempt(p: Position, s: Step, at: number): Attempt {
  const goal = s.goal
  const move = play(p, at, 'B')
  const feedback = (ok: boolean, note = '', marks: number[] = [], illegal = false): Attempt => {
    // A useful alternative can miss the lesson's goal. Explain what it did
    // and count liberties on the attempted board, leaving validation alone.
    const alternative = !ok && s.alternative?.points.includes(coord(p, at)) ? s.alternative : undefined
    const placed = move.ok && !isQuiz(s) ? move : undefined
    if (!ok && placed && s.after && (alternative || goal.kind === 'play')) {
      marks = chain(placed.pos, index(p, s.after)).liberties
    }
    return {
      ok,
      note: ok ? '' : (alternative?.note ?? note),
      marks,
      illegal,
      pos: placed?.pos ?? p,
      captured: placed?.captured ?? [],
    }
  }
  if (goal.kind === 'inspect') {
    const found = goal.points.includes(coord(p, at))
    if (!found && goal.countLiberties && p.cells[at] === 'W') {
      const { stones, liberties } = chain(p, at)
      return {
        ...feedback(
          false,
          'This stone has ' +
            qty(liberties.length) +
            '. Count the red dots, then find the stone with just two.',
          liberties,
        ),
        focus: [...stones],
      }
    }
    return feedback(found, found ? '' : (s.explain ?? s.hint), [], !found)
  }
  if (!move.ok && move.error === 'occupied') {
    if (goal.kind === 'surround') {
      const note =
        p.cells[at] === 'B'
          ? 'Your stones stay where you place them. Add a new black stone on a red dot.'
          : 'You capture a stone by surrounding it. Play beside the center stone on a red dot.'
      return feedback(false, note, [], true)
    }
    return feedback(
      false,
      isQuiz(s)
        ? 'There’s a stone here. Choose an empty crossing to answer the question.'
        : errors.occupied,
      [],
      true,
    )
  }
  if (goal.kind === 'suicide' || goal.kind === 'ko') {
    return feedback(
      !move.ok && move.error === goal.kind,
      goal.kind === 'ko'
        ? 'That point doesn’t recreate the board. Look beside White’s last move.'
        : 'Black can play there. Find a move that would take nothing and leave Black with no liberties.',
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
      // A miss can concern a different fight. Outline the intended stones,
      // never their last liberty. The exact move is available via Show me.
      const nearby = neighbors(after, at).filter((n) => after.cells[n] === 'W')
      if (!nearby.length && !move.captured.length) {
        return feedback(
          false,
          'Your stone doesn’t touch White. A capture must close a side of a white stone along a line.',
        )
      }
      const focus = captureTargets(p, goal.count)
      if (move.captured.length) {
        return {
          ...feedback(
            false,
            'You took ' +
              move.captured.length +
              '. The outlined stones are still there. Try to take ' +
              goal.count +
              ' at once.',
          ),
          focus,
        }
      }
      const left = Math.min(...nearby.map((n) => chain(after, n).liberties.length))
      const effect =
        left === 1
          ? 'That gives atari elsewhere.'
          : nearby.length > 1
            ? 'Each nearby stone keeps at least ' + qty(left) + '.'
            : 'The stone beside your move still has ' + qty(left) + '.'
      const task =
        goal.count === 1
          ? 'Count the open sides of the outlined stone.'
          : 'Find the last liberty of the outlined stones.'
      return { ...feedback(false, effect + ' ' + (s.explain ?? task)), focus }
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
        const { stones, liberties: libs } = group(point)
        if (libs.length !== 1) {
          const aim =
            goal.targets.length > 1
              ? 'For double atari leave each stone just one.'
              : 'Atari means exactly one.'
          return {
            ...feedback(
              false,
              (stones.size === 1 ? 'The outlined stone' : 'The outlined group') +
                ' still has ' +
                qty(libs.length) +
                '. ' +
                aim,
              libs,
            ),
            focus: [...stones],
          }
        }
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
      return feedback(
        goal.points.includes(coord(p, at)),
        s.explain ?? 'That move leaves the goal unfinished. Try another point.',
      )
  }
}

// Find the complete set a single capture would remove, including separate
// groups sharing their last liberty and excluding any illegal ko recapture.
function captureTargets(pos: Position, count: number) {
  for (const [i, cell] of [...pos.cells].entries()) {
    if (cell !== 'W') continue
    const { liberties } = chain(pos, i)
    if (liberties.length !== 1) continue
    const take = play(pos, liberties[0], 'B')
    if (take.ok && take.captured.length >= count) return take.captured
  }
  return []
}

export function answers(p: Position, s: Step) {
  return [...p.cells].flatMap((v, i) =>
    (v === '.' || s.goal.kind === 'inspect') && attempt(p, s, i).ok ? [i] : [],
  )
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
