import { useRef, useState } from 'react'
import introVideos from 'virtual:intro-videos'
import { PlanetEditor } from './components/PlanetEditor'
import { IntroSplash } from './components/IntroSplash'
import { BackgroundMusic, type BackgroundMusicHandle } from './components/BackgroundMusic'
import './App.css'

function App() {
  const hasIntro = introVideos.length > 0
  const [introDone, setIntroDone] = useState(!hasIntro)
  const musicRef = useRef<BackgroundMusicHandle>(null)

  return (
    <div className="app">
      {!introDone && (
        <IntroSplash
          onComplete={() => setIntroDone(true)}
          onMusicStart={() => musicRef.current?.start()}
        />
      )}
      {introDone && <PlanetEditor />}
      <BackgroundMusic ref={musicRef} enabled={introDone} />
    </div>
  )
}

export default App
