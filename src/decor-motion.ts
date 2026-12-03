import type {DecorPoint} from './decor-wander.ts'
export type DecorMotion={from:DecorPoint;to:DecorPoint;elapsed:number;duration:number}
export function advanceDecorMotion(motion:DecorMotion,delta:number){
 // A suspended tab must not consume seconds of movement in one visible frame.
 const elapsed=Math.min(motion.duration,motion.elapsed+Math.max(0,Math.min(50,delta)))
 const t=elapsed/motion.duration,eased=t*t*(3-2*t)
 const point={x:motion.from.x+(motion.to.x-motion.from.x)*eased,y:motion.from.y+(motion.to.y-motion.from.y)*eased}
 return {point,motion:elapsed>=motion.duration?null:{...motion,elapsed}}
}
