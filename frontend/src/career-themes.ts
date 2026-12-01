import type { CSSProperties } from 'react'
import { Server, Shield, CircuitBoard, Cross, Dna, Microscope, FileText, Network, Wrench, Pencil, Camera, Sprout, Database, Gamepad2, TestTube, Heart, Landmark, PenLine, Scroll, Hammer, Building2, Coins, Presentation, BookMarked, Lightbulb, Frame, Video, Map as MapIcon, Telescope, Binary, Flower2, TreePine, Droplets, Wifi, Monitor, Bandage, Activity, Library, ClipboardList, Layers, ChartPie, Users, School, HeartHandshake, Aperture, Radio, History, Triangle, Shell, Sun } from 'lucide-react'
import { trails, type Trail } from './trails'

type Palette = {
  background: string
  lights: readonly [string, string, string]
  ink: string
}

export interface CareerThemeConfig {
  id: Trail['id']
  primary: string
  secondary: string
  accent: string
  icons: Trail['icons'][number][]
  light: Palette
  dark: Palette
}

const palettes = {
  tecnologia: ['#123c85', '#155b82', '#23bedc', [Server, Shield, CircuitBoard, Database, Network, Gamepad2, Wifi, Monitor]],
  saude: ['#075d4e', '#136965', '#46d8bd', [Cross, Dna, Microscope, Heart, TestTube, Bandage, Activity]],
  direito: ['#621d3b', '#76384a', '#d8aa59', [FileText, Landmark, PenLine, Scroll, Library, ClipboardList]],
  engenharia: ['#78370f', '#8a4215', '#ec9b3b', [Wrench, Hammer, Building2, Layers]],
  negocios: ['#174c61', '#236786', '#79c8e9', [Coins, Building2, Presentation, ChartPie]],
  educacao: ['#354087', '#4d4ba1', '#aa9af5', [Presentation, BookMarked, Lightbulb, School]],
  psicologia: ['#533181', '#6a3999', '#be9aef', [Network, Lightbulb, Heart, HeartHandshake]],
  design: ['#782460', '#80366e', '#f98fca', [Pencil, Frame, Lightbulb, Aperture]],
  comunicacao: ['#852f29', '#933c31', '#fb9472', [Camera, Video, Presentation, Radio]],
  humanas: ['#594028', '#765027', '#d7aa67', [FileText, MapIcon, BookMarked, History, Users]],
  exatas: ['#263680', '#354796', '#6bd3ee', [Telescope, Binary, TestTube, Triangle]],
  biologicas: ['#14563e', '#226848', '#8fddb1', [TestTube, Flower2, TreePine, Shell]],
  agrarias: ['#38491f', '#4f5a2a', '#acbc70', [Sprout, Droplets, TreePine, Sun]],
} as const

function mix(color: string, amount: number, base: string) {
  return 'color-mix(in srgb, ' + color + ' ' + amount + '%, ' + base + ')'
}

const themes = new Map<string, CareerThemeConfig>(trails.map((trail) => {
  const [primary, secondary, accent, extra] = palettes[trail.id]
  const light: Palette = {
    background: mix(accent, 13, '#fafcff'),
    lights: [mix(primary, 25, 'white'), mix(accent, 38, 'white'), mix(secondary, 23, 'white')],
    ink: primary,
  }
  const dark: Palette = {
    background: mix(primary, 24, '#090e24'),
    lights: [mix(primary, 85, 'transparent'), mix(secondary, 75, 'transparent'), mix(accent, 43, 'transparent')],
    ink: mix(accent, 50, 'white'),
  }
  return [trail.id, { id: trail.id, primary, secondary, accent, icons: [...new Set([...trail.icons, ...extra])], light, dark }]
}))

export function careerTheme(id?: string) {
  return id ? themes.get(id) : undefined
}

export function themeStyle(theme: CareerThemeConfig | undefined, dark: boolean): CSSProperties | undefined {
  if (!theme) return undefined
  const palette = dark ? theme.dark : theme.light
  const [first, second, third] = palette.lights
  return {
    '--trail': theme.primary,
    '--career-secondary': theme.secondary,
    '--career-accent': theme.accent,
    '--scene': palette.background,
    '--scene-gradient': 'linear-gradient(155deg, ' + palette.background + ', ' + mix(theme.accent, dark ? 12 : 18, palette.background) + ')',
    '--blue-glow': first,
    '--violet-glow': second,
    '--cyan-glow': third,
    '--ambient-ink': palette.ink,
    '--focus': palette.ink,
    '--accent-text': palette.ink,
    '--selected': mix(theme.accent, 24, dark ? '#141b30' : 'white'),
    '--glass': mix(theme.primary, dark ? 22 : 5, dark ? '#11182ddd' : '#ffffffdf'),
    '--surface': mix(theme.primary, dark ? 24 : 5, dark ? '#151c30' : 'white'),
    '--border': mix(theme.secondary, dark ? 53 : 28, dark ? '#52617c' : 'white'),
    '--edge': mix(theme.accent, dark ? 30 : 18, dark ? '#5b678a55' : 'white'),
    '--shadow': '0 18px 54px ' + mix(theme.primary, dark ? 29 : 19, 'transparent'),
    '--button-gradient': 'linear-gradient(110deg, ' + theme.primary + ', ' + theme.secondary + ')',
  } as CSSProperties
}
