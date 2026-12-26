import { useLayoutEffect, useReducer, useState } from 'react'

export function field(id:string) {
  const control = document.getElementById(id)
  if (control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) return control.value
  throw Error('Missing form field ' + id)
}

export function useCatalog(name:'DepartmentsView'|'SubjectsView'|'ClassesView', load:()=>Promise<{rows:DocumentFields[], departments?:DocumentFields[]}>, error:string) {
  const [,refresh] = useReducer(n=>n+1,0)
  const [model] = useState(() => ({
    rows: [] as DocumentFields[], departments: [] as DocumentFields[],
    _isLoading:false, active:false, pending:false,
    async afterRender() {
      if (!this.active) return
      if (this._isLoading) { this.pending = true; return }
      this._isLoading = true
      refresh()
      try {
        const data = await load()
        if (this.active) Object.assign(this,data)
      } catch {
        if (this.active) UIService.showToast(error,'danger')
      } finally {
        this._isLoading = false
        if (this.active) refresh()
        if (this.pending) { this.pending = false; void this.afterRender() }
      }
    }
  }))
  useLayoutEffect(()=>{
    let cancelled = false
    model.active = true
    Object.assign(window,{[name]:model})
    queueMicrotask(()=>{if (!cancelled) void model.afterRender()})
    return ()=>{
      cancelled = true
      model.active = false
      if (Reflect.get(window,name) === model) Reflect.deleteProperty(window,name)
    }
  },[model,name])
  return model
}
