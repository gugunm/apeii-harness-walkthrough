import { TextField, type TextFieldProps } from '@apeii/mobile-ui'
import { eyeOffOutline, eyeOutline } from 'ionicons/icons'
import { useState } from 'react'

/** Password input with a show or hide button on the right (A1, A2). */
export function PasswordField(props: Omit<TextFieldProps, 'type'>) {
  const [shown, setShown] = useState(false)

  return (
    <TextField
      {...props}
      type={shown ? 'text' : 'password'}
      trailingIcon={shown ? eyeOffOutline : eyeOutline}
      trailingLabel={shown ? 'Hide password' : 'Show password'}
      onTrailingPress={() => setShown((v) => !v)}
    />
  )
}
