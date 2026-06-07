import type { DayRecord } from '../types'
import type { PlanetTravelWeeklyReport } from '../types/weeklyReport'
import framework from '../data/weeklyReportFramework.json'
import { formatDateKey, formatHistoryDate, formatHistoryTime, getWeekDays, getWeekRangeLabel, WEEK_LABELS } from './date'

interface WeekRecordSnapshot {
  date: string
  weekday: string
  time: string
  mood: string
  moodIndex: number
  tags: string[]
  moodNote: string
  aiSummary: string
  cloudClearPercent: number
  starlightLevel: number
}

function weekdayLabel(dateKey: string): string {
  const date = new Date(dateKey + 'T12:00:00')
  const day = date.getDay()
  const index = day === 0 ? 6 : day - 1
  return `周${WEEK_LABELS[index]}`
}

export function buildWeekRecordSnapshots(records: DayRecord[]): WeekRecordSnapshot[] {
  return records
    .filter((r) => r.planetUrl && r.outlook)
    .map((record) => ({
      date: record.date,
      weekday: weekdayLabel(record.date),
      time: formatHistoryTime(record.createdAt),
      mood: record.outlook!.mood,
      moodIndex: record.outlook!.moodIndex,
      tags: record.outlook!.tags,
      moodNote: record.moodNote.trim(),
      aiSummary: record.aiFeedback?.summary?.trim() ?? '',
      cloudClearPercent: record.cloudClearPercent,
      starlightLevel: record.starlightLevel ?? 0,
    }))
}

function buildPrompt(weekRange: string, snapshots: WeekRecordSnapshot[]): string {
  const rules = (framework.writing_rules as string[]).join('\n- ')
  const template = JSON.stringify(framework.template, null, 2)
  const example = JSON.stringify(framework.example_instance, null, 2)

  const moodTrend =
    snapshots.length > 0
      ? `平均心情指数 ${Math.round(snapshots.reduce((s, r) => s + r.moodIndex, 0) / snapshots.length)}，范围 ${Math.min(...snapshots.map((r) => r.moodIndex))}–${Math.max(...snapshots.map((r) => r.moodIndex))}`
      : '本周暂无有效心情记录'

  return `你是「星旅人」，为用户撰写《星球旅行周报》。请严格遵循写作规则与 JSON 模板结构。

## 写作规则
- ${rules}

## 输出要求
1. 只返回一个 JSON 对象，不要 markdown 代码块或任何解释文字。
2. JSON 结构必须与下方 template 一致（字段齐全），内容用中文。
3. meta.week_range 必须是 "${weekRange}"。
4. meta.narrator 为 "星旅人"，meta.language_style 为 "清澈童话/小王子式"。
5. itinerary.planet_count 必须等于 planets 数组长度。
6. 根据本周记录提炼 1–4 颗「情绪星球」，相近情绪可合并；每颗星对应 voiceover_paragraph 80–150 字。
7. 若记录较少，也要写出温柔、具体的周报，可基于整体情绪趋势推断。

## JSON 模板结构
${template}

## 风格参考示例（仅学语气，勿照抄内容）
${example}

## 本周数据概览
${moodTrend}
记录条数：${snapshots.length}

## 本周逐条记录
${JSON.stringify(snapshots, null, 2)}`
}

function pickString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function pickDialogue(value: unknown): { speaker: string; line: string }[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({
      speaker: pickString((item as { speaker?: string }).speaker, '我'),
      line: pickString((item as { line?: string }).line, ''),
    }))
    .filter((item) => item.line)
}

function pickStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && !!item.trim())
}

