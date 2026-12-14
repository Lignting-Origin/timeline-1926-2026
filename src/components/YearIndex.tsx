import { useEffect, useState } from 'react'
import { YEARS } from '../data/events'
import { decadeLabel, decadeOf } from '../lib/years'

interface YearIndexProps {
  selectedYear: number
  onSelect: (year: number) => void
  className?: string
}

/**
 * A small card-catalogue index: decade tabs on top, ten year tickets below.
 * Used both on the cover and in the “换卷” dialog while playing.
 */
export function YearIndex({ selectedYear, onSelect, className = '' }: YearIndexProps) {
  const [decade, setDecade] = useState(() => decadeOf(selectedYear))

  useEffect(() => {
    setDecade(decadeOf(selectedYear))
  }, [selectedYear])

  const decades = Array.from(new Set(YEARS.map(decadeOf)))
  const years = YEARS.filter((year) => decadeOf(year) === decade)

  return (
    <div className={`year-index ${className}`.trim()}>
      <div className="year-decades" role="group" aria-label="按年代筛选">
        {decades.map((d) => (
          <button
            key={d}
            type="button"
            className={`year-decade ${d === decade ? 'is-active' : ''}`}
            aria-pressed={d === decade}
            onClick={() => setDecade(d)}
          >
            {decadeLabel(d)}
          </button>
        ))}
      </div>
      <div className="year-grid" role="group" aria-label={`${decade} 年代的年份`}>
        {years.map((year) => (
          <button
            key={year}
            type="button"
            className={`year-ticket ${year === selectedYear ? 'is-selected' : ''}`}
            aria-pressed={year === selectedYear}
            aria-label={`${year} 年卷${year === selectedYear ? '，当前已选' : ''}`}
            onClick={() => onSelect(year)}
          >
            {year}
          </button>
        ))}
      </div>
    </div>
  )
}
