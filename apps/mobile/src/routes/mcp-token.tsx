import { IonContent, IonModal } from '@ionic/react'
import { Badge, Button, Card, ConfirmSheet, ScreenHeader, Toast } from '@apeii/mobile-ui'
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
        start={
          <Button variant="text" onClick={close}>
            Close
          </Button>
        }
      />
      <IonContent>
        <div className="page">
          <p className="rk-type-body">
            Connect Claude Desktop or another MCP client to your family's tasks and documents.
          </p>
          <div>
            {active && <Badge tone="success">Active</Badge>}
            {!active && <Badge tone="neutral">No token</Badge>}
            {active && <p className="rk-type-body-sm">Last used: never</p>}
          </div>
          {token && (
            <Card>
              <div className="token">
                <p className="rk-type-label">Your token</p>
                <code className="token__value">{token}</code>
                <p className="rk-type-caption">You will not see this again.</p>
                <Button variant="tonal" onClick={copy}>
                  Copy
                </Button>
              </div>
            </Card>
          )}
          {!active && (
            <Button
              fullWidth
              onClick={() => {
                setToken(`rk_${crypto.randomUUID().replaceAll('-', '')}`)
                setActive(true)
              }}
            >
              Create token
            </Button>
          )}
          {active && (
            <Button variant="danger" fullWidth onClick={() => setRevokeOpen(true)}>
              Revoke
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
