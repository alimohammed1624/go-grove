import { useState } from 'react'
import { course } from './course.ts'

export type Progress = {
  current: number
  solved: number[]
  review: number[]
  games: number
  wins: number
  sound: boolean
  coordinates: boolean
  calm: boolean
}
const defaults: Progress = {
  current: 0,
  solved: [],
  review: [],
  games: 0,
  wins: 0,
  sound: true,
  coordinates: true,
  calm: false,
}
const key = 'go-grove-v1'
function load() {
  try {
    const data: Progress = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (data && course[data.current] && Array.isArray(data.solved) && Array.isArray(data.review)) {
      const valid = (n: number) => Number.isInteger(n) && !!course[n]
      return {
        ...defaults,
        ...data,
        solved: data.solved.filter(valid),
        review: data.review.filter(valid),
      }
    }
  } catch {
    /* Private browsing can disable storage. */
  }
  return defaults
}
export function useProgress() {
  const [progress, set] = useState<Progress>(load)
  const [temporary, setTemporary] = useState(false)
  function update(patch: Partial<Progress>) {
    const next = { ...progress, ...patch }
    set(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      setTemporary(true)
    }
  }
  return { progress, update, temporary }
}

let audio: AudioContext | undefined
export function sound(enabled: boolean, kind: 'stone' | 'success' | 'capture' = 'stone') {
  if (!enabled || !window.AudioContext) return
  try {
    audio ??= new AudioContext()
    const ctx = audio
    if (ctx.state === 'suspended') void ctx.resume()
    const tone = (freq: number, time: number, length: number, volume: number, wave: OscillatorType) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = wave
      osc.frequency.value = freq
      const start = ctx.currentTime + time
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.004)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + length + 0.01)
    }
    if (kind === 'success') {
      ;[523, 659, 784].forEach((f, i) => tone(f, 0.13 + i * 0.084, 0.5, 0.08, 'sine'))
    } else {
      tone(370, 0, 0.08, 0.26, 'triangle')
      tone(860, 0, 0.048, 0.1, 'sine')
      tone(1680, 0, 0.055, 0.06, 'triangle')
      if (kind === 'capture') tone(540, 0.09, 0.13, 0.12, 'triangle')
    }
  } catch {
    /* A blocked audio context must never interrupt play. */
  }
}
