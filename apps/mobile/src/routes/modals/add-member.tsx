import { IonContent, IonModal } from '@ionic/react'
import { Button, Card, ScreenHeader, Segment, TextField, Toggle } from '@apeii/mobile-ui'
import { useState } from 'react'
import { ApiError } from '../../module/api/client'
import { useOnline } from '../../module/api/network'
import { addMember, type Member } from '../../module/family/api'

type AddMemberModalProps = {
  open: boolean
  existing: Member[]
  onClose: () => void
  onSaved: (member: Member) => void
}

type Errors = { name?: string; email?: string; password?: string }

export function AddMemberModal({ open, existing, onClose, onSaved }: AddMemberModalProps) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<'parent' | 'member'>('member')
  const [login, setLogin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string>()
  const [errors, setErrors] = useState<Errors>({})
  const online = useOnline()

  function close() {
    setName('')
    setRole('member')
    setLogin(false)
    setEmail('')
    setPassword('')
    setSaving(false)
    setFormError(undefined)
    setErrors({})
    onClose()
  }

  async function save() {
    const next: Errors = {}

    if (!name.trim()) {
      next.name = 'Enter a name'
    } else if (existing.some((m) => m.displayName.toLowerCase() === name.trim().toLowerCase())) {
      next.name = 'This name is already in your family'
    }

    if (login && !/^\S+@\S+\.\S+$/.test(email)) {
      next.email = 'Enter a valid email address'
    }

    // A password is only needed to create a new account; an existing user keeps their own.
    if (login && password.length > 0 && password.length < 8) {
      next.password = 'Use at least 8 characters'
    }

    setErrors(next)

    if (Object.keys(next).length > 0) return

    setSaving(true)
    setFormError(undefined)

    try {
      const member = await addMember({
        displayName: name.trim(),
        role,
        email: login ? email : undefined,
        password: login && password.length > 0 ? password : undefined,
      })

      onSaved(member)
      close()
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'duplicate-name') {
          setErrors({ name: 'This name is already in your family' })
          return
        }

        if (error.code === 'already-in-family') {
          setErrors({ email: 'This user already belongs to a family' })
          return
        }

        if (error.code === 'no-account') {
          setErrors({
            password: 'No account with this email yet — set a password (8+) to create one',
          })
          return
        }
      }

      setFormError('Could not save the member. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <IonModal isOpen={open} onDidDismiss={close}>
      <ScreenHeader
        title="Add member"
        centered
        start={
          <Button variant="text" onClick={close}>
            Cancel
          </Button>
        }
        end={
          <Button variant="text" onClick={save} disabled={saving || !online} loading={saving}>
            Save
          </Button>
        }
      />
      <IonContent>
        <div className="page page--form">
          <TextField
            label="Display name"
            autocomplete="off"
            value={name}
            onChange={setName}
            error={errors.name}
          />
          <div className="form-group">
            <span className="rk-type-label">Role</span>
            <Segment
              label="Role"
              value={role}
              onChange={setRole}
              items={[
                { value: 'parent', label: 'Parent' },
                { value: 'member', label: 'Member' },
              ]}
            />
          </div>
          <Card>
            <div className="toggle-card">
              <Toggle label="Can sign in" checked={login} onChange={setLogin} />
            </div>
          </Card>
          {login && (
            <>
              <TextField
                label="Email"
                type="email"
                inputMode="email"
                autocomplete="off"
                value={email}
                onChange={setEmail}
                error={errors.email}
              />
              <TextField
                label="Initial password"
                placeholder="Set a password"
                type="password"
                autocomplete="new-password"
                hint="Only for a new account — leave empty if they already have one"
                value={password}
                onChange={setPassword}
                error={errors.password}
              />
            </>
          )}
          {formError && (
            <p className="form-error rk-type-caption" role="alert">
              {formError}
            </p>
          )}
        </div>
      </IonContent>
    </IonModal>
  )
}
