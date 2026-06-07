import { defineConfig, type Plugin, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import { cpSync, createReadStream, existsSync, readdirSync } from 'fs'
import { resolve } from 'path'

const ROOT = __dirname
const VIDEO_DIR = resolve(ROOT, 'video')
const MUSIC_DIR = resolve(ROOT, 'music')

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.m4v'])
const MUSIC_EXTENSIONS = new Set(['.mp3', '.ogg', '.wav', '.m4a', '.aac', '.flac'])

function listMediaFiles(dir: string, extensions: Set<string>, urlPrefix: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => extensions.has(name.slice(name.lastIndexOf('.')).toLowerCase()))
    .sort((a, b) => a.localeCompare(b, 'zh-CN'))
    .map((name) => `${urlPrefix}/${encodeURIComponent(name)}`)
}

function listIntroVideos(): string[] {
  return listMediaFiles(VIDEO_DIR, VIDEO_EXTENSIONS, '/video')
}

function listBackgroundMusic(): string[] {
  return listMediaFiles(MUSIC_DIR, MUSIC_EXTENSIONS, '/music')
}

function attachMediaMiddleware(
  server: ViteDevServer,
  urlPrefix: string,
  dir: string,
  mimeTypes: Record<string, string>,
) {
  server.middlewares.use((req, res, next) => {
    const urlPath = decodeURIComponent((req.url ?? '').split('?')[0])
    if (!urlPath.startsWith(`${urlPrefix}/`)) {
      next()
      return
    }

    if (!existsSync(dir)) {
      next()
      return
    }

    const filePath = resolve(dir, urlPath.replace(new RegExp(`^${urlPrefix}/`), ''))
    if (!filePath.startsWith(dir) || !existsSync(filePath)) {
      next()
      return
    }

    const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase()
    res.setHeader('Content-Type', mimeTypes[ext] ?? 'application/octet-stream')
    createReadStream(filePath).pipe(res)
  })
}

function mediaAssetsPlugin(): Plugin {
  const modules = {
    'virtual:intro-videos': listIntroVideos,
    'virtual:background-music': listBackgroundMusic,
  } as const

  return {
    name: 'media-assets',
    resolveId(id) {
      if (id in modules) return `\0${id}`
    },
    load(id) {
      for (const [virtualId, listFn] of Object.entries(modules)) {
        if (id === `\0${virtualId}`) {
          return `export default ${JSON.stringify(listFn())}`
        }
      }
    },
    configureServer(server) {
      attachMediaMiddleware(server, '/video', VIDEO_DIR, {
        '.mp4': 'video/mp4',
        '.webm': 'video/webm',
        '.mov': 'video/quicktime',
        '.m4v': 'video/mp4',
      })

      attachMediaMiddleware(server, '/music', MUSIC_DIR, {
        '.mp3': 'audio/mpeg',
        '.ogg': 'audio/ogg',
        '.wav': 'audio/wav',
        '.m4a': 'audio/mp4',
        '.aac': 'audio/aac',
        '.flac': 'audio/flac',
      })
    },
    closeBundle() {
      if (existsSync(VIDEO_DIR)) {
        cpSync(VIDEO_DIR, resolve(ROOT, 'dist/video'), { recursive: true })
      }
      if (existsSync(MUSIC_DIR)) {
        cpSync(MUSIC_DIR, resolve(ROOT, 'dist/music'), { recursive: true })
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), mediaAssetsPlugin()],
  server: {
    port: 3000,
    open: true,
    strictPort: false,
  },
  preview: {
    port: 3000,
    open: true,
    strictPort: false,
  },
})
