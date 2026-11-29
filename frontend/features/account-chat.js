import {api,send,read} from './state.js';
import {translate,locale} from './preferences.js';
import {esc,money} from './catalog.js';

const chatHistory=[];
const providerLabel=provider=>provider==='groq'?'Groq':'Gemini';
const button=(action,label)=>`<button type="button" class="secondary" data-feature="${action}">${label}</button>`;
const field=(name,label,type,auto='off',extra='')=>`<label class="field">${label}<input name="${name}" type="${type}" autocomplete="${auto}" required ${extra}></label>`;
const userField=()=>field('username','Tên đăng nhập','text','username','minlength="3" maxlength="32" autocapitalize="none" spellcheck="false"');
function pass(name,label,existing=false){
  const id='account-'+name;
  return `<div class="field"><label for="${id}">${label}</label><div class="passwordField">
    <input id="${id}" name="${name}" type="password" autocomplete="${existing?'current-password':'new-password'}"
      autocapitalize="none" spellcheck="false" required ${existing?'':'minlength="9" pattern=".{9,}"'}>
    <button type="button" class="passwordEye" aria-controls="${id}" aria-label="Hiện mật khẩu" aria-pressed="false" title="Hiện mật khẩu">
      <svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>
        <path class="eyeSlash" d="m3 3 18 18"/>
      </svg>
    </button></div></div>`;
}
export function togglePassword(button){
  const input=document.getElementById(button.getAttribute('aria-controls'));
  const show=input.type==='password';
  input.type=show?'text':'password';
  button.setAttribute('aria-pressed',String(show));
  button.title=translate(show?'Ẩn mật khẩu':'Hiện mật khẩu');
}
const failure='<p class="error" role="alert"></p>';
const form=(id,inputs,submit)=>`<form data-feature-form="${id}">${inputs}${failure}<button class="btn">${submit}</button></form>`;
const title=text=>`<h2 id="dialogTitle">${text}</h2>`;
const panel=(context,markup)=>context.show(markup,'accountChat');
const note='<p class="muted">Mật khẩu cần ít nhất 9 ký tự, tối đa 72 byte UTF-8.</p>';

function accountView(){
  const state=read();
  if(!state.username)return title('Đăng nhập hoặc đăng ký')+
    '<div class="portalChoices">'+button('customer-login','Khách mua hàng')+button('owner-login','Chủ cửa hàng')+'</div>';
  return title('Tài khoản của bạn')+(state.username?`<p><strong translate="no">${esc(state.username)}</strong></p>`:'')+
    '<div class="accountTools">'+(state.isOwner?button('manage','Quản lý cửa hàng'):'')+
    (state.username?button('history','Đơn của tôi')+button('password','Đổi mật khẩu')+
    (state.isOwner?'':button('claim','Nhận bàn giao'))+button('logout','Đăng xuất'):button('customer-login','Đăng nhập tài khoản Hạt Mộc'))+'</div>';
}

function settingsView(state){
  const active=state.chatProvider;
  return title('Trợ lý AI')+`<p>${active?'Đang dùng '+providerLabel(active):'Chưa kết nối nhà cung cấp'}.</p>`+
    form('configure',`<label class="field">Nhà cung cấp<select name="provider"><option value="groq">Groq</option><option value="gemini" ${active==='gemini'?'selected':''}>Gemini</option></select></label>
    ${field('key','API key của nhà cung cấp','password','off','maxlength="512"')}
    <p class="muted">Nút bên dưới sẽ gửi một tin thử với khóa mới. Hội thoại của khách dùng hạn mức của tài khoản bạn chọn.</p>
    <p><a target="_blank" rel="noreferrer" href="https://console.groq.com/keys">Lấy khóa Groq</a> · <a target="_blank" rel="noreferrer" href="https://aistudio.google.com/apikey">Lấy khóa Gemini</a></p>`,'Kiểm tra và bật')+
    (active?button('disable-chat','Ngắt kết nối AI'):'');
}

