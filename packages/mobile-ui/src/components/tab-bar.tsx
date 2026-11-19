import { IonIcon, IonLabel, IonTabBar, IonTabButton } from '@ionic/react'

export type TabItem = {
  tab: string
  href: string
  label: string
  icon: string
}

export type TabBarProps = {
  tabs: TabItem[]
}

/** Must be rendered inside `IonTabs` (the app owns routing). Active tab: icon and label in primary, pill behind the icon. */
export function TabBar({ tabs }: TabBarProps) {
  return (
    <IonTabBar slot="bottom" className="rk-tabbar">
      {tabs.map((t) => (
        <IonTabButton key={t.tab} tab={t.tab} href={t.href}>
          <span className="rk-tabbar__pill">
            <IonIcon icon={t.icon} aria-hidden="true" />
          </span>
          <IonLabel>{t.label}</IonLabel>
        </IonTabButton>
      ))}
    </IonTabBar>
  )
}
