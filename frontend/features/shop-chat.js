import {api,send} from './state.js';
import {language,translate} from './preferences.js';

const launcher=document.querySelector('#chatLauncher');
const panel=document.querySelector('#shopChatPanel');
const form=document.querySelector('#shopChatForm');
const log=document.querySelector('#shopChatLog');
const scroller=panel.querySelector('.shopChatScroll');
const prompts=panel.querySelector('.shopChatPrompts');
const status=document.querySelector('#chatStatus');
const history=[];
let username=null, provider=null, pending=null;

function setOpen(open,restoreFocus=false){
  panel.hidden=!open;
  launcher.setAttribute('aria-expanded',String(open));
  if(open){
    panel.querySelector('h2').focus({preventScroll:true});
    scroller.scrollTop=scroller.scrollHeight;
  }else if(restoreFocus)launcher.focus({preventScroll:true});
}
function setBusy(busy){
  form.elements.question.readOnly=busy;
  form.querySelector('button').disabled=busy;
  for(const button of prompts.querySelectorAll('button'))button.disabled=busy;
}
function bubble(role,text,label){
  const message=document.createElement('div');
  message.className='shopMessage '+role;
  const author=document.createElement('strong');
  author.textContent=translate(label);
  const content=document.createElement('p');
  content.setAttribute('translate','no');
  content.textContent=text;
  message.append(author,content);
  log.append(message);
  scroller.scrollTop=scroller.scrollHeight;
  return message;
}
export function syncChat(state){
  const nextProvider=state.chatProvider??null, nextUser=state.username??null;
  if(provider!==nextProvider||username!==nextUser){
    pending?.abort();pending=null;
    history.length=0;log.replaceChildren();form.reset();status.textContent='';setBusy(false);
  }
  provider=nextProvider;username=nextUser;
  const notice=provider==='groq'?'Câu hỏi của bạn được gửi đến Groq.':
    provider==='gemini'?'Câu hỏi của bạn được gửi đến Gemini.':'Hướng dẫn tự động về sản phẩm, đặt hàng và giao hàng.';
  document.querySelector('#chatMode').textContent=translate(notice);
}
async function ask(text){
  const question=text.trim();
  if(!question||pending)return;
  const request=new AbortController();
  pending=request;
  const user={role:'user',content:question};
  const messages=[...history.slice(-6),user].map(m=>({...m,content:m.content.slice(0,m.role==='user'?600:1800)}));
  const userBubble=bubble('user',question,'Bạn');
  setBusy(true);
  form.elements.question.value='';
  status.textContent=translate('Đang trả lời…');
  try{
    const result=await api('/api/chat',{...send('POST',{messages,language:language(),provider}),signal:request.signal});
    if(pending!==request)return;
    history.push(user,{role:'assistant',content:result.answer});
    bubble('assistant',result.answer,result.mode==='guide'?'Hướng dẫn cửa hàng':'Hạt Mộc AI');
    if(history.length>12){
      history.splice(0,2);log.firstElementChild.remove();log.firstElementChild.remove();
    }
    status.textContent='';
  }catch(error){
    if(pending!==request)return;
    userBubble.remove();
    form.elements.question.value=question;
    status.textContent=translate(error.status?error.message:'Cửa hàng tạm thời chưa xử lý được. Vui lòng thử lại.');
  }finally{
    if(pending===request){pending=null;setBusy(false);}
  }
}
launcher.addEventListener('click',()=>setOpen(panel.hidden,!panel.hidden));
document.querySelector('#closeChat').addEventListener('click',()=>setOpen(false,true));
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!panel.hidden&&!document.querySelector('dialog[open]')){
    event.preventDefault();setOpen(false,true);
  }
});
document.addEventListener('pointerdown',event=>{
  if(!panel.hidden&&!event.target.closest('.shopChat'))setOpen(false);
});
window.addEventListener('hashchange',()=>setOpen(false));
form.addEventListener('submit',event=>{
  event.preventDefault();event.stopPropagation();
  ask(form.elements.question.value);
});
prompts.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(button)ask(button.textContent);
});
syncChat({});