function chatView(provider){
  if(!provider)return title('Hỏi về sản phẩm')+'<p>Cửa hàng chưa bật trợ lý AI.</p>';
  const transcript=chatHistory.map(m=>`<div class="chatLine ${m.role}"><b>${m.role==='user'?'Bạn':'Hạt Mộc AI'}</b><p translate="no">${esc(m.content)}</p></div>`).join('');
  return title('Hỏi về sản phẩm')+`<p class="muted">Tin nhắn gửi tới ${providerLabel(provider)} để tư vấn theo danh mục cửa hàng. Dùng mục Tra đơn cho thông tin đơn hàng.</p>
    <div class="chatLog" role="log" aria-live="polite">${transcript}</div>`+
    form('chat','<label class="field">Câu hỏi<textarea required name="question" maxlength="600" rows="2" placeholder="Túi mắc ca 500 g còn hàng không?"></textarea></label>','Gửi câu hỏi');
}
function secretView(heading,intro,value){
  return title(heading)+`<p>${intro}</p><label class="field">Mã dùng một lần<input readonly value="${esc(value)}" spellcheck="false"></label>`+button('saved-code','Đã lưu mã');
}

export async function featureClick(action,context){
  const state=read();
  switch(action){
    case 'manage': context.close();location.hash='owner';return;
    case 'customer-login':
    case 'owner-login': {
      const owner=action==='owner-login';
      if(owner && state.isOwner && !state.username){
        return panel(context,title('Chủ cửa hàng')+button('manage','Quản lý cửa hàng')+button('account','Chọn lại vai trò'));
      }
      const portal=owner?'owner':'customer';
      return panel(context,title(owner?'Đăng nhập chủ cửa hàng':'Đăng nhập khách hàng')+
        form('login','<input type="hidden" name="portal" value="'+portal+'">'+userField()+pass('password','Mật khẩu',true),'Đăng nhập')+
        '<div class="accountTools">'+button('register',owner?'Đăng ký để nhận bàn giao':'Đăng ký tài khoản')+button('recover','Quên mật khẩu')+'</div>'+
        (owner?'<p class="muted">Nếu đã có mã bàn giao, đăng nhập bằng lối khách rồi chọn Nhận bàn giao trong Tài khoản.</p><a target="_top" href="/signin-with-chatgpt?return_to=%2F%3Fview%3Downer">Đăng nhập quản trị ban đầu bằng ChatGPT</a>':'')+
        button('account','Chọn lại vai trò'));
    }
    case 'account': return panel(context,accountView());
    case 'saved-code': await context.refresh();if(context.resumeCheckout())return;return panel(context,accountView());
    case 'register': return panel(context,title('Đăng ký tài khoản')+form('register',userField()+note+pass('password','Mật khẩu mới'),'Tạo tài khoản')+button('account','Đã có tài khoản'));
    case 'recover': return panel(context,title('Khôi phục tài khoản')+form('recover',userField()+field('recovery','Mã khôi phục đã lưu','password')+note+pass('password','Mật khẩu mới'),'Đặt lại mật khẩu'));
    case 'password': return panel(context,title('Đổi mật khẩu')+form('password',pass('currentPassword','Mật khẩu hiện tại',true)+note+pass('password','Mật khẩu mới'),'Lưu mật khẩu'));
    case 'claim': return panel(context,title('Nhận bàn giao')+form('claim',field('invitation','Mã bàn giao chủ cũ gửi riêng','password')+'<p>Sau khi nhận, tài khoản này quản lý sản phẩm và đơn hàng. Bạn có thể cấu hình khóa AI của riêng mình.</p>','Nhận quyền chủ cửa hàng'));
    case 'invite': return panel(context,title('Bàn giao cửa hàng')+form('invite','<p>Người nhận đăng ký một tài khoản Hạt Mộc trước. Nhập đúng tên tài khoản của họ. Khi họ nhận mã, quyền quản trị và kết nối AI hiện tại của chủ cũ sẽ kết thúc.</p>'+userField()+(state.username?pass('password','Mật khẩu hiện tại của bạn',true):''),'Tạo mã bàn giao'));
    case 'settings': return panel(context,settingsView(state));
    case 'chat': return panel(context,chatView(state.chatProvider));
    case 'disable-chat':
      if(!window.confirm(translate('Ngắt kết nối và xóa khóa AI đã lưu?')))return;
      await api('/api/owner/chat-settings',send('POST',{disable:true}));
      chatHistory.length=0;
      await context.refresh();return panel(context,settingsView(read()));
    case 'logout':
      await api('/api/account/logout',send('POST',{}));chatHistory.length=0;
      context.close();await context.refresh();context.msg('Đã đăng xuất.');return;
    case 'history': {
      const orders=await api('/api/account/orders');
      return panel(context,title('Đơn của tôi')+(orders.length?orders.map(o=>
        `<article class="order"><b>${o.id.slice(0,8).toUpperCase()} · ${esc(o.status)}</b><p>${esc(new Date(o.created).toLocaleString(locale()))}</p>
        ${o.items.map(i=>`<div><span translate="no">${esc(i.name)}</span> · ${i.grams} g × ${i.qty}</div>`).join('')}
        <p>Tiền hàng ${money(o.total)}${o.shippingFee==null?' · Chưa chốt phí giao':' · Phí giao '+money(o.shippingFee)}</p></article>`).join(''):'<p>Các đơn đặt khi đã đăng nhập sẽ xuất hiện ở đây.</p>'));
    }
  }
}

