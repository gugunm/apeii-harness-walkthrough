import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'
import { BottomSheet, SheetRow } from '@apeii/mobile-ui'
import { cameraOutline, imageOutline } from 'ionicons/icons'

export type PickedPhoto = { blob: Blob; name: string }

type AttachSheetProps = {
  open: boolean
  onClose: () => void
  onPick?: (photo: PickedPhoto) => void
}

// S1. Photos only (docs/decision/0013): PDFs come later. Leaving onPick out keeps the sheet UI-only.
export function AttachSheet({ open, onClose, onPick }: AttachSheetProps) {
  async function pick(source: CameraSource) {
    onClose()

    if (!onPick) return

    try {
      const photo = await Camera.getPhoto({
        source,
        resultType: CameraResultType.Uri,
        quality: 85,
        width: 2000,
        correctOrientation: true,
      })

      if (!photo.webPath) return

      const blob = await (await fetch(photo.webPath)).blob()

      onPick({ blob, name: `photo-${Date.now()}.${photo.format}` })
    } catch {
      // The member closed the camera or gallery without choosing: nothing to upload.
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Add to chat">
      <SheetRow
        icon={cameraOutline}
        label="Camera"
        onPress={() => void pick(CameraSource.Camera)}
      />
      <SheetRow
        icon={imageOutline}
        label="Photo from gallery (max 10 MB)"
        onPress={() => void pick(CameraSource.Photos)}
      />
    </BottomSheet>
  )
}
