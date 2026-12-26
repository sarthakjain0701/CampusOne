import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export function useLabReports(owner?:string) {
  const [reports,setReports]=useState<DocumentFields[]>()
  const [selectedReport,selectReport]=useState<DocumentFields>()
  const [visible,show]=useState(false)
  const closing=useRef<number>(undefined)
  const active=useRef(false)
  useEffect(()=>{
    let cancelled=false
    active.current=true
    const receive=(rows:DocumentFields[])=>{if(!cancelled)setReports(rows)}
    queueMicrotask(()=>{
      if(cancelled)return
      try {
        if(owner!==undefined) LabProblemService.listenToUserReports(owner,receive)
        else LabProblemService.listenToAllReports(receive,200)
      } catch (err) {
        console.error('Failed to load reports:',err)
        setReports([])
      }
    })
    return ()=>{
      cancelled=true
      active.current=false
      clearTimeout(closing.current)
      LabProblemService.stopListening()
    }
  },[owner])
  useLayoutEffect(()=>{
    if(!selectedReport)return
    const id=requestAnimationFrame(()=>show(true))
    return ()=>cancelAnimationFrame(id)
  },[selectedReport])
  function viewDetails(id:string){
    clearTimeout(closing.current)
    selectReport(reports?.find(r=>r.id===id))
  }
  function closeModal(){
    show(false)
    clearTimeout(closing.current)
    closing.current=window.setTimeout(()=>selectReport(undefined),200)
  }
  return {reports:reports ?? [], loading:!reports,selectedReport,visible,viewDetails,closeModal,active}
}
