import { createFileRoute } from '@tanstack/react-router'
import { ThemePreview } from '@/components/theme-preview/theme-preview'

/** Glass theme with the brand tokens from globals.css. */
export const Route = createFileRoute('/theme-preview')({
  head: () => ({ meta: [{ title: 'Theme preview' }] }),
  component: ThemePreview,
})
