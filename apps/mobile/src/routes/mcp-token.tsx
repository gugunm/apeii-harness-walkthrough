import { IonContent, IonIcon, IonModal } from '@ionic/react'
import { Button, Card, ConfirmSheet, IconTile, ScreenHeader, Toast } from '@apeii/mobile-ui'
import { copyOutline, keyOutline } from 'ionicons/icons'
import { useState } from 'react'

type McpTokenModalProps = {
  open: boolean
  onClose: () => void
}

// M3. Local only: the token is a random string shown once, nothing is stored or sent.
export function McpTokenModal({ open, onClose }: McpTokenModalProps) {
  const [active, setActive] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const [revokeOpen, setRevokeOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  function close() {
    setToken(null)
    onClose()
  }

  async function copy() {
    if (!token) return

    await navigator.clipboard?.writeText(token)
    setCopied(true)
  }

  return (
    <IonModal isOpen={open} onDidDismiss={close}>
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
            Give an MCP client like Claude Desktop read and write access to this family's data with
            a private token.
          </p>
          <Card>
            <div className="mcp__status">
              <IconTile icon={keyOutline} tone={active ? 'success' : 'neutral'} />
              <div>
                <p className="mcp__status-title">{active ? 'Token active' : 'No token yet'}</p>
                <p className="rk-type-body-sm mcp__status-sub">
                  {active ? 'Last used: never' : 'Create one to connect a client'}
                </p>
              </div>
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
          {!active && (
            <Button
              fullWidth
              onClick={() => {
                setToken(`rukn_${crypto.randomUUID().replaceAll('-', '')}`)
                setActive(true)
              }}
            >
              Create token
            </Button>
          )}
          {active && (
            <Button variant="danger" fullWidth onClick={() => setRevokeOpen(true)}>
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
        onConfirm={() => {
          setActive(false)
          setToken(null)
          setRevokeOpen(false)
        }}
        onCancel={() => setRevokeOpen(false)}
      />
      <Toast open={copied} message="Copied" onDismiss={() => setCopied(false)} />
    </IonModal>
  )
}
