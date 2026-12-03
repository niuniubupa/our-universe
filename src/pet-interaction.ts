import type {DecorPerson,DecorRect} from './decor-interaction.ts'
export type PetName='cat'|'dog'
export type PetTask={kind:'delivery'|'play'|'petting';pet:PetName;gift?:'roses'|'letter';owner?:DecorPerson;home:DecorRect;destination:DecorRect;otherHome?:DecorRect;stage:'approach'|'offer'|'return';sequence:number}
export function petStage(elapsed:number,kind:PetTask['kind']):PetTask['stage']|'done'{
 const approach=kind==='play'?900:2200,offer=kind==='play'?1800:kind==='petting'?1800:800
 if(elapsed<approach)return 'approach'
 if(elapsed<approach+offer)return 'offer'
 // After a cuddle or delivery the pet stays on this person's side and disperses.
 return kind==='play'&&elapsed<approach+offer+2200?'return':'done'
}
export function nearbyOwner(pet:DecorRect,boy:DecorRect,girl:DecorRect):DecorPerson{
 const distance=(r:DecorRect)=>Math.hypot(r.x-pet.x,r.y-pet.y)
 return distance(boy)<=distance(girl)?'boy':'girl'
}

// Keep the travelling copy exactly the same size and position as the idle pet.
export function petRoute(task:PetTask,index=0){
 const home=index?task.otherHome!:task.home
 const destination=task.kind==='play'
  ?{x:task.destination.x+(index?home.width*.35:-home.width*.35),y:task.destination.y}
  :{x:task.destination.x+(task.destination.width-home.width)/2,y:task.destination.y+task.destination.height-home.height}
 const from=task.stage==='return'?destination:task.stage==='offer'?destination:home
 const to=task.stage==='return'?home:destination
 return {home,from,to}
}

export function petVisitDelay(random=Math.random){return 18000+random()*16000}
export function createPetVisit(cat:DecorRect,dog:DecorRect,boy:DecorRect,girl:DecorRect,random=Math.random,sequence=Date.now()):PetTask{
 const pet:PetName=random()<.5?'cat':'dog',owner:DecorPerson=random()<.5?'boy':'girl'
 return {kind:'petting',pet,owner,home:pet==='cat'?cat:dog,destination:owner==='boy'?boy:girl,stage:'approach',sequence}
}
