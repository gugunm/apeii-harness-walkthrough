import { IonCard, IonIcon, IonItem, IonLabel } from '@ionic/react'
import { chevronForwardOutline } from 'ionicons/icons'
import type { ReactNode } from 'react'

export type CardProps = {
  children: ReactNode
}

export function Card({ children }: CardProps) {
  return <IonCard className="rk-card">{children}</IonCard>
}

/** Card that holds rows separated by dividers. `flat`: rows sit on the page background, no card (Agenda tasks). */
export function ListGroup({ children, flat = false }: CardProps & { flat?: boolean }) {
  if (flat) return <div className="rk-flat">{children}</div>

  return <IonCard className="rk-card rk-list-group">{children}</IonCard>
}

export type ListSectionProps = {
  title: string
  /** Small tonal button at the end of the header, for example "+ Add". */
  action?: { label: string; icon?: string; onPress: () => void }
  children: ReactNode
}

/** Serif section header ("Overdue", "Needs approval") followed by its rows. */
export function ListSection({ title, action, children }: ListSectionProps) {
  return (
    <section className="rk-section">
      <div className="rk-section__head">
        <h2 className="rk-section__title rk-type-section">{title}</h2>
        {action && (
          <button
            type="button"
            className="rk-section__action rk-focusable rk-type-label"
            onClick={action.onPress}
          >
            {action.icon && <IonIcon icon={action.icon} aria-hidden="true" />}
            {action.label}
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

export type ListRowProps = {
  leading?: ReactNode
  title: string
  subtitle?: string
  /** Small icons shown right after the title, for example repeat or lock. */
  titleIcons?: ReactNode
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
  titleIcons,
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
        <span className="rk-row__head">
          <span className="rk-row__title rk-type-body">{title}</span>
          {titleIcons}
        </span>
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
