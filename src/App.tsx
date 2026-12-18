import { useState, useEffect } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Leaf,
  Settings,
  Sprout,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Dialog } from './common.tsx'
import { Learn } from './Learn.tsx'
import { Practice, Setup, type Game } from './Practice.tsx'
import { course, lessons, nextPuzzle } from './course.ts'
import { sound, useProgress } from './state.ts'

type Panel = 'Lessons' | 'Practice' | 'Progress' | 'Settings'
export default function App() {
  const { progress, update, temporary } = useProgress()
  const [id, setId] = useState(progress.current)
  const [version, bump] = useState(0)
  const [game, start] = useState<Game>()
  const [review, setReview] = useState(false)
  const [panel, show] = useState<Panel>()
  const [expanded, expand] = useState(course[id].chapter)
  const [rules, setRules] = useState(false)
  const [abandon, confirm] = useState<'learn' | 'review'>()
  useEffect(() => {
    if (!version) return
    const active = document.querySelector<HTMLButtonElement>('.crossing[tabindex="0"]')
    active?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [version])
  const close = () => {
    show(undefined)
    setRules(false)
    confirm(undefined)
  }
  function select(n: number, reviewing = false) {
    setId(n)
    setReview(reviewing)
    bump(version + 1)
    start(undefined)
    close()
    if (!reviewing) update({ current: n })
  }
  function solve(helped: boolean) {
    const solved = progress.solved.includes(id) ? progress.solved : [...progress.solved, id]
    const queue = progress.review.filter((n) => n !== id)
    if (helped) queue.push(id)
    update({ solved, review: queue, current: review ? progress.current : nextPuzzle(id, solved) })
  }
  function map() {
    expand(course[id].chapter)
    show('Lessons')
  }
  function volume() {
    update({ sound: !progress.sound })
    sound(!progress.sound)
  }
  const audioLabel = progress.sound ? 'Mute sound' : 'Enable sound'
  const nav = (
    <nav aria-label="Main">
      <button
        aria-current={!game ? 'page' : undefined}
        onClick={() => (game ? confirm('learn') : map())}
      >
        <BookOpen />
        Learn
      </button>
      <button aria-current={game ? 'page' : undefined} onClick={() => show('Practice')}>
        <Swords />
        Practice
      </button>
      <button onClick={() => show('Progress')}>
        <Trophy />
        Progress
      </button>
    </nav>
  )
  const summary = course.map((p, i) => ({ ...p, id: i, done: progress.solved.includes(i) }))
  const completed = lessons.filter((_, n) =>
    summary.filter((p) => p.chapter === n).every((p) => p.done),
  ).length
  return (
    <div className={'app' + (progress.calm ? ' calm' : '')}>
      <header>
        <div className="header-inner">
          <div className="brand">
            <img src={import.meta.env.BASE_URL + 'sprout.svg'} alt="" />
            Go Grove
          </div>
          {nav}
          <div className="toolbar">
            <button className="icon" aria-label={audioLabel} title={audioLabel} onClick={volume}>
              {progress.sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button
              className="icon"
              aria-label="Settings"
              title="Settings"
              onClick={() => show('Settings')}
            >
              <Settings />
            </button>
          </div>
        </div>
      </header>
      <main>
        <div className="valley" aria-hidden />
        <div className="game">
          {game ? (
            <Practice
              key={'game' + version}
              game={game}
              progress={progress}
              setup={() => show('Practice')}
              rules={() => setRules(true)}
              record={(win) => update({ games: progress.games + 1, wins: progress.wins + Number(win) })}
            />
          ) : (
            <Learn
              key={version}
              id={id}
              progress={progress}
              select={(n) => select(n, review)}
              solve={solve}
              map={map}
              review={review}
              practice={() => show('Practice')}
              overview={() => show('Progress')}
            />
          )}
        </div>
      </main>
      {panel && (
        <Dialog title={panel} close={close} key={panel}>
          {panel === 'Lessons' && (
            <>
              <p className="intro">Choose a puzzle. Each leaf marks one you’ve solved.</p>
              <div className="lesson-list">
                {lessons.map((lesson, n) => {
                  const items = summary.filter((p) => p.chapter === n)
                  const count = items.filter((p) => p.done).length
                  const open = expanded === n
                  return (
                    <div className={'lesson-group' + (open ? ' open' : '')} key={n}>
                      <button
                        className="lesson-row"
                        aria-expanded={open}
                        onClick={() => expand(open ? -1 : n)}
                      >
                        <span className={'lesson-num' + (count === items.length ? ' earned' : '')}>
                          {count === items.length ? <Check size={19} /> : n + 1}
                        </span>
                        <span>{lesson.name}</span>
                        <small>
                          {count}/{items.length}
                        </small>
                        <ChevronDown size={18} />
                      </button>
                      {open && (
                        <div className="puzzle-list">
                          {items.map((item) => (
                            <button
                              key={item.id}
                              aria-current={id === item.id ? 'step' : undefined}
                              onClick={() => select(item.id)}
                            >
                              {item.done ? (
                                <Leaf size={17} fill="currentColor" aria-label="Solved" />
                              ) : (
                                <span>{item.number + 1}</span>
                              )}
                              {item.steps[0].title}
                              <ChevronRight size={16} />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </>
          )}
          {panel === 'Practice' && (
            <Setup
              current={game}
              rules={() => setRules(true)}
              start={(g) => {
                bump(version + 1)
                start(g)
                close()
              }}
            />
          )}
          {panel === 'Progress' && (
            <>
              <div className="score-card">
                <Sprout />
                <strong>
                  {progress.solved.length} / {course.length}
                </strong>
                <span>puzzles solved</span>
                <div className="score-track">
                  <i style={{ width: (progress.solved.length / course.length) * 100 + '%' }} />
                </div>
              </div>
              <div className="statistics">
                <span>
                  Lessons completed{' '}
                  <b>
                    {completed} of {lessons.length}
                  </b>
                </span>
                <span>
                  Practice games finished <b>{progress.games}</b>
                </span>
                <span>
                  Wins against Mochi <b>{progress.wins}</b>
                </span>
              </div>
              {!!progress.review.length && (
                <div className="review">
                  <h3>Review with Mochi</h3>
                  <p>
                    Try puzzles you solved with a hint, a demonstration or a retry. Solve them unaided to
                    clear them from review.
                  </p>
                  <button
                    className="secondary"
                    onClick={() => (game ? confirm('review') : select(progress.review[0], true))}
                  >
                    Review {progress.review.length} {progress.review.length === 1 ? 'puzzle' : 'puzzles'}
                    <ArrowRight />
                  </button>
                </div>
              )}
              <p className="muted">
                {temporary
                  ? 'Storage is unavailable. Progress lasts for this visit.'
                  : 'Progress is saved on this browser.'}
              </p>
              <button
                className="primary wide"
                onClick={() =>
                  game || (!review && progress.current === id && completed !== lessons.length)
                    ? close()
                    : select(completed === lessons.length ? 0 : progress.current)
                }
              >
                {game
                  ? 'Resume game'
                  : completed === lessons.length
                    ? 'Replay lessons'
                    : 'Continue learning'}
                <ArrowRight />
              </button>
            </>
          )}
          {panel === 'Settings' && (
            <>
              <div className="preferences">
                <button role="switch" aria-checked={progress.sound} onClick={volume}>
                  Sound effects
                  <i />
                </button>
                <button
                  role="switch"
                  aria-checked={progress.coordinates}
                  onClick={() => update({ coordinates: !progress.coordinates })}
                >
                  Board coordinates
                  <i />
                </button>
                <button
                  role="switch"
                  aria-checked={progress.calm}
                  onClick={() => update({ calm: !progress.calm })}
                >
                  Reduce motion
                  <i />
                </button>
                <button onClick={() => setRules(true)}>
                  <CircleHelp size={20} />
                  How to play
                  <ChevronRight size={18} />
                </button>
              </div>
              <p className="muted">
                Use the arrow keys to move around the board and Enter or Space to play.
              </p>
            </>
          )}
        </Dialog>
      )}
      {abandon && (
        <Dialog title="Leave practice?" close={() => confirm(undefined)}>
          <p>Your current board will close. Your lesson progress is saved.</p>
          <div className="actions">
            <button className="secondary" onClick={() => confirm(undefined)}>
              Stay
            </button>
            <button
              className="primary"
              onClick={() =>
                abandon === 'review' ? select(progress.review[0], true) : select(progress.current)
              }
            >
              {abandon === 'review' ? 'Start review' : 'Go to lessons'}
            </button>
          </div>
        </Dialog>
      )}
      {rules && (
        <Dialog title="How to play Go" close={() => setRules(false)}>
          <div className="rules">
            <h3>Place a stone</h3>
            <p>
              Black goes first. Take turns playing on empty crossings. Stones stay where you play them
              until captured.
            </p>
            <h3>Look for liberties</h3>
            <p>
              Liberties are empty crossings one step up, down, left or right. Stones of one color
              touching along lines form a group and share liberties. A group with one left is in atari.
            </p>
            <h3>Capture</h3>
            <p>
              Fill the last liberty and the whole group comes off. You can’t leave your own stones
              without liberties. Capturing first can open space for your stone.
            </p>
            <h3>Ko</h3>
            <p>
              You can’t immediately repeat the previous board. Play elsewhere first. In practice games,
              you also can’t play a stone that repeats any earlier board. Passing is always allowed.
            </p>
            <h3>First capture</h3>
            <p>The first player to take any stones wins. Two passes in a row mean a draw.</p>
            <h3>Area game</h3>
            <p>
              Play out any captures before passing. Two passes in a row end the game. Each stone on the
              board and each empty crossing surrounded only by your color scores one. Empty regions
              touching both colors are neutral. White gets a ½-point bonus for playing second.
            </p>
          </div>
          <button className="primary wide" onClick={() => setRules(false)}>
            Got it
          </button>
        </Dialog>
      )}
    </div>
  )
}
