/// <reference types="vite/client" />

declare module 'virtual:intro-videos' {
  const videos: string[]
  export default videos
}

declare module 'virtual:background-music' {
  const tracks: string[]
  export default tracks
}

interface ImportMetaEnv {
  readonly VITE_SILICONFLOW_API_KEY: string
  readonly VITE_SILICONFLOW_API_BASE?: string
  readonly VITE_SILICONFLOW_VISION_MODEL?: string
  readonly VITE_SILICONFLOW_TEXT_MODEL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
