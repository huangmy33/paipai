import './CloudIntroNarrative.css'

export function CloudIntroNarrative() {
  return (
    <div className="cloud-intro" role="status" aria-live="polite">
      <p className="cloud-intro__line cloud-intro__line--1">
        好像今天的心情蒙上了一层阴霾…
      </p>
      <p className="cloud-intro__line cloud-intro__line--2">
        低落化作乌云 ☁️，环绕星球淅淅沥沥下雨
      </p>
      <p className="cloud-intro__line cloud-intro__line--3">
        滑动驱散乌云，然后双击星球写下今日日记
      </p>
    </div>
  )
}
