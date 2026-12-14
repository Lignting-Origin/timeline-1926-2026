interface SealProps {
  className?: string
  label?: string
}

/** The red “珍藏” stamp used for liked moments, on photos and in the keepsake poster. */
export function Seal({ className = '', label = '珍藏' }: SealProps) {
  return (
    <span className={`seal-stamp ${className}`.trim()} aria-hidden="true">
      <span className="seal-text">{label}</span>
    </span>
  )
}
