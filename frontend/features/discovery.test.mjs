import assert from 'node:assert/strict';
import test from 'node:test';
import {samples} from './catalog.js';
import {defaultSearch,findBags} from './discovery.js';

test('search Vietnamese names and compare prices for the selected available bag',()=>{
  const search = overrides => findBags(samples,{...defaultSearch(),...overrides});
  assert.deepEqual(search({query:'HAt DIEU'}).map(r=>r.product.id),['dieu']);
  const halfKilo=search({grams:'500',inStock:true,sort:'low'});
  assert.deepEqual(halfKilo.map(r=>r.product.id),['dieu','macca']);
  assert.deepEqual(halfKilo.map(r=>r.offer.price),[120000,150000]);
  assert.equal(search({type:'Mắc ca',grams:'500',sort:'high'})[0].available,false);
  assert.deepEqual(search({query:'khong ton tai'}),[]);
});
