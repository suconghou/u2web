import { i18n } from '@/locales'
import type { LangCode } from '@/locales'
import type { StreamItem, VideoItem } from '@/types'

const t = (key: string, params?: Record<string, unknown>) => i18n.global.t(key, params ?? {})

/** 站点标题;无专属标题时使用 */
export const siteTitle = (): string => t('site.suffix')

/** 直达页(首页/搜索/设置/404)的标题,内容页标题由页面自行写入 */
export const applyRouteTitle = (key?: string): void => {
  document.title = key ? `${t(key)} - USTREAM` : siteTitle()
}

const LANG_TAG: Record<LangCode, string> = { zh: 'zh-CN', en: 'en', ko: 'ko', ja: 'ja' }

/** <html lang> 与当前语言同步,影响浏览器与读屏软件的语言判定 */
export const applyHtmlLang = (lang: LangCode): void => {
  document.documentElement.lang = LANG_TAG[lang] ?? LANG_TAG.zh
}

/**
 * 条目的视频 ID。
 * 播放列表条目(snippet.resourceId)优先;其次取 id 或嵌套的 videoId。
 * isVideoEntry 表示该条目的 id 本身就是视频 ID(播放列表里的视频条目),
 * 对播放列表本身应传 false,否则会把列表 ID 当成视频 ID
 */
export const videoIdOf = (item: VideoItem, isVideoEntry = true): string => {
  const rid = item.snippet?.resourceId?.videoId
  if (rid) return rid
  const iid = item.id
  if (typeof iid === 'object') return iid?.videoId ?? ''
  if (typeof iid === 'string') return isVideoEntry ? iid : ''
  return ''
}

/** DASH 初始化和索引区间都要落在文件范围内。 */
export function isDashStream(track?: StreamItem): boolean {
  const len = Number(track?.len)
  if (!track || !Number.isSafeInteger(len) || len <= 0) return false
  if (!/^(audio|video)\/(mp4|webm)\b/i.test(track.type)) return false
  return [track.initRange, track.indexRange].every((range) =>
    /^\d+$/.test(range?.start) && /^\d+$/.test(range?.end) &&
    Number(range.start) <= Number(range.end) && Number(range.end) < len,
  )
}

/** 发布时间: 如 "3年前" / "3y ago" / "3년 전" / "3年前" */
export const timeBefore = (time?: string): string => {
  if (!time) return ''
  const ts = new Date(time).getTime()
  const dur = (Date.now() - ts) / 1000
  const f: [number, string][] = [
    [31536000, 'utils.year'],
    [2592000, 'utils.month'],
    [604800, 'utils.week'],
    [86400, 'utils.day'],
    [3600, 'utils.hour'],
    [60, 'utils.minute'],
    [1, 'utils.second'],
  ]
  for (const [sec, key] of f) {
    const c = Math.floor(dur / sec)
    if (c > 0) {
      return t('utils.ago', { n: c, unit: t(key) })
    }
  }
  return t('utils.justNow')
}

/** ISO8601 时长(PT1H2M3S) → 01:02:03;P0D 表示直播 */
export const formatDuration = (iso?: string): string => {
  if (!iso) return ''
  if (iso === 'P0D') return i18n.global.t('utils.live')
  const days = Number(iso.match(/P(\d+)D/)?.[1] ?? 0)
  const time = iso.split('T')[1] ?? ''
  if (!time && !days) return ''
  const h = Number(time.match(/(\d+)H/)?.[1] ?? 0) + days * 24
  const m = Number(time.match(/(\d+)M/)?.[1] ?? 0)
  const s = Number(time.match(/(\d+)S/)?.[1] ?? 0)
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return h ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** 一位小数,整数部分达 100 后不再保留小数(4040 万而非 4040.0 万) */
export const fixed1 = (n: number): string => (n >= 100 ? String(Math.round(n)) : n.toFixed(1).replace(/\.0$/, ''))

/** 观看次数: 中文/韩/日 用万/亿("1.2万次观看"),英文用 K/M/B("12K views") */
export const formatCount = (c?: string): string => {
  const n = Number(c ?? 0)
  if (!Number.isFinite(n) || n < 0) return ''
  if (i18n.global.locale.value === 'en') {
    if (n < 1e3) return t('utils.views', { n })
    if (n < 1e6) return t('utils.views', { n: `${Math.floor(n / 1e3)}K` })
    if (n < 1e9) return t('utils.views', { n: `${Math.floor(n / 1e6)}M` })
    return t('utils.views', { n: `${Math.floor(n / 1e9)}B` })
  }
  if (n < 1e4) return t('utils.views', { n })
  if (n < 1e8) return t('utils.viewsWan', { n: fixed1(n / 1e4) })
  return t('utils.viewsYi', { n: fixed1(n / 1e8) })
}

/** 订阅数:分档规则同 formatCount,仅文案键不同 */
export const formatSubscribers = (c?: string): string => {
  const n = Number(c ?? 0)
  if (!Number.isFinite(n) || n < 0) return ''
  if (i18n.global.locale.value === 'en') {
    if (n < 1e3) return t('channel.subscribers', { n })
    if (n < 1e6) return t('channel.subscribers', { n: `${Math.floor(n / 1e3)}K` })
    if (n < 1e9) return t('channel.subscribers', { n: `${Math.floor(n / 1e6)}M` })
    return t('channel.subscribers', { n: `${Math.floor(n / 1e9)}B` })
  }
  if (n < 1e4) return t('channel.subscribers', { n })
  if (n < 1e8) return t('channel.subscribersShort', { n: fixed1(n / 1e4) })
  return t('channel.subscribersYi', { n: fixed1(n / 1e8) })
}

const z = (t: number): string => (t > 0 ? (t < 10 ? `0${t}` : `${t}`) : '00')

/** 秒数 → 1:02:03 / 02:03 */
export const timeDuration = (t: number): string => {
  t = Math.round(t)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t - h * 3600) / 60)
  const s = t - h * 3600 - m * 60
  return `${h ? h + ':' : ''}${z(m)}:${z(s)}`
}

export const byteFormat = (size: number): string => {
  if (!size || size <= 0) return '0 B'
  const name = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB']
  let pos = 0
  let n = size
  while (n >= 1024 && pos < name.length - 1) {
    n /= 1024
    pos++
  }
  // 字节不显示小数
  return pos === 0 ? `${n} ${name[pos]}` : `${n.toFixed(2)} ${name[pos]}`
}

export const debounce = <A extends unknown[]>(func: (...args: A) => void, delay: number) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (...args: A) => {
    clearTimeout(timer)
    timer = setTimeout(() => func(...args), delay)
  }
}

export const addEventListenerOnce = <K extends keyof DocumentEventMap>(
  element: Document,
  event: K,
  fn: (e: DocumentEventMap[K]) => void,
): void => {
  const func = (e: DocumentEventMap[K]) => {
    element.removeEventListener(event, func)
    fn(e)
  }
  element.addEventListener(event, func)
}