export async function featureSubmit(f,context){
  if(f.dataset.sending)return;
  f.dataset.sending='yes';
  const submit=f.querySelector('button.btn');
  submit.disabled=true;
  const original=submit.textContent;
  submit.textContent=translate('Đang xử lý…');
  const data=Object.fromEntries(new FormData(f));
  const action=f.dataset.featureForm;
  try{
    if(action==='chat'){
      const user={role:'user',content:data.question.trim()};
      if(!user.content)throw Error('Bạn hãy nhập câu hỏi.');
      const messages=[...chatHistory.slice(-6),user].map(m=>({...m,content:m.content.slice(0,m.role==='user'?600:1800)}));
      const {answer}=await api('/api/chat',send('POST',{messages}));
      chatHistory.push(user,{role:'assistant',content:answer});
      if(chatHistory.length>12)chatHistory.splice(0,2);
      if(f.isConnected && context.open())panel(context,chatView(read().chatProvider));
    }else if(action==='configure'){
      await api('/api/owner/chat-settings',send('POST',data));
      f.reset();chatHistory.length=0;await context.refresh();
      panel(context,settingsView(read()));context.msg('Nhà cung cấp đã trả lời tin thử.');
    }else if(action==='invite'){
      const result=await api('/api/owner/invite',send('POST',data));
      panel(context,secretView('Mã bàn giao','Gửi riêng cho '+data.username+'. Mã có hiệu lực 30 phút và chỉ dành cho tài khoản này.',result.invitation));
    }else{
      const result=await api('/api/account/'+action,send('POST',data));
      chatHistory.length=0;
      if(result.recovery){
        // Show the one-time code even if the next catalog refresh fails.
        panel(context,secretView('Lưu mã khôi phục','Cất mã này ở nơi riêng tư để đặt lại mật khẩu nếu quên. Mã cũ (nếu có) đã hết hiệu lực.',result.recovery));
        await context.refresh();
      }else{
        await context.refresh();
        if(!f.isConnected || !context.open())return;
        if(action==='login' && context.resumeCheckout())return;
        if((data.portal==='owner' || action==='claim') && read().isOwner){
          context.close();location.hash='owner';
        }else panel(context,accountView());
        context.msg(action==='claim'?'Đã nhận bàn giao.':'Đã đăng nhập.');
      }
    }
  }finally{delete f.dataset.sending;submit.disabled=false;submit.textContent=original;}
}
