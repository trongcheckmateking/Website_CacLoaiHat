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

test('a stale bag needs an explicit price and stock update before checkout',()=>{
  const state={username:'customer',products:structuredClone(samples),cart:[]};
  changeCart(state,'macca',500,4);
  changeCart(state,'dieu',250,1);
  const offer=state.products[0].variants.find(v=>v.grams===500);
  offer.price=160000;
  offer.stock=2;

  for (const username of ['customer',null]) {
    const view=cartView({...state,username});
    assert.match(view,/150\.000 ₫ \/ túi/);
    assert.match(view,/Giá mới mỗi túi<\/span> <strong>160\.000 ₫/);
    assert.match(view,/Số túi có thể đặt<\/span> <strong>2/);
    assert.match(view,/data-accept="macca:500" data-price="160000" data-qty="2"/);
    if (username) assert.match(view,/disabled>Đặt hàng COD/);
  }
  assert.equal(state.cart[0].qty,4);
  changeCart(state,'macca',500,2);
  assert.deepEqual(state.cart.map(l=>[l.id,l.qty,l.price]),[['macca',2,160000],['dieu',1,65000]]);
  const updated=cartView(state);
  assert.doesNotMatch(updated,/data-accept|disabled>Đặt hàng COD/);
  assert.match(updated,/385\.000 ₫/);
});

test('zero stock, removed weights and hidden products can only be removed from checkout',()=>{
  const state={username:'buyer',products:structuredClone(samples),cart:[]};
  changeCart(state,'macca',500,2);
  const product=state.products[0];
  product.variants[1].stock=0;
  assert.match(cartView(state),/Quy cách này đã hết hàng/);
  product.active=false;
  assert.match(cartView(state),/Quy cách này đã ngừng bán/);
  product.active=true;
  product.variants=product.variants.filter(v=>v.grams!==500);
  const unavailable=cartView(state);
  assert.match(unavailable,/Quy cách này đã ngừng bán/);
  assert.doesNotMatch(unavailable,/data-accept=/);
  assert.match(unavailable,/data-remove="macca:500"/);
  assert.match(unavailable,/disabled>Đặt hàng COD/);
  changeCart(state,'macca',500,0);
  assert.match(cartView(state),/Giỏ đang trống/);
});
