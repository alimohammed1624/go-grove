import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Lightbulb,
  Map,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
} from 'lucide-react'
import { Board } from './Board.tsx'
import { Coach, Status } from './common.tsx'
import {
  answers,
  attempt,
  course,
  initial,
  isQuiz,
  lessons,
  nextPuzzle,
  replyTo,
  type Attempt,
} from './course.ts'
import { area, chain, coord, index, play, type Position } from './go.ts'
import { sound, type Progress } from './state.ts'

type Phase = 'intro' | 'ready' | 'demo' | 'retry' | 'reply' | 'won'
interface Props {
  id: number
  progress: Progress
  select: (id: number) => void
  solve: (helped: boolean) => void
  map: () => void
  practice: () => void
  overview: () => void
  review: boolean
}
type Display = { phase: Phase; result?: Attempt; at?: number }
const ready: Display = { phase: 'ready' }
export function Learn({ id, progress, select, solve, map, practice, overview, review }: Props) {
  const puzzle = course[id]
  const lesson = lessons[puzzle.chapter]
  const [base, setBase] = useState<Position>(() => initial(puzzle))
  const [turn, setTurn] = useState(0)
  const s = puzzle.steps[turn]
  const [lastWhite, setWhite] = useState(puzzle.lastWhite)
  const [lost, setLost] = useState<number[]>([])
  const start: Display = puzzle.lastWhite ? { phase: 'intro' } : ready
  const [display, show] = useState<Display>(start)
  const { phase, result, at } = display
  const [message, tell] = useState('')
  const [trace, mark] = useState<{ at: number; marks: number[] }>()
  const [helped, help] = useState(false)
  const [spoken, say] = useState('')
  const quiz = isQuiz(s)
  const won = phase === 'won'
  const frozen = phase !== 'ready'
  const [alreadySolved, setAlreadySolved] = useState(progress.solved.includes(id))
  const destination = nextPuzzle(id, progress.solved)
  const nextLesson = course[destination].chapter !== puzzle.chapter
  const finishedLesson = !alreadySolved && nextLesson
  const end = progress.solved.length === course.length && (!alreadySolved || id === course.length - 1)
  const intro = phase === 'intro'
  const pos = intro ? { cells: base.previous!, size: base.size } : (result?.pos ?? base)
  const last = lastWhite ? index(base, lastWhite) : undefined
  const lastMove = intro ? undefined : at !== undefined && !quiz ? at : last
  const unassisted = s.guide && (review || alreadySolved)
  const prompt = unassisted
    ? 'Capture the white stone in the center by filling its last liberty.'
    : s.prompt
  const showProgress = phase === 'ready' && s.guide && !unassisted
  const target = showProgress ? answers(base, s)[0] : undefined
  const goal = s.goal
  let marks = result?.marks ?? trace?.marks
  if (won && goal.kind === 'atari')
    marks = goal.targets.flatMap((point) => chain(pos, index(pos, point)).liberties)
  if (won && goal.kind === 'save') marks = chain(pos, index(pos, goal.target)).liberties

  function reset() {
    setBase(initial(puzzle))
    setTurn(0)
    show(start)
    tell('')
    mark(undefined)
    setWhite(puzzle.lastWhite)
    setLost([])
    say('Puzzle restarted.')
    if (won) {
      help(false)
      setAlreadySolved(true)
    }
  }
  function choose(i: number) {
    mark(undefined)
    const attemptResult = attempt(base, s, i)
    const point = coord(base, i)
    if (!attemptResult.ok) {
      if (base.cells[i] === '.') help(true)
      tell(attemptResult.note)
      say(point + '.')
      if (!attemptResult.illegal) {
        show({ phase: 'retry', result: attemptResult, at: i })
        sound(progress.sound)
      }
      return
    }
    tell('')
    const captured = attemptResult.captured.length
    say(
      (quiz ? 'Selected ' : 'Black at ') +
        point +
        '. ' +
        (captured ? 'Captured ' + captured + '. ' : ''),
    )
    sound(progress.sound, captured ? 'capture' : 'stone')
    if (s.reply) {
      show({ phase: 'reply', result: attemptResult, at: i })
    } else {
      show({ phase: 'won', result: attemptResult, at: i })
      sound(progress.sound, 'success')
      solve(helped)
    }
  }
  function demonstrate() {
    const point = answers(base, s)[0]
    mark(undefined)
    help(true)
    tell('')
    show({ phase: 'demo', at: point, result: attempt(base, s, point) })
    say('')
    sound(progress.sound)
  }
  useEffect(() => {
    if (phase === 'intro') {
      const timer = window.setTimeout(() => {
        const removed = [...base.previous!].flatMap((v, i) =>
          v === 'B' && base.cells[i] === '.' ? [i] : [],
        )
        setLost(removed)
        say(
          'White played ' +
            lastWhite +
            ' and took Black at ' +
            removed.map((i) => coord(base, i)).join(', ') +
            '.',
        )
        sound(progress.sound, 'capture')
        show(ready)
      }, 1050)
      return () => window.clearTimeout(timer)
    }
    if (!result || phase === 'won') return
    const timer = window.setTimeout(
      () => {
        if (phase === 'reply' && s.reply) {
          const reply = replyTo(s, base, at!)!
          const response = play(result.pos, index(result.pos, reply), 'W')
          if (!response.ok) throw Error('Invalid reply')
          setBase(response.pos)
          setWhite(reply)
          setTurn(turn + 1)
          setLost(response.captured)
          say(
            'White at ' +
              reply +
              '. ' +
              (response.captured.length ? 'White captured ' + response.captured.length + '.' : ''),
          )
          sound(progress.sound, response.captured.length ? 'capture' : 'stone')
        }
        if (phase === 'demo') say('Your turn.')
        if (phase === 'retry') mark({ at: at!, marks: result.marks })
        show(ready)
      },
      phase === 'demo' ? 2150 : phase === 'retry' ? 820 : 720,
    )
    return () => window.clearTimeout(timer)
  }, [phase, result, s, turn, progress.sound, at, base, lastWhite])

  const status = intro
    ? 'Watch White'
    : won
      ? 'Puzzle solved'
      : phase === 'reply'
        ? 'White replies…'
        : phase === 'demo'
          ? 'Watch Mochi'
          : phase === 'retry'
            ? 'Try again'
            : quiz
              ? 'Find the point'
              : 'Black to play'
  const title = !won
    ? s.title
    : end && !review
      ? 'Course complete!'
      : finishedLesson && !review
        ? 'Lesson complete!'
        : 'Nicely played!'
  const reviewNext = progress.review.find((other) => other !== id)
  const body = intro
    ? 'Watch White capture one black stone. Remember where that stone was.'
    : won
      ? puzzle.success
      : phase === 'demo'
        ? 'Watch ' + coord(base, at!) + '. ' + s.hint
        : phase === 'reply'
          ? 'Good move! Watch how White responds.'
          : message || prompt
  const next = review
    ? reviewNext === undefined
      ? overview
      : () => select(reviewNext)
    : end
      ? overview
      : () => select(destination)
  const nextLabel = review
    ? reviewNext === undefined
      ? 'Progress'
      : 'Next review'
    : end
      ? 'Progress'
      : nextLesson
        ? 'Next lesson'
        : 'Continue'
  return (
    <>
      <div className="playfield">
        <Board
          pos={pos}
          color="B"
          onPlay={choose}
          last={lastMove}
          coordinates={progress.coordinates}
          marks={marks}
          target={target}
          miss={trace?.at}
          removed={result?.captured ?? lost}
          quiz={quiz}
          picked={quiz && phase !== 'retry' ? at : undefined}
          frozen={frozen}
          owners={won && s.revealArea ? area(pos).owners : undefined}
        />
        <Status
          color={intro || phase === 'reply' ? 'W' : !won && !quiz ? 'B' : undefined}
          tools={
            <button
              className="status-tool"
              aria-label="Restart puzzle"
              title="Restart puzzle"
              onClick={reset}
            >
              <RotateCcw size={19} />
            </button>
          }
        >
          {won ? <Check /> : quiz && !intro ? <CircleHelp size={20} /> : null}
          {status}
        </Status>
      </div>
      <Coach celebrate={won}>
        <div className="course-line">
          <button
            className="chapter"
            onClick={map}
            aria-label={'Lesson ' + (puzzle.chapter + 1) + ', choose a lesson'}
          >
            <Map size={19} />
            Lesson {puzzle.chapter + 1}
            <ChevronDown size={16} />
          </button>
          <span>
            {review ? 'Review' : 'Puzzle ' + (puzzle.number + 1) + ' of ' + lesson.puzzles.length}
          </span>
        </div>
        <div className="meter" aria-hidden>
          {lesson.puzzles.map((_, i) => (
            <i
              className={
                progress.solved.includes(id - puzzle.number + i)
                  ? 'done'
                  : puzzle.number === i
                    ? 'now'
                    : ''
              }
              key={i}
            />
          ))}
        </div>
        <div className="copy" aria-live="polite" aria-atomic>
          <h1>{title}</h1>
          <p className={phase === 'retry' ? 'retry-text' : ''}>{body}</p>
          <span className="sr">
            {spoken} {target !== undefined ? 'Suggested move ' + coord(base, target) + '.' : ''}
          </span>
        </div>
        {won ? (
          <div className="actions">
            {(finishedLesson || end) && !review ? (
              <button className="secondary" onClick={practice}>
                <Swords />
                Practice
              </button>
            ) : (
              <button className="secondary" onClick={reset}>
                <RotateCcw />
                Replay
              </button>
            )}
            <button className="primary" onClick={next}>
              {nextLabel}
              <ArrowRight />
            </button>
          </div>
        ) : (
          <div className="actions">
            <button
              className="secondary"
              aria-pressed={message === s.hint}
              disabled={frozen}
              onClick={() => {
                mark(undefined)
                tell(message === s.hint ? '' : s.hint)
                help(true)
                say('')
              }}
            >
              <Lightbulb className="bulb" />
              {message === s.hint ? 'Hide hint' : 'Hint'}
            </button>
            <button className="primary" disabled={frozen} onClick={demonstrate}>
              {phase === 'demo' ? (
                <>
                  <Sparkles />
                  Watch
                </>
              ) : (
                <>
                  <Play fill="currentColor" size={18} />
                  Show me
                </>
              )}
            </button>
          </div>
        )}
        {won && (
          <div className="burst" aria-hidden>
            {Array.from({ length: 12 }, (_, i) => (
              <i key={i} style={{ left: i * 9 + '%', animationDelay: ((i * 7) % 5) * 0.064 + 's' }} />
            ))}
          </div>
        )}
      </Coach>
    </>
  )
}
