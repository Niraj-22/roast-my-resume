import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { figure, HL, type MicHandle } from './mic.generated'

export interface MicRef {
  /** Knock the stand, as when a joke lands. */
  knock: (force?: number) => void
}

export function Mic({ className, ref }: { className?: string; ref?: Ref<MicRef> }) {
  const stage = useRef<HTMLDivElement>(null)
  const handle = useRef<MicHandle>(null)

  useEffect(() => {
    const host = stage.current!
    HL.inject(document)
    const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, host)
    const mic = figure.mount({ stage: host, svg, read: { textContent: null } }, figure.range[1])
    handle.current = mic
    return () => {
      mic.destroy()
      svg.remove()
      handle.current = null
    }
  }, [])

  useImperativeHandle(ref, () => ({ knock: (force) => handle.current?.knock(force) }), [])

  return <div ref={stage} data-hairline="mic" aria-hidden="true" className={className} />
}
