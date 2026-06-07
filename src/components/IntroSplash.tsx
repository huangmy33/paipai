import { useCallback, useEffect, useRef, useState } from 'react'
import introVideos from 'virtual:intro-videos'
import './IntroSplash.css'

interface IntroSplashProps {
  onComplete: () => void
  onMusicStart?: () => void
}

export function IntroSplash({ onComplete, onMusicStart }: IntroSplashProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [fading, setFading] = useState(false)
  const src = introVideos[0]

  const finish = useCallback(() => {
    if (fading) return
    onMusicStart?.()
    setFading(true)
    window.setTimeout(onComplete, 320)
  }, [fading, onComplete, onMusicStart])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return

    const tryPlay = async () => {
      try {
        await video.play()
      } catch {
        video.muted = true
        try {
          await video.play()
        } catch {
          finish()
        }
      }
    }

    void tryPlay()
  }, [src, finish])

  if (!src) {
    return null
  }

  return (
    <div className={`intro-splash ${fading ? 'intro-splash--out' : ''}`} role="dialog" aria-label="开场视频">
      <video
        ref={videoRef}
        className="intro-splash__video"
        src={src}
        playsInline
        preload="auto"
        onEnded={finish}
        onError={finish}
      />

      <button type="button" className="intro-splash__skip" onClick={finish}>
        跳过
      </button>
    </div>
  )
}
