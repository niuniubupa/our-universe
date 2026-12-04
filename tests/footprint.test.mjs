import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {groupProvincePhotos, geometryPath, mapPoint} from '../src/footprint-data.ts';
import {PROVINCES} from '../src/provinces.ts';

test('map lights only valid provinces with completed photos and sorts by capture date',()=>{
 const photo=(id,province_code,taken_on,ready=true)=>({id,province_code,taken_on,ready,created_at:'2026-12-02'});
 const input=[photo('old','310000','2024-01-01'),photo('undated','310000',null),photo('new','310000','2025-01-01'),photo('pending','110000','2026-01-01',false),photo('unset',null,null),photo('invalid','000000',null),photo('trip','330000','2025-02-01')];
 const groups=groupProvincePhotos(input);
 assert.deepEqual([...groups.keys()],['310000','330000']);
 assert.deepEqual(groups.get('310000').map(p=>p.id),['new','old','undated']);
 assert.equal(input[0].id,'old');
});

test('bundled map covers every selectable province with finite geographic paths',async()=>{
 const data=JSON.parse(await readFile(new URL('../public/maps/china-provinces.json',import.meta.url),'utf8'));
 assert.deepEqual(data.features.filter(f=>f.properties.name).map(f=>String(f.properties.adcode)).sort(),PROVINCES.map(p=>p.code).sort());
 for(const feature of data.features){const path=geometryPath(feature.geometry);assert.ok(path.startsWith('M'));assert.ok(!/NaN|Infinity/.test(path));}
 const beijing=mapPoint([116.4,39.9]),shanghai=mapPoint([121.5,31.2]);
 assert.ok(beijing[0]<shanghai[0] && beijing[1]<shanghai[1]);
});

test('precomputed offline outlines exactly match the attributed source geometry',async()=>{
 const source=JSON.parse(await readFile(new URL('../public/maps/china-provinces.json',import.meta.url),'utf8'));
 const prepared=JSON.parse(await readFile(new URL('../src/map-regions.json',import.meta.url),'utf8'));
 const expected=source.features.map(f=>({id:String(f.properties.adcode),name:f.properties.name,path:geometryPath(f.geometry),point:(f.properties.centroid||f.properties.center)?mapPoint(f.properties.centroid||f.properties.center):undefined}));
 assert.deepEqual(prepared,JSON.parse(JSON.stringify(expected)));
});
