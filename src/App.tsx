import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ALL_EVENT_IDS, DEFAULT_YEAR, getVolume } from './data/events'
import { VOLUME_GROUPS, firstIndexInGroup, groupByIndex, groupOfYear, type VolumeGroup } from './data/volumes'
import { assetUrl } from './lib/assets'
import { bgm } from './lib/bgm'
import { DEFAULT_SPEED_INDEX, SPEEDS } from './lib/constants'
import { clearStoredLikes, loadLikes, saveLikes } from './lib/storage'
import { EndingScreen } from './components/EndingScreen'
import { ExportVideoDialog } from './components/ExportVideoDialog'
import { IntroScreen } from './components/IntroScreen'
import { LikesReportDialog } from './components/LikesReportDialog'
import { MusicButton } from './components/MusicButton'
import { PlayerScreen, type Direction } from './components/PlayerScreen'
import { SourcesDialog } from './components/SourcesDialog'
import { YearDialog } from './components/YearDialog'
import { YearOverviewDialog } from './components/YearOverviewDialog'

type Phase = 'intro' | 'playing' | 'ended'

const INITIAL_YEAR = getVolume(DEFAULT_YEAR) ? DEFAULT_YEAR : 2026
const INITIAL_GROUP = groupOfYear(INITIAL_YEAR)

