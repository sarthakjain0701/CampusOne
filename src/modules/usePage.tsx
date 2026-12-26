import { useLayoutEffect, useReducer, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export function input(id:string) {
  const element = document.getElementById(id)
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return element
  throw new Error('Missing field '+id)
}

export function message(error:unknown) {
  return error instanceof Error ? error.message : String(error)
}

export interface PageActions {
  refresh():void
  showDialog(body:ReactNode):void
  closeDialog():void
  active():boolean
}

// One model per mounted route. Ignore late results after the user leaves.
export function usePage<T extends {enter():void; dispose?():void}>(create:(actions:PageActions)=>T) {
  const [,refresh]=useReducer((v:number)=>v+1,0)
  const [dialog,setDialog]=useState<ReactNode>(null)
  const [visit]=useState(()=>{
    const visit:{active:boolean;model:T}={active:false,model:create({
      active:()=>visit.active,
      refresh:()=>{if(visit.active)refresh()},
      showDialog:body=>{if(visit.active)setDialog(body)},
      closeDialog:()=>{if(visit.active)setDialog(null)}
    })}
    return visit
  })
  useLayoutEffect(()=>{
    visit.active=true
    const start=window.setTimeout(()=>visit.model.enter(),0)
    return ()=>{
      visit.active=false
      clearTimeout(start)
      visit.model.dispose?.()
    }
  },[visit])
  return {model:visit.model,portal:dialog && createPortal(dialog,document.body)}
}
