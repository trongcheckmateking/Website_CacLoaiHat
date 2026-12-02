import test from 'node:test';
import assert from 'node:assert/strict';
import {editor,macadamiaTemplate,previewInfo} from './owner.js';

test('the macadamia template starts hidden and requires real prices',()=>{
  const draft=macadamiaTemplate();
  assert.deepEqual(draft.variants,[{grams:250,price:'',stock:0},{grams:500,price:'',stock:0}]);
  const form=editor(draft);
  assert.match(form,/>Thêm sản phẩm</);
  assert.match(form,/<option value="no" selected>/);
  assert.equal((form.match(/name="price"[^>]+value="" required/g)||[]).length,2);
  assert.match(editor({...draft,id:'existing'}),/>Sửa sản phẩm</);
});

test('preview keeps prices and quantities with their bag and escapes shop-entered text',()=>{
  const draft={...macadamiaTemplate(),name:'Mắc ca & điều',description:'<Ảnh mới>',
    variants:[{grams:250,price:80000,stock:3},{grams:500,price:null,stock:0}]};
  const html=previewInfo(draft);
  assert.match(html,/Mắc ca &amp; điều/);
  assert.match(html,/&lt;Ảnh mới&gt;/);
  assert.match(html,/250 g<\/th>\s*<td>80\.000 ₫<\/td>\s*<td>Còn 3 túi/);
  assert.match(html,/500 g<\/th>\s*<td>Chưa nhập giá<\/td>\s*<td>Hết hàng/);
  assert.match(html,/ẩn khỏi cửa hàng sau khi lưu/);
  assert.match(previewInfo({...draft,active:true,variants:[]}),/Chưa có quy cách\./);
});
