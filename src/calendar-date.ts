export function shanghaiCalendarDate(value:string){
 const date=new Date(value)
 return Number.isNaN(date.getTime())?'':date.toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
}
