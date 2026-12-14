import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function base({ size = 22, ...rest }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
    ...rest,
  }
}

export function SlowerIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 14.8a8 8 0 0 1 16 0" />
      <path d="M12 14.8 8.7 11.1" />
      <circle cx="12" cy="14.8" r="1.15" fill="currentColor" stroke="none" />
      <path d="M8.6 20h6.8" />
    </svg>
  )
}

export function FasterIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 14.8a8 8 0 0 1 16 0" />
      <path d="M12 14.8 15.8 10.1" />
      <circle cx="12" cy="14.8" r="1.15" fill="currentColor" stroke="none" />
      <path d="M8.6 20h6.8M12 16.6v6.8" />
    </svg>
  )
}

export function PrevIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M16.5 6.2 10.4 12l6.1 5.8" />
      <path d="M7 6.2v11.6" />
    </svg>
  )
}

export function NextIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M7.5 6.2 13.6 12l-6.1 5.8" />
      <path d="M17 6.2v11.6" />
    </svg>
  )
}

export function PauseIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="7" y="5.5" width="3.3" height="13" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.7" y="5.5" width="3.3" height="13" rx="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function PlayIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path
        d="M8.6 5.7v12.6a.6.6 0 0 0 .92.5l10-6.3a.6.6 0 0 0 0-1l-10-6.3a.6.6 0 0 0-.92.5Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  )
}

export function HeartIcon({ filled = false, ...props }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(props)} fill={filled ? 'currentColor' : 'none'}>
      <path d="M12 20.2c-.2 0-.4-.1-.6-.2C8.8 18.2 4 14.7 4 9.8 4 7.1 6.1 5 8.7 5c1.3 0 2.5.6 3.3 1.6C12.8 5.6 14 5 15.3 5 17.9 5 20 7.1 20 9.8c0 4.9-4.8 8.4-7.4 10.2-.2.1-.4.2-.6.2Z" />
    </svg>
  )
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4.5 12h14.5" />
      <path d="m13.5 6.4 5.6 5.6-5.6 5.6" />
    </svg>
  )
}

export function DownloadIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M12 3.8v11.4" />
      <path d="m7.4 11 4.6 4.6 4.6-4.6" />
      <path d="M4.8 19.6h14.4" />
    </svg>
  )
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  )
}

export function ReplayIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4.6 12a7.4 7.4 0 1 0 2.2-5.3" />
      <path d="M4.4 4.8v4.8h4.8" />
    </svg>
  )
}

export function BookIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M4 5.6c2.7-.9 5.3-.6 8 1 2.7-1.6 5.3-1.9 8-1v12.3c-2.7-.9-5.3-.6-8 1-2.7-1.6-5.3-1.9-8-1Z" />
      <path d="M12 6.6v12.3" />
    </svg>
  )
}

export function ClockIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M12 7.6V12l2.9 1.8" />
    </svg>
  )
}

export function FilmIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="3.5" y="5" width="17" height="14" rx="1.6" />
      <path d="M8 5v14M16 5v14M3.5 9.5h4.5M3.5 14.5h4.5M16 9.5h4.5M16 14.5h4.5" />
    </svg>
  )
}
