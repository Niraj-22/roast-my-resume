export interface MicHandle {
  set(reach: number): void
  knock(force?: number): void
  destroy(): void
}
export const HL: {
  inject(root: Document): void
  mk(tag: string, attrs: Record<string, string>, parent: Element): SVGSVGElement
}
export const figure: {
  name: string
  means: string
  range: [number, number, number]
  mount(host: { stage: HTMLElement; svg: SVGSVGElement; read: { textContent: string | null } }, value: number): MicHandle
}
