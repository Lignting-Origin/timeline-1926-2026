import { useEffect, useState } from 'react'
import { bgm } from '../lib/bgm'
import { MUSIC_TITLE } from '../lib/constants'

/** Fixed top-right music control: stops / resumes the background soundtrack. */
export function MusicButton() {
  const [playing, setPlaying] = useState(bgm.isPlaying())
  useEffect(() => bgm.subscribe(() => setPlaying(bgm.isPlaying())), [])

  return (
    <button
      type="button"
      className={`music-toggle ${playing ? 'is-on' : ''}`}
      onClick={() => bgm.toggle()}
      aria-pressed={playing}
      aria-label={playing ? `停止背景音乐（${MUSIC_TITLE}）` : `播放背景音乐（${MUSIC_TITLE}）`}
      title={playing ? `停止背景音乐 · ${MUSIC_TITLE}` : `播放背景音乐 · ${MUSIC_TITLE}`}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18V6l10-2v12" />
        <circle cx="6.5" cy="18" r="2.5" />
        <circle cx="16.5" cy="16" r="2.5" />
        {!playing && <path d="M4 4l16 16" />}
      </svg>
      <span className="music-toggle-label">{playing ? '音乐开' : '音乐关'}</span>
    </button>
  )
}
