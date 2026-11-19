import { IonCard, IonItem, IonLabel } from '@ionic/react'
import { chevronForwardOutline } from 'ionicons/icons'
import type { ReactNode } from 'react'

export type CardProps = {
  children: ReactNode
}

export function Card({ children }: CardProps) {
  return <IonCard className="rk-card">{children}</IonCard>
}

/** Card that holds rows separated by dividers. */
export function ListGroup({ children }: CardProps) {
  return <IonCard className="rk-card rk-list-group">{children}</IonCard>
}

export type ListSectionProps = {
  title: string
  children: ReactNode
}

/** Serif section header ("Overdue", "Needs approval") followed by its rows. */
export function ListSection({ title, children }: ListSectionProps) {
  return (
    <section className="rk-section">
      <h2 className="rk-section__title rk-type-section">{title}</h2>
      {children}
    </section>
  )
}

export type ListRowProps = {
  leading?: ReactNode
  title: string
  subtitle?: string
  trailing?: ReactNode
  /** Shows a trailing chevron. Use with `onPress`. */
  chevron?: boolean
  onPress?: () => void
  /** Overrides the spoken name when the visible text is not enough. */
  'aria-label'?: string
}

export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  chevron = false,
  onPress,
  ...rest
}: ListRowProps) {
  return (
    <IonItem
      className="rk-row"
      lines="none"
      button={Boolean(onPress)}
      detail={chevron}
      detailIcon={chevronForwardOutline}
      onClick={onPress}
      {...rest}
    >
      {leading && (
        <div slot="start" className="rk-row__leading">
          {leading}
        </div>
      )}
      <IonLabel>
        <span className="rk-row__title rk-type-body">{title}</span>
        {subtitle && <span className="rk-row__subtitle rk-type-body-sm">{subtitle}</span>}
      </IonLabel>
      {trailing && (
        <div slot="end" className="rk-row__trailing">
          {trailing}
        </div>
      )}
    </IonItem>
  )
}

export type DetailRowProps = {
  label: string
  children: ReactNode
}

/** Label on the left, value on the right (item detail screen). */
export function DetailRow({ label, children }: DetailRowProps) {
  return (
    <div className="rk-detail">
      <span className="rk-detail__label rk-type-body-sm">{label}</span>
      <span className="rk-detail__value rk-type-label">{children}</span>
    </div>
  )
}
