import type { HistoryEvent } from '../data/types'

export type DimensionId = 'order' | 'change' | 'science' | 'culture' | 'society' | 'nature' | 'sport'

export interface DimensionDef {
  id: DimensionId
  label: string
  blurb: string
  keywords: string[]
  archetype: string
  insight: string
}

/** Purely heuristic “时代人格” dimensions: keyword hits in title / archive text. */
export const DIMENSIONS: DimensionDef[] = [
  {
    id: 'order',
    label: '秩序与制度',
    blurb: '规则、条约与权力结构',
    keywords: ['条约', '协定', '宪法', '法律', '议会', '选举', '政府', '总统', '首相', '总理', '国王', '皇帝', '制度', '法院', '审判', '联合国', '外交', '会议', '峰会', '组织', '联盟', '政策', '改革', '法案', '签署', '协议', '投票', '公投'],
    archetype: '冷静的秩序搭建者',
    insight: '你偏爱规则、制度与长线建设，喜欢看条约、选举与权力结构如何改变普通人的日子。',
  },
  {
    id: 'change',
    label: '变革与冲突',
    blurb: '战争、革命与时代转折',
    keywords: ['战争', '爆发', '革命', '起义', '独立', '入侵', '轰炸', '攻击', '袭击', '抗议', '示威', '冲突', '内战', '政变', '暴动', '战争', '军事', '军队', '士兵', '战役', '屠杀', '恐怖', '难民', '解放', '分裂', '解体', '垮台', '推翻', '冷战', '危机', '占领', '抵抗', '抵抗', '爆炸'],
    archetype: '炽热的时代同行者',
    insight: '你对冲突、转折与人的选择格外敏感，愿意直面历史的痛感，也不害怕改变。',
  },
  {
    id: 'science',
    label: '科技与探索',
    blurb: '发现、发明与向未知出发',
    keywords: ['科学', '发现', '发明', '研究', '火箭', '卫星', '飞船', '航天', '登月', '发射', '原子弹', '氢弹', '核', '计算机', '互联网', '基因', '疫苗', '医学', '实验', '技术', '电视', '电话', '网络', '人工智能', '探测器', '望远镜', '物理', '化学', '诺贝尔', '芯片', '机器人', '太空', '飞行'],
    archetype: '好奇的未来观测者',
    insight: '你会为一次发现、一枚火箭或一项技术突破停驻，习惯从明天回看今天。',
  },
  {
    id: 'culture',
    label: '文化与审美',
    blurb: '文学、影像、音乐与日常记忆',
    keywords: ['电影', '小说', '著作', '出版', '音乐', '歌曲', '文学', '作家', '画家', '艺术', '博物馆', '戏剧', '歌剧', '建筑', '诗歌', '上映', '首播', '票房', '奖', '文学', '文化', '导演', '演员', '唱片', '专辑', '展览', '绘画', '非遗', '剧'],
    archetype: '温柔的时代记录者',
    insight: '你被文字、影像与审美打动，更在意一个时代如何被记住、被讲述。',
  },
  {
    id: 'society',
    label: '社会与民生',
    blurb: '普通人的日子与共同生活',
    keywords: ['工人', '农民', '学生', '民众', '社会', '民生', '教育', '学校', '医院', '卫生', '救济', '人口', '移民', '就业', '住房', '工资', '福利', '妇女', '儿童', '平权', '民权', '慈善', '救灾', '铁路', '公路', '桥梁', '城市', '农村', '灾民', '疫情', '封城', '疫苗', '游行者', '罢工', '工会', '社区'],
    archetype: '温暖的共情守望者',
    insight: '你总看见大事件里的普通人，关心生活、劳动与人的尊严。',
  },
  {
    id: 'nature',
    label: '自然与生态',
    blurb: '山海、气候与生命的边界',
    keywords: ['地震', '海啸', '风暴', '洪水', '干旱', '山火', '飓风', '台风', '灾害', '环境', '污染', '生态', '气候', '温度', '冰山', '雨林', '动物', '物种', '石油', '漏油', '核事故', '火山', '干旱', '洪灾', '暴雨', '冰川', '海洋'],
    archetype: '敬畏自然的倾听者',
    insight: '你对灾害、气候与生态格外敏感，相信人只是地球的一部分。',
  },
  {
    id: 'sport',
    label: '体育与竞技',
    blurb: '赛场上的胜负与意志',
    keywords: ['奥运', '世界杯', '足球', '篮球', '冠军', '决赛', '比赛', '运动员', '体育', '锦标赛', '联赛', '马拉松', '拳击', '奖牌', '夺冠', '胜', '进球', '金牌', '网球', 'F1', '大奖赛', '田径', '游泳'],
    archetype: '热血的竞逐者',
    insight: '你欣赏人类把身体推向极限的瞬间，也在胜负之外看见坚持与意志。',
  },
]

export type DimensionScores = Record<DimensionId, number>

const EMPTY_SCORES = (): DimensionScores => ({ order: 0, change: 0, science: 0, culture: 0, society: 0, nature: 0, sport: 0 })

const countHits = (text: string, keywords: string[]): number => {
  const hay = text.toLowerCase()
  let n = 0
  const seen = new Set<string>()
  for (const kw of keywords) {
    if (seen.has(kw)) continue
    seen.add(kw)
    let idx = hay.indexOf(kw.toLowerCase())
    while (idx !== -1 && n < 12) {
      n += 1
      idx = hay.indexOf(kw.toLowerCase(), idx + kw.length)
    }
  }
  return n
}

