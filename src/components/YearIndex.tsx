import { useEffect, useState } from 'react'
import { VOLUME_GROUPS, groupOfYear, type VolumeGroup } from '../data/volumes'

interface YearIndexProps {
  selectedYear: number
  onSelect: (year: number) => void
  onSelectVolume?: (group: VolumeGroup) => void
  className?: string
}

/**
 * Five 20-year volumes on top; the selected volume's twenty years below.
 * In the cover picker clicking a volume tab selects it; in the "换卷" dialog
 * the tab only browses and a year ticket commits the jump.
 */
export function YearIndex({ selectedYear, onSelect, onSelectVolume, className = '' }: YearIndexProps) {
  const selectedGroup = groupOfYear(selectedYear)
  const [viewIndex, setViewIndex] = useState(selectedGroup.index)

  useEffect(() => {
    setViewIndex(selectedGroup.index)
  }, [selectedGroup.index])

  const group = VOLUME_GROUPS[viewIndex] ?? selectedGroup

  return (
    <div className={`year-index ${className}`.trim()}>
      <div className="volume-tabs" role="group" aria-label="按卷筛选">
        {VOLUME_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`volume-tab ${g.index === viewIndex ? 'is-active' : ''}`}
            aria-pressed={g.index === viewIndex}
            onClick={() => {
              setViewIndex(g.index)
              onSelectVolume?.(g)
            }}
          >
            <span className="volume-tab-name">{g.title}</span>
            <span className="volume-tab-range">{g.start}—{g.end}</span>
          </button>
        ))}
      </div>
      <div className="year-grid" role="group" aria-label={`${group.title} ${group.start}—${group.end} 的年份`}>
        {group.years.map((v) => (
          <button
            key={v.year}
            type="button"
            className={`year-ticket ${v.year === selectedYear ? 'is-selected' : ''}`}
            aria-pressed={v.year === selectedYear}
            aria-label={`${v.year} 年${v.year === selectedYear ? '，当前已选' : ''}`}
            onClick={() => onSelect(v.year)}
          >
            {v.year}
          </button>
        ))}
      </div>
    </div>
  )
}
