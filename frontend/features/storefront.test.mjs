import {test} from 'node:test';
import assert from 'node:assert/strict';
import {overview,fullCatalog} from './storefront.js';
import {cartView} from './cart.js';
import {samples} from './catalog.js';
import {changeCart} from './state.js';
import {defaultSearch} from './discovery.js';

test('overview previews up to three bags and the catalogue still lists every active product',()=>{
  const products=[...samples,{...samples[0],id:'extra',name:'Thêm một loại hạt'}];
  const home=overview(products);
  assert.equal((home.match(/class="card"/g)||[]).length,3);
  assert.doesNotMatch(home,/id="searchNuts"|Thêm một loại hạt/);
  assert.match(fullCatalog(products,defaultSearch()),/Thêm một loại hạt/);
  assert.doesNotMatch(overview([]),/class="card"|data-product=/);
});
test('the guest cart survives sign-in and shows delivery fields only with an account',()=>{
  const guest={products:samples,cart:[],username:null};
  changeCart(guest,'macca',500,2);
  const open=cartView(guest);
  assert.match(open,/500 g/);
  assert.match(open,/300\.000 ₫/);
  assert.match(open,/id="checkoutLogin"/);
  assert.doesNotMatch(open,/name="recipient"/);
  const signedIn=cartView({...guest,username:'buyer'});
  assert.match(signedIn,/300\.000 ₫/);
  assert.match(signedIn,/name="recipient"/);
  assert.doesNotMatch(signedIn,/id="checkoutLogin"/);
});
