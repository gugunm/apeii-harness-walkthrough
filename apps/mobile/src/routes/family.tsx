import { IonContent, IonPage, useIonRouter } from '@ionic/react'
import {
  Avatar,
  Badge,
  Button,
  ConfirmSheet,
  EmptyState,
  IconTile,
  ListGroup,
  ListRow,
  ListSection,
  ScreenHeader,
  SwipeRow,
} from '@apeii/mobile-ui'
import {
  addOutline,
  checkmarkOutline,
  keyOutline,
  logOutOutline,
  notificationsOutline,
  peopleOutline,
  trashOutline,
} from 'ionicons/icons'
import { useState } from 'react'
import { sampleMembers, type Member } from '../module/family/sample'
import { AddMemberModal } from './add-member'
import { McpTokenModal } from './mcp-token'

export function FamilyPage() {
  const router = useIonRouter()
  const [members, setMembers] = useState(sampleMembers)
  const [addOpen, setAddOpen] = useState(false)
  const [mcpOpen, setMcpOpen] = useState(false)
  const [removing, setRemoving] = useState<Member | null>(null)

  return (
    <IonPage>
      <ScreenHeader
        title="Family: Keluarga Hadi"
        end={
          <Button variant="text" icon={addOutline} onClick={() => setAddOpen(true)}>
            Add
          </Button>
        }
      />
      <IonContent>
        <div className="page">
          <ListSection title="Members">
            {members.length === 1 && (
              <EmptyState
                icon={peopleOutline}
                title="Just you so far"
                hint="Add your family so you can assign tasks to them"
              />
            )}
            <ListGroup>
              {members.map((m) => (
                <SwipeRow
                  key={m.id}
                  actions={[
                    {
                      label: 'Remove',
                      icon: trashOutline,
                      tone: 'danger',
                      onPress: () => setRemoving(m),
                    },
                  ]}
                >
                  <ListRow
                    leading={<Avatar name={m.name} />}
                    title={m.name}
                    subtitle={m.role}
                    trailing={
                      m.login ? (
                        <Badge tone="success" icon={checkmarkOutline}>
                          Can sign in
                        </Badge>
                      ) : (
                        <Badge tone="neutral">No login</Badge>
                      )
                    }
                  />
                </SwipeRow>
              ))}
            </ListGroup>
          </ListSection>
          <ListGroup>
            <ListRow
              leading={<IconTile icon={notificationsOutline} />}
              title="Notifications"
              trailing={<Badge tone="success">On</Badge>}
            />
            <ListRow
              leading={<IconTile icon={keyOutline} />}
              title="MCP access"
              chevron
              onPress={() => {}}
            />
            <ListRow
              leading={<IconTile icon={logOutOutline} tone="danger" />}
              title="Sign out"
              onPress={() => router.push('/signin', 'root', 'replace')}
            />
          </ListGroup>
        </div>
      </IonContent>
      <AddMemberModal
        open={addOpen}
        existing={members}
        onClose={() => setAddOpen(false)}
        onSave={(m) => {
          setMembers((all) => [...all, m])
          setAddOpen(false)
        }}
      />
      <McpTokenModal open={mcpOpen} onClose={() => setMcpOpen(false)} />
      <ConfirmSheet
        open={removing !== null}
        title={`Remove ${removing?.name ?? ''}?`}
        detail="They will no longer be part of this family."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          setMembers((all) => all.filter((m) => m.id !== removing?.id))
          setRemoving(null)
        }}
        onCancel={() => setRemoving(null)}
      />
    </IonPage>
  )
}
