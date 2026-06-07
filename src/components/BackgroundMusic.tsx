import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react'
import backgroundMusic from 'virtual:background-music'
import './BackgroundMusic.css'

function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export interface BackgroundMusicHandle {
  start: () => void
}

interface BackgroundMusicProps {
  enabled: boolean
}

export const BackgroundMusic = forwardRef<BackgroundMusicHandle, BackgroundMusicProps>(
  function BackgroundMusic({ enabled }, ref) {
    const audioRef = useRef<HTMLAudioElement>(null)
    const queueRef = useRef<string[]>([])
    const indexRef = useRef(0)
    const startedRef = useRef(false)
    const tracks = backgroundMusic

    const playCurrent = useCallback(() => {
      const audio = audioRef.current
      const queue = queueRef.current
      if (!audio || queue.length === 0) return

      audio.src = queue[indexRef.current]
      void audio.play().catch(() => {
        const unlock = () => {
          void audio.play().catch(() => {})
          document.removeEventListener('pointerdown', unlock)
        }
        document.addEventListener('pointerdown', unlock, { once: true })
      })
    }, [])

    const playNext = useCallback(() => {
      if (tracks.length === 0) return

      indexRef.current += 1
      if (indexRef.current >= queueRef.current.length) {
        queueRef.current = shuffle(tracks)
        indexRef.current = 0
      }
      playCurrent()
    }, [tracks, playCurrent])

    const start = useCallback(() => {
      if (startedRef.current || tracks.length === 0) return
      startedRef.current = true
      queueRef.current = shuffle(tracks)
      indexRef.current = 0
      playCurrent()
    }, [tracks, playCurrent])

    useImperativeHandle(ref, () => ({ start }), [start])

    useEffect(() => {
      const audio = audioRef.current
      if (!audio) return

      const onEnded = () => playNext()
      audio.addEventListener('ended', onEnded)
      return () => audio.removeEventListener('ended', onEnded)
    }, [playNext])

    useEffect(() => {
      if (!enabled) return
      start()
    }, [enabled, start])

    useEffect(() => {
      if (enabled) return
      const audio = audioRef.current
      if (!audio) return
      audio.pause()
      startedRef.current = false
    }, [enabled])

    if (tracks.length === 0) return null

    return <audio ref={audioRef} className="background-music" preload="auto" />
  },
)
