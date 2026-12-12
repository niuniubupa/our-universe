import test from 'node:test'
import assert from 'node:assert/strict'
import {duplicateHint,photoDigest} from '../src/photo-duplicates.ts'
import {occasions} from '../src/home-occasions.ts'

test('photo matching distinguishes equal bytes, filename hints and in-batch repeats',async()=>{
 const f=new File(['abc'],'trip.jpg')
 const digest=await photoDigest(f)
 assert.equal(digest,'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
 assert.equal(await photoDigest(new File(['abc'],'renamed.jpg')),digest)
 const older={size:3,caption:'trip'}
 assert.match(duplicateHint(f,digest,[],new Set([digest])),/本批/)
 assert.match(duplicateHint(f,digest,[older],new Set()),/同名同大小/)
 assert.equal(duplicateHint(f,digest,[{...older,file_sha256:'x'}],new Set()),'')
 assert.match(duplicateHint(f,digest,[{...older,caption:'海',file_sha256:digest}],new Set()),/相同照片/)
})
test('anniversaries and birthdays use the selected day and skip future or private events',()=>{
 const day='2026-12-12',birthday={kind:'wish',event_date:'2025-12-12',title:'小宝生日'}
 assert.deepEqual(occasions(day,'2027-12-12',[{...birthday,private:true},{...birthday,kind:'diary'}]),{birthday:false,anniversary:false})
 assert.deepEqual(occasions(day,'2022-12-12',[birthday]),{birthday:true,anniversary:true})
 assert.deepEqual(occasions(day,'',[{...birthday,kind:'anniversary',title:'第一次约会'}]),{birthday:false,anniversary:true})
})
