import { useEffect, useEffectEvent, useRef, useState } from 'react'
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
  Swords,
} from 'lucide-react'
import { Board, focusBoard } from './Board.tsx'
import { Coach, Heading, Status } from './common.tsx'
import { answers, attempt, course, isQuiz, lessons, nextPuzzle, type Attempt } from './course.ts'
import { annotations } from './lessonView.ts'
import { extendLine, resumeLine, saveTurn, startLine } from './lessonSession.ts'
import { area, coord, index, play } from './go.ts'
import { sound, type Progress } from './state.ts'

type Phase = 'intro' | 'ready' | 'hint' | 'demo' | 'retry' | 'reply' | 'check' | 'won'
interface Props {
  id: number
  progress: Progress
  select: (id: number) => void
  solve: (helped: boolean) => void
  map: () => void
  practice: () => void
  overview: () => void
  review: boolean
  resume: boolean
}
type Display = { phase: Phase; result?: Attempt; at?: number }
const ready: Display = { phase: 'ready' }
const eyeHint =
  'A move must capture or leave a liberty. Tap a red dot. Would Black still have a liberty in the other eye?'

export function Learn({ id, progress, select, solve, map, practice, overview, review, resume }: Props) {
  const entry = course[id]
  const puzzle = review && entry.review ? entry.review : entry
  const lesson = lessons[entry.chapter]
  const firstLesson = entry.chapter === 0
  const study = !review && entry.number === 0 ? lesson.opening : undefined
  const [saved] = useState(() => (resume && !review ? resumeLine(id, puzzle, study) : undefined))
  const [line, setLine] = useState(() => saved?.line ?? startLine(puzzle))
  const { base, moves, lastWhite } = line
  const turn = moves.length
  const [inspected, inspect] = useState(saved?.inspected)
  const [testedEye, setTestedEye] = useState<number>()
  const opening = inspected === undefined ? study : undefined
  const s = opening ?? puzzle.steps[turn]
  const [lost, setLost] = useState<number[]>([])
  const start: Display = puzzle.lastWhite ? { phase: 'intro' } : ready
  const [display, show] = useState<Display>(turn ? ready : start)
  const { phase, result, at } = display
  const [message, tell] = useState('')
  const [helped, help] = useState(saved?.helped ?? false)
  const [spoken, say] = useState('')
  const [before, showBefore] = useState(false)
  const quiz = isQuiz(s)
  const won = phase === 'won'
  const [alreadySolved] = useState(progress.solved.includes(id))
  const destination = nextPuzzle(id, progress.solved)
  const nextLesson = course[destination].chapter !== entry.chapter
  const finishedLesson = !alreadySolved && nextLesson
  const end = progress.solved.length === course.length && (!alreadySolved || id === course.length - 1)
  const intro = phase === 'intro'
  const demo = phase === 'demo'
  const retry = phase === 'retry'
  const hinting = phase === 'hint'
  const playable = phase === 'ready' || hinting
  const replyPending = !firstLesson && phase === 'reply'
  const check = phase === 'check' ? s.check : undefined
  const testEye = check === 'eyes'
  const goal = s.goal
  const preCapture = intro || (before && goal.kind === 'ko')
  const pos = preCapture
    ? { cells: base.previous!, size: base.size }
    : before
      ? base
      : (result?.pos ?? base)
  const taken = base.previous
    ? [...base.previous].flatMap((v, i) => (v === 'B' && base.cells[i] === '.' ? [i] : []))
    : []

  const last = lastWhite ? index(base, lastWhite) : undefined
  const lastMove = preCapture ? undefined : !before && at !== undefined && !quiz ? at : last
  const target = preCapture ? last : (playable || retry) && s.guide ? answers(base, s)[0] : undefined
  const view = before ? 'before' : result?.ok ? 'result' : 'prompt'
  const { dots, focus } = annotations(
    pos,
    s,
    view,
    goal.kind === 'suicide' && before ? inspected : (at ?? inspected),
  )
  // Let the learner find the shape first. An opening hint or a missed
  // selection can reveal it. In review, only an explicit hint restores guides.
  const unmarked = playable && !hinting && (review || (!!opening && !message))
  const feedback = result && !result.ok ? result : undefined
  const marks = feedback?.marks ?? (unmarked ? [] : dots)
  const highlighted = preCapture ? taken : (feedback?.focus ?? (unmarked || retry ? [] : focus))
  // Show how a move changes area. Only reveal a quiz answer after selection.
  const showingArea = s.revealArea && (view === 'result' || (before && !quiz))
  const frozen = !playable && !testEye && !intro
  const exampleAction = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (saved) focusBoard()
  }, [saved])
  useEffect(() => {
    if (demo) exampleAction.current?.focus({ preventScroll: true })
  }, [demo])
  useEffect(() => {
    if (review) return
    const started = helped || inspected !== undefined || moves.length > 0
    saveTurn(!won && started ? { id, inspected, moves, helped } : undefined)
  }, [id, review, won, inspected, moves, helped])

  function reset() {
    focusBoard()
    showBefore(false)
    setLine(startLine(puzzle))
    inspect(undefined)
    setTestedEye(undefined)
    show(start)
    tell('')
    setLost([])
    say('Puzzle restarted.')
  }
  function finish(move: Attempt, point: number) {
    showBefore(false)
    show({ phase: 'won', result: move, at: point })
    sound(progress.sound, 'success')
    solve(helped)
  }
  function countArea(count: number) {
    if (count === area(pos).black) {
      focusBoard()
      finish(result!, at!)
      return
    }
    help(true)
    tell(
      count === 5
        ? 'The five stones count, and so do the five black squares behind them. Add both sets.'
        : 'The middle column touches both colors. Count only black stones and black squares.',
    )
  }
  function probe(i: number) {
    const trial = play(pos, i, 'W')
    if (dots.includes(i) && !trial.ok && trial.error === 'suicide') {
      setTestedEye(i)
      say('White cannot play at ' + coord(pos, i) + '.')
      finish(result!, at!)
      return
    }
    tell('Try one of the two red dots inside Black’s wall. Could White place a stone there and survive?')
  }
  function watchCapture() {
    focusBoard()
    setLost(taken)
    say(
      'White played ' +
        lastWhite +
        ' and took Black at ' +
        taken.map((i) => coord(base, i)).join(', ') +
        '.',
    )
    sound(progress.sound, 'capture')
    tell('')
    show(ready)
  }
  function choose(i: number) {
    if (intro) {
      if (i === target) watchCapture()
      else tell('The red ring is where White will play. Tap it to see which black stone comes off.')
      return
    }
    if (testEye) return probe(i)
    show(ready)
    const move = attempt(base, s, i)
    const point = coord(base, i)
    if (!move.ok) {
      if (!opening && base.cells[i] === '.') help(true)
      tell(move.note)
      say(point + '.')
      if (opening && move.focus) show({ phase: 'ready', result: move })
      if (!move.illegal && !quiz) {
        show({ phase: 'retry', result: move, at: i })
        sound(progress.sound)
      }
      return
    }
    tell('')
    const captured = move.captured.length
    say(
      (quiz ? 'Selected ' : 'Black at ') +
        point +
        '. ' +
        (captured ? 'Captured ' + captured + '. ' : ''),
    )
    sound(progress.sound, captured ? 'capture' : 'stone')
    if (opening) {
      // Inspection changes the question, never the position or the puzzle count.
      inspect(i)
    } else if (s.reply || s.check) {
      show({ phase: s.reply ? 'reply' : 'check', result: move, at: i })
    } else {
      finish(move, i)
    }
  }
  function tryAgain() {
    focusBoard()
    tell('')
    say('Back to the position before your move.')
    show(ready)
  }
  function toggleHint() {
    if (!opening) help(true)
    tell('')
    say('')
    show(hinting ? ready : { phase: 'hint' })
  }
  function demonstrate() {
    showBefore(false)
    if (demo) {
      focusBoard()
      show(ready)
      say('Your turn.')
      return
    }
    const point = answers(base, s)[0]
    if (!opening) help(true)
    tell('')
    show({ phase: 'demo', at: point, result: attempt(base, s, point) })
    say((quiz ? 'Selected ' : 'Black at ') + coord(base, point) + '.')
    sound(progress.sound)
  }
  function advanceWhite() {
    if (!firstLesson) focusBoard()
    const response = extendLine(line, s, at!)
    if (!response) throw Error('Invalid reply')
    setLine(response.line)
    setLost(response.captured)
    say(
      'White at ' +
        response.line.lastWhite +
        '. ' +
        (response.captured.length ? 'White captured ' + response.captured.length + '.' : ''),
    )
    sound(progress.sound, response.captured.length ? 'capture' : 'stone')
    showBefore(false)
    show(ready)
  }
  // Only the quick opening sequence replies automatically. Later exchanges
  // wait for the learner to inspect each threat before White answers.
  const autoReply = useEffectEvent(advanceWhite)
  useEffect(() => {
    if (firstLesson && phase === 'reply') {
      const timer = window.setTimeout(() => autoReply(), 720)
      return () => window.clearTimeout(timer)
    }
  }, [phase, firstLesson])

  function instructions() {
    const title = s.title
    if (before) {
      return {
        status: preCapture ? 'Before capture' : quiz ? 'Before selection' : 'Before your move',
        title: firstLesson ? 'One liberty left' : title,
        body:
          s.before ??
          'The red dot marks the last empty crossing beside the white stone. That one liberty keeps it on the board.',
      }
    }
    if (won) {
      let celebration = goal.kind === 'surround' ? 'You captured it!' : 'Nicely played!'
      if (!review && finishedLesson) celebration = 'Lesson complete!'
      if (!review && end) celebration = 'Course complete!'
      return {
        status: result?.captured.length ? result.captured.length + ' captured' : 'Puzzle solved',
        title: celebration,
        body: puzzle.success,
      }
    }
    if (intro) {
      return {
        status: 'White to play',
        title,
        body:
          message ||
          'The marked black stone has one liberty. Watch White fill it at the red ring. Remember where Black was.',
      }
    }
    if (demo) {
      return {
        status: quiz ? 'Example' : 'Example move',
        title,
        body: s.demo ?? puzzle.success,
      }
    }
    if (phase === 'reply') {
      return {
        status: firstLesson ? 'White replies…' : 'White to play',
        title,
        body: firstLesson ? 'Good move! Watch how White responds.' : s.demo!,
      }
    }
    if (testEye) {
      return {
        status: 'Test as White',
        title: 'Can White play?',
        body:
          message ||
          'Black now has two eyes. Tap either red dot to test what would happen if White tried to fill it.',
      }
    }
    if (check === 'area') {
      return {
        status: 'Count the area',
        title: 'Black’s score',
        body:
          message ||
          'Each black stone and each black square is worth one point of area. How many points does Black have?',
      }
    }
    return {
      status: retry
        ? 'Your attempt'
        : opening
          ? 'Look first'
          : quiz
            ? 'Find the point'
            : 'Black to play',
      title,
      body: hinting ? s.hint : message || (review && s.recall) || s.prompt,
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
          color={intro || testEye ? 'W' : 'B'}
          onPlay={choose}
          last={lastMove}
          coordinates={progress.coordinates}
          marks={marks}
          focus={highlighted}
          target={target}
          removed={before || intro ? [] : (result?.captured ?? lost)}
          quiz={quiz || testEye || intro}
          picked={view === 'result' ? (quiz ? at : testedEye) : undefined}
          frozen={frozen}
          owners={showingArea ? area(pos).owners : undefined}
        />
        <Status
          color={
            intro || testEye || (phase === 'reply' && !before) ? 'W' : !won && !quiz ? 'B' : undefined
          }
          tools={
            won || replyPending || (demo && !!s.before) ? (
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
          {won && !before ? <Check /> : quiz && !intro && !preCapture ? <CircleHelp size={20} /> : null}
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
          <p className={retry ? 'retry-text' : ''}>{body}</p>
          <span className="sr">
            {!before && spoken}{' '}
            {target !== undefined ? 'Suggested move ' + coord(base, target) + '.' : ''}
            {!!highlighted.length &&
              'Outlined stones at ' + highlighted.map((i) => coord(pos, i)).join(', ') + '. '}
            {!!marks.length && 'Red dots at ' + marks.map((i) => coord(pos, i)).join(', ') + '.'}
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
              <button className="secondary" onClick={() => select(id)}>
                <RotateCcw />
                Replay
              </button>
            )}
            <button className="primary" onClick={next}>
              {nextLabel}
              <ArrowRight />
            </button>
          </div>
        ) : intro || replyPending || demo ? (
          <div className="actions single">
            <button
              ref={exampleAction}
              className="primary"
              onClick={intro ? watchCapture : demo ? demonstrate : advanceWhite}
            >
              {intro ? 'Watch capture' : demo ? 'Try it' : 'Watch White'}
              <ArrowRight />
            </button>
          </div>
        ) : testEye ? (
          <div className="actions single">
            <button
              className="secondary"
              aria-pressed={message === eyeHint}
              onClick={() => {
                help(true)
                tell(message === eyeHint ? '' : eyeHint)
              }}
            >
              <Lightbulb /> {message === eyeHint ? 'Hide hint' : 'Hint'}
            </button>
          </div>
        ) : check === 'area' ? (
          <div className="actions count" role="group" aria-label="Black’s points">
            {[5, 10, 15].map((n) => (
              <button className="secondary" key={n} onClick={() => countArea(n)}>
                {n}
              </button>
            ))}
          </div>
        ) : (
          <div className="actions">
            <button
              className="secondary"
              aria-pressed={hinting}
              disabled={frozen && !retry}
              onClick={toggleHint}
            >
              <Lightbulb className="bulb" />
              {hinting ? 'Hide hint' : 'Hint'}
            </button>
            {retry ? (
              <button className="primary" onClick={tryAgain}>
                <RotateCcw /> Try again
              </button>
            ) : (
              <button className="primary" disabled={frozen} onClick={demonstrate}>
                <Play fill="currentColor" size={18} />
                Show me
              </button>
            )}
          </div>
        )}
      </Coach>
    </>
  )
}
