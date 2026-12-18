import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Bot,
  CircleHelp,
  Flag,
  Lightbulb,
  Play,
  RotateCcw,
  Settings2,
  Undo2,
  Users,
} from 'lucide-react'
import { Board } from './Board.tsx'
import { Coach, Heading, Status } from './common.tsx'
import {
  advance,
  area,
  coord,
  firstTurn,
  komi,
  nameOf,
  other,
  result,
  suggest,
  type Mode,
  type Turn,
} from './go.ts'
import { sound, type Progress } from './state.ts'

export type Game = { size: number; mode: Mode; bot: boolean }
export function Setup({
  current,
  start,
  rules,
}: {
  current?: Game
  start: (game: Game) => void
  rules: () => void
}) {
  const [game, set] = useState<Game>(current ?? { size: 7, mode: 'capture', bot: true })
  return (
    <>
      <p className="intro">Try what you’ve learned against Mochi or a friend on this device.</p>
      <div className="option-line" aria-label="Game type" role="group">
        <button aria-pressed={game.mode === 'capture'} onClick={() => set({ ...game, mode: 'capture' })}>
          First capture
        </button>
        <button aria-pressed={game.mode === 'area'} onClick={() => set({ ...game, mode: 'area' })}>
          Area game
        </button>
      </div>
      <p className="explain">
        {game.mode === 'capture'
          ? 'Win by taking the first stone or group. Two passes make a draw.'
          : 'Play out captures before passing. Two passes count stones and enclosed points. White gets ½ point for going second.'}
      </p>
      <h3>Opponent</h3>
      <div className="option-line">
        <button aria-pressed={game.bot} onClick={() => set({ ...game, bot: true })}>
          <Bot />
          Mochi
        </button>
        <button aria-pressed={!game.bot} onClick={() => set({ ...game, bot: false })}>
          <Users />
          Friend
        </button>
      </div>
      <h3>Board size</h3>
      <div className="option-line">
        {[5, 7, 9].map((k) => (
          <button aria-pressed={game.size === k} onClick={() => set({ ...game, size: k })} key={k}>
            {k} × {k}
          </button>
        ))}
      </div>
      <div className="actions">
        <button className="secondary" onClick={rules}>
          <CircleHelp />
          Rules
        </button>
        <button className="primary" onClick={() => start(game)}>
          {current ? 'Start over' : 'Start game'}
          <ArrowRight />
        </button>
      </div>
    </>
  )
}

interface Props {
  game: Game
  progress: Progress
  record: (won: boolean) => void
  setup: () => void
  rules: () => void
}
export function Practice({ game, progress, record, setup, rules }: Props) {
  const [history, setHistory] = useState<Turn[]>(() => [firstTurn(game.size)])
  const [message, tell] = useState('')
  const [hint, guide] = useState<number>()
  const turn = history.at(-1)!
  const { color, pos, last } = turn
  const outcome = result(turn, game.mode)
  const thinking = game.bot && color === 'W' && !outcome
  const first = game.mode === 'capture'
  const score = area(pos)
  const count = history.length - 1
  const info = turn.passes
    ? nameOf(other(color)) + ' passed.'
    : last !== undefined
      ? nameOf(other(color)) + ' played ' + coord(pos, last) + '.'
      : ''
  const captured = turn.captured.length
  const latest =
    info + (captured ? ' ' + captured + (captured === 1 ? ' stone' : ' stones') + ' captured.' : '')
  function move(i: number | null) {
    const next = advance(turn, i)
    if (typeof next === 'string') {
      tell(next)
      return
    }
    const resultText = result(next, game.mode)
    if (i !== null) sound(progress.sound, next.captured.length ? 'capture' : 'stone')
    if (resultText) {
      record(game.bot && resultText === 'Black wins!')
      sound(progress.sound, 'success')
    }
    setHistory([...history, next])
    tell('')
    guide(undefined)
  }
  function undo() {
    const moves = game.bot && color === 'B' ? 2 : 1
    setHistory(history.slice(0, Math.max(1, history.length - moves)))
    guide(undefined)
    tell('')
  }
  useEffect(() => {
    if (!thinking) return
    const t = window.setTimeout(() => move(suggest(turn, game.mode)), 640)
    return () => window.clearTimeout(t)
  })
  const summary = first
    ? outcome === 'Draw!'
      ? 'Both players passed before a capture.'
      : latest + ' The first capture wins.'
    : 'Black ' +
      score.black +
      ' · White ' +
      (score.white + komi) +
      '. Squares mark territory. All remaining stones count. White gets ½ extra.'
  const prompt = first
    ? 'Capture a stone or group first to win.'
    : count
      ? 'Finish captures before passing. Two passes end the game.'
      : 'Control more area to win. Finish captures before passing. Two passes end the game.'
  return (
    <>
      <div className="playfield">
        <Board
          pos={pos}
          last={last}
          color={color}
          target={hint}
          removed={turn.captured}
          frozen={!!(thinking || outcome)}
          coordinates={progress.coordinates}
          onPlay={move}
          owners={outcome && !first ? score.owners : undefined}
        />
        <Status
          color={outcome ? undefined : color}
          tools={
            !outcome && (
              <button
                className="status-tool"
                onClick={undo}
                disabled={!count}
                title="Undo"
                aria-label="Undo move"
              >
                <Undo2 size={18} />
                Undo
              </button>
            )
          }
        >
          {outcome || (thinking ? 'Mochi is thinking…' : nameOf(color) + ' to play')}
        </Status>
      </div>
      <Coach>
        <div className="course-line">
          <button className="chapter" onClick={setup}>
            <Settings2 size={18} />
            New game
          </button>
          <button className="text-button" onClick={rules}>
            <CircleHelp size={18} />
            Rules
          </button>
        </div>
        <div className="ruler" />
        <div className="copy" aria-live="polite">
          <Heading text={outcome || (first ? 'First capture' : 'Area game')} />
          <p>{outcome ? summary : message || [latest, prompt].join(' ')}</p>
        </div>
        <div className="detail-row">
          <span>{game.bot ? 'You vs. Mochi' : 'Two players'}</span>
          <span>
            {count} {count === 1 ? 'move' : 'moves'}
          </span>
        </div>
        {outcome ? (
          <div className="actions">
            <button className="secondary" onClick={setup}>
              <Settings2 />
              Setup
            </button>
            <button
              className="primary"
              onClick={() => {
                setHistory([firstTurn(game.size)])
                tell('')
                guide(undefined)
              }}
            >
              <RotateCcw />
              Play again
            </button>
          </div>
        ) : (
          <div className="actions">
            <button
              className="secondary"
              disabled={!!thinking}
              onClick={() => {
                const at = suggest(turn, game.mode)
                guide(at ?? undefined)
                tell(
                  at === null
                    ? 'Mochi would pass here.'
                    : 'Mochi suggests ' +
                        coord(pos, at) +
                        '. Count the liberties around the new stone before you play.',
                )
              }}
            >
              <Lightbulb className="bulb" />
              Hint
            </button>
            <button className="primary" disabled={!!thinking} onClick={() => move(null)}>
              {turn.passes ? (
                <>
                  <Flag />
                  {first ? 'Draw' : 'End game'}
                </>
              ) : (
                <>
                  <Play size={17} />
                  Pass
                </>
              )}
            </button>
          </div>
        )}
      </Coach>
    </>
  )
}
