import { useLayoutEffect, useRef } from 'react'
import { router, type Screen } from '../routing/router'

function fill(node: HTMLElement, html: string) {
  // Only the descendants of these childless hosts are legacy-owned.
  node.innerHTML = html
  const lucide: {createIcons(options?: {root: HTMLElement}): void} | undefined = window.lucide
  lucide?.createIcons({root: node})
}

function disposeCharts(node: HTMLElement) {
  node.querySelectorAll('canvas').forEach(canvas => window.Chart?.getChart(canvas)?.destroy())
}

export function LegacyViewHost({className, content}: {
  className: string; content: Screen['content']
}) {
  const host = useRef<HTMLElement>(null)
  const committed = useRef<Screen['content'] | null>(null)
  useLayoutEffect(() => {
    const node = host.current
    if (!node) return
    // A StrictMode effect replay preserves the node and visit. A real
    // refresh gets a fresh content object even if the HTML is identical.
    if (committed.current !== content) {
      disposeCharts(node)
      if (content.html === null) return
      fill(node, content.html)
      committed.current = content
      router.postRenderView()
    }
    return () => {
      queueMicrotask(() => { if (!node.isConnected) disposeCharts(node) })
    }
  }, [content])
  return <main ref={host} className={className} id="view-container" />
}
