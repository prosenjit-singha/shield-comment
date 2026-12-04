import type { CSSProperties, FC, MouseEventHandler, ReactNode } from 'react'

/** Types for the React Bits GlassIcons component (JS + CSS variant, kept verbatim in GlassIcons.jsx). */
export interface GlassIconsItem {
  icon: ReactNode
  label: string
  /** Preset (blue, purple, red, indigo, orange, green, teal, pink, graphite, silver) or any CSS color/linear-gradient. */
  color?: string
  href?: string
  target?: string
  onClick?: MouseEventHandler<HTMLElement>
  id?: string | number
  className?: string
}

export interface GlassIconsProps {
  items?: GlassIconsItem[]
  size?: number
  gap?: number
  columns?: number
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

declare const GlassIcons: FC<GlassIconsProps>
export default GlassIcons
