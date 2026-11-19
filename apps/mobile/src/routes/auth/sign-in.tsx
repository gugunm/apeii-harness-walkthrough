import { useIonRouter } from '@ionic/react'
import { Brand, Button, TextField } from '@apeii/mobile-ui'
import { mailOutline } from 'ionicons/icons'
import { useState } from 'react'
import { PasswordField } from '../../module/auth/password-field'
import { AuthPage } from '../../module/auth/auth-page'

// A1. Not wired to the API yet (ticket 1.7): a valid form goes on to the tabs.
export function SignInPage() {
  const router = useIonRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})

  function submit(e: React.FormEvent) {
    e.preventDefault()

    const next = {
      email: /^\S+@\S+\.\S+$/.test(email) ? undefined : 'Enter a valid email address',
      password: password ? undefined : 'Enter your password',
    }
    setErrors(next)

    if (!next.email && !next.password) router.push('/chat', 'root', 'replace')
  }

  return (
    <AuthPage>
      <Brand />
      <form className="auth__form" onSubmit={submit} noValidate>
        <TextField
          label="Email"
          type="email"
          inputMode="email"
          autocomplete="email"
          trailingIcon={mailOutline}
          value={email}
          onChange={setEmail}
          error={errors.email}
        />
        <PasswordField
          label="Password"
          autocomplete="current-password"
          value={password}
          onChange={setPassword}
          error={errors.password}
        />
        <Button type="submit" fullWidth>
          Sign in
        </Button>
      </form>
      <div className="auth__footer rk-type-body-sm">
        New here?
        <Button variant="text" onClick={() => router.push('/signup')}>
          Create account
        </Button>
      </div>
    </AuthPage>
  )
}
