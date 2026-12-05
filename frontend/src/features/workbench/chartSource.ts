export type ChartSource =
  | {kind:'markdown'; text:string}
  | {kind:'csv'; rows:number; columns:number; invalidRow?:number}
