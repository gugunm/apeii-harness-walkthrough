import { IonIcon } from '@ionic/react'
import type { Tone } from './badge'

export type IconTileProps = {
  icon: string
  tone?: Tone
  size?: 'md' | 'lg'
}

/** Decorative tinted square with an icon: document rows, proposal cards, empty states. */
export function IconTile({ icon, tone = 'primary', size = 'md' }: IconTileProps) {
  return (
    <span className={`rk-tile rk-tile--${tone} rk-tile--${size}`} aria-hidden="true">
      <IonIcon icon={icon} />
    </span>
  )
}
