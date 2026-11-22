import { useIonRouter } from '@ionic/react'
import { Brand, Button, TextField } from '@apeii/mobile-ui'
import { mailOutline } from 'ionicons/icons'
import { useState } from 'react'
import { PasswordField } from '../../module/auth/password-field'
import { AuthPage } from '../../module/auth/auth-page'
import { signIn } from '../../module/auth/api'
import { getMyFamily } from '../../module/family/api'
import { useOnline } from '../../module/api/network'

type SignInPageProps = {
  /** True when the account has a family: the app goes straight to the tabs. */
  onAuthed: (hasFamily: boolean) => void
}

export function SignInPage({ onAuthed }: SignInPageProps) {
  const router = useIonRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState<string>()
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const online = useOnline()

  async function submit(e: React.FormEvent) {
    e.preventDefault()

    // Offline: the banner explains why the button is disabled.
    if (!online) return

    const next = {
      email: /^\S+@\S+\.\S+$/.test(email) ? undefined : 'Enter a valid email address',
      password: password ? undefined : 'Enter your password',
    }
    setErrors(next)

    if (next.email || next.password) return

    setLoading(true)
    setFormError(undefined)

    try {
      await signIn(email, password)

      const family = await getMyFamily()
      onAuthed(family !== null)

      if (family === null) {
        router.push('/create-family', 'root', 'replace')
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not sign in. Try again.')
    } finally {
      setLoading(false)
    }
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
        {formError && (
          <p className="auth__error rk-type-caption" role="alert">
            {formError}
          </p>
        )}
        <Button type="submit" fullWidth loading={loading} disabled={!online}>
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
