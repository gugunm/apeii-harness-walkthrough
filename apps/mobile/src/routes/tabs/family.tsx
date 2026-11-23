import { IonContent, IonIcon, IonPage } from '@ionic/react'
import {
  Avatar,
  Badge,
  ConfirmSheet,
  EmptyState,
  ListGroup,
  ListRow,
  ListSection,
  Logo,
  OfflineBanner,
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
import { useEffect, useState } from 'react'
import { signOut } from '../../module/auth/api'
import { useOnline } from '../../module/api/network'
import {
  getMyFamily,
  listMembers,
  removeMember,
  type Member,
  type MyFamily,
} from '../../module/family/api'
import { AddMemberModal } from '../modals/add-member'
import { McpTokenModal } from '../modals/mcp-token'

type FamilyPageProps = {
  onSignedOut: () => void
}

export function FamilyPage({ onSignedOut }: FamilyPageProps) {
  const [family, setFamily] = useState<MyFamily | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [addOpen, setAddOpen] = useState(false)
  const [mcpOpen, setMcpOpen] = useState(false)
  const [removing, setRemoving] = useState<Member | null>(null)
  const online = useOnline()

  const isParent = family?.role === 'parent'
  const parentCount = members.filter((m) => m.role === 'parent').length

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const [loadedFamily, loadedMembers] = await Promise.all([getMyFamily(), listMembers()])

        if (!active) return

        setFamily(loadedFamily)
        setMembers(loadedMembers)
      } catch {
        // A 401 falls back to sign-in globally; other errors leave the list empty.
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [])

  async function handleSignOut() {
    await signOut()
    onSignedOut()
  }

  async function confirmRemove() {
    const target = removing
    setRemoving(null)

    if (!target) return

    try {
      await removeMember(target.id)
      setMembers((all) => all.filter((m) => m.id !== target.id))
    } catch {
      // The remove failed (for example the last parent): refetch so the list shows the truth.
      try {
        setMembers(await listMembers())
      } catch {
        // Offline: the stale list stays; the next visit refetches.
      }
    }
  }

  return (
    <IonPage>
      <ScreenHeader
        title={family?.name ?? 'Family'}
        subtitle={`${members.length} members · ${parentCount} parents`}
        start={
          <span className="family__logo">
            <Logo variant="mark" size={30} />
          </span>
        }
      />
      <IonContent>
        {!online && <OfflineBanner />}
        <div className="page page--family">
          {family === null && !loading ? (
            <EmptyState
              icon={peopleOutline}
              title="No family yet"
              hint="Create your family to add members"
            />
          ) : (
            <ListSection
              title="Members"
              action={
                isParent
                  ? { label: 'Add', icon: addOutline, onPress: () => setAddOpen(true) }
                  : undefined
              }
            >
              {!loading && members.length === 0 && (
                <EmptyState
                  icon={peopleOutline}
                  title="Just you so far"
                  hint="Add your family so you can assign tasks to them"
                />
              )}
              <ListGroup>
                {members.map((m) =>
                  m.isOwner ? (
                    <ListRow
                      key={m.id}
                      leading={<Avatar name={m.displayName} />}
                      title={m.displayName}
                      subtitle={m.role}
                      trailing={<Badge tone="primary">Owner</Badge>}
                    />
                  ) : (
                    <SwipeRow
                      key={m.id}
                      actions={
                        isParent
                          ? [
                              {
                                label: 'Remove',
                                icon: trashOutline,
                                tone: 'danger',
                                onPress: () => setRemoving(m),
                              },
                            ]
                          : []
                      }
                    >
                      <ListRow
                        leading={<Avatar name={m.displayName} />}
                        title={m.displayName}
                        subtitle={m.role}
                        onPress={isParent ? () => setRemoving(m) : undefined}
                        trailing={
                          m.hasLogin ? (
                            <Badge tone="success" icon={checkmarkOutline}>
                              Can sign in
                            </Badge>
                          ) : (
                            <Badge tone="neutral">No login</Badge>
                          )
                        }
                      />
                    </SwipeRow>
                  ),
                )}
              </ListGroup>
            </ListSection>
          )}
          <ListGroup>
            <ListRow
              leading={<IonIcon className="family__icon" icon={notificationsOutline} />}
              title="Notifications"
              trailing={<span className="rk-type-body-sm">On</span>}
              chevron
              onPress={() => {}}
            />
            {isParent && (
              <ListRow
                leading={<IonIcon className="family__icon" icon={keyOutline} />}
                title="MCP access"
                chevron
                onPress={() => setMcpOpen(true)}
              />
            )}
            <div className="family__signout">
              <ListRow
                leading={<IonIcon className="family__icon" icon={logOutOutline} />}
                title="Sign out"
                onPress={handleSignOut}
              />
            </div>
          </ListGroup>
        </div>
      </IonContent>
      <AddMemberModal
        open={addOpen}
        existing={members}
        onClose={() => setAddOpen(false)}
        onSaved={(member) => setMembers((all) => [...all, member])}
      />
      <McpTokenModal open={mcpOpen} onClose={() => setMcpOpen(false)} />
      <ConfirmSheet
        open={removing !== null}
        title={`Remove ${removing?.displayName ?? ''}?`}
        detail="They will no longer be part of this family."
        confirmLabel="Remove"
        destructive
        disabled={!online}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
    </IonPage>
  )
}
