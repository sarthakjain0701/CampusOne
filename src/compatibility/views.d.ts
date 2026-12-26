import type { Router, Params } from '../routing/router'

interface View {
  render(params?: Params): string | Promise<string>
  afterRender?(entering?: boolean): void
}
type Course = {id:string; name:string; code?:string}
type Resource = {id:string; status:string; resourceType:string; title?:string; fileName?:string}

declare global {
  interface Window {
    App: Router
    Chart?: {new(canvas: HTMLCanvasElement, config: {type: "bar"; data: {labels:string[]; datasets: {label:string; data:number[]; backgroundColor:string[]; borderRadius:number; borderSkipped?:boolean}[]}; options: Record<string,unknown>} | {type:"doughnut";data:{labels:string[];datasets:{data:number[];backgroundColor:string[];borderWidth:number;borderColor:string}[]};options:Record<string,unknown>}): {destroy():void}; getChart(canvas: HTMLCanvasElement): {destroy():void} | undefined}
    AttendanceAssignmentsView: View
    DashboardAdmin: import('../dashboards/AdminDashboard').AdminData
    DashboardStudent: import('../dashboards/StudentDashboard').StudentData
    DigitalLearningLabAssistantView: View
    DigitalLearningView: View & {downloadResource(id:string):void; openResourceModal(id:string):void; activeTab?: string; lmsSection?: string; subjects?: Course[]; allResources?: Resource[]}
    LibraryBooksView: View
    LibraryCirculationView: View
    LibraryFinesView: View
    LibraryMembersView: View
    LibraryReportsView: View
    LibraryReservationsView: View
    LibrarySettingsView: View
    LibraryView: View
    QuizView: View & {resetSessionState(): void}
  }
}
