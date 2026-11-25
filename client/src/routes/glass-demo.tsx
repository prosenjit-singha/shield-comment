import { createFileRoute } from '@tanstack/react-router'
import { ThemePreview } from '@/components/theme-preview/theme-preview'
import glassDemoCss from '../glass-demo.css?url'

/** TEMP: the same page with the reference-design colours (glass-demo.css, light only) for matching against the image. */
export const Route = createFileRoute('/glass-demo')({
  head: () => ({
    meta: [{ title: 'Glass demo' }],
    links: [{ rel: 'stylesheet', href: glassDemoCss }],
  }),
  component: ThemePreview,
})
