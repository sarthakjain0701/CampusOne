import { createElement, type CSSProperties, type SyntheticEvent } from 'react'

type IconNode = [string, Record<string, string>][]
type IconProps = { name: string; title?: string; onClick?: (event: React.MouseEvent) => void; id?: string; className?: string; style?: CSSProperties }

// Read the loaded Lucide paths directly. Its document-wide createIcons()
// replaces data-lucide nodes, which would detach React's button children.
export function Icon({name, className, ...props}: IconProps) {
  const icons: ({icons?: Record<string, IconNode>} & Window['lucide']) | undefined = window.lucide
  const key = name.split('-').map(part => part[0].toUpperCase() + part.slice(1)).join('')
  const paths = icons?.icons?.[key]
  if (!paths) return <i className={className} {...props} />
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    aria-hidden="true" className={['lucide', 'lucide-' + name, className].filter(Boolean).join(' ')} {...props}>
    {paths.map(([tag, attrs], index) => createElement(tag, {...attrs, key:index}))}
  </svg>
}

export function logoFallback(event: SyntheticEvent<HTMLImageElement>) {
  const image = event.currentTarget
  const path = 'assets/logo/poornima_logo_transparent.png'
  if (image.getAttribute('src') !== path) image.src = path
}
