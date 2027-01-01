import { useEffect, useRef, useState } from 'react'

type Page<C> = { rows:DocumentFields[]; lastDoc:C|null; hasMore:boolean }
export function useRoster<C=QueryDocument>(fetchPage:(cursor:C|null,append:boolean)=>Promise<Page<C>>) {
  const [rows,setRows] = useState<DocumentFields[]>([])
  const cache = useRef<DocumentFields[]>([])
  const [menu,setMenu] = useState<string>()
  const [drawer,setDrawer] = useState<React.ReactNode>(null)
  const [loading,setLoading] = useState(true)
  const [more,setMore] = useState(false)
  const [hasMore,setHasMore] = useState(false)
  const [error,setError] = useState<string>()
  const active = useRef(false)
  const cursor = useRef<C|null>(null)
  const pending = useRef(false)
  const reload = useRef(false)
  async function load(append=false) {
    if (!active.current) return
    if (pending.current) {
      if (!append) reload.current = true
      return
    }
    pending.current = true
    if (append) setMore(true)
    else {
      cursor.current = null
      cache.current = []
      setLoading(true)
      setHasMore(false)
      setError(undefined)
    }
    try {
      const result = await fetchPage(cursor.current,append)
      if (!active.current) return
      cursor.current = result.lastDoc
      cache.current = [...cache.current,...result.rows]
      setRows(cache.current)
      setHasMore(result.hasMore)
      setMenu(undefined)
    } catch (e) {
      if (!active.current) return
      const message = e instanceof Error ? e.message : String(e)
      if (append) UIService.showToast(message,'danger')
      else setError(message)
    } finally {
      pending.current = false
      if (active.current) {
        setLoading(false)
        setMore(false)
        if (reload.current) {reload.current=false; void load()}
      }
    }
  }
  useEffect(()=>{
    active.current = true
    let cancelled = false
    queueMicrotask(()=>{if (!cancelled) void load()})
    const outside = (event:MouseEvent)=>{
      if (event.target instanceof Element && !event.target.closest('.action-menu-container')) setMenu(undefined)
    }
    document.addEventListener('click',outside)
    return ()=>{
      active.current = false
      cancelled = true
      document.removeEventListener('click',outside)
    }
  },[])
  function toggleActionMenu(id:string,event:React.MouseEvent) {
    event.stopPropagation()
    setMenu(id)
  }
  return {rows,setRows,cache,cursor,menu,setMenu,drawer,setDrawer,loading,more,hasMore,error,active,load,toggleActionMenu}
}
