export interface FaceAnalysisResult {
  moodIndex: number
  mood: string
  tags: string[]
  /** 抽象气质关键词，如「严肃、冷峻」 */
  abstractTraits: string
  /** 星球意象隐喻，如「冰川星球」 */
  planetArchetype: string
}

const ANALYSIS_PROMPT = `你是一个情绪意象分析专家。请从自拍中读取表情与氛围，但不要描述任何具体外貌（禁止提及发型、五官、年龄、肤色、衣着、身材等）。

你的任务是把人物状态翻译成「抽象气质」与「星球意象」——星球必须是纯自然/宇宙景物，绝不能是人或人脸。

气质 → 星球意象参考（可创新，但保持抽象隐喻）：
- 严肃、冷峻、克制 → 冰川星球（冰裂纹、寒雾、冷蓝极光）
- 疲惫、低落、沉寂 → 暮霭星球（灰紫薄雾、微弱暗光）
- 平静、内省、专注 → 湖泊星球（镜面水波、柔和反光）
- 温暖、柔软、亲和 → 暖阳星球（金橙光晕、棉花糖云层）
- 雀跃、明亮、活力 → 极光星球（跃动色带、明亮粒子）
- 敏感、细腻、沉思 → 星尘星球（细碎微粒、深空紫蓝）
- 躁动、紧绷、不安 → 风暴星球（漩涡云带、闪电纹理）

请严格只返回 JSON，不要有任何其他文字或 markdown，格式如下：
{
  "moodIndex": 0到100的整数，0代表非常低落，100代表非常愉快,
  "mood": "一个两字或三字的中文心情词",
  "tags": ["标签1", "标签2", "标签3"],
  "abstractTraits": "2-4个抽象气质词，用顿号分隔，如：严肃、冷峻、克制",
  "planetArchetype": "一个星球意象名称+简短地貌描述，如：冰川星球，覆霜地表与冰裂纹路"
}

若未检测到人脸，moodIndex 设为 50，mood 设为 "未知"，tags 设为 ["未识别"]，abstractTraits 设为 "未知"，planetArchetype 设为 "中性星球，柔和灰蓝光晕"。`

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.readAsDataURL(file)
  })
}

function extractJson(text: string): FaceAnalysisResult {
  const trimmed = text.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/)
  const raw = fenced ? fenced[1].trim() : trimmed
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start === -1 || end === -1) throw new Error('无法解析分析结果')

  const parsed = JSON.parse(raw.slice(start, end + 1)) as Partial<FaceAnalysisResult>
  const moodIndex = Math.max(0, Math.min(100, Math.round(Number(parsed.moodIndex) || 50)))

  const pick = (v: unknown, fallback: string) =>
    typeof v === 'string' && v.trim() ? v.trim() : fallback

  const legacy = parsed as { appearance?: string; spirit?: string }

  return {
    moodIndex,
    mood: typeof parsed.mood === 'string' && parsed.mood ? parsed.mood : '平静',
    tags: Array.isArray(parsed.tags) ? parsed.tags.filter((t) => typeof t === 'string').slice(0, 5) : [],
    abstractTraits: pick(
      parsed.abstractTraits ?? legacy.appearance,
      '平静、柔和',
    ),
    planetArchetype: pick(
      parsed.planetArchetype ?? legacy.spirit,
      '湖泊星球，镜面微光与柔和水纹',
    ),
  }
}

export async function analyzeFace(file: File): Promise<FaceAnalysisResult> {
  const apiKey = import.meta.env.VITE_SILICONFLOW_API_KEY
  const apiBase = import.meta.env.VITE_SILICONFLOW_API_BASE ?? 'https://api.siliconflow.cn/v1'
  const model =
    import.meta.env.VITE_SILICONFLOW_VISION_MODEL ?? 'Qwen/Qwen3-VL-8B-Instruct'

  if (!apiKey) {
    throw new Error('未配置识别 API Key')
  }

  const dataUrl = await fileToDataUrl(file)

  const response = await fetch(`${apiBase}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image_url', image_url: { url: dataUrl, detail: 'low' } },
            { type: 'text', text: ANALYSIS_PROMPT },
          ],
        },
      ],
      max_tokens: 384,
      temperature: 0.2,
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`人脸识别失败 (${response.status}): ${errText}`)
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string | { text?: string }[] } }[]
  }

  const content = data.choices?.[0]?.message?.content
  const text =
    typeof content === 'string'
      ? content
      : Array.isArray(content)
        ? content.map((c) => ('text' in c ? c.text : '')).join('')
        : ''

  if (!text) throw new Error('识别 API 未返回内容')
  return extractJson(text)
}
