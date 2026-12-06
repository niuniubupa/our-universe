type Palette={id:string;name:string;note:string;dark?:boolean;colors:readonly [string,string,string];surfaces:readonly [string,string,string];ink:string;accent:string;muted:string;line:string;stage:string;paper:string}
export const COLOR_THEMES:readonly Palette[]=[
 {id:'classic',name:'初见经典',note:'米白 × 豆沙玫瑰 × 暖杏',colors:['#f1e1df','#e6dce8','#eadfcd'],surfaces:['#f5ece5','#f2e9e0','#ece3d8'],ink:'#58434c',accent:'#995d73',muted:'#644c57',line:'#ccb1ba',stage:'#f7f0e8',paper:'#fffaf2'},
 {id:'rose',name:'玫瑰奶杏',note:'玫瑰粉 × 杏桃 × 鼠尾草',colors:['#eeb0c8','#f1c49f','#cbdca8'],surfaces:['#ecc4d3','#efd4b6','#dce7bc'],ink:'#49323e',accent:'#804961',muted:'#5a4350',line:'#ba93a7',stage:'#eac6d4',paper:'#efd4b6'},
 {id:'candy',name:'粉蓝汽水',note:'糖果粉 × 晴空蓝 × 黄绿',colors:['#fea0eb','#74cdff','#f2ffbb'],surfaces:['#f7bde9','#b9e5ff','#e5f4a2'],ink:'#42263e',accent:'#754066',muted:'#594052',line:'#b99ac3',stage:'#e4c3ed',paper:'#edc7e8'},
 {id:'forest',name:'森林来信',note:'鼠尾草 × 麦芽黄 × 旧玫瑰',colors:['#b3cda9','#dfcf99','#d8abb7'],surfaces:['#ccdaba','#e2d8b2','#e0c2ca'],ink:'#364735',accent:'#58704c',muted:'#384934',line:'#9eae8c',stage:'#c8d7b5',paper:'#e2d8b2'},
 {id:'sea-salt',name:'海盐橘光',note:'海盐青 × 杏橘 × 沙石',colors:['#9ec5c3','#e5b18a','#cfcbb9'],surfaces:['#c5d9d3','#e7d0b7','#d1d6c5'],ink:'#293f42',accent:'#2f6469',muted:'#354b4d',line:'#8ba7a1',stage:'#c3d6d3',paper:'#ddcfb9'},
 {id:'sage-clay',name:'苔绿赤陶',note:'苔绿 × 赤陶粉 × 亚麻',colors:['#aabca5','#d5a48f','#dbcaac'],surfaces:['#c7d2bf','#e5c7b5','#d9d0b9'],ink:'#303f31',accent:'#5e7050',muted:'#364430',line:'#98a78a',stage:'#c1ceba',paper:'#ddc5af'},
 {id:'iris',name:'鸢尾柠檬',note:'鸢尾紫 × 柠檬黄 × 灰绿',colors:['#aaadd1','#d9cb8d','#b7c6b7'],surfaces:['#c9cbe0','#e1d6aa','#ccd5c8'],ink:'#343747',accent:'#5a5e91',muted:'#3d4056',line:'#9c9fba',stage:'#c3c6d9',paper:'#ddd2b4'},
 {id:'blue-coral',name:'雾蓝珊瑚',note:'雾蓝 × 珊瑚粉 × 燕麦',colors:['#9db8d0','#dea9a0','#d9cfb3'],surfaces:['#c2cfdc','#e5c8c3','#dbd3bf'],ink:'#303c4a',accent:'#536e8b',muted:'#394557',line:'#97aabe',stage:'#bccbd8',paper:'#e0c9ba'},
 {id:'jade-rose',name:'青瓷石榴',note:'青瓷绿 × 灰玫瑰 × 麦金',colors:['#b3c6bb','#c7a8b7','#d9c398'],surfaces:['#cbd5ca','#deccd3','#e1d4b9'],ink:'#3d3438',accent:'#755264',muted:'#493e46',line:'#a5afa2',stage:'#c4d2c8',paper:'#dfcbd4'},
 {id:'obsidian',name:'曜石黑',note:'炭黑 × 石墨 × 冷银',dark:true,colors:['#202126','#2b2d34','#181a1f'],surfaces:['#23252a','#1a1c21','#303238'],ink:'#f0eeeb',accent:'#bfc8de',muted:'#c1c0c7',line:'#50525b',stage:'#111216',paper:'#24262c'},
 {id:'midnight',name:'午夜深海',note:'午夜蓝 × 深海青 × 冰蓝',dark:true,colors:['#192740','#20364b','#152b35'],surfaces:['#1c2b42','#1a3044','#28384a'],ink:'#e7f1fa',accent:'#8dcce9',muted:'#b8cddd',line:'#48617c',stage:'#101d2d',paper:'#1d3045'},
 {id:'noir-gold',name:'暗夜鎏金',note:'墨黑 × 暖金 × 烟棕',dark:true,colors:['#27231d','#332c20','#1c1c19'],surfaces:['#24221e','#30291f','#363021'],ink:'#f0e6ce',accent:'#d5b578',muted:'#c9ba9c',line:'#746246',stage:'#11120f',paper:'#2b2720'},
 {id:'indigo-gilt',name:'靛蓝鎏金',note:'深靛蓝 × 鎏金黄 × 青瓷绿',dark:true,colors:['#243466','#504222','#294743'],surfaces:['#192344','#202d52','#323d3c'],ink:'#f4ead6',accent:'#edcc55',muted:'#d0c9bc',line:'#72674b',stage:'#101537',paper:'#1c2649'},
]
export const DEFAULT_THEME='rose'
// Saved selections from retired palettes resolve to the closest retained family.
const RETIRED_THEMES:Record<string,string>={mint:'sea-salt',lilac:'iris',sunset:'sea-salt',burgundy:'jade-rose',cyber:'midnight',mono:'obsidian'}
export const themeById=(id:string|null|undefined)=>COLOR_THEMES.find(theme=>theme.id===(id&&RETIRED_THEMES[id]||id))||COLOR_THEMES.find(theme=>theme.id===DEFAULT_THEME)!
export const themeGroup=(id:string)=>id==='classic'?'经典原色':themeById(id).dark?'深色精选':['rose','candy','forest'].includes(id)?'原有浅色':'冷暖搭配'
export const themeStorageKey=(owner?:string)=>'our-universe:color-theme:'+(owner||'guest')
export const LOGIN_THEME_KEY='our-universe:color-theme:last-active'
export function readThemePreference(storage:Pick<Storage,'getItem'>,owner?:string){
 try{return themeById(owner?storage.getItem(themeStorageKey(owner)):storage.getItem(LOGIN_THEME_KEY)||storage.getItem(themeStorageKey())).id}catch{return DEFAULT_THEME}
}
export function rememberLoginTheme(storage:Pick<Storage,'setItem'>,id:string){
 try{storage.setItem(LOGIN_THEME_KEY,themeById(id).id);return true}catch{return false}
}
export function saveThemePreference(storage:Pick<Storage,'setItem'>,id:string,owner?:string){
 try{storage.setItem(themeStorageKey(owner),themeById(id).id);return rememberLoginTheme(storage,id)}catch{return false}
}
export function themeVariables(id:string){
 const p=themeById(id)
 return {'--candy':p.colors[0],'--sky':p.colors[1],'--lime':p.colors[2],
  '--surface-pink':p.surfaces[0],'--surface-blue':p.surfaces[1],'--surface-lime':p.surfaces[2],
  '--soft-pink':p.colors[0],'--soft-blue':p.colors[1],'--soft-lime':p.colors[2],
  '--ink':p.ink,'--accent':p.accent,'--muted':p.muted,'--border':p.line,
  '--stage':p.stage,'--photo-paper':p.paper,'--paper':p.surfaces[1],
  '--theme-overlay':p.dark?'#000000b8':p.ink+'70','--theme-shadow':p.dark?'#00000070':p.ink+'1a',
  '--button-bg':p.dark?p.accent:p.ink,'--button-text':p.dark?p.stage:'#ffffff',
  '--button-hover':p.dark?p.ink:p.accent,'--native-scheme':p.dark?'dark':'light'}
}


