import type { Router } from '../routing/router'

declare global {
  interface Window {
    App: Router
    Chart?: {new(canvas: HTMLCanvasElement, config: {type: "bar"; data: {labels:string[]; datasets: {label:string; data:number[]; backgroundColor:string[]; borderRadius:number; borderSkipped?:boolean}[]}; options: Record<string,unknown>} | {type:"doughnut";data:{labels:string[];datasets:{data:number[];backgroundColor:string[];borderWidth:number;borderColor:string}[]};options:Record<string,unknown>}): {destroy():void}; getChart(canvas: HTMLCanvasElement): {destroy():void} | undefined}
  }
}
