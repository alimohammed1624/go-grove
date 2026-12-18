import { useEffect, useState } from 'react'
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Lightbulb,
  Layers2,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
} from 'lucide-react'
import { Board } from './Board.tsx'
import { Coach, Heading, Status } from './common.tsx'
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
  const entry = course[id]
  const puzzle = review && entry.review ? entry.review : entry
  const lesson = lessons[entry.chapter]
  const firstLesson = entry.chapter === 0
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
  const [before, showBefore] = useState(false)
  const quiz = isQuiz(s)
  const won = phase === 'won'
  const frozen = phase !== 'ready'
  const [alreadySolved, setAlreadySolved] = useState(progress.solved.includes(id))
  const destination = nextPuzzle(id, progress.solved)
  const nextLesson = course[destination].chapter !== entry.chapter
  const finishedLesson = !alreadySolved && nextLesson
  const end = progress.solved.length === course.length && (!alreadySolved || id === course.length - 1)
  const intro = phase === 'intro'
  const compare = firstLesson && won && !!result?.captured.length
  const demoPaused = firstLesson && phase === 'demo'
  const pos = intro ? { cells: base.previous!, size: base.size } : before ? base : (result?.pos ?? base)
  const last = lastWhite ? index(base, lastWhite) : undefined
  const lastMove = intro || before ? undefined : at !== undefined && !quiz ? at : last
  const target = phase === 'ready' && s.guide ? answers(base, s)[0] : undefined
  const goal = s.goal
  let marks = result?.marks ?? trace?.marks
  if (goal.kind === 'surround') {
    const center = index(pos, goal.target)
    marks = pos.cells[center] === 'W' ? chain(pos, center).liberties : []
  }
  if (before) marks = [at!]
  if (won && goal.kind === 'atari')
    marks = goal.targets.flatMap((point) => chain(pos, index(pos, point)).liberties)
  if (won && goal.kind === 'save') marks = chain(pos, index(pos, goal.target)).liberties

  function reset() {
    showBefore(false)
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
    if (demoPaused) {
      show(ready)
      say('Your turn.')
      return
    }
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
    if (!result || phase === 'won' || demoPaused) return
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
  }, [phase, result, s, turn, progress.sound, at, base, lastWhite, demoPaused])

  function instructions() {
    if (before) {
      return {
        status: 'Before your move',
        title: 'One liberty left',
        body: 'The red dot marks the last empty crossing beside the white stone. That one liberty keeps it on the board.',
      }
    }
    if (won) {
      let title = goal.kind === 'surround' ? 'You captured it!' : 'Nicely played!'
      if (!review && finishedLesson) title = 'Lesson complete!'
      if (!review && end) title = 'Course complete!'
      return {
        status: compare ? '1 capture' : 'Puzzle solved',
        title,
        body: puzzle.success,
      }
    }
    const title = s.title
    if (intro) {
      return {
        status: 'Watch White',
        title,
        body: 'Watch White capture one black stone. Remember where that stone was.',
      }
    }
    if (phase === 'demo') {
      const point = coord(base, at!)
      return {
        status: demoPaused ? 'Example move' : 'Watch Mochi',
        title,
        body: demoPaused
          ? (s.demo ??
            'Black played at ' +
              point +
              ' and filled the last liberty. The white stone came off the board.')
          : 'Watch ' + point + '. ' + s.hint,
      }
    }
    if (phase === 'reply') {
      return { status: 'White replies…', title, body: 'Good move! Watch how White responds.' }
    }
    return {
      status: phase === 'retry' ? 'Try again' : quiz ? 'Find the point' : 'Black to play',
      title,
      body: message || s.prompt,
    }
  }
  const { status, title, body } = instructions()
  const reviewNext = progress.review.find((other) => other !== id)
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
          removed={before ? [] : (result?.captured ?? lost)}
          quiz={quiz}
          picked={quiz && phase !== 'retry' ? at : undefined}
          frozen={frozen}
          owners={won && s.revealArea ? area(pos).owners : undefined}
        />
        <Status
          color={intro || phase === 'reply' ? 'W' : !won && !quiz ? 'B' : undefined}
          tools={
            compare ? (
              <button className="status-tool" onClick={() => showBefore(!before)}>
                <ArrowLeftRight size={17} />
                {before ? 'See after' : 'See before'}
              </button>
            ) : (
              <button
                className="status-tool"
                aria-label="Restart puzzle"
                title="Restart puzzle"
                onClick={reset}
              >
                <RotateCcw size={17} />
                Restart
              </button>
            )
          }
        >
          {won && !before ? <Check /> : quiz && !intro ? <CircleHelp size={20} /> : null}
          {status}
        </Status>
      </div>
      <Coach>
        <div className="course-line">
          <button
            className="chapter"
            onClick={map}
            aria-label={'Lesson ' + (entry.chapter + 1) + ', choose a lesson'}
          >
            <Layers2 size={18} />
            Lesson {String(entry.chapter + 1).padStart(2, '0')}
            <ChevronDown size={16} />
          </button>
          <span>
            {review ? 'Review' : 'Puzzle ' + (entry.number + 1) + ' of ' + lesson.puzzles.length}
          </span>
        </div>
        <div className="meter" aria-hidden>
          {lesson.puzzles.map((_, i) => (
            <i
              className={
                progress.solved.includes(id - entry.number + i)
                  ? 'done'
                  : entry.number === i
                    ? 'now'
                    : ''
              }
              key={i}
            />
          ))}
        </div>
        <div className="copy" aria-live="polite" aria-atomic>
          <Heading text={title} />
          <p className={phase === 'retry' ? 'retry-text' : ''}>{body}</p>
          <span className="sr">
            {!before && spoken}{' '}
            {target !== undefined ? 'Suggested move ' + coord(base, target) + '.' : ''}
            {firstLesson &&
              !!marks?.length &&
              'Red dots at ' + marks.map((i) => coord(pos, i)).join(', ') + '.'}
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
            <button className="primary" disabled={frozen && !demoPaused} onClick={demonstrate}>
              {demoPaused ? (
                <>
                  Try it
                  <ArrowRight />
                </>
              ) : phase === 'demo' ? (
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
      </Coach>
    </>
  )
}
