/* Hôtel Kannibal : accès aux données.
   - Mode « local » : tout est enregistré dans le navigateur du launcher (localStorage). Aucun joueur ni salon fictif : les chambres des autres joueurs viennent uniquement du serveur.
   - Mode « remote » : les appels passent par le launcher (postMessage -> IPC "hotel:call" -> serveur).
   Si le serveur ne répond pas, on retombe automatiquement sur le mode local. */
(function(){
'use strict';
const KEY='kannibalHotel.v1';
const Local={
 async load(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}},
 async save(p){try{localStorage.setItem(KEY,JSON.stringify(p))}catch(e){}return true},
 async rooms(){return []},
 async room(id){return{error:'notfound'}}
};
/* Salons publics (créés par les admins, toujours ouverts même vides) */
const LKEY='kannibalHotel.lounges.v1';
const SEED=[]; /* aucun salon fictif : seuls les salons créés par les admins existent */
const LLocal={
 read(){try{
   const j=localStorage.getItem(LKEY);if(j===null)return [];
   let a=JSON.parse(j);if(!Array.isArray(a))return [];
   /* nettoyage unique : retire l'ancien salon d'accueil fictif des versions de test */
   if(localStorage.getItem(LKEY+'.clean')!=='1'){a=a.filter(l=>l.id!=='accueil');localStorage.setItem(LKEY,JSON.stringify(a));localStorage.setItem(LKEY+'.clean','1')}
   return a}catch(e){return []}},
 write(a){try{localStorage.setItem(LKEY,JSON.stringify(a))}catch(e){}},
 async list(){return this.read().map(l=>({id:l.id,name:l.name,shape:l.shape,style:l.style,perm:true,vis:0}))},
 async get(id){const l=this.read().find(x=>x.id===id);return l||{error:'notfound'}},
 async save(l){const a=this.read(),i=a.findIndex(x=>x.id===l.id);if(i>=0)a[i]=l;else a.push(l);this.write(a);return true},
 async del(id){this.write(this.read().filter(x=>x.id!==id));return true}
};
const pending=new Map();let n=0;
function call(action,payload){
 return new Promise(res=>{
  if(parent===window){res({ok:false,status:0});return}
  const id=++n;pending.set(id,res);
  parent.postMessage({a:'hotelCall',id,action,payload},'*');
  setTimeout(()=>{if(pending.delete(id))res({ok:false,status:0})},8000);
 });
}
window.addEventListener('message',e=>{const d=e.data||{};if(d.a==='hotelResult'&&pending.has(d.id)){const f=pending.get(d.id);pending.delete(d.id);f(d)}});

window.HotelBackend={
 mode:'local',
 async init(wantRemote){
  if(!wantRemote)return this.mode;
  const r=await call('me');
  if(r.ok&&r.body){this.mode='remote';this._me=r.body.profile||null}
  return this.mode;
 },
 async load(){
  if(this.mode==='remote')return this._me;
  return Local.load();
 },
 async save(p){
  await Local.save(p); // copie locale de secours
  if(this.mode==='remote'){const r=await call('save',p);if(!r.ok)this.mode='local'}
  return true;
 },
 async rooms(){
  if(this.mode==='remote'){const r=await call('rooms');if(r.ok&&r.body&&r.body.rooms)return r.body.rooms;this.mode='local'}
  return Local.rooms();
 },
 async lounges(){
  if(this.mode==='remote'){const r=await call('lounges');if(r.ok&&r.body&&r.body.lounges)return r.body.lounges}
  return LLocal.list();
 },
 async lounge(id){
  if(this.mode==='remote'){const r=await call('lounge',{id});if(r.ok&&r.body&&r.body.lounge)return r.body.lounge}
  return LLocal.get(id);
 },
 async saveLounge(l){
  await LLocal.save(l);
  if(this.mode==='remote'){const r=await call('lounge_save',l);if(!r.ok)return false}
  return true;
 },
 async deleteLounge(id){
  await LLocal.del(id);
  if(this.mode==='remote'){const r=await call('lounge_delete',{id});if(!r.ok)return false}
  return true;
 },
 async sync(p){
  if(this.mode!=='remote')return null;
  const r=await call('sync',p);
  return r.ok&&r.body?r.body:null;
 },
 async room(id){
  if(this.mode==='remote'){
   const r=await call('room',{id});
   if(r.status===403)return{error:'blocked'};
   if(r.ok&&r.body&&r.body.room)return r.body.room;
   this.mode='local';
  }
  return Local.room(id);
 }
};
})();
