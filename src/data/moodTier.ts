/** 心情指数 1–10 级对应的星球视觉气质（用于 AI 生图提示） */
export const MOOD_TIER_VISUALS: Record<number, string> = {
  1: '极度低落，星球几乎熄灭，深灰紫雾笼罩，仅有微弱暗光',
  2: '消沉疲惫，色调偏冷暗，光晕稀薄，表面沉寂',
  3: '忧郁安静，蓝紫与灰蓝交织，低饱和柔光',
  4: '内敛沉思，深紫与靛蓝，含蓄微光若隐若现',
  5: '平和中性，蓝绿过渡色，均衡柔和的光晕',
  6: '温和平静，天蓝与浅青，轻柔安宁的氛围',
  7: '温暖亲和，橙粉与暖黄，柔和明亮的暖意',
  8: '清新明朗，薄荷绿与浅金，轻盈通透',
  9: '活力明亮，金橙与珊瑚红，充沛光晕与能量',
  10: '极度愉悦，璀璨金辉与极光色带，强烈 radiant 光环',
}

export function getMoodTierVisual(level: number): string {
  const safe = Math.min(10, Math.max(1, Math.round(level)))
  return MOOD_TIER_VISUALS[safe]
}
