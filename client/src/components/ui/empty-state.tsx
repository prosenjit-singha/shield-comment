import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '@/components/ui/card'
import { cn } from 'cn'

/**
 * Empty state (an `inner` card, so it sits inside a glass section). Follow the project's empty-state
 * rules: an icon, a friendly title, a body that says what to do next, one main action, and starter
 * content (`children`, e.g. ready-made examples) when it helps the user begin at once.
 */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  children,
  testId,
  className,
}: {
  icon: LucideIcon
  title: string
  body: ReactNode
  action?: ReactNode
  children?: ReactNode
  testId?: string
  className?: string
}) {
  return (
    <Card variant="inner" data-testid={testId} className={cn('items-center gap-5 rounded-xl px-6 py-10 text-center', className)}>
      <span className="relative flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Icon className="size-7" aria-hidden />
      </span>
      <div className="flex max-w-md flex-col gap-1.5">
        <h3 className="text-lg font-semibold text-balance">{title}</h3>
        <p className="text-sm text-pretty text-muted-foreground">{body}</p>
      </div>
      {action}
      {children}
    </Card>
  )
}
