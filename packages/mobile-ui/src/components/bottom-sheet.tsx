import { IonIcon, IonModal } from '@ionic/react'
import { checkmarkOutline } from 'ionicons/icons'
import type { ReactNode } from 'react'
import { Button } from './button'

export type BottomSheetProps = {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
}

/** Auto-height bottom sheet. Closes on scrim tap, drag down and the Android back button. */
export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  return (
    <IonModal
      className="rk-sheet"
      isOpen={open}
      initialBreakpoint={1}
      breakpoints={[0, 1]}
      handle
      onDidDismiss={onClose}
    >
      <div className="rk-sheet__body">
        {title && <h2 className="rk-sheet__title rk-type-title">{title}</h2>}
        {children}
      </div>
    </IonModal>
  )
}

export type SheetRowProps = {
  icon?: string
  label: string
  /** Picker sheets: the current choice gets a trailing check. */
  selected?: boolean
  onPress: () => void
}

export function SheetRow({ icon, label, selected, onPress }: SheetRowProps) {
  return (
    <button
      type="button"
      className="rk-sheet__row rk-focusable rk-type-body"
      role={selected === undefined ? undefined : 'radio'}
      aria-checked={selected}
      onClick={onPress}
    >
      {icon && <IonIcon icon={icon} aria-hidden="true" />}
      <span className="rk-sheet__row-label">{label}</span>
      {selected && (
        <IonIcon className="rk-sheet__check" icon={checkmarkOutline} aria-hidden="true" />
      )}
    </button>
  )
}

export type ConfirmSheetProps = {
  open: boolean
  title: string
  detail?: string
  confirmLabel: string
  /** Red button for removals and revokes. */
  destructive?: boolean
  loading?: boolean
  /** Disables the confirm action, e.g. while offline (screens.md, Offline). */
  disabled?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmSheet({
  open,
  title,
  detail,
  confirmLabel,
  destructive = false,
  loading = false,
  disabled = false,
  onConfirm,
  onCancel,
}: ConfirmSheetProps) {
  return (
    <BottomSheet open={open} onClose={onCancel}>
      <div className="rk-confirm">
        <h2 className="rk-type-title">{title}</h2>
        {detail && <p className="rk-type-body rk-confirm__detail">{detail}</p>}
        <Button
          variant={destructive ? 'danger' : 'filled'}
          fullWidth
          loading={loading}
          disabled={disabled}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
        <Button variant="text" fullWidth onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </BottomSheet>
  )
}
