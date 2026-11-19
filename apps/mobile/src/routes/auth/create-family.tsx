import { useIonRouter } from '@ionic/react'
import { Button, TextField } from '@apeii/mobile-ui'
import { useState } from 'react'
import { AuthHeading, AuthPage } from '../../module/auth/auth-page'

// A3. Not wired to the API yet (ticket 1.7): a valid name goes on to the tabs.
export function CreateFamilyPage() {
  const router = useIonRouter()
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()

  function submit(e: React.FormEvent) {
    e.preventDefault()

    const trimmed = name.trim()

    if (trimmed.length < 1 || trimmed.length > 60) {
      setError('Use 1 to 60 characters')
      return
    }

    setError(undefined)
    router.push('/chat', 'root', 'replace')
  }

  return (
    <AuthPage>
      <AuthHeading
        title="Create your family"
        subtitle="You'll be the parent and can add members next."
      />
      <form className="auth__form" onSubmit={submit} noValidate>
        <TextField
          label="Family name"
          hint="1–60 characters"
          value={name}
          onChange={setName}
          error={error}
        />
        <Button type="submit" fullWidth>
          Continue
        </Button>
      </form>
    </AuthPage>
  )
}
