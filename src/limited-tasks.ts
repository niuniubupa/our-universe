export class LimitedTasks{
 private active=0
 private waiting:Array<()=>void>=[]
 private limit:number
 constructor(limit=2){this.limit=limit}
 async run<T>(work:()=>Promise<T>,urgent=false):Promise<T>{
  if(this.active>=this.limit)await new Promise<void>(resolve=>urgent?this.waiting.unshift(resolve):this.waiting.push(resolve));else this.active++
  try{return await work()}finally{const next=this.waiting.shift();if(next)next();else this.active--}
 }
}
