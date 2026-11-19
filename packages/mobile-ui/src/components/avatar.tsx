import { IonAvatar } from '@ionic/react'

export type AvatarProps = {
  name: string
}

/** Initials are decorative: the person's name is always in the row text next to it. */
export function Avatar({ name }: AvatarProps) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? '?'

  return (
    <IonAvatar className="rk-avatar rk-type-label" aria-hidden="true">
      {initial}
    </IonAvatar>
  )
}
