import { IonFab, IonFabButton, IonIcon } from '@ionic/react'
import { addOutline } from 'ionicons/icons'

export type FabProps = {
  /** Accessible name, for example "Add document". */
  label: string
  onPress: () => void
  icon?: string
}

export function Fab({ label, onPress, icon = addOutline }: FabProps) {
  return (
    <IonFab className="rk-fab" slot="fixed" vertical="bottom" horizontal="end">
      <IonFabButton aria-label={label} onClick={onPress}>
        <IonIcon icon={icon} aria-hidden="true" />
      </IonFabButton>
    </IonFab>
  )
}
