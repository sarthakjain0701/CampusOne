import { useLayoutEffect, useRef } from 'react'

// Modules still supply form markup and query their inputs synchronously.
// React owns the host only. A new invocation supplies a fresh keyed body.
export function LegacyModalBody({html}: {html: string}) {
  const host = useRef<HTMLDivElement>(null)
  const populated = useRef(false)
  useLayoutEffect(() => {
    if (!host.current || populated.current) return
    populated.current = true
    host.current.innerHTML = html
    const lucide: {createIcons(options?: {root: HTMLElement}): void} | undefined = window.lucide
    lucide?.createIcons({root:host.current})
  },[html])
  return <div className="modal-body" id="modal-body" ref={host} />
}
