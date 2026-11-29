import * as React from "react"
import { Toast as ToastPrimitive } from "@animate-ui/react/primitives/base-ui/toast"
import { Info, TriangleAlert } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"

// Animate UI's Base UI toast (shadcn layout), placed at the top centre of the screen.
const toast = ToastPrimitive.createToastManager()

function Toast({ className, ...props }: ToastPrimitive.Root.Props) {
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      swipeDirection="up"
      className={cn(
        "group/toast pointer-events-auto absolute inset-x-0 top-0 z-[calc(1000-var(--toast-index))] w-full origin-top rounded-2xl border bg-popover text-popover-foreground shadow-lg will-change-transform outline-none select-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        "[--height:var(--toast-frontmost-height,var(--toast-height))] h-(--height) data-expanded:h-(--toast-height) data-limited:opacity-0",
        className
      )}
      {...props}
    />
  )
}

function ToastIcon({ type }: { type: string | undefined }) {
  if (type === "warning") return <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
  if (type === "info") return <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
  return null
}

function ToastList() {
  const { toasts } = ToastPrimitive.useToastManager()
  return toasts.map((item) => (
    <Toast key={item.id} toast={item}>
      <ToastPrimitive.Content
        data-slot="toast-content"
        className="flex h-full items-start gap-3 overflow-hidden p-4 data-behind:opacity-0 data-expanded:opacity-100"
      >
        <ToastIcon type={item.type} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <ToastPrimitive.Title data-slot="toast-title" className="text-sm font-semibold" />
          <ToastPrimitive.Description data-slot="toast-description" className="text-sm text-muted-foreground" />
          <div className="mt-2 flex justify-end gap-2">
            {/* Base UI hides Close from screen readers (it expects an icon "×"); this one is a labelled button. */}
            <ToastPrimitive.Close data-slot="toast-close" aria-hidden={false} render={<Button variant="ghost" size="sm" />}>
              {(item.data as { closeLabel?: React.ReactNode } | undefined)?.closeLabel ?? "Dismiss"}
            </ToastPrimitive.Close>
            {item.actionProps ? (
              <ToastPrimitive.Action data-slot="toast-action" render={<Button size="sm" />} />
            ) : null}
          </div>
        </div>
      </ToastPrimitive.Content>
    </Toast>
  ))
}

/** Mount once near the root; show toasts anywhere with `toast.add(...)`. */
function Toaster({ children }: { children?: React.ReactNode }) {
  return (
    <ToastPrimitive.Provider toastManager={toast}>
      {children}
      <ToastPrimitive.Portal data-slot="toast-portal">
        <ToastPrimitive.Viewport
          data-slot="toast-viewport"
          className="pointer-events-none fixed inset-x-4 top-4 z-50 mx-auto w-auto max-w-md outline-none"
        >
          <ToastList />
        </ToastPrimitive.Viewport>
      </ToastPrimitive.Portal>
    </ToastPrimitive.Provider>
  )
}

export { Toaster, toast }
