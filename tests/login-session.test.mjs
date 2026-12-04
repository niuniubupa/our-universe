import test from 'node:test';
import assert from 'node:assert/strict';
import {LoginSessionStore} from '../src/login-session.ts';
const key='sb-test-auth-token';
function disk(){const rows=new Map();return {getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)}}
test('fresh verification is the default and stale saved sessions cannot bypass it',()=>{
 const storage=disk();storage.setItem(key,'old-session');const store=new LoginSessionStore(storage,key);
 assert.equal(store.requiresVerification(),true);assert.equal(store.getItem(key),null);assert.equal(storage.getItem(key),null);
 store.setItem(key,'signed-in');assert.equal(store.getItem(key),'signed-in');assert.equal(storage.getItem(key),null);
 assert.equal(new LoginSessionStore(storage,key).getItem(key),null);
});
test('turning off verification preserves the current login across page visits',()=>{
 const storage=disk(),store=new LoginSessionStore(storage,key);store.setItem(key,'signed-in');store.setRequireLogin(false);
 const revisit=new LoginSessionStore(storage,key);assert.equal(revisit.requiresVerification(),false);assert.equal(revisit.getItem(key),'signed-in');
 revisit.setItem(key,'refreshed');assert.equal(new LoginSessionStore(storage,key).getItem(key),'refreshed');
});
test('turning verification back on keeps this visit open but removes the next automatic login',()=>{
 const storage=disk(),store=new LoginSessionStore(storage,key);store.setItem(key,'session');store.setRequireLogin(false);store.setRequireLogin(true);
 assert.equal(store.getItem(key),'session');assert.equal(storage.getItem(key),null);assert.equal(new LoginSessionStore(storage,key).getItem(key),null);
});
test('manual logout removes remembered credentials while preserving the selected login preference',()=>{
 const storage=disk(),store=new LoginSessionStore(storage,key);store.setRequireLogin(false);store.setItem(key,'session');store.removeItem(key);
 assert.equal(store.getItem(key),null);const revisit=new LoginSessionStore(storage,key);assert.equal(revisit.getItem(key),null);assert.equal(revisit.requiresVerification(),false);
});
test('unavailable storage still permits an in-memory login and reports inability to remember it',()=>{
 const store=new LoginSessionStore(undefined,key);store.setItem(key,'session');assert.equal(store.getItem(key),'session');assert.throws(()=>store.setRequireLogin(false));assert.equal(store.requiresVerification(),true);
});
