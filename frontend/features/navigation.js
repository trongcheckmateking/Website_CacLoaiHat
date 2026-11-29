import {translate,language,theme,localize} from './preferences.js';

const drawer=document.querySelector('#drawer');
const trigger=document.querySelector('#menuToggle');
const navigation=document.querySelector('#navigation');
const small=window.matchMedia('(max-width: 860px)');

export function closeDrawer(){
  if(drawer.open)drawer.close();
}
export function setupNavigation(){
  const relocate=()=>{
    closeDrawer();
    document.querySelector(small.matches?'#mobileNav':'#desktopNav').append(navigation);
  };
  relocate();
  small.addEventListener('change',relocate);
  trigger.addEventListener('click',()=>{
    drawer.showModal();
    trigger.setAttribute('aria-expanded','true');
    document.body.classList.add('drawerOpen');
  });
  drawer.addEventListener('close',()=>{
    trigger.setAttribute('aria-expanded','false');
    document.body.classList.remove('drawerOpen');
  });
  document.querySelector('#closeDrawer').addEventListener('click',closeDrawer);
  drawer.addEventListener('click',e=>{
    if(e.target===drawer){
      const box=drawer.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)closeDrawer();
    }
    if(e.target.closest('a, #navigation button'))closeDrawer();
  });
}
export function updateCartBadge(cart){
  const count=cart.reduce((n,l)=>n+l.qty,0);
  const badge=document.querySelector('#count');
  badge.textContent=count;badge.hidden=count===0;
  document.querySelector('#cartBtn').setAttribute('aria-label',translate('Giỏ hàng')+(count?' ('+count+')':''));
}
export function updateNav(state,route){
  updateCartBadge(state.cart);
  document.querySelector('#trackBtn').hidden=!state.username;
  document.querySelector('#chatLink').hidden=!state.chatProvider;
  document.querySelector('#accountLink span').textContent=translate(state.username?'Tài khoản':'Đăng nhập');
  for(const link of navigation.querySelectorAll('a')){
    if(link.hash===route)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  }
  localize(navigation);
}
export function preferencesView(){
  const opt=(value,active,label)=>'<option value="'+value+'" '+(active===value?'selected':'')+'>'+label+'</option>';
  return '<h2 id="dialogTitle">Cài đặt</h2><label class="field">Ngôn ngữ<select id="language">'+
    opt('vi',language(),'Tiếng Việt')+opt('en',language(),'English')+'</select></label>'+
    '<label class="field">Giao diện<select id="theme">'+opt('light',theme(),'Sáng')+opt('dark',theme(),'Tối')+'</select></label>';
}