/** Scores 0–10 per dimension for a single event. Deterministic and cheap. */
export function scoreEvent(ev: HistoryEvent): DimensionScores {
  const title = `${ev.title} ${ev.quote}`
  const body = `${ev.summary} ${ev.also?.text ?? ''} ${ev.commenterRole}`
  const out = EMPTY_SCORES()
  for (const dim of DIMENSIONS) {
    const t = countHits(title, dim.keywords)
    const b = countHits(body, dim.keywords)
    out[dim.id] = Math.min(10, Math.round((t * 4 + b * 0.9) * 1.05))
  }
  if (Object.values(out).every((v) => v === 0)) out.change = 2
  return out
}

export function topDimensions(scores: DimensionScores, n = 3): Array<{ dim: DimensionDef; score: number }> {
  return DIMENSIONS
    .map((dim) => ({ dim, score: scores[dim.id] }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
}

const STOP = new Set([
  '事件', '发生', '举行', '通过', '爆发', '签署', '宣布', '成为', '首次', '开始', '结束', '成立', '出现', '迎来', '进行', '政府', '问题', '一个', '这个', '我们', '以及', '同时', '之后', '之前', '已经', '正在', '可以', '没有', '就是', '不是', '自己', '什么', '如何', '为什么', '怎么', '一次', '年月', '年的', '一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月', '当选', '就任', '访问', '会谈', '发表', '提出', '宣布', '强震', '大地震', '战争', '危机', '革命', '条约', '协定', '会议', '峰会', '选举', '公投', '政府', '国家', '世界', '中国', '美国', '苏联', '日本', '英国', '法国', '德国', '俄罗斯', '领导人', '总统', '总理', '首相', '主席', '联合国', '全国', '国际', '全球', '新一届', '举行', '启动', '开幕', '闭幕', '成立',
])

export interface KeywordCount {
  word: string
  count: number
  weight: number
}

/** Naive CJK n-gram keyword extraction from liked titles (no dictionary needed). */
export function extractKeywords(titles: string[], limit = 24): KeywordCount[] {
  const raw = new Map<string, number>()
  for (const title of titles) {
    const clean = String(title).replace(/[^\u4e00-\u9fffA-Za-z0-9]+/g, '')
    const seen = new Set<string>()
    for (let n = 2; n <= Math.min(4, clean.length); n++) {
      for (let i = 0; i + n <= clean.length; i++) {
        const w = clean.slice(i, i + n)
        if (STOP.has(w)) continue
        if (!seen.has(w)) { seen.add(w); raw.set(w, (raw.get(w) ?? 0) + 1) }
      }
    }
  }
  const all = [...raw.entries()].map(([word, count]) => ({
    word, count, weight: count * (word.length === 2 ? 1 : word.length === 3 ? 1.6 : 2.1),
  })).sort((a, b) => b.weight - a.weight || b.count - a.count)
  const picked: KeywordCount[] = []
  for (const item of all) {
    if (item.count < 1) continue
    if (picked.some((p) => p.word.includes(item.word) || item.word.includes(p.word))) continue
    picked.push(item)
    if (picked.length >= limit) break
  }
  return picked
}

export interface LikesReportData {
  liked: HistoryEvent[]
  count: number
  averages: DimensionScores
  ranked: Array<{ dim: DimensionDef; score: number }>
  archetype: { title: string; summary: string }
  keywords: KeywordCount[]
  eventScores: Record<string, DimensionScores>
}

export function analyzeLikes(events: HistoryEvent[], likedIds: ReadonlySet<string>): LikesReportData {
  const liked = events.filter((e) => likedIds.has(e.id))
  const eventScores: Record<string, DimensionScores> = {}
  const sums = EMPTY_SCORES()
  for (const ev of liked) {
    const s = scoreEvent(ev)
    eventScores[ev.id] = s
    for (const dim of DIMENSIONS) sums[dim.id] += s[dim.id]
  }
  const averages = EMPTY_SCORES()
  for (const dim of DIMENSIONS) averages[dim.id] = liked.length ? sums[dim.id] / liked.length : 0
  const ranked = DIMENSIONS.map((dim) => ({ dim, score: averages[dim.id] })).sort((a, b) => b.score - a.score)
  const first = ranked[0]
  const second = ranked[1]
  let archetype = { title: '尚未拼出的时代切片', summary: '还没有珍藏任何瞬间。暂停时点一下“盖章珍藏”，这份报告就会慢慢显现。' }
  if (liked.length > 0 && first) {
    const secondPart = second && second.score > 0
      ? `同时，「${second.dim.label}」也占据着你的一部分（${second.score.toFixed(1)}/10）。${second.dim.insight}`
      : ''
    archetype = {
      title: first.dim.archetype,
      summary: `在你珍藏的 ${liked.length} 个瞬间里，「${first.dim.label}」得分最高（${first.score.toFixed(1)}/10）。${first.dim.insight}${secondPart} 两种倾向叠在一起时，很难用一个词把人说尽——这只是一面由你亲手挑选的历史碎片拼成的镜子，不是诊断。`,
    }
  }
  return { liked, count: liked.length, averages, ranked, archetype, keywords: extractKeywords(liked.map((e) => e.title)), eventScores }
}
