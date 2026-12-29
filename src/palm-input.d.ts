type Hands = { x:number; y:number }[][]
export function palmInput(): (hands:Hands, now:number, stage:string, aspect:number) => 'snap' | 'clap' | undefined
export function palmDrive(): (hands:Hands, now:number, aspect:number) => -1 | 0 | 1
export type Stroke={axis:'vertical'|'horizontal';step:1|-1}
export function palmScroll():(hands:Hands,now:number,aspect:number)=>Stroke|'pinch'|undefined
export type Command='clap'|{kind:'phase'|'speed'|'select',step:1|-1}
export function conductor():(hands:Hands,now:number,aspect?:number)=>Command|undefined
