import type { MentalOutlook, MoodAiFeedback } from '../types'

interface AnalyzeMoodJournalInput {
  selfieUrl: string
  moodNote: string
  journalPhotoUrls: string[]
  outlook: MentalOutlook | null
}

const JOURNAL_PROMPT = `你是一个温暖、专业的心理陪伴助手。用户上传了自拍，并写下了今日日记（文字与/或图片）。
请结合自拍表情、日记文字与日记配图，给出综合、具体、可落地的反馈。语气温柔，不说教，不诊断疾病。

请严格只返回 JSON，不要 markdown 或其他文字：
{
  "title": "一句温暖的标题，8字以内",
  "summary": "2-3句综合解读，结合表情、文字与图片",
  "insight": "一句看见用户真实感受的洞察",
  "suggestion": "一条今天就能做的小建议",
  "encouragement": "一句简短鼓励",
  "tags": ["标签1", "标签2", "标签3"]
}`

async function blobUrlToDataUrl(url: string): Promise<string> {
  const res = await fetch(url)
  if (!res.ok) throw new Error('无法读取图片')
  const blob = await res.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.readAsDataURL(blob)
  })
}

function buildContext(
  outlook: MentalOutlook | null,
  moodNote: string,
  photoCount: number,
): string {
  const facePart = outlook
    ? `自拍初步分析：心情指数 ${outlook.moodIndex}，状态「${outlook.mood}」，标签 ${outlook.tags.join('、')}。`
    : '自拍尚未完成表情分析。'

  const textPart = moodNote.trim()
    ? `用户日记文字：\n「${moodNote.trim()}」`
    : '用户未写文字，但附上了日记图片。'

  const photoPart =
    photoCount > 0
      ? `\n用户附上了 ${photoCount} 张日记配图，请结合图片中的场景与氛围理解。`
      : ''

  return `${facePart}\n\n${textPart}${photoPart}`
}

function parseFeedback(text: string): MoodAiFeedback {
  const trimmed = text.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  const raw = fenced ? fenced[1].trim() : trimmed
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error('无法解析 AI 反馈')

  const parsed = JSON.parse(raw.slice(start, end + 1)) as Partial<MoodAiFeedback>
  const pick = (v: unknown, fallback: string) =>
    typeof v === 'string' && v.trim() ? v.trim() : fallback

  return {
    title: pick(parsed.title, '今日心情回响'),
    summary: pick(parsed.summary, '谢谢你愿意把这些感受写下来。'),
    insight: pick(parsed.insight, '你的感受值得被认真看见。'),
    suggestion: pick(parsed.suggestion, '给自己一点慢下来的时间。'),
    encouragement: pick(parsed.encouragement, '你已经做得很好了。'),
    tags: Array.isArray(parsed.tags)
      ? parsed.tags.filter((t) => typeof t === 'string').slice(0, 4)
      : [],
  }
}

export async function analyzeMoodJournal(input: AnalyzeMoodJournalInput): Promise<MoodAiFeedback> {
  const apiKey = import.meta.env.VITE_SILICONFLOW_API_KEY
  const apiBase = import.meta.env.VITE_SILICONFLOW_API_BASE ?? 'https://api.siliconflow.cn/v1'
  const model =
    import.meta.env.VITE_SILICONFLOW_VISION_MODEL ?? 'Qwen/Qwen3-VL-8B-Instruct'

  if (!apiKey) {
    throw new Error('未配置识别 API Key')
  }

  const selfieDataUrl = await blobUrlToDataUrl(input.selfieUrl)
  const journalDataUrls = await Promise.all(
    input.journalPhotoUrls.slice(0, 3).map((url) => blobUrlToDataUrl(url)),
  )
  const context = buildContext(input.outlook, input.moodNote, input.journalPhotoUrls.length)

  const content: Array<
    { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string; detail: string } }
  > = [
    { type: 'text', text: '以下是用户的自拍照片：' },
    { type: 'image_url', image_url: { url: selfieDataUrl, detail: 'low' } },
  ]

  journalDataUrls.forEach((url, index) => {
    content.push({ type: 'text', text: `以下是日记配图 ${index + 1}：` })
    content.push({ type: 'image_url', image_url: { url, detail: 'low' } })
  })

  content.push({ type: 'text', text: `${JOURNAL_PROMPT}\n\n${context}` })

  const response = await fetch(`${apiBase}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content }],
      max_tokens: 512,
      temperature: 0.45,
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`综合分析失败 (${response.status}): ${errText}`)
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

  if (!text) throw new Error('AI 未返回反馈内容')
  return parseFeedback(text)
}
