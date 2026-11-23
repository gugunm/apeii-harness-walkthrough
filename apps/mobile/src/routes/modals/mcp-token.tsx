import { IonContent, IonIcon, IonModal, IonSpinner } from '@ionic/react'
import { Button, Card, ConfirmSheet, IconTile, ScreenHeader, Toast } from '@apeii/mobile-ui'
import { copyOutline, keyOutline } from 'ionicons/icons'
import { useState } from 'react'
import {
  createMcpToken,
  getMcpTokenStatus,
  revokeMcpToken,
  type McpTokenStatus,
} from '../../module/family/api'

type McpTokenModalProps = {
  open: boolean
  onClose: () => void
}

function lastUsed(status: McpTokenStatus): string {
  if (!status.lastUsedAt) return 'Last used: never'

  const when = new Date(status.lastUsedAt).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

  return `Last used: ${when}`
}

// M3. The API stores only the token's hash, so the plain token is shown once, right after create.
export function McpTokenModal({ open, onClose }: McpTokenModalProps) {
  const [status, setStatus] = useState<McpTokenStatus | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [revokeOpen, setRevokeOpen] = useState(false)
  const [toast, setToast] = useState('')

  async function load() {
    try {
      setStatus(await getMcpTokenStatus())
    } catch {
      setToast('Could not load MCP access')
    }
  }

  function close() {
    setToken(null)
    setStatus(null)
    onClose()
  }

  async function create() {
    setBusy(true)

    try {
      setToken(await createMcpToken())
      await load()
    } catch {
      setToast('Could not create a token')
    } finally {
      setBusy(false)
    }
  }

  async function revoke() {
    setRevokeOpen(false)
    setBusy(true)

    try {
      await revokeMcpToken()
      setToken(null)
      await load()
    } catch {
      setToast('Could not revoke the token')
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    if (!token) return

    await navigator.clipboard?.writeText(token)
    setToast('Copied')
  }

  const active = status?.active ?? false

  return (
    <IonModal isOpen={open} onWillPresent={() => void load()} onDidDismiss={close}>
      <ScreenHeader
        title="MCP access"
        centered
        start={
          <Button variant="text" onClick={close}>
            Cancel
          </Button>
        }
      />
      <IonContent>
        <div className="page page--form">
          <p className="mcp__intro rk-type-body-sm">
            Let an MCP client like Claude Desktop use this family's shared tasks and documents with
            a private token.
          </p>
          <Card>
            <div className="mcp__status">
              <IconTile icon={keyOutline} tone={active ? 'success' : 'neutral'} />
              <div>
                <p className="mcp__status-title">{active ? 'Token active' : 'No token yet'}</p>
                <p className="rk-type-body-sm mcp__status-sub">
                  {status?.active ? lastUsed(status) : 'Create one to connect a client'}
                </p>
              </div>
              {status === null && <IonSpinner name="crescent" aria-label="Loading" />}
            </div>
          </Card>
          {token && (
            <div className="mcp__warning">
              <p className="mcp__warning-title">Copy it now — you will not see this again</p>
              <div className="mcp__token">
                <code className="mcp__token-value">{token}</code>
                <button type="button" className="mcp__copy rk-focusable" onClick={copy}>
                  <IonIcon icon={copyOutline} aria-hidden="true" />
                  Copy
                </button>
              </div>
            </div>
          )}
          {status && !active && (
            <Button fullWidth disabled={busy} onClick={() => void create()}>
              Create token
            </Button>
          )}
          {active && (
            <Button variant="danger" fullWidth disabled={busy} onClick={() => setRevokeOpen(true)}>
              Revoke token
            </Button>
          )}
        </div>
      </IonContent>
      <ConfirmSheet
        open={revokeOpen}
        title="Revoke this token?"
        detail="Apps using it will stop working."
        confirmLabel="Revoke"
        destructive
        onConfirm={() => void revoke()}
        onCancel={() => setRevokeOpen(false)}
      />
      <Toast open={toast !== ''} message={toast} onDismiss={() => setToast('')} />
    </IonModal>
  )
}
