import test from 'node:test';
import assert from 'node:assert/strict';
import {COLOR_THEMES,DEFAULT_THEME,themeById,themeVariables,themeStorageKey,readThemePreference,saveThemePreference,rememberLoginTheme,LOGIN_THEME_KEY} from '../src/color-themes.ts';

const rgb=hex=>[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
const luminance=hex=>rgb(hex).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
test('light and dark themes keep text readable on every major surface and provide distinct photo stages',()=>{
 assert.equal(COLOR_THEMES.length,13);
 assert.equal(new Set(COLOR_THEMES.map(p=>p.id)).size,13);
 assert.equal(COLOR_THEMES[0].id,'classic');
 assert.deepEqual(COLOR_THEMES.slice(1,4).map(p=>p.id),['rose','candy','forest']);
 assert.deepEqual(COLOR_THEMES.filter(p=>p.dark).map(p=>p.id),['obsidian','midnight','noir-gold','indigo-gilt']);
 assert.equal(COLOR_THEMES.filter(p=>p.dark).length,4);
 for(const p of COLOR_THEMES){
  if(p.dark)assert.ok(luminance(p.stage)<.03,p.id+' keeps a genuinely dark stage');
  for(const surface of [...p.colors,...p.surfaces,p.stage,p.paper]){
   assert.match(surface,/^#[a-f0-9]{6}$/i);
   assert.notEqual(surface.toLowerCase(),'#ffffff');
   for(const text of [p.ink,p.muted]){
    const a=luminance(surface),b=luminance(text);
    const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    assert.ok(ratio>=4.5,p.id+' contrast '+surface+': '+ratio);
   }
  }
  assert.notEqual(themeVariables(p.id)['--stage'],themeVariables(p.id)['--sky']);
  assert.equal(themeVariables(p.id)['--photo-paper'],p.paper);
  const variables=themeVariables(p.id),a=luminance(variables['--button-bg']),b=luminance(variables['--button-text']);
  assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,p.id+' button contrast');
  assert.equal(variables['--native-scheme'],p.dark?'dark':'light');
 }
});
test('preferences stay isolated per account and invalid or inaccessible storage falls back safely',()=>{
 const values=new Map();const storage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 assert.equal(readThemePreference(storage,'one'),DEFAULT_THEME);
 saveThemePreference(storage,'forest','one');saveThemePreference(storage,'blue-coral','two');
 assert.equal(readThemePreference(storage,'one'),'forest');assert.equal(readThemePreference(storage,'two'),'blue-coral');
 assert.equal(readThemePreference(storage),'blue-coral');
 values.set(themeStorageKey('one'),'unknown');assert.equal(readThemePreference(storage,'one'),DEFAULT_THEME);
 const denied={getItem(){throw Error('disabled')},setItem(){throw Error('disabled')}};
 assert.equal(readThemePreference(denied),DEFAULT_THEME);assert.equal(saveThemePreference(denied,'sea-salt'),false);
 assert.equal(themeById('not-a-theme').id,DEFAULT_THEME);
});

test('retired theme preferences migrate to the closest remaining palette',()=>{
 for(const [old,next] of Object.entries({mint:'sea-salt',lilac:'iris',sunset:'sea-salt',burgundy:'jade-rose',cyber:'midnight',mono:'obsidian'})){
  assert.equal(themeById(old).id,next);
  assert.equal(readThemePreference({getItem:()=>old},'owner'),next);
 }
});

test('login page keeps the latest account palette after logout and reload, without merging account preferences',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 values.set(themeStorageKey('old-account'),'midnight');
 // An existing selection predating this feature is adopted when that account is opened.
 rememberLoginTheme(storage,readThemePreference(storage,'old-account'));
 assert.equal(readThemePreference(storage),'midnight');
 saveThemePreference(storage,'forest','second-account');
 assert.equal(readThemePreference(storage),'forest');
 assert.equal(readThemePreference(storage,'old-account'),'midnight');
 assert.equal(readThemePreference(storage,'new-account'),DEFAULT_THEME);
 assert.equal(values.get(LOGIN_THEME_KEY),'forest');
 // Older browsers with a guest-only preference still have a usable fallback.
 values.delete(LOGIN_THEME_KEY);values.set(themeStorageKey(),'classic');
 assert.equal(readThemePreference(storage),'classic');
});
