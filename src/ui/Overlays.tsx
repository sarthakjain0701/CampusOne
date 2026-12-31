import { Fragment, useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { LegacyModalBody } from '../compatibility/LegacyModalBody'
import { Icon } from './Icon'

type Toast = {id:number; message:string; type:string; duration:number}
type Modal = {id:number; title:string; actions:ModalAction[]; active:boolean} &
  ({dialog:React.ReactNode} | {body:React.ReactNode} | {html:string})
type Overlays = {modal?:Modal; toasts:Toast[]}
let sequence = 0
let state: Overlays = {toasts:[]}
const snapshot = () => state
const listeners = new Set<() => void>()
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function update(patch: Partial<Overlays>) {
  state = {...state,...patch}
  // Existing module code immediately looks up elements after openModal.
  flushSync(() => listeners.forEach(fn => fn()))
}

function closeModal() {
  if (state.modal?.active) update({modal:{...state.modal, active:false}})
}

export function openDialog(title:string, dialog:React.ReactNode) {
  update({modal:{id:++sequence,title,dialog,active:true,actions:[]}})
}

export function openReactModal(title:string, body:React.ReactNode, actions:ModalAction[] = [{text:'Close',className:'btn-secondary',onClick:closeModal}]) {
  const id = ++sequence
  const guarded = actions.map(action => {
    let pending = false
    return {...action, async onClick() {
      if (pending || state.modal?.id !== id || !state.modal.active) return
      pending = true
      try { await action.onClick() } finally { pending = false }
    }}
  })
  update({modal:{id,title,body,active:true,actions:guarded}})
}

export function installOverlayBridge() {
  const bridge: Pick<typeof UIService,'showToast'|'openModal'|'closeModal'|'showConfirm'> = {
    showToast(message, type = 'info', duration = 3000) {
      update({toasts:[...state.toasts,{id:++sequence,message,type,duration}]})
    },
    openModal(title, html, actions = []) {
      update({modal:{id:++sequence,title,html,active:true,actions:actions.length ? actions :
        [{text:'Close',className:'btn-secondary',onClick:closeModal}]}})
    },
    closeModal,
    showConfirm(title, message, onConfirm) {
      update({modal:{id:++sequence,title,active:true,
        body:<p style={{color:'var(--color-navy-dark)',fontSize:'0.95rem'}}>{message}</p>,actions:[
        {text:'Cancel',className:'btn-secondary',onClick:closeModal},
        {text:'Confirm',className:'btn-primary',onClick:() => { closeModal(); onConfirm() }}
      ]}})
    }
  }
  Object.assign(UIService,bridge)
}

function ToastMessage({toast}: {toast: Toast}) {
  const [leaving,setLeaving] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setLeaving(true),toast.duration)
    const remove = window.setTimeout(() => {
      update({toasts:state.toasts.filter(item => item !== toast)})
    },toast.duration + 300)
    return () => { clearTimeout(timer); clearTimeout(remove) }
  },[toast])
  const icon = toast.type === 'success' ? 'check-circle' : toast.type === 'danger' ? 'alert-circle'
    : toast.type === 'warning' ? 'alert-triangle' : 'info'
  return <div className={'toast '+toast.type} role={toast.type === 'danger' || toast.type === 'warning' ? 'alert' : 'status'} aria-live={toast.type === 'danger' ? 'assertive' : 'polite'}
    style={leaving ? {opacity:0,transform:'translateX(100%)',transition:'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'} : undefined}>
    <Icon name={icon} /><span>{toast.message}</span>
  </div>
}

function SharedModal({modal}: {modal: Modal}) {
  useEffect(() => {
    if (!modal.active) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const backdrop = document.getElementById('global-modal-backdrop')
    const focusables = () => Array.from(
      backdrop?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      ) || []
    ).filter(el => el.offsetParent !== null)
    const initial = focusables()
    const firstInput = initial.find(el => el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')
    if (firstInput) firstInput.focus()
    else if (initial.length > 0 && !backdrop?.contains(document.activeElement)) initial[0].focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault()
        closeModal()
        return
      }
      if (event.key === 'Tab') {
        const list = focusables()
        if (list.length === 0) return
        const first = list[0]
        const last = list[list.length - 1]
        const current = document.activeElement
        if (event.shiftKey && (current === first || !backdrop?.contains(current))) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && (current === last || !backdrop?.contains(current))) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (opener && opener.isConnected) opener.focus()
    }
  }, [modal.active, modal.id])

  return <div id="global-modal-backdrop" className={'modal-backdrop'+(modal.active ? ' active' : '')} role={modal.active ? 'dialog' : undefined} aria-modal={modal.active ? 'true' : undefined} aria-labelledby="modal-title">
    <div className="modal-card">
      <div className="modal-header">
        <h3 id="modal-title">{modal.title}</h3>
        <button type="button" className="btn-close-modal" aria-label="Close modal" onClick={closeModal}>&times;</button>
      </div>
      {'dialog' in modal ? <Fragment key={modal.id}>{modal.dialog}</Fragment> : <>
      {'body' in modal ? <div key={modal.id} className="modal-body" id="modal-body">{modal.body}</div> :
        <LegacyModalBody key={modal.id} html={modal.html} />}
      <div className="modal-footer" id="modal-footer">
        {modal.actions.map((action,index) => <button key={modal.id+'-'+index}
          className={action.className || 'btn-primary'} onClick={() => {
            if (modal.active && state.modal === modal) action.onClick?.()
          }}>{action.text}</button>)}
      </div>
      </>}
    </div>
  </div>
}

export function SharedOverlays() {
  const {modal,toasts} = useSyncExternalStore(subscribe,snapshot)
  return createPortal(<>
    {modal && <SharedModal modal={modal} />}
    {toasts.length > 0 && <div className="toast-container" id="toast-container">
      {toasts.map(toast => <ToastMessage key={toast.id} toast={toast} />)}
    </div>}
  </>, document.body)
}
