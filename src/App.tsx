import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ALL_EVENT_IDS, DEFAULT_YEAR, VOLUMES, getVolume, nextYearOf } from './data/events'
import { assetUrl } from './lib/assets'
import { DEFAULT_SPEED_INDEX, SPEEDS } from './lib/constants'
import { clearStoredLikes, loadLikes, saveLikes } from './lib/storage'
import { EndingScreen } from './components/EndingScreen'
import { IntroScreen } from './components/IntroScreen'
import { PlayerScreen, type Direction } from './components/PlayerScreen'
import { SourcesDialog } from './components/SourcesDialog'
import { YearDialog } from './components/YearDialog'

type Phase = 'intro' | 'playing' | 'ended'

const INITIAL_YEAR = (getVolume(DEFAULT_YEAR) ?? VOLUMES[0]).year

export default function App() {
  const [phase, setPhase] = useState<Phase>('intro')
  const [year, setYear] = useState(INITIAL_YEAR)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [speedIndex, setSpeedIndex] = useState(DEFAULT_SPEED_INDEX)
  const [direction, setDirection] = useState<Direction>('next')
  const [likedIds, setLikedIds] = useState<Set<string>>(() => loadLikes(ALL_EVENT_IDS))
  const [toast, setToast] = useState<string | null>(null)
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const [yearDialogOpen, setYearDialogOpen] = useState(false)
  const toastTimer = useRef<number | null>(null)

  const volume = getVolume(year) ?? VOLUMES[0]
  const events = volume.events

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

  // Warm the browser cache for every photo of the selected volume while the cover is on screen.
  useEffect(() => {
    for (const ev of events) {
      const img = new Image()
      img.src = assetUrl(ev.image.src)
    }
  }, [events])

  // Auto-advance. Changing speed, navigating or opening the year dialog resets the timer.
  useEffect(() => {
    if (phase !== 'playing' || paused || yearDialogOpen) return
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
  }, [phase, paused, index, speedIndex, yearDialogOpen, events.length])

  // If the tab is hidden mid-show, stop the clock rather than skipping pages unseen.
  useEffect(() => {
    if (phase !== 'playing') return
    const onVisibility = () => {
      if (document.hidden) setPaused(true)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [phase])

  /** Begin a fresh screening of the chosen year from January, at the default pace. */
  const startYear = useCallback((targetYear: number) => {
    if (!getVolume(targetYear)) return
    setYear(targetYear)
    setIndex(0)
    setPaused(false)
    setSpeedIndex(DEFAULT_SPEED_INDEX)
    setDirection('next')
    setToast(null)
    setYearDialogOpen(false)
    setPhase('playing')
  }, [])

  const startPlaying = useCallback(() => {
    startYear(volume.year)
  }, [startYear, volume.year])

  const selectCoverYear = useCallback((targetYear: number) => {
    if (!getVolume(targetYear)) return
    setYear(targetYear)
    setIndex(0)
    setPaused(false)
    setToast(null)
  }, [])

  const goHome = useCallback(() => {
    setPhase('intro')
    setIndex(0)
    setPaused(false)
    setToast(null)
    setYearDialogOpen(false)
  }, [])

  const togglePause = useCallback(() => {
    setPaused((p) => !p)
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
    showToast(wasLiked ? '已取下这枚珍藏印' : '已盖上珍藏印 · 会印进你的纪念卡')
  }, [likedIds, showToast])

  const clearLikes = useCallback(() => {
    if (likedIds.size === 0) return
    const confirmed = window.confirm('清空本机保存的全部珍藏记录？所有年份卷纪念卡上的印章都会一并消失。')
    if (!confirmed) return
    setLikedIds(new Set())
    clearStoredLikes()
  }, [likedIds])

  // Keyboard: Space pause/resume, ↑/↓ (and ←/→) prev/next, L toggle stamp while paused, Esc resume.
  useEffect(() => {
    if (phase !== 'playing' || yearDialogOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const key = e.key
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
        if (!e.repeat) toggleLike(events[index].id)
      } else if (key === 'Escape' && paused) {
        e.preventDefault()
        setPaused(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, paused, index, togglePause, goPrev, goNext, toggleLike, yearDialogOpen, events])

  const openSources = useCallback(() => setSourcesOpen(true), [])
  const closeSources = useCallback(() => setSourcesOpen(false), [])
  const openYears = useCallback(() => setYearDialogOpen(true), [])
  const closeYears = useCallback(() => setYearDialogOpen(false), [])
  const switchYearFromPlayer = useCallback((targetYear: number) => {
    startYear(targetYear)
  }, [startYear])

  const totalLikedCount = useMemo(() => likedIds.size, [likedIds])
  const nextYear = nextYearOf(volume.year)

  return (
    <>
      {phase === 'intro' && (
        <IntroScreen
          volume={volume}
          totalLikedCount={totalLikedCount}
          onSelectYear={selectCoverYear}
          onStart={startPlaying}
          onOpenSources={openSources}
          onClearLikes={clearLikes}
        />
      )}
      {phase === 'playing' && (
        <PlayerScreen
          volume={volume}
          events={events}
          index={index}
          paused={paused}
          speedIndex={speedIndex}
          likedIds={likedIds}
          direction={direction}
          toast={toast}
          onTogglePause={togglePause}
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
          volume={volume}
          likedIds={likedIds}
          nextYear={nextYear}
          onReplay={startPlaying}
          onHome={goHome}
          onNextVolume={nextYear !== null ? () => startYear(nextYear) : undefined}
          onOpenSources={openSources}
          onClearLikes={clearLikes}
        />
      )}
      <SourcesDialog
        open={sourcesOpen}
        onClose={closeSources}
        volume={volume}
        totalLikedCount={totalLikedCount}
        onClearLikes={clearLikes}
      />
      <YearDialog
        open={yearDialogOpen}
        selectedYear={volume.year}
        onClose={closeYears}
        onSelect={switchYearFromPlayer}
      />
    </>
  )
}
