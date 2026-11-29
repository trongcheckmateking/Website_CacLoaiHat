import bcrypt from './vendor/bcryptjs/index.js';
import {ShopError,requireValue} from './validation.mjs';

const sessionName='__Host-hatmoc';
const week=7*24*3600;
const nowSeconds=()=>Math.floor(Date.now()/1000);
const randomToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
async function tokenDigest(value) {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
function usernameOf(input) {
  const username=String(input??'').trim().toLowerCase();
  requireValue(/^[a-z][a-z0-9_.-]{2,31}$/.test(username),'Tên đăng nhập cần 3–32 ký tự, bắt đầu bằng chữ, dùng a–z, số, dấu chấm, gạch dưới hoặc gạch ngang.');
  return username;
}
function checkPassword(password) {
  requireValue(typeof password==='string' && [...password].length>=15 && new TextEncoder().encode(password).length<=72,
    'Dùng cụm mật khẩu từ 15 ký tự, tối đa 72 byte UTF-8.');
}
function cookieToken(request){
  return (request.headers.get('cookie')||'').match(/(?:^|;\s*)__Host-hatmoc=([a-f0-9]{64})(?:;|$)/)?.[1];
}
const cookieHeader=(token,maxAge)=>sessionName+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+maxAge;
async function newSession(db,accountId){
  const token=randomToken(), hash=await tokenDigest(token);
  return {cookie:cookieHeader(token,week),statement:db.prepare('INSERT INTO shop_sessions VALUES(?,?,?)').bind(hash,accountId,nowSeconds()+week)};
}

export async function limitRequests(db,scope,identity,max,period) {
  const now=nowSeconds(),window=Math.floor(now/period);
  const key=await tokenDigest(scope+'/'+window+'/'+identity);
  const row=await db.prepare(`INSERT INTO lookup_windows(window_key,expires,attempts) VALUES(?,?,1)
    ON CONFLICT(window_key) DO UPDATE SET attempts=attempts+1 WHERE attempts<? RETURNING attempts`)
    .bind(key,(window+1)*period,max).first();
  if(!row)throw new ShopError(429,'Đã đạt giới hạn yêu cầu. Hãy thử lại sau.');
  if(row.attempts===1)await db.prepare('DELETE FROM lookup_windows WHERE expires<=?').bind(now).run();
}
export const clientOf=req=>req.headers.get('cf-connecting-ip')||req.headers.get('oai-authenticated-user-id')||'shared';
export async function actorOf(req,env){
  const token=cookieToken(req);
  const hash=token?await tokenDigest(token):null;
  const account=hash?await env.DB.prepare(`SELECT a.id,a.username FROM shop_sessions s JOIN accounts a ON a.id=s.account_id
    WHERE s.token_hash=? AND s.expires>?`).bind(hash,nowSeconds()).first():null;
  const assignment=await env.DB.prepare('SELECT account_id FROM shop_ownership WHERE slot=1').first();
  const email=req.headers.get('oai-authenticated-user-email');
  const platformOwner=Boolean(req.headers.get('oai-authenticated-user-id') && email && env.SHOP_OWNER_EMAIL &&
    email.toLowerCase()===env.SHOP_OWNER_EMAIL.trim().toLowerCase());
  const isOwner=account?assignment?.account_id===account.id:(!assignment&&platformOwner);
  return {account,isOwner:Boolean(isOwner),sessionHash:hash,bootstrap:!assignment&&platformOwner&&!account};
}
const dummyHash='$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
export async function accountAction(db,req,actor,action,data){
  if(action==='logout'){
    if(actor.sessionHash)await db.prepare('DELETE FROM shop_sessions WHERE token_hash=?').bind(actor.sessionHash).run();
    return {body:{ok:true},cookie:cookieHeader('',0)};
  }
  const username=action==='password'?actor.account?.username:usernameOf(data.username);
  if(action==='password')requireValue(actor.account,'Hãy đăng nhập trước.',401);
  requireValue(['register','login','recover','password'].includes(action),'Không tìm thấy.',404);
  await limitRequests(db,'auth-ip',clientOf(req),40,600);
  await limitRequests(db,'auth-'+action,username,10,600);
  const existing=await db.prepare('SELECT * FROM accounts WHERE username=?').bind(username).first();
  const id=existing?.id??crypto.randomUUID();
  const stmts=[];
  const body={username};
  if(action==='login' || action==='password'){
    const pw=action==='password'?data.currentPassword:data.password;
    const ok=typeof pw==='string' && new TextEncoder().encode(pw).length<=72 &&
      await bcrypt.compare(pw,existing?.password_hash??dummyHash);
    requireValue(existing && ok,'Tên đăng nhập hoặc mật khẩu không đúng.',401);
    if(action==='login' && data.portal==='owner'){
      const assignment=await db.prepare('SELECT account_id FROM shop_ownership WHERE slot=1').first();
      requireValue(assignment?.account_id===id,'Tài khoản này chưa được bàn giao quyền chủ cửa hàng.',403);
    }
  }
  if(action!=='login'){
    checkPassword(data.password);
    if(action==='register')requireValue(!existing,'Không thể sử dụng tên đăng nhập này.',409);
    let oldRecovery='';
    if(action==='recover'){
      oldRecovery=await tokenDigest(String(data.recovery??'').trim());
      requireValue(existing && oldRecovery===existing.recovery_hash,'Tên đăng nhập hoặc mã khôi phục không đúng.',401);
    }
    const recovery=randomToken();
    const [passwordHash,recoveryHash]=await Promise.all([bcrypt.hash(data.password,10),tokenDigest(recovery)]);
    body.recovery=recovery;
    if(action==='register'){
      stmts.push(db.prepare('INSERT INTO accounts VALUES(?,?,?,?)').bind(id,username,passwordHash,recoveryHash));
    }else{
      stmts.push(db.prepare('INSERT INTO edit_guards SELECT EXISTS(SELECT 1 FROM accounts WHERE id=? AND password_hash=? AND recovery_hash=?)')
        .bind(id,existing.password_hash,existing.recovery_hash),db.prepare('DELETE FROM edit_guards'),
        db.prepare('UPDATE accounts SET password_hash=?, recovery_hash=? WHERE id=?').bind(passwordHash,recoveryHash,id),
        db.prepare('DELETE FROM shop_sessions WHERE account_id=?').bind(id));
    }
  }else{
    // Prevent a concurrent password reset from reactivating an old credential.
    stmts.push(db.prepare('INSERT INTO edit_guards SELECT EXISTS(SELECT 1 FROM accounts WHERE id=? AND password_hash=?)').bind(id,existing.password_hash),db.prepare('DELETE FROM edit_guards'));
  }
  const session=await newSession(db,id);
  stmts.push(db.prepare('DELETE FROM shop_sessions WHERE expires<=?').bind(nowSeconds()),session.statement);
  await db.batch(stmts);
  return {body,cookie:session.cookie};
}

export function ownershipGuard(db,actor) {
  return actor.bootstrap?db.prepare('INSERT INTO edit_guards SELECT NOT EXISTS(SELECT 1 FROM shop_ownership)'):
    db.prepare(`INSERT INTO edit_guards SELECT EXISTS(SELECT 1 FROM shop_ownership o JOIN shop_sessions s
      ON o.account_id=s.account_id WHERE o.account_id=? AND s.token_hash=? AND s.expires>?)`).bind(actor.account.id,actor.sessionHash,nowSeconds());
}

export async function inviteOwner(db,actor,data){
  const target=await db.prepare('SELECT id FROM accounts WHERE username=?').bind(usernameOf(data.username)).first();
  requireValue(target && target.id!==actor.account?.id,'Chọn tài khoản đã đăng ký của người nhận.');
  if(actor.account){
    const row=await db.prepare('SELECT password_hash FROM accounts WHERE id=?').bind(actor.account.id).first();
    requireValue(typeof data.password==='string' && await bcrypt.compare(data.password,row.password_hash),'Cần mật khẩu hiện tại của chủ.',403);
  }
  const token=randomToken(),digest=await tokenDigest(token);
  await db.batch([ownershipGuard(db,actor),db.prepare('DELETE FROM edit_guards'),db.prepare(`INSERT INTO owner_invitations VALUES(1,?,?,?)
    ON CONFLICT(slot) DO UPDATE SET target=excluded.target,token_hash=excluded.token_hash,expires=excluded.expires`).bind(target.id,digest,nowSeconds()+1800)]);
  return {invitation:token};
}

export async function claimOwner(db,actor,data){
  requireValue(actor.account,'Đăng nhập tài khoản được mời trước.',401);
  const digest=await tokenDigest(String(data.invitation??'').trim());
  const id=actor.account.id;
  await db.batch([
    db.prepare('INSERT INTO edit_guards SELECT EXISTS(SELECT 1 FROM owner_invitations WHERE target=? AND token_hash=? AND expires>?)').bind(id,digest,nowSeconds()),
    db.prepare('DELETE FROM edit_guards'),db.prepare('DELETE FROM owner_invitations'),
    db.prepare('INSERT INTO shop_ownership VALUES(1,?) ON CONFLICT(slot) DO UPDATE SET account_id=excluded.account_id').bind(id),
    db.prepare('DELETE FROM shop_sessions WHERE account_id=? AND token_hash<>?').bind(id,actor.sessionHash),
    db.prepare('DELETE FROM chat_settings')
  ]);
  return {ok:true};
}
