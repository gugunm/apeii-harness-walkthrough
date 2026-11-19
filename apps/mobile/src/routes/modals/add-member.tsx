import { IonContent, IonModal } from '@ionic/react'
import { Button, Card, ScreenHeader, Segment, TextField, Toggle } from '@apeii/mobile-ui'
import { useState } from 'react'
import type { Member } from '../../module/family/sample'

type AddMemberModalProps = {
  open: boolean
  existing: Member[]
  onClose: () => void
  onSave: (member: Member) => void
}

type Errors = { name?: string; email?: string; password?: string }

// M2. Local only: saving adds the member to the T4 list, nothing is sent to the API yet.
export function AddMemberModal({ open, existing, onClose, onSave }: AddMemberModalProps) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<'parent' | 'member'>('member')
  const [login, setLogin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>({})

  function close() {
    setName('')
    setRole('member')
    setLogin(false)
    setEmail('')
    setPassword('')
    setErrors({})
    onClose()
  }

  function save() {
    const next: Errors = {}

    if (!name.trim()) next.name = 'Enter a name'
    else if (existing.some((m) => m.name.toLowerCase() === name.trim().toLowerCase()))
      next.name = 'This name is already in your family'

    if (login && !/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address'

    if (login && password.length < 8) next.password = 'Use at least 8 characters'

    setErrors(next)

    if (Object.keys(next).length > 0) return

    onSave({ id: Date.now(), name: name.trim(), role, login })
    close()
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
          <Button variant="text" onClick={save}>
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
                hint="At least 8 characters"
                value={password}
                onChange={setPassword}
                error={errors.password}
              />
            </>
          )}
        </div>
      </IonContent>
    </IonModal>
  )
}
