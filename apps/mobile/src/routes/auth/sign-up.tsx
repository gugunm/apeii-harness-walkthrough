import { useIonRouter } from '@ionic/react'
import { Button, TextField } from '@apeii/mobile-ui'
import { useState } from 'react'
import { AuthHeading, AuthPage } from '../../module/auth/auth-page'
import { PasswordField } from '../../module/auth/password-field'

// A2. Not wired to the API yet (ticket 1.7): a valid form goes on to A3.
export function SignUpPage() {
  const router = useIonRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({})

  function submit(e: React.FormEvent) {
    e.preventDefault()

    const next = {
      name: name.trim() ? undefined : 'Enter your name',
      email: /^\S+@\S+\.\S+$/.test(email) ? undefined : 'Enter a valid email address',
      password: password.length >= 8 ? undefined : 'Use at least 8 characters',
    }
    setErrors(next)

    if (!next.name && !next.email && !next.password) router.push('/create-family')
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
        <Button type="submit" fullWidth>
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
