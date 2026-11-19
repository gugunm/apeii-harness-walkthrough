export type LogoProps = {
  /** Pixel size of the tile or mark. */
  size?: number
  /** `tile`: rounded white tile (sign-in). `mark`: dots and smile on transparent. */
  variant?: 'tile' | 'mark'
  /** Set to hide the logo from assistive tech when the wordmark is next to it. */
  decorative?: boolean
}

/** Kinora logo: five family dots and a smile. Source of truth: docs/ui-design/logo/. */
export function Logo({ size = 100, variant = 'tile', decorative = false }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Kinora'}
      aria-hidden={decorative || undefined}
      className="rk-logo"
    >
      {variant === 'tile' && <rect width="200" height="200" rx="40" fill="#ffffff" />}
      <circle
        transform="translate(58.9545 35.5)"
        cx="16.858"
        cy="16.858"
        r="16.858"
        fill="#f2704e"
      />
      <circle
        transform="translate(107.3295 35.5)"
        cx="16.858"
        cy="16.858"
        r="16.858"
        fill="#8a5300"
      />
      <circle
        transform="translate(33.3011 79.4773)"
        cx="16.858"
        cy="16.858"
        r="16.858"
        fill="#1e6b34"
      />
      <circle
        transform="translate(83.142 79.4773)"
        cx="16.858"
        cy="16.858"
        r="16.858"
        fill="#c44d2b"
      />
      <circle
        transform="translate(132.983 79.4773)"
        cx="16.858"
        cy="16.858"
        r="16.858"
        fill="#f2704e"
      />
      <path
        transform="translate(56.0227 120.5227)"
        d="M8.063 16.125c0-6.597 8.795-8.795 17.59-6.597 9.529 2.566 13.927 7.33 18.324 7.33 4.398 0 8.796-4.764 18.324-7.33 8.796-2.198 17.591 0 17.591 6.597 1.099 12.46-7.329 20.523-21.989 24.92-6.963 2.199-10.994 2.566-13.926 2.566-2.932 0-6.963-.367-13.926-2.566-14.659-4.397-23.088-12.46-21.988-24.92z"
        fill="#c44d2b"
      />
    </svg>
  )
}

export type BrandProps = {
  tagline?: string
}

/** Logo tile, serif wordmark and tagline, stacked and centered (sign-in, sign-up). */
export function Brand({ tagline = 'Life is better together' }: BrandProps) {
  return (
    <div className="rk-brand">
      <Logo decorative size={80} />
      <span className="rk-brand__word">Kinora</span>
      <span className="rk-brand__tagline rk-type-body-sm">{tagline}</span>
    </div>
  )
}
