import test from 'node:test';
import assert from 'node:assert/strict';
import {publicSlugs} from '../src/app/data/public/public-slugs.ts';

test('destination and hotel names form readable paths', () => {
  const [destination] = publicSlugs([{id:19584, name:'Mazatlán'}], 'destino');
  const [hotel] = publicSlugs([{id:37, name:'El Cid Granada Hotel & Country Club'}], 'hotel');
  assert.equal(`/hoteles/${destination.slug}/${hotel.slug}`,
    '/hoteles/mazatlan/el-cid-granada-hotel-country-club');
});

test('duplicate and numeric names stay distinct from legacy ids and ordinary names', () => {
  const rows = [{id:1,name:'Bahía'}, {id:2,name:'Bahia!'}, {id:3,name:'Bahia-1'}, {id:4,name:'37'}];
  const slugs = publicSlugs(rows, 'hotel');
  assert.deepEqual(slugs.map(row => row.slug), ['bahia--1','bahia--2','bahia-1','37--4']);
  assert.deepEqual(publicSlugs(rows.reverse(), 'hotel').reverse(), slugs);
});
