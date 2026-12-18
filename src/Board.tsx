import { useState, type CSSProperties, type KeyboardEvent } from 'react'
import { coord, type Color, type Position } from './go.ts'

export function Stone({ color, marked = false }: { color: Color; marked?: boolean }) {
  return <i aria-hidden className={'stone ' + color + (marked ? ' marked' : '')} />
}

// Restore the roving keyboard cursor when a lesson hands control back.
export function focusBoard() {
  document.querySelector<HTMLButtonElement>('.crossing[tabindex="0"]')?.focus({ preventScroll: true })
}

export interface BoardProps {
  pos: Position
  onPlay: (at: number) => void
  color: Color
  coordinates: boolean
  last?: number
  miss?: number
  target?: number
  marks?: number[]
  focus?: number[]
  removed?: number[]
  owners?: string[]
  frozen?: boolean
  quiz?: boolean
  picked?: number
}

export function Board({
  pos,
  onPlay,
  color,
  coordinates,
  last,
  target,
  marks,
  focus,
  removed,
  owners,
  frozen,
  quiz,
  picked,
  miss,
}: BoardProps) {
  const { size, cells } = pos
  const [cursor, setCursor] = useState(Math.floor(cells.length / 2))
  const units = Array.from({ length: size }, (_, i) => i)
  const end = size - 1
  const dotIndices = size === 9 ? [2, 6] : [1, size - 2]
  const mid = (cells.length - 1) / 2

  function navigate(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    let next = i
    if (e.key === 'ArrowUp' && i >= size) next -= size
    if (e.key === 'ArrowDown' && i < cells.length - size) next += size
    if (e.key === 'ArrowLeft' && i % size > 0) next--
    if (e.key === 'ArrowRight' && i % size < size - 1) next++
    if (e.key === 'Home') next -= i % size
    if (e.key === 'End') next += size - 1 - (i % size)
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const board = e.currentTarget.closest('[role="grid"]')
    board?.querySelector<HTMLButtonElement>('[data-index="' + next + '"]')?.focus()
  }

  return (
    <div
      className={coordinates ? 'board coordinates' : 'board'}
      style={{ '--size': size } as CSSProperties}
    >
      <div className="lines" aria-hidden>
        <svg viewBox={`0 0 ${end} ${end}`}>
          <path
            vectorEffect="non-scaling-stroke"
            d={units.map((i) => `M0 ${i}H${end}M${i} 0V${end}`).join('')}
          />
        </svg>
        {coordinates &&
          units.map((i) => (
            <div key={i}>
              <span className="rank" style={{ top: (i / end) * 100 + '%' }}>
                {size - i}
              </span>
              <span className="file" style={{ left: (i / end) * 100 + '%' }}>
                {coord(pos, i)[0]}
              </span>
            </div>
          ))}
      </div>
      <div
        className={'intersections' + (frozen ? ' frozen' : '') + (quiz ? ' quiz' : '')}
        role="grid"
        aria-label={size + ' by ' + size + ' Go board'}
        aria-describedby="board-guide"
      >
        {units.map((y) => (
          <div className="board-row" key={y} role="row">
            {units.map((x) => {
              const i = y * size + x
              const point = coord(pos, i)
              const value = cells[i]
              const star = size > 5 && (i === mid || (dotIndices.includes(x) && dotIndices.includes(y)))
              const isLiberty = marks?.includes(i)
              const highlighted = focus?.includes(i)
              const label = [
                point,
                value === 'B' ? 'black stone' : value === 'W' ? 'white stone' : 'empty',
                target === i ? 'suggested move' : '',
                picked === i ? 'selected' : '',
                highlighted ? 'highlighted' : '',
                i === last ? 'last move' : '',
                isLiberty ? 'liberty, red dot' : '',
                value === '.' && owners
                  ? owners[i] === 'B'
                    ? 'Black territory'
                    : owners[i] === 'W'
                      ? 'White territory'
                      : 'neutral'
                  : '',
              ]
                .filter(Boolean)
                .join(', ')
              return (
                <div role="gridcell" key={x}>
                  <button
                    aria-label={label}
                    tabIndex={cursor === i ? 0 : -1}
                    data-index={i}
                    data-point={point}
                    className={
                      'crossing' +
                      (i === last ? ' latest' : '') +
                      (i === miss ? ' missed' : '') +
                      (highlighted ? ' highlighted' : '')
                    }
                    aria-disabled={frozen || undefined}
                    onKeyDown={(e) => navigate(e, i)}
                    onFocus={() => setCursor(i)}
                    onClick={() => {
                      if (!frozen) onPlay(i)
                    }}
                  >
                    {star && <i aria-hidden className="hoshi" />}
                    {i === picked && <i className="picked" />}
                    {value !== '.' ? (
                      <Stone color={value as Color} marked={last === i} />
                    ) : (
                      <>
                        {i === target && <i className="target" />}
                        {i === miss && !quiz && (
                          <i className="trace">
                            <Stone color={color} />
                          </i>
                        )}
                        {isLiberty && <i className="liberty" />}
                        {owners && owners[i] !== '.' && <i className={'territory ' + owners[i]} />}
                        {removed?.includes(i) && (
                          <i className="captured">
                            <Stone color={last !== undefined && cells[last] === 'W' ? 'B' : 'W'} />
                          </i>
                        )}
                        {!(i === target || frozen || quiz) && (
                          <i className="preview">
                            <Stone color={color} />
                          </i>
                        )}
                      </>
                    )}
                  </button>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <span id="board-guide" className="sr">
        Move with arrow keys. Press Enter or Space to choose a crossing.
      </span>
    </div>
  )
}
