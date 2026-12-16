import { defineTheme } from '@astryxdesign/core/theme'

// The colours themselves live in tokens.css.

/** A club just before the set: oxblood velvet, one tungsten bulb. It only draws dark. */
export const colorModes = ['dark']

const velvet = 'var(--velvet)'
const curtain = 'var(--curtain)'
const plush = 'var(--plush)'
const seam = 'var(--seam)'
const rail = 'var(--rail)'
const ink = 'var(--ink)'
const dim = 'var(--dim)'
const bulb = 'var(--bulb)'
const wince = 'var(--wince)'
const applause = 'var(--applause)'

export const clubTheme = defineTheme({
  name: 'club',
  typography: {
    scale: { base: 16, ratio: 1.25 },
    body: { family: 'Onest Variable', fallbacks: 'ui-sans-serif, sans-serif' },
    heading: { family: 'Dela Gothic One', fallbacks: 'Impact, sans-serif', weight: '400' },
  },
  radius: { base: 4, multiplier: 1 },
  tokens: {
    '--color-background-body': velvet,
    '--color-background-surface': curtain,
    '--color-background-card': curtain,
    '--color-background-popover': plush,
    '--color-background-muted': plush,
    '--color-neutral': plush,
    '--color-track': velvet,
    '--color-text-primary': ink,
    '--color-text-secondary': dim,
    '--color-text-disabled': rail,
    '--color-text-accent': bulb,
    '--color-text-error': wince,
    '--color-text-success': applause,
    '--color-icon-primary': ink,
    '--color-icon-secondary': dim,
    '--color-icon-accent': bulb,
    '--color-icon-error': wince,
    '--color-icon-success': applause,
    '--color-accent': bulb,
    '--color-accent-muted': seam,
    '--color-on-accent': velvet,
    '--color-border': seam,
    '--color-border-emphasized': rail,
    '--color-border-control': rail,
    '--color-border-error': wince,
    '--color-border-success': applause,
    '--color-error': wince,
    '--color-on-error': velvet,
    '--color-success': applause,
    '--color-on-success': velvet,
    '--focus-outline-color': bulb,
    '--size-element-md': '46px',
    '--size-element-lg': '54px',
  },
  components: {
    button: { 'size:lg': { paddingInline: '24px' }, 'size:md': { paddingInline: '18px' } },
    'segmented-control-item': { selected: { backgroundColor: bulb, color: velvet } },
  },
})