export default function App() {
  const [phase, setPhase] = useState<Phase>('intro')
  const [groupIndex, setGroupIndex] = useState(INITIAL_GROUP.index)
  const [year, setYear] = useState(INITIAL_YEAR)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [speedIndex, setSpeedIndex] = useState(DEFAULT_SPEED_INDEX)
  const [direction, setDirection] = useState<Direction>('next')
  const [likedIds, setLikedIds] = useState<Set<string>>(() => loadLikes(ALL_EVENT_IDS))
  const [toast, setToast] = useState<string | null>(null)
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const [yearDialogOpen, setYearDialogOpen] = useState(false)
  const [overviewOpen, setOverviewOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const toastTimer = useRef<number | null>(null)

  const group = groupByIndex(groupIndex)
  const events = group.events
  const volume = getVolume(year) ?? group.years[group.years.length - 1] ?? group.years[0]
  const currentEvent = events[index] ?? events[0]
  const anyDialogOpen = sourcesOpen || yearDialogOpen || overviewOpen || reportOpen || exportOpen

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2000)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    }
  }, [])

  // Likes are local-only, persisted in localStorage (all years share one drawer).
  useEffect(() => {
    saveLikes(likedIds)
  }, [likedIds])

  // Warm the cache for the selected year's twelve photographs while on the cover.
  useEffect(() => {
    if (phase !== 'intro') return
    for (const ev of volume.events) {
      const img = new Image()
      img.src = assetUrl(ev.image.src)
    }
  }, [phase, volume])

  // Auto-advance across the whole 240-page volume. Changing speed, navigating or
  // opening a dialog resets the timer.
  useEffect(() => {
    if (phase !== 'playing' || paused || anyDialogOpen) return
    const id = window.setTimeout(() => {
      if (index >= events.length - 1) {
        setPaused(false)
        setPhase('ended')
      } else {
        setDirection('next')
        setIndex((i) => i + 1)
      }
    }, SPEEDS[speedIndex] * 1000)
    return () => window.clearTimeout(id)
  }, [phase, paused, index, speedIndex, anyDialogOpen, events.length])

  // If the tab is hidden mid-show, stop the clock rather than skipping pages unseen.
  useEffect(() => {
    if (phase !== 'playing') return
    const onVisibility = () => {
      if (document.hidden) setPaused(true)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [phase])

  const closeAllDialogs = useCallback(() => {
    setSourcesOpen(false)
    setYearDialogOpen(false)
    setOverviewOpen(false)
    setReportOpen(false)
    setExportOpen(false)
  }, [])

  /** Start a volume from its first page (1927 January, 1947 January, …). */
  const startGroup = useCallback((g: VolumeGroup) => {
    setGroupIndex(g.index)
    setYear(g.years[g.years.length - 1]?.year ?? g.start)
    setIndex(0)
    setPaused(false)
    setSpeedIndex(DEFAULT_SPEED_INDEX)
    setDirection('next')
    setToast(null)
    closeAllDialogs()
    setPhase('playing')
    void bgm.start().catch(() => undefined)
  }, [closeAllDialogs])

  const startPlaying = useCallback(() => {
    startGroup(group)
  }, [startGroup, group])

  /** Jump to the first month of a chosen year (switches volume if necessary). */
  const startFromYear = useCallback((targetYear: number) => {
    if (!getVolume(targetYear)) return
    const g = groupOfYear(targetYear)
    setGroupIndex(g.index)
    setYear(targetYear)
    setIndex(firstIndexInGroup(g, targetYear))
    setPaused(false)
    setSpeedIndex(DEFAULT_SPEED_INDEX)
    setDirection('next')
    setToast(null)
    closeAllDialogs()
    setPhase('playing')
    void bgm.start().catch(() => undefined)
  }, [closeAllDialogs])

  const selectCoverYear = useCallback((targetYear: number) => {
    if (!getVolume(targetYear)) return
    const g = groupOfYear(targetYear)
    setGroupIndex(g.index)
    setYear(targetYear)
    setIndex(0)
    setPaused(false)
    setToast(null)
  }, [])

  const selectCoverVolume = useCallback((g: VolumeGroup) => {
    setGroupIndex(g.index)
    setYear(g.years[g.years.length - 1]?.year ?? g.start)
    setIndex(0)
    setPaused(false)
    setToast(null)
  }, [])

  const goHome = useCallback(() => {
    setPhase('intro')
    setIndex(0)
    setPaused(false)
    setToast(null)
    closeAllDialogs()
  }, [closeAllDialogs])

  const togglePause = useCallback(() => {
    setPaused((p) => !p)
  }, [])

  const pauseOnly = useCallback(() => {
    setPaused(true)
  }, [])

  const goPrev = useCallback(() => {
    if (index <= 0) return
    setDirection('prev')
    setIndex((i) => Math.max(0, i - 1))
  }, [index])

  const goNext = useCallback(() => {
    if (index >= events.length - 1) {
      setPaused(false)
      setPhase('ended')
      return
    }
    setDirection('next')
    setIndex((i) => i + 1)
  }, [index, events.length])

  const slowDown = useCallback(() => {
    if (speedIndex <= 0) {
      showToast(`已经是最慢 · 每页 ${SPEEDS[0]} 秒`)
      return
    }
    const next = speedIndex - 1
    setSpeedIndex(next)
    showToast(`节奏放慢 · 每页 ${SPEEDS[next]} 秒`)
  }, [speedIndex, showToast])

  const speedUp = useCallback(() => {
    if (speedIndex >= SPEEDS.length - 1) {
      showToast(`已经是最快 · 每页 ${SPEEDS[SPEEDS.length - 1]} 秒`)
      return
    }
    const next = speedIndex + 1
    setSpeedIndex(next)
    showToast(`节奏加快 · 每页 ${SPEEDS[next]} 秒`)
  }, [speedIndex, showToast])

  const jumpTo = useCallback((target: number) => {
    if (target < 0 || target >= events.length || target === index) return
    setDirection(target > index ? 'next' : 'prev')
    setIndex(target)
  }, [index, events.length])

  const toggleLike = useCallback((id: string) => {
    const wasLiked = likedIds.has(id)
    const next = new Set(likedIds)
    if (wasLiked) next.delete(id)
    else next.add(id)
    setLikedIds(next)
    showToast(wasLiked ? '已取下这枚珍藏印' : '已盖上珍藏印 · 会印进你的文字切片')
  }, [likedIds, showToast])

  const clearLikes = useCallback(() => {
    if (likedIds.size === 0) return
    const confirmed = window.confirm('清空本机保存的全部珍藏记录？所有年份的报告与关键词云都会一并清空。')
    if (!confirmed) return
    setLikedIds(new Set())
    clearStoredLikes()
  }, [likedIds])

  // Keyboard: Space pause/resume, ↑/↓ ←/→ pages, L stamp while paused, Esc back to cover.
  useEffect(() => {
    if (phase === 'intro') return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const key = e.key
      if (key === 'Escape') {
        if (anyDialogOpen) return
        e.preventDefault()
        if (phase === 'playing' || phase === 'ended') goHome()
        return
      }
      if (phase !== 'playing' || anyDialogOpen) return
      if (e.code === 'Space' || key === ' ') {
        e.preventDefault()
        if (!e.repeat) togglePause()
      } else if (key === 'ArrowUp' || key === 'ArrowLeft') {
        e.preventDefault()
        if (!e.repeat) goPrev()
      } else if (key === 'ArrowDown' || key === 'ArrowRight') {
        e.preventDefault()
        if (!e.repeat) goNext()
      } else if ((key === 'l' || key === 'L') && paused) {
        e.preventDefault()
        if (!e.repeat) toggleLike(currentEvent.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, paused, currentEvent, togglePause, goPrev, goNext, toggleLike, anyDialogOpen, goHome])

  const openSources = useCallback(() => setSourcesOpen(true), [])
  const closeSources = useCallback(() => setSourcesOpen(false), [])
  const openYears = useCallback(() => setYearDialogOpen(true), [])
  const closeYears = useCallback(() => setYearDialogOpen(false), [])
  const switchYearFromPlayer = useCallback((targetYear: number) => {
    startFromYear(targetYear)
  }, [startFromYear])

  const totalLikedCount = useMemo(() => likedIds.size, [likedIds])
  const nextGroup = VOLUME_GROUPS[group.index + 1] ?? null

  return (
    <>
      <MusicButton />
      {phase === 'intro' && (
        <IntroScreen
          group={group}
          volume={volume}
          totalLikedCount={totalLikedCount}
          onSelectYear={selectCoverYear}
          onSelectVolume={selectCoverVolume}
          onStart={startPlaying}
          onOpenSources={openSources}
          onClearLikes={clearLikes}
          onOpenOverview={() => setOverviewOpen(true)}
          onOpenReport={() => setReportOpen(true)}
          onExportVideo={() => setExportOpen(true)}
        />
      )}
      {phase === 'playing' && (
        <PlayerScreen
          group={group}
          events={events}
          index={index}
          paused={paused}
          speedIndex={speedIndex}
          likedIds={likedIds}
          direction={direction}
          toast={toast}
          onTogglePause={togglePause}
          onPause={pauseOnly}
          onPrev={goPrev}
          onNext={goNext}
          onSlower={slowDown}
          onFaster={speedUp}
          onJump={jumpTo}
          onToggleLike={toggleLike}
          onOpenYears={openYears}
        />
      )}
      {phase === 'ended' && (
        <EndingScreen
          group={group}
          likedIds={likedIds}
          nextGroup={nextGroup}
          onReplay={startPlaying}
          onHome={goHome}
          onNextVolume={nextGroup ? () => startGroup(nextGroup) : undefined}
          onOpenSources={openSources}
          onClearLikes={clearLikes}
        />
      )}
      <SourcesDialog
        open={sourcesOpen}
        onClose={closeSources}
        group={group}
        totalLikedCount={totalLikedCount}
        onClearLikes={clearLikes}
      />
      <YearDialog
        open={yearDialogOpen}
        selectedYear={currentEvent?.year ?? year}
        onClose={closeYears}
        onSelect={switchYearFromPlayer}
      />
      <YearOverviewDialog
        open={overviewOpen}
        initialYear={volume.year}
        likedIds={likedIds}
        onClose={() => setOverviewOpen(false)}
        onStartYear={(targetYear) => { setOverviewOpen(false); startFromYear(targetYear) }}
      />
      <LikesReportDialog
        open={reportOpen}
        likedIds={likedIds}
        onClose={() => setReportOpen(false)}
      />
      <ExportVideoDialog
        open={exportOpen}
        group={group}
        onClose={() => setExportOpen(false)}
      />
    </>
  )
}
