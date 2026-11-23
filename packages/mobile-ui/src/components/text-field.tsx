import { IonIcon, IonInput } from '@ionic/react'
import { useId } from 'react'

type FieldShellProps = {
  label: string
  hint?: string
  error?: string
  inputId: string
  children: React.ReactNode
}

function FieldShell({ label, hint, error, inputId, children }: FieldShellProps) {
  return (
    <div className="rk-field">
      <label className="rk-field__label rk-type-label" htmlFor={inputId}>
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${inputId}-msg`} className="rk-field__msg rk-type-caption">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${inputId}-msg`}
          className="rk-field__msg rk-field__msg--error rk-type-caption"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  )
}

export type TextFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'email' | 'password' | 'number' | 'date'
  placeholder?: string
  hint?: string
  error?: string
  disabled?: boolean
  autocomplete?: string
  inputMode?: 'text' | 'numeric' | 'email' | 'decimal'
  trailingIcon?: string
  /** Makes the trailing icon a button (for example show or hide a password). */
  onTrailingPress?: () => void
  /** Accessible name of the trailing button. */
  trailingLabel?: string
}

export function TextField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  hint,
  error,
  disabled,
  autocomplete,
  inputMode,
  trailingIcon,
  onTrailingPress,
  trailingLabel,
}: TextFieldProps) {
  const id = useId()
  const hasMsg = Boolean(hint || error)

  return (
    <FieldShell label={label} hint={hint} error={error} inputId={id}>
      <div className={error ? 'rk-field__box rk-field__box--error' : 'rk-field__box'}>
        <IonInput
          className="rk-field__input"
          value={value}
          type={type}
          placeholder={placeholder}
          disabled={disabled}
          autocomplete={autocomplete as never}
          inputmode={inputMode}
          aria-label={label}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={hasMsg ? `${id}-msg` : undefined}
          onIonInput={(e) => onChange(String(e.detail.value ?? ''))}
        />
        {trailingIcon && !onTrailingPress && (
          <IonIcon className="rk-field__icon" icon={trailingIcon} aria-hidden="true" />
        )}
        {trailingIcon && onTrailingPress && (
          <button
            type="button"
            className="rk-field__action rk-focusable"
            aria-label={trailingLabel}
            disabled={disabled}
            onClick={onTrailingPress}
          >
            <IonIcon className="rk-field__icon" icon={trailingIcon} aria-hidden="true" />
          </button>
        )}
      </div>
    </FieldShell>
  )
}

export type PickerFieldProps = {
  label: string
  value?: string
  placeholder?: string
  error?: string
  disabled?: boolean
  trailingIcon: string
  onPress: () => void
}

/** Date and select fields: looks like an input, opens a bottom sheet on tap. */
export function PickerField({
  label,
  value,
  placeholder,
  error,
  disabled,
  trailingIcon,
  onPress,
}: PickerFieldProps) {
  const id = useId()

  return (
    <FieldShell label={label} error={error} inputId={id}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        className={`rk-field__box rk-field__picker rk-focusable${error ? ' rk-field__box--error' : ''}`}
        aria-haspopup="dialog"
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error ? `${id}-msg` : undefined}
        onClick={onPress}
      >
        <span className={value ? 'rk-type-body' : 'rk-type-body rk-field__placeholder'}>
          {value || placeholder}
        </span>
        <IonIcon className="rk-field__icon" icon={trailingIcon} aria-hidden="true" />
      </button>
    </FieldShell>
  )
}
