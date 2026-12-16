import { defineTheme } from '@astryxdesign/core/theme'

// The colours themselves live in tokens.css.

/** An editor's desk: a white sheet and one blue pencil. It only draws light. */
export const colorModes = ['light']

const paper = 'var(--paper)'
const sheet = 'var(--sheet)'
const wash = 'var(--wash)'
const washDeep = 'var(--wash-deep)'
const line = 'var(--line)'
const rail = 'var(--rail)'
const ink = 'var(--ink)'
const dim = 'var(--dim)'
const pencil = 'var(--pencil)'
const onPencil = 'var(--on-pencil)'
const wrong = 'var(--wrong)'
const right = 'var(--right)'

export const pencilTheme = defineTheme({
  name: 'pencil',
  typography: {
    scale: { base: 16, ratio: 1.2 },
    body: { family: 'Albert Sans Variable', fallbacks: 'ui-sans-serif, sans-serif' },
    heading: { family: 'Albert Sans Variable', fallbacks: 'ui-sans-serif, sans-serif', weight: '750' },
  },
  radius: { base: 5, multiplier: 1 },
  tokens: {
    '--color-background-body': paper,
    '--color-background-surface': sheet,
    '--color-background-card': sheet,
    '--color-background-popover': sheet,
    '--color-background-muted': wash,
    '--color-neutral': wash,
    '--color-track': washDeep,
    '--color-text-primary': ink,
    '--color-text-secondary': dim,
    '--color-text-disabled': rail,
    '--color-text-accent': pencil,
    '--color-text-error': wrong,
    '--color-text-success': right,
    '--color-icon-primary': ink,
    '--color-icon-secondary': dim,
    '--color-icon-accent': pencil,
    '--color-icon-error': wrong,
    '--color-icon-success': right,
    '--color-accent': pencil,
    '--color-accent-muted': wash,
    '--color-on-accent': onPencil,
    '--color-border': line,
    '--color-border-emphasized': rail,
    '--color-border-control': rail,
    '--color-border-error': wrong,
    '--color-border-success': right,
    '--color-error': wrong,
    '--color-on-error': onPencil,
    '--color-success': right,
    '--color-on-success': onPencil,
    '--focus-outline-color': pencil,
    '--size-element-md': '46px',
    '--size-element-lg': '54px',
  },
  components: {
    button: {
      base: { fontWeight: '650' },
      'size:lg': { paddingInline: '24px' },
      'size:md': { paddingInline: '20px' },
    },
    'segmented-control-item': { selected: { backgroundColor: pencil, color: onPencil } },
  },
})
