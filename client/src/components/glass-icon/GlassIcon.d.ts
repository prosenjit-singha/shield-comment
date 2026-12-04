import type { CSSProperties, FC, MouseEventHandler, ReactNode } from 'react'

/**
 * Types for GlassIcon: one React Bits glass icon (GlassIcons cut down to a single tile, JS + CSS in GlassIcon.jsx).
 * With no href or onClick it renders as decoration (an aria-hidden span).
 */
export interface GlassIconProps {
  icon: ReactNode
  /** Accessible name and the label under the icon; required when href or onClick is set. */
  label?: string
  /** Preset (blue, purple, red, indigo, orange, green, teal, pink, graphite, silver) or a hex/rgb color or linear-gradient. CSS variables don't work: the plate is drawn on a canvas. */
  color?: string
  href?: string
  target?: string
  onClick?: MouseEventHandler<HTMLElement>
  size?: number
  roundness?: number
  refraction?: number
  bevel?: number
  dispersion?: number
  frost?: number
  shine?: number
  tint?: string
  tintOpacity?: number
  iconColor?: string
  plate?: 'tilt' | 'offset' | 'circle' | 'none'
  tilt?: number
  spread?: number
  hover?: 'lift' | 'float' | 'press' | 'none'
  parallax?: number
  labels?: 'hover' | 'always' | 'none'
  intro?: boolean
  theme?: 'dark' | 'light'
  className?: string
  style?: CSSProperties
}

declare const GlassIcon: FC<GlassIconProps>
export default GlassIcon
