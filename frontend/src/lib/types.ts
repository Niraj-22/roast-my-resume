export type Level = 'mild' | 'spicy' | 'brutal'

export interface Fix {
  before: string
  after: string
  why: string
}

export interface Scores {
  clarity: number
  impact: number
  skills: number
  format: number
}

export interface Report {
  /** Missing on the sample, which can't be shared. */
  id?: string
  roast: string[]
  scores: Scores
  total: number
  fixes: Fix[]
  headline: string
  truncated?: boolean
  /** One token per line for the AI voice. Null when today's has run out. */
  voice?: string[] | null
}
