import { useIonRouter } from '@ionic/react'
import { Button, TextField } from '@apeii/mobile-ui'
import { useState } from 'react'
import { AuthHeading, AuthPage } from '../../module/auth/auth-page'
import { PasswordField } from '../../module/auth/password-field'
import { signUp } from '../../module/auth/api'
import { useOnline } from '../../module/api/network'

export function SignUpPage() {
  const router = useIonRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState<string>()
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({})
  const online = useOnline()

  async function submit(e: React.FormEvent) {
    e.preventDefault()

    // Offline: the banner explains why the button is disabled.
    if (!online) return

    const next = {
      name: name.trim() ? undefined : 'Enter your name',
      email: /^\S+@\S+\.\S+$/.test(email) ? undefined : 'Enter a valid email address',
      password: password.length >= 8 ? undefined : 'Use at least 8 characters',
    }
    setErrors(next)

    if (next.name || next.email || next.password) return

    setLoading(true)
    setFormError(undefined)

    try {
      await signUp({ name: name.trim(), email, password })
      router.push('/create-family', 'root', 'replace')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not sign up. Try again.'

      if (/already exists/i.test(message)) {
        setErrors({ email: 'This email is already registered. Sign in instead.' })
      } else {
        setFormError(message)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPage onBack={() => router.goBack()}>
      <AuthHeading
        title="Create your account"
        subtitle="Start organizing your family in minutes."
      />
      <form className="auth__form" onSubmit={submit} noValidate>
        <TextField
          label="Full name"
          autocomplete="name"
          value={name}
          onChange={setName}
          error={errors.name}
        />
        <TextField
          label="Email"
          type="email"
          inputMode="email"
          autocomplete="email"
          value={email}
          onChange={setEmail}
          error={errors.email}
        />
        <PasswordField
          label="Password"
          autocomplete="new-password"
          hint="At least 8 characters"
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
          Create account
        </Button>
      </form>
      <div className="auth__footer rk-type-body-sm">
        Have an account?
        <Button variant="text" onClick={() => router.goBack()}>
          Sign in
        </Button>
      </div>
    </AuthPage>
  )
}
