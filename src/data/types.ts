export type QuoteSource = 'real' | 'original'

export type ImageKind = 'scene' | 'file'

export interface EventImage {
  /** Path relative to the public root, e.g. images/2026/02-iran.jpg */
  src: string
  alt: string
  credit: string
  dateLabel: string
  /** scene = 事件当日/近日现场影像；file = 与事件相关的资料图 */
  kind: ImageKind
  license: string
  licenseUrl: string
  sourceUrl: string
  /** Optional CSS object-position for cropped thumbnails on the keepsake card. */
  posterFocus?: string
}

export interface AlsoNote {
  label: string
  text: string
}

export interface HistoryEvent {
  id: string
  year: number
  month: number
  title: string
  quote: string
  commenter: string
  /** 当代评论者身份，如“国际时事评论员”；用于提示这是当代视角的评论。 */
  commenterRole: string
  quoteSource: QuoteSource
  summary: string
  also?: AlsoNote
  image: EventImage
}

export interface YearVolume {
  year: number
  volume: string
  edition: string
  intro: string
  events: HistoryEvent[]
}