function parseWeeklyReport(text: string, weekRange: string): PlanetTravelWeeklyReport {
  const trimmed = text.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  const raw = fenced ? fenced[1].trim() : trimmed
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error('无法解析周报 JSON')

  const parsed = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>
  const opening = (parsed.opening ?? {}) as Record<string, unknown>
  const itinerary = (parsed.itinerary ?? {}) as Record<string, unknown>
  const closing = (parsed.closing ?? {}) as Record<string, unknown>
  const meta = (parsed.meta ?? {}) as Record<string, unknown>

  const planetsRaw = Array.isArray(itinerary.planets) ? itinerary.planets : []
  const planets = planetsRaw.map((item, index) => {
    const planet = item as Record<string, unknown>
    const encounter = (planet.encounter ?? {}) as Record<string, unknown>
    const healing = (planet.healing_action ?? {}) as Record<string, unknown>
    return {
      planet_id: pickString(planet.planet_id, `P${index + 1}`),
      planet_name: pickString(planet.planet_name, `第${index + 1}站`),
      emotion_core: pickString(planet.emotion_core, 'calm'),
      weather_metaphor: pickString(planet.weather_metaphor, '像一层薄雾，轻轻盖在心上。'),
      signature_object: pickString(planet.signature_object, '一盏小灯'),
      arrival_line: pickString(planet.arrival_line, '我来到这里，风很轻。'),
      encounter: {
        who_or_what: pickString(encounter.who_or_what, '我遇见了一阵风'),
        mini_dialogue: pickDialogue(encounter.mini_dialogue),
      },
      healing_action: {
        action: pickString(healing.action, '我把小灯放在你手边。'),
        meaning: pickString(healing.meaning, '光不催促你，只是陪着。'),
      },
      takeaway_line: pickString(planet.takeaway_line, '你已经在路上了。'),
      suggested_visuals: pickStringArray(planet.suggested_visuals),
      voiceover_paragraph: pickString(
        planet.voiceover_paragraph,
        '这一站很安静。我没有急着把你拉出来，只是陪你坐了一会儿。',
      ),
    }
  })

  return {
    meta: {
      report_type: 'planet_travel_weekly',
      week_range: pickString(meta.week_range, weekRange),
      user_nickname: pickString(meta.user_nickname, '你'),
      narrator: pickString(meta.narrator, '星旅人'),
      language_style: pickString(meta.language_style, '清澈童话/小王子式'),
      version: pickString(meta.version, '1.0'),
    },
    opening: {
      title: pickString(opening.title, '《本周的心里星图》'),
      one_line_hook: pickString(opening.one_line_hook, '我把耳朵贴近你的宇宙，听见星星在轻轻呼吸。'),
      setting_line: pickString(opening.setting_line, '于是我把披风系紧，从你的眼神里出发。'),
    },
    itinerary: {
      planet_count: planets.length,
      planets,
    },
    closing: {
      map_summary: pickString(
        closing.map_summary,
        '本周的星图像一本书，慢慢翻到了更亮的一页。',
      ),
      gift_line: pickString(closing.gift_line, '你不必把所有情绪都赶走，只要给它们一个坐下的地方。'),
      next_week_teaser: pickString(
        closing.next_week_teaser,
        '下周，我想去看看那颗你总是轻轻藏起来的温柔星。',
      ),
    },
  }
}

function emotionFromMood(moodIndex: number): string {
  if (moodIndex < 45) return 'loneliness'
  if (moodIndex < 60) return 'anxiety'
  if (moodIndex < 75) return 'calm'
  return 'joy'
}

function planetNameFromMood(mood: string, moodIndex: number): string {
  if (moodIndex < 45) return '回声很长星'
  if (moodIndex < 60) return '风太急星'
  if (mood.includes('静') || mood.includes('平')) return '慢慢亮星'
  if (moodIndex >= 75) return '轻跳星'
  return `${mood}星`
}

export function buildFallbackWeeklyReport(
  weekRange: string,
  snapshots: WeekRecordSnapshot[],
): PlanetTravelWeeklyReport {
  const grouped = new Map<string, WeekRecordSnapshot[]>()
  for (const snap of snapshots) {
    const key = snap.mood
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key)!.push(snap)
  }

  const planets = [...grouped.entries()].slice(0, 4).map(([mood, items], index) => {
    const avgIndex = Math.round(items.reduce((s, r) => s + r.moodIndex, 0) / items.length)
    const notes = items.map((r) => r.moodNote).filter(Boolean)
    const emotion = emotionFromMood(avgIndex)
    return {
      planet_id: `P${index + 1}`,
      planet_name: planetNameFromMood(mood, avgIndex),
      emotion_core: emotion,
      weather_metaphor:
        avgIndex < 60
          ? '风把沙粒吹得很急，像许多待办在心上轻轻敲打。'
          : '光从云缝里漏下来，像有人替你留了一盏灯。',
      signature_object: avgIndex < 60 ? '一只没有指针的钟' : '一盏小灯',
      arrival_line: `我在${items.map((r) => r.weekday).join('、')}路过这里，看见你的「${mood}」。`,
      encounter: {
        who_or_what: '我遇见了一位小邮差',
        mini_dialogue: [
          { speaker: '我', line: '你为什么走得这样轻？' },
          {
            speaker: '它',
            line: notes[0] ? `因为你说：「${notes[0].slice(0, 24)}…」` : '因为你把明天握得有点紧。',
          },
        ],
      },
      healing_action: {
        action: avgIndex < 60 ? '我把钟放进你的口袋，不催你立刻放松。' : '我把小灯放在你常坐的地方。',
        meaning: '陪伴不是解决问题，而是让你不必独自解释自己。',
      },
      takeaway_line:
        avgIndex < 60 ? '有些急，是因为你太想把自己送到安全的地方。' : '你已经在慢慢变亮，只是还不太习惯被看见。',
      suggested_visuals: ['小披风旅人', mood, '星图微光'],
      voiceover_paragraph: `这一站是${planetNameFromMood(mood, avgIndex)}。本周你有 ${items.length} 次记录落在「${mood}」，心情指数大约在 ${avgIndex} 附近。${notes[0] ? `你写下：「${notes[0]}」` : '你没有说很多话，但星球记得你的表情。'}我没有催你变更好，只是替你把这些日子，命名成一颗可以回来的星球。`,
    }
  })

  const avg =
    snapshots.length > 0
      ? Math.round(snapshots.reduce((s, r) => s + r.moodIndex, 0) / snapshots.length)
      : 0

  return {
    meta: {
      report_type: 'planet_travel_weekly',
      week_range: weekRange,
      user_nickname: '你',
      narrator: '星旅人',
      language_style: '清澈童话/小王子式',
      version: '1.0',
    },
    opening: {
      title: '《本周的心里星图》',
      one_line_hook:
        snapshots.length > 0
          ? '我把耳朵贴近你的宇宙，听见星星在轻轻呼吸。'
          : '本周的宇宙很安静，我仍为你留了一页空白星图。',
      setting_line: '于是我把披风系紧，从你的眼神里出发。',
    },
    itinerary: {
      planet_count: planets.length,
      planets,
    },
    closing: {
      map_summary:
        snapshots.length > 0
          ? `本周你留下 ${snapshots.length} 条心情轨迹，平均指数约 ${avg}。星图从风走向光，你更像你自己了。`
          : '本周还没有足够的记录，但星图已经为下一周留好了位置。',
      gift_line: '你不必把所有情绪都赶走，只要学会让它们有地方坐下。',
      next_week_teaser: '下周，我想去看看那颗你总是轻轻藏起来的温柔星。',
    },
  }
}

