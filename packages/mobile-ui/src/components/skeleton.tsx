import { IonSkeletonText } from '@ionic/react'

export type SkeletonListProps = {
  rows?: number
}

/** Placeholder rows shaped like a list row (check, two lines). Never show a blank screen. */
export function SkeletonList({ rows = 5 }: SkeletonListProps) {
  return (
    <div className="rk-skeleton" role="status" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div className="rk-skeleton__row" key={i} aria-hidden="true">
          <IonSkeletonText animated className="rk-skeleton__dot" />
          <div className="rk-skeleton__lines">
            <IonSkeletonText animated className="rk-skeleton__line" />
            <IonSkeletonText animated className="rk-skeleton__line rk-skeleton__line--short" />
          </div>
        </div>
      ))}
    </div>
  )
}
