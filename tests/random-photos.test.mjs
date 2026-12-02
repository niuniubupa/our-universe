import test from 'node:test';
import assert from 'node:assert/strict';
import {shuffled} from '../src/random-photos.ts';
test('random gallery selection does not mutate its source or lose photos',()=>{
 const source=[1,2,3,4,5,6];const result=shuffled(source,()=>0);
 assert.deepEqual(source,[1,2,3,4,5,6]);assert.deepEqual([...result].sort(),source);assert.notDeepEqual(result,source);
});
