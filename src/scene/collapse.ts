import {ramp} from '../motion.ts'

// All ages are sampled directly. Each starting state converges to the same lens.
export const cues=[
 ['Сжатие облака','Схождение волокон'],
 ['Уплощение диска','Поглощение газа'],
 ['Всплеск короны','Сжатие фотосферы'],
 ['Сжатие ядра','Отрыв внешнего слоя'],
 ['Выброс оболочки','Провал ядра'],
 ['Обратный ток газа','Исчезновение ядра'],
 ['Накопление света','Короткий импульс']
]
export function collapseCue(i:number,t:number){
 const pulse=(a:number,b:number,c:number)=>ramp(t,a,b)-ramp(t,b,c)
 const start=[1.91,1.67,2.13,2.29,1.96,1.77,2.53][i]
 const end=[4.88,4.52,4.63,4.48,4.67,4.4,3.98][i]
 const lens=ramp(t,start,end)
 const pull=ramp(t,1,3.8)
 const fade=1-ramp(t,3.38,4.9)
 let radius=1,heat=0,gas=0,flash=0
 switch(i){
   case 0:
     gas=pulse(1,2.56,4.7)
     break
   case 1:
     gas=pulse(1,2.14,4.27)
     heat=pulse(1.35,2.48,3.47)
     break
   case 2:
     heat=pulse(1,1.85,3.54)
     radius=(1+.09*heat)*(1-ramp(t,1.64,3.68))
     gas=pulse(1,2.17,4.1)
     break
   case 3:
     heat=pulse(1.15,2.63,3.37)
     radius=(1-.31*ramp(t,1,2.47))*(1-ramp(t,2.4,3.58))
     gas=pulse(1.53,2.89,4.41)
     break
   case 4:
     heat=pulse(1.85,2.51,3.48)
     radius=(1+.114*pulse(1,1.68,2.57))*(1-ramp(t,1.85,3.38))
     gas=pulse(1.42,2.51,4.9)
     break
   case 5:
     radius=1-ramp(t,1.53,3.08)
     gas=pulse(1.09,2.84,4.72)
     break
   case 6:
     heat=pulse(1.25,2.78,3.3)
     flash=pulse(2.58,2.96,3.6)
     radius=(1-.24*heat)*(1-ramp(t,2.71,3.23))
     gas=pulse(2.43,3.1,4.06)
 }
 return {lens,pull,fade,gas,flash,heat,radius}
}
