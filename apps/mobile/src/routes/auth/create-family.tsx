import { useIonRouter } from '@ionic/react'
import { Button, TextField } from '@apeii/mobile-ui'
import { useState } from 'react'
import { AuthHeading, AuthPage } from '../../module/auth/auth-page'
import { ApiError } from '../../module/api/client'
import { useOnline } from '../../module/api/network'
import { createFamily, getMyFamily } from '../../module/family/api'

type CreateFamilyPageProps = {
  onCreated: () => void
}

export function CreateFamilyPage({ onCreated }: CreateFamilyPageProps) {
  const router = useIonRouter()
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>()
  const online = useOnline()

  async function submit(e: React.FormEvent) {
    e.preventDefault()

    // Offline: the banner explains why the button is disabled.
    if (!online) return

    const trimmed = name.trim()

    if (trimmed.length < 1 || trimmed.length > 60) {
      setError('Use 1 to 60 characters')
      return
    }

    setLoading(true)
    setError(undefined)

    try {
      // The account may already have a family (sign-in without one, or a double submit).
      const existing = await getMyFamily()

      if (existing === null) {
        await createFamily(trimmed)
      }

      onCreated()
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        onCreated()
        return
      }

      setError(caught instanceof Error ? caught.message : 'Could not create the family. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthPage onBack={router.canGoBack() ? () => router.goBack() : undefined}>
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
        <Button type="submit" fullWidth loading={loading} disabled={!online}>
          Continue
        </Button>
      </form>
    </AuthPage>
  )
}
