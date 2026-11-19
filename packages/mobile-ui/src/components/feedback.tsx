import { IonIcon, IonSpinner, IonToast } from '@ionic/react'
import {
  alertCircleOutline,
  checkmarkCircleOutline,
  cloudOfflineOutline,
  ellipseOutline,
} from 'ionicons/icons'
import { Button } from './button'
import { IconTile } from './icon-tile'
import type { Tone } from './badge'

export type ToastProps = {
  open: boolean
  message: string
  actionLabel?: string
  onAction?: () => void
  onDismiss: () => void
  /** Milliseconds. Default 5000. Use `0` to keep it until dismissed (screen reader users, see F-09). */
  duration?: number
}

export function Toast({
  open,
  message,
  actionLabel,
  onAction,
  onDismiss,
  duration = 5000,
}: ToastProps) {
  return (
    <IonToast
      className="rk-toast"
      isOpen={open}
      message={message}
      duration={duration}
      buttons={actionLabel ? [{ text: actionLabel, role: 'action', handler: onAction }] : []}
      onDidDismiss={onDismiss}
    />
  )
}

/** Shown at the top while offline. Actions that need the API must be disabled by the screen. */
export function OfflineBanner() {
  return (
    <div className="rk-offline rk-type-label" role="status">
      <IonIcon icon={cloudOfflineOutline} aria-hidden="true" />
      No connection
    </div>
  )
}

export type EmptyStateProps = {
  icon: string
  tone?: Tone
  title: string
  hint?: string
  action?: { label: string; onPress: () => void; icon?: string }
  /** Use for load errors: announces the message to assistive tech. */
  error?: boolean
}

/** Empty list or error in place of the content. Errors pass `error` and a Retry action. */
export function EmptyState({
  icon,
  tone = 'primary',
  title,
  hint,
  action,
  error = false,
}: EmptyStateProps) {
  return (
    <div className="rk-empty" role={error ? 'alert' : undefined}>
      <IconTile icon={icon} tone={tone} size="lg" />
      <h2 className="rk-type-title">{title}</h2>
      {hint && <p className="rk-type-body rk-empty__hint">{hint}</p>}
      {action && (
        <Button variant="tonal" icon={action.icon} onClick={action.onPress}>
          {action.label}
        </Button>
      )}
    </div>
  )
}

export type StepStatus = 'done' | 'current' | 'pending' | 'failed'

export type Step = {
  label: string
  status: StepStatus
}

export type StepChecklistProps = {
  steps: Step[]
  onRetry?: () => void
}

const stateText: Record<StepStatus, string> = {
  done: 'done',
  current: 'in progress',
  pending: 'waiting',
  failed: 'failed',
}

/** Document processing steps. State is icon, color and text for assistive tech. */
export function StepChecklist({ steps, onRetry }: StepChecklistProps) {
  return (
    <ol className="rk-steps rk-type-body-sm" role="status">
      {steps.map((s) => (
        <li key={s.label} className={`rk-steps__item rk-steps__item--${s.status}`}>
          <StepIcon status={s.status} />
          <span className="rk-steps__label">{s.label}</span>
          <span className="rk-sr-only">{stateText[s.status]}</span>
          {s.status === 'failed' && onRetry && (
            <Button variant="text" onClick={onRetry}>
              Retry
            </Button>
          )}
        </li>
      ))}
    </ol>
  )
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === 'current')
    return <IonSpinner className="rk-steps__icon" name="crescent" aria-hidden="true" />

  if (status === 'done')
    return <IonIcon className="rk-steps__icon" icon={checkmarkCircleOutline} aria-hidden="true" />

  if (status === 'failed')
    return <IonIcon className="rk-steps__icon" icon={alertCircleOutline} aria-hidden="true" />

  return <IonIcon className="rk-steps__icon" icon={ellipseOutline} aria-hidden="true" />
}
