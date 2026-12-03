export const HOME_MODES=[
 {id:'journey',label:'时光穿梭'},
 {id:'collage',label:'心形拼贴'},
 {id:'heart',label:'交叉双心'},
 {id:'wall',label:'回忆照片墙'},
 {id:'cluster',label:'立体照片簇'},
] as const
export type DisplayMode=typeof HOME_MODES[number]['id']
export const MODE_INTERVAL=15000
