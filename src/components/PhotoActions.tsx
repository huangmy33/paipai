import { useRef } from 'react'
import './PhotoActions.css'

interface PhotoActionsProps {
  onPhotoSelected: (file: File) => void
  disabled?: boolean
}

export function PhotoActions({ onPhotoSelected, disabled }: PhotoActionsProps) {
  const cameraRef = useRef<HTMLInputElement>(null)
  const albumRef = useRef<HTMLInputElement>(null)

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onPhotoSelected(file)
    e.target.value = ''
  }

  return (
    <div className="photo-actions">
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="user"
        hidden
        onChange={handleFile}
      />
      <input
        ref={albumRef}
        type="file"
        accept="image/*"
        hidden
        onChange={handleFile}
      />

      <button
        type="button"
        className="photo-actions__btn photo-actions__btn--primary"
        disabled={disabled}
        onClick={() => cameraRef.current?.click()}
      >
        <span className="photo-actions__icon">📷</span>
        拍照
      </button>
      <button
        type="button"
        className="photo-actions__btn"
        disabled={disabled}
        onClick={() => albumRef.current?.click()}
      >
        <span className="photo-actions__icon">🖼️</span>
        相册
      </button>
    </div>
  )
}
