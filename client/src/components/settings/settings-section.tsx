import { useId, type ReactNode } from 'react'
import { Card } from '@/components/ui/card'

/** Glass section for `/settings/*`: the title sits on the glass, the children are `inner` cards (never glass). */
export function SettingsSection({ title, action, testId, children }: { title: string; action?: ReactNode; testId?: string; children: ReactNode }) {
  const id = useId()
  return (
    <Card role="region" aria-labelledby={id} data-testid={testId} className="gap-0 rounded-2xl p-2">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3 px-4 pt-3.5 pb-4">
        <h2 id={id} className="text-xl font-medium text-foreground">
          {title}
        </h2>
        {action}
      </div>
      <div className="flex flex-col gap-2.5">{children}</div>
    </Card>
  )
}

/** Neutral icon / initials tile inside an inner card. */
export const TILE_CLASS = 'grid size-10 shrink-0 place-items-center rounded-lg bg-foreground/6 text-sm font-medium [&>svg]:size-4'