async function callWeeklyReportApi(prompt: string): Promise<string> {
  const apiKey = import.meta.env.VITE_SILICONFLOW_API_KEY
  const apiBase = import.meta.env.VITE_SILICONFLOW_API_BASE ?? 'https://api.siliconflow.cn/v1'
  const model =
    import.meta.env.VITE_SILICONFLOW_TEXT_MODEL ??
    import.meta.env.VITE_SILICONFLOW_VISION_MODEL ??
    'Qwen/Qwen2.5-7B-Instruct'

  if (!apiKey) {
    throw new Error('NO_API_KEY')
  }

  const response = await fetch(`${apiBase}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 4096,
      temperature: 0.72,
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`周报生成失败 (${response.status}): ${errText}`)
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string | { text?: string }[] } }[]
  }

  const messageContent = data.choices?.[0]?.message?.content
  const text =
    typeof messageContent === 'string'
      ? messageContent
      : Array.isArray(messageContent)
        ? messageContent.map((c) => ('text' in c ? c.text : '')).join('')
        : ''

  if (!text) throw new Error('AI 未返回周报内容')
  return text
}

export async function generateWeeklyReport(
  records: DayRecord[],
  anchorDate: Date,
): Promise<PlanetTravelWeeklyReport> {
  const weekRange = getWeekRangeLabel(anchorDate)
  const snapshots = buildWeekRecordSnapshots(records)

  if (snapshots.length === 0) {
    return buildFallbackWeeklyReport(weekRange, snapshots)
  }

  const prompt = buildPrompt(weekRange, snapshots)

  try {
    const text = await callWeeklyReportApi(prompt)
    return parseWeeklyReport(text, weekRange)
  } catch (err) {
    if (err instanceof Error && err.message === 'NO_API_KEY') {
      return buildFallbackWeeklyReport(weekRange, snapshots)
    }
    throw err
  }
}

export function formatWeeklyReportPlainText(report: PlanetTravelWeeklyReport): string {
  const lines: string[] = [
    report.opening.title,
    report.meta.week_range,
    '',
    report.opening.one_line_hook,
    report.opening.setting_line,
    '',
  ]

  report.itinerary.planets.forEach((planet, index) => {
    lines.push(`【第 ${index + 1} 站 · ${planet.planet_name}】`)
    lines.push(planet.arrival_line)
    lines.push(planet.weather_metaphor)
    planet.encounter.mini_dialogue.forEach((d) => lines.push(`${d.speaker}：${d.line}`))
    lines.push(`小行动：${planet.healing_action.action}`)
    lines.push(planet.voiceover_paragraph)
    lines.push('')
  })

  lines.push(report.closing.map_summary)
  lines.push(report.closing.gift_line)
  lines.push(report.closing.next_week_teaser)
  return lines.join('\n')
}

export function summarizeWeekForDisplay(anchorDate: Date, count: number): string {
  const days = getWeekDays(anchorDate)
  const start = formatHistoryDate(formatDateKey(days[0]))
  const end = formatHistoryDate(formatDateKey(days[6]))
  return `${start} — ${end} · ${count} 条记录`
}
