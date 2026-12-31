/* Hôtel Kannibal : moteur (rendu isométrique, chambres, décoration, boutique, hall).
   Dépend de hotel-data.js (catalogues) et hotel-backend.js (sauvegarde / réseau). */
(()=>{
'use strict';
const {PROPDEFS,SHAPES,STYLES,mkInt,has,cells,DEFS,DEF,PL,BOTS,PHRASES,UNLOCKS}=window.HotelData;
const {AV,PRESETS,KB,KB_LOOK,CR_LOOK,CR_DEFAULT,CR_FIELDS,crList,drawCreator,crUrl,DEFAULT_LOOK,spriteFor,W:CW,CX:CCX,LY:CLY,FEET:CFEET}=window.HotelChars;
const dims=(d,rot)=>rot%2?[d.h,d.w]:[d.w,d.h];
const TW=64,TH=32,WH=112;
const $=s=>document.querySelector(s);
const rnd=n=>Math.floor(Math.random()*n);
const pickOf=a=>a[rnd(a.length)];
const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const shade=(h,a)=>'rgb('+hexRgb(h).map(v=>Math.round(a>=0?v+(255-v)*a:v*(1+a))).join(',')+')';
const P=(x,y,z=0)=>[(x-y)*TW/2,(x+y)*TH/2-z];
const SPI={};const imgOf=d=>{let i=SPI[d.id];if(!i&&d.file){i=SPI[d.id]=new Image();i.src=d.file}return i};Object.entries(window.HotelSprites||{}).forEach(([k,v])=>{const i=new Image();i.src=v.u;SPI[k]=i});

/* ---------- Données ---------- */

const S={coins:850,owned:new Set(['shape:petit','style:violet']),unl:new Set(),claimed:new Set(),visited:new Set(),inv:{bed:1,armchair:1,chair:2,plant:1,cube:1},open:true,view:'room',edit:false,hold:null,tab:'inv',shop:'items',af:'all',log:[],timers:[],doorHot:false,hv:null,rooms:[],launcher:{},eggs:{},user:{},themes:{unlocked:[],all:false,sub:false,current:''},play:0,active:false,lounges:[],isAdmin:false,dev:false,god:false,tot:0};
/* Succès du launcher liés à l'hôtel : le jeu prévient le launcher (postMessage), qui les débloque et affiche la notification. */
const reported=new Set();
function ach(key){if(reported.has(key))return;reported.add(key);try{if(parent!==window)parent.postMessage({a:'hotelAch',key},'*')}catch(e){}}
function checkAch(){
 if(!S.ready)return;
 const n=home.items.length;
 if(n>=10)ach('hotelDecor');if(n>=30)ach('hotelPro');
 if(S.coins>=1000)ach('hotelRich');
 if((S.tot||0)>=3600)ach('hotelHabitue');if((S.tot||0)>=36000)ach('hotelResident');
}
const god=()=>!!(S.isAdmin&&S.god);
const unlim=()=>S.view==='room'&&((cur.lounge&&S.isAdmin)||god());
const home={owner:'me',shape:'petit',style:'violet',int:mkInt('petit','violet'),items:[],av:[]};
S.look=(S.look&&Number.isInteger(S.look.kb)&&S.look.kb>=0&&S.look.kb<KB.length)?S.look:Object.assign({},DEFAULT_LOOK);
let cur=home,me=null,V={s:1,ox:0,oy:0},uidN=1,last=performance.now();

/* ---------- Dessin ---------- */
function poly(c,pts,fill,stroke,lw){c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||1;c.stroke()}}
function line(c,a,b,col,lw){c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.strokeStyle=col;c.lineWidth=lw;c.stroke()}
function faceG(c,pts,col,top,bot){
 const ys=pts.map(p=>p[1]),y0=Math.min(...ys),y1=Math.max(...ys);
 if(y1-y0<2){poly(c,pts,col);return}
 const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,shade(col,top));g.addColorStop(1,shade(col,bot));
 poly(c,pts,g);
}
function box(c,x,y,w,h,z0,z1,col){
 const E='rgba(12,6,28,.62)';
 const R=[P(x+w,y,z0),P(x+w,y+h,z0),P(x+w,y+h,z1),P(x+w,y,z1)],F=[P(x,y+h,z0),P(x+w,y+h,z0),P(x+w,y+h,z1),P(x,y+h,z1)],T=[P(x,y,z1),P(x+w,y,z1),P(x+w,y+h,z1),P(x,y+h,z1)];
 faceG(c,R,col,-.2,-.46);poly(c,R,null,E,.8);
 faceG(c,F,col,.04,-.2);poly(c,F,null,E,.8);
 faceG(c,T,col,.3,.12);poly(c,T,null,E,.8);
 line(c,T[0],T[3],shade(col,.5),1.2);line(c,T[3],T[2],shade(col,.38),1.2);   // arêtes éclairées du dessus
 line(c,F[3],F[0],shade(col,.22),1);                                          // arête verticale gauche
}
const monthsNow=()=>(cur===home||cur.lounge)?(S.themes.months||0):((cur.p&&cur.p.months)||0);
function counterLabel(c,d,x,y,w,h,z0){
 const m=monthsNow(),[sx,sy]=P(x+w/2,y+h/2,(z0||0)+84);
 c.save();c.textAlign='center';c.shadowColor='#a855f7';c.shadowBlur=10;c.fillStyle='#f5d0fe';
 c.font='700 18px Display,sans-serif';c.fillText(m>0?String(m):'—',sx,sy);c.shadowBlur=0;c.font='700 9px Body,sans-serif';c.fillStyle='#c4b5fd';c.fillText('MOIS D’AFFILÉE',sx,sy+11);c.restore();
}
/* Emplacements des coussins-compteur (en cases, dans l'encombrement 3x3 d'un canapé d'angle) : 1 coussin = 1 mois, jusqu'à 12 */
const CUSH=[0,1,2,3,4,5,6].map(k=>[.45+.35*k,.5,.28,.2]).concat([0,1,2,3,4].map(k=>[.5,1.0+.33*k,.2,.28]));
const xf=(k,p)=>k===0?p:k===1?[p[1],p[0],p[3],p[2],p[4],p[5],p[6]]:k===2?[1-p[0]-p[2],1-p[1]-p[3],p[2],p[3],p[4],p[5],p[6]]:[1-p[1]-p[3],1-p[0]-p[2],p[3],p[2],p[4],p[5],p[6]];
const tcell=(k,i,j,W,H)=>k===0?[i,j]:k===1?[j,i]:k===2?[W-1-i,H-1-j]:[H-1-j,W-1-i];
const rk=rot=>((rot%4)+4)%4;
function segCells(d,k,sg){const r=[];for(let i=sg[0];i<sg[0]+sg[2];i++)for(let j=sg[1];j<sg[1]+sg[3];j++)r.push(tcell(k,i,j,d.w,d.h));return r}
function segRect(d,k,sg){const cs=segCells(d,k,sg),xs=cs.map(q=>q[0]),ys=cs.map(q=>q[1]),x0=Math.min(...xs),y0=Math.min(...ys);return[x0,y0,Math.max(...xs)-x0+1,Math.max(...ys)-y0+1]}
function partsFor(d,k){
 if(d.cushions){
  const m=Math.min(12,monthsNow()),ex=[];
  CUSH.forEach((q,i)=>{const on=i<m,col=on?['#f0abfc','#e879f9','#c084fc'][i%3]:'#4c3f7a';
   ex.push([q[0]/3,q[1]/3,q[2]/3,q[3]/3,17,on?33:21,col]);ex.push([(q[0]+.03)/3,(q[1]+.03)/3,(q[2]-.06)/3,(q[3]-.06)/3,on?33:21,on?36:23,on?'#fdf4ff':'#6b5aa6'])});
  return d.parts.concat(ex).map(p=>xf(k,p)).sort((a,b)=>a[4]-b[4]||(a[0]+a[2]+a[1]+a[3])-(b[0]+b[2]+b[1]+b[3]));
 }
 d._p=d._p||{};
 if(!d._p[k])d._p[k]=d.parts.map(p=>xf(k,p)).sort((a,b)=>a[4]-b[4]||(a[0]+a[2]+a[1]+a[3])-(b[0]+b[2]+b[1]+b[3]));
 return d._p[k];
}
function drawItem(c,d,x,y,rot,alpha,z0,seg){
 z0=z0||0;
 const k=rk(rot),[w,h]=dims(d,rot);
 let ps=partsFor(d,k);
 if(seg!==undefined&&d.segs){const [rx,ry,rw,rh]=segRect(d,k,d.segs[seg]);ps=ps.filter(p=>{const cx=(p[0]+p[2]/2)*w,cy=(p[1]+p[3]/2)*h;return cx>=rx&&cx<rx+rw&&cy>=ry&&cy<ry+rh})}
 c.save();if(alpha!=null)c.globalAlpha=alpha;
 if(d.glow&&!seg){const [sx,sy]=P(x+w/2,y+h/2,z0);c.save();c.translate(sx,sy);c.scale(1,.5);const g=c.createRadialGradient(0,0,0,0,0,d.small?36:72);g.addColorStop(0,d.glow+'66');g.addColorStop(1,d.glow+'00');c.fillStyle=g;c.beginPath();c.arc(0,0,d.small?36:72,0,7);c.fill();c.restore()}
 if(d.sp){
  const im=imgOf(d);
  if(d.pk&&im&&im.complete&&im.naturalWidth){
   const cx=P(x+w,y+h)[0],by=P(x+w,y+h,z0)[1];c.save();c.imageSmoothingEnabled=false;
   if(seg===undefined&&d.glow){}
   c.translate(cx,by);if((k&1)===1)c.scale(-1,1);c.drawImage(im,-im.naturalWidth/2,-im.naturalHeight);c.restore();
  }else if(!d.pk&&im&&im.complete&&im.naturalWidth){
   const sw=(w+h)*TW/2*(d.fit||1),sh=sw*d.ph/d.pw,cx=P(x+w/2,y+h/2)[0],by=P(x+w,y+h,z0)[1]-1-(d.oy||0),flip=(k&1)===1;
   c.save();
   if(seg!==undefined&&d.segs){const [rx,ry,rw,rh]=segRect(d,k,d.segs[seg]),X0=x+rx,X1=x+rx+rw,Y0=y+ry,Y1=y+ry+rh,H=240;
    c.beginPath();[P(X0,Y0,H),P(X1,Y0,H),P(X1,Y0,z0),P(X1,Y1,z0),P(X0,Y1,z0),P(X0,Y1,H)].forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.clip()}
   if(d.glow&&!seg){const [sx,sy]=P(x+w/2,y+h/2,z0);c.save();c.translate(sx,sy);c.scale(1,.5);const g=c.createRadialGradient(0,0,0,0,0,72);g.addColorStop(0,d.glow+'55');g.addColorStop(1,d.glow+'00');c.fillStyle=g;c.beginPath();c.arc(0,0,72,0,7);c.fill();c.restore()}
   c.translate(cx,by);if(flip)c.scale(-1,1);c.drawImage(im,-sw/2,-sh,sw,sh);c.restore();
  }
 }
 if(!z0&&!d.flat&&!d.small&&!seg&&ps.length){const q=[P(x-.04,y+.1),P(x+w+.12,y+.04),P(x+w+.12,y+h+.14),P(x-.04,y+h+.14)];poly(c,q,'rgba(6,2,16,.3)')}
 ps.forEach(p=>box(c,x+p[0]*w,y+p[1]*h,p[2]*w,p[3]*h,p[4]+z0,p[5]+z0,p[6]));
 if(d.counter&&!seg)counterLabel(c,d,x,y,w,h,z0);
 c.restore();
}
/* Découpe d'un meuble en plusieurs tranches pour le tri en profondeur (canapé d'angle : on peut se tenir dans le creux) */
function itemDraws(c,it,alpha,z0){
 const d=DEF[it.type],[w,h]=dims(d,it.rot);
 if(!d.segs)return[{k:it.x+w+it.y+h,f:()=>drawItem(c,d,it.x,it.y,it.rot,alpha)}];
 const k=rk(it.rot);
 const out=d.segs.map((sg,i)=>{const [rx,ry,rw,rh]=segRect(d,k,sg);return{k:it.x+rx+rw+it.y+ry+rh,f:()=>drawItem(c,d,it.x,it.y,it.rot,alpha,0,i)}});
 const lab=d.counter?[{k:it.x+w+it.y+h+.5,f:()=>{c.save();if(alpha!=null)c.globalAlpha=alpha;counterLabel(c,d,it.x,it.y,w,h,0);c.restore()}}]:[];
 return out.concat(lab);
}
function windowY(c,I,x,y){
 const pt=(u,z)=>P(x+u,y,z);
 const quad=(u0,z0,u1,z1,fill,stroke,lw)=>poly(c,[pt(u0,z0),pt(u1,z0),pt(u1,z1),pt(u0,z1)],fill,stroke,lw);
 quad(.06,30,.94,106,shade(I.trim,-.1),'rgba(0,0,0,.35)',1.2);
 const gl=[pt(.12,36),pt(.88,36),pt(.88,100),pt(.12,100)],g=c.createLinearGradient(0,gl[3][1],0,gl[0][1]);
 g.addColorStop(0,'#7a3ee0');g.addColorStop(.45,'#33156e');g.addColorStop(1,'#0e0623');
 poly(c,gl,g);
 const R=rng(pt(0,0));
 c.save();c.beginPath();gl.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath();c.clip();
 const mo=pt(.74,86);c.fillStyle='rgba(235,220,255,.9)';c.beginPath();c.arc(mo[0],mo[1],4.2,0,7);c.fill();
 for(let k=0;k<6;k++){const u=.12+k*.13,hgt=16+R()*34;quad(u,36,u+.15,36+hgt,k%2?'#1b0d44':'#241058');
  for(let w=0;w<3;w++)if(R()>.35){const q=pt(u+.03+(w%2)*.06,36+5+R()*(hgt-8));c.fillStyle=R()>.5?'#ffd98a':'#c4a0ff';c.fillRect(q[0],q[1],2,2)}}
 poly(c,[pt(.2,36),pt(.34,36),pt(.62,100),pt(.48,100)],'rgba(255,255,255,.08)');
 poly(c,[pt(.5,36),pt(.55,36),pt(.76,100),pt(.71,100)],'rgba(255,255,255,.05)');
 c.restore();
 c.save();c.shadowBlur=8;c.shadowColor='#a78bfa';poly(c,gl,null,'#c4b5fd',1.6);c.restore();
 line(c,pt(.5,36),pt(.5,100),I.trim,2.2);line(c,pt(.12,68),pt(.88,68),I.trim,2.2);
 quad(.04,26,.96,31,shade(I.trim,.25),'rgba(0,0,0,.3)',.8);
}
function doorPoly(I){const y=I.door;return[P(0,y+.1),P(0,y+.9),P(0,y+.9,96),P(0,y+.1,96)]}
function drawDoor(c,I,hot){
 const y=I.door;
 c.save();c.shadowBlur=hot?18:9;c.shadowColor='#a78bfa';
 poly(c,doorPoly(I),'#0a0712',hot?'#e9ddff':'#a78bfa',hot?4:2.5);c.restore();
 const lf=[P(0,y+.17),P(0,y+.83),P(0,y+.83,89),P(0,y+.17,89)];
 const g=c.createLinearGradient(0,lf[0][1],0,lf[3][1]);g.addColorStop(0,'#5a38b8');g.addColorStop(.6,'#2a1666');g.addColorStop(1,'#150a35');
 poly(c,lf,g,'#7c5cdc',1);
 poly(c,[P(0,y+.22,18),P(0,y+.46,18),P(0,y+.46,84),P(0,y+.22,84)],'rgba(255,255,255,.1)');
 line(c,P(0,y+.5),P(0,y+.5,89),'#1a0f3d',2);
 const k=P(0,y+.44,40),k2=P(0,y+.56,40);c.fillStyle='#fbbf24';c.fillRect(k[0]-1.5,k[1]-6,3,12);c.fillRect(k2[0]-1.5,k2[1]-6,3,12);
 poly(c,[P(0,y+.12,99),P(0,y+.88,99),P(0,y+.88,111),P(0,y+.12,111)],'#064e3b','#2dd4bf',1.5);
 const e=P(0,y+.83,101.5);
 c.save();c.translate(e[0],e[1]);c.transform(.5,-.25,0,1,0,0);c.font='700 12px Display,sans-serif';c.fillStyle='#99f6e4';c.fillText('SORTIE',1,0);c.restore();
}
function rng(q){let a=(Math.abs(Math.round(q[0]*7+q[1]*13))+1)|0;return()=>{a=(a*1664525+1013904223)|0;return((a>>>8)&65535)/65535}}
function wallDeco(c,I,pt){
 const p=I.pat;
 if(p==='wain'){poly(c,[pt(0,9),pt(1,9),pt(1,44),pt(0,44)],'rgba(0,0,0,.17)');line(c,pt(0,44),pt(1,44),I.trim,2.5)}
 else if(p==='ribs'){for(let k=1;k<8;k++){line(c,pt(k/8,9),pt(k/8,WH),'rgba(0,0,0,.22)',1.3);line(c,pt(k/8+.04,9),pt(k/8+.04,WH),'rgba(255,255,255,.08)',1)}}
 else if(p==='seams'){line(c,pt(0,9),pt(0,WH),'rgba(0,0,0,.16)',1);line(c,pt(0,58),pt(1,58),'rgba(0,0,0,.14)',1)}
 else if(p==='glow'){c.save();c.shadowBlur=8;c.shadowColor='#ec4899';line(c,pt(0,28),pt(1,28),'#f472b6',2.5);c.shadowColor='#22d3ee';line(c,pt(0,WH-10),pt(1,WH-10),'#67e8f9',2.5);c.restore()}
 else if(p==='hazard'){for(let k=0;k<8;k++)poly(c,[pt(k/8,9),pt((k+1)/8,9),pt((k+1)/8,20),pt(k/8,20)],k%2?'#facc15':'#111827')}
 else if(p==='stripe'){poly(c,[pt(0,12),pt(1,12),pt(1,26),pt(0,26)],'#22d3ee');poly(c,[pt(0,32),pt(1,32),pt(1,40),pt(0,40)],'#fde047')}
 else if(p==='brick'){const lc=I.patc||'rgba(0,0,0,.28)';for(let z=9,r=0;z<WH;z+=14,r++){line(c,pt(0,z),pt(1,z),lc,1.1);for(let k=0;k<3;k++){const u=(r%2?.25:0)+k*.5;if(u<=1)line(c,pt(u,z),pt(u,Math.min(WH,z+14)),lc,1.1)}}}
 else if(p==='stars'){const R=rng(pt(0,0));for(let i=0;i<4;i++){const q=pt(.1+R()*.8,26+R()*80);c.fillStyle=i%3?'#e0e7ff':'#fde68a';c.beginPath();c.arc(q[0],q[1],1+R()*1.3,0,7);c.fill()}}
 else if(p==='digits'){const R=rng(pt(0,0));c.save();c.setLineDash([3,5]);for(let k=0;k<4;k++){const u=.12+k*.25;line(c,pt(u,WH-4-R()*20),pt(u,14+R()*40),'rgba(0,255,65,.55)',2)}c.restore();const q=pt(.5,WH-10);c.fillStyle='#b9ffcb';c.fillRect(q[0]-1,q[1],2,3)}
 else if(p==='cubes'){for(let r=0;r<4;r++)for(let k=0;k<4;k++)if((r+k)%2===0)poly(c,[pt(k/4+.02,18+r*22),pt((k+1)/4-.02,18+r*22),pt((k+1)/4-.02,34+r*22),pt(k/4+.02,34+r*22)],r%2?'rgba(0,0,0,.18)':'rgba(255,255,255,.12)')}
 else if(p==='waves'){for(let r=0;r<4;r++){c.beginPath();for(let k=0;k<=12;k++){const q=pt(k/12,24+r*22+Math.sin(k/12*Math.PI*4)*3);k?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.strokeStyle='rgba(224,242,254,'+(.45-r*.07)+')';c.lineWidth=1.6;c.stroke()}}
 else if(p==='petals'){const R=rng(pt(0,0));for(let i=0;i<6;i++){const q=pt(.08+R()*.84,20+R()*84);c.fillStyle=i%2?'#f472b6':'#fff1f8';c.beginPath();c.ellipse(q[0],q[1],2.8,1.7,R()*3,0,7);c.fill()}}
 else if(p==='dots'){for(let r=0;r<3;r++)for(let k=0;k<2;k++){const q=pt(.25+k*.5+(r%2)*.1,34+r*26);c.fillStyle='rgba(255,255,255,.35)';c.beginPath();c.arc(q[0],q[1],3,0,7);c.fill()}}
 else if(p==='leaves'){const R=rng(pt(0,0));for(let i=0;i<7;i++){const q=pt(.08+R()*.84,16+R()*88);c.fillStyle=i%2?'#4ade80':'#15803d';c.beginPath();c.ellipse(q[0],q[1],4,2,R()*3,0,7);c.fill()}}
 else if(p==='sun'){for(let r=0;r<5;r++)poly(c,[pt(0,22+r*15),pt(1,22+r*15),pt(1,22+r*15+(5-r)*1.6+1),pt(0,22+r*15+(5-r)*1.6+1)],r%2?'#fb7185':'#fbbf24')}
 else if(p==='dunes'){for(let r=0;r<3;r++){c.beginPath();for(let k=0;k<=10;k++){const q=pt(k/10,30+r*26+Math.sin(k/10*Math.PI*2+r)*6);k?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.strokeStyle='rgba(146,64,14,.3)';c.lineWidth=1.6;c.stroke()}}
 else if(p==='pixel'){for(let r=0;r<5;r++)for(let k=0;k<4;k++)if((r+k)%2)poly(c,[pt(k/4,9+r*20),pt((k+1)/4,9+r*20),pt((k+1)/4,29+r*20),pt(k/4,29+r*20)],'rgba(0,0,0,.14)');poly(c,[pt(0,WH-12),pt(1,WH-12),pt(1,WH),pt(0,WH)],'#4ade80')}
 else if(p==='diag'){for(let z=-10;z<WH;z+=22)line(c,pt(0,Math.max(9,z)),pt(1,Math.min(WH,z+30)),'rgba(250,204,21,.38)',1.6)}
 else if(p==='city'){const R=rng(pt(0,0));for(let k=0;k<4;k++){const h=24+R()*34;poly(c,[pt(k/4,9),pt((k+1)/4,9),pt((k+1)/4,9+h),pt(k/4,9+h)],'rgba(0,0,0,.32)');for(let w=0;w<2;w++){const q=pt(k/4+.06+w*.1,9+h-10-R()*h*.5);c.fillStyle='#5eead4';c.fillRect(q[0],q[1],2,3)}}}
 else if(p==='tech'){c.save();c.shadowBlur=7;c.shadowColor=I.trim;line(c,pt(0,30),pt(.55,30),I.trim,2);line(c,pt(.55,30),pt(.7,44),I.trim,2);line(c,pt(.7,44),pt(1,44),I.trim,2);line(c,pt(0,78),pt(.3,78),'#22d3ee',2);line(c,pt(.3,78),pt(.4,66),'#22d3ee',2);line(c,pt(.4,66),pt(1,66),'#22d3ee',2);c.restore()}
 else if(p==='garland'){c.beginPath();for(let k=0;k<=8;k++){const q=pt(k/8,WH-14-Math.sin(k/8*Math.PI)*9);k?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1])}c.strokeStyle='#4ade80';c.lineWidth=2.5;c.stroke();
  ['#ef4444','#fde047','#38bdf8','#f472b6'].forEach((col,i)=>{const k=(i*2+1)/8,q=pt(k,WH-14-Math.sin(k*Math.PI)*9);c.fillStyle=col;c.beginPath();c.arc(q[0],q[1]+3,2.6,0,7);c.fill()})}
}
function drawRoom(c,I,o={}){
 const N=I.W+I.H-1;
 for(let s=0;s<N;s++)for(let x=0;x<I.W;x++){const y=s-x;if(y<0||!has(I,x,y))continue;
  poly(c,[P(x,y),P(x+1,y),P(x+1,y+1),P(x,y+1)],I.fl[(x+y)%2],I.grid||'rgba(255,255,255,.05)',1);
  line(c,P(x,y),P(x+1,y),'rgba(255,255,255,.1)',1.2);line(c,P(x,y),P(x,y+1),'rgba(255,255,255,.07)',1.2);
  if((x+y)%2===0)poly(c,[P(x+.1,y+.1),P(x+.9,y+.1),P(x+.9,y+.9),P(x+.1,y+.9)],'rgba(255,255,255,.025)');
  if(!has(I,x+1,y))poly(c,[P(x+1,y),P(x+1,y+1),P(x+1,y+1,-9),P(x+1,y,-9)],shade(I.fl[0],-.6));
  if(!has(I,x,y+1))poly(c,[P(x,y+1),P(x+1,y+1),P(x+1,y+1,-9),P(x,y+1,-9)],shade(I.fl[0],-.4));
 }

 if(I.style==='violet'||I.style==='neon'||I.style==='luxe'){
  const cy=I.door,len=Math.min(I.W,5),rc=I.style==='luxe'?'#7a1530':'#a3182f';
  for(let x=0;x<len;x++){if(!has(I,x,cy))continue;
   poly(c,[P(x,cy+.06),P(x+1,cy+.06),P(x+1,cy+.94),P(x,cy+.94)],x%2?rc:shade(rc,-.1));
   line(c,P(x,cy+.06),P(x+1,cy+.06),'#fbbf24',1.4);line(c,P(x,cy+.94),P(x+1,cy+.94),'#fbbf24',1.4);
  }
  if(has(I,len-1,cy))line(c,P(len,cy+.06),P(len,cy+.94),'#fbbf24',1.4);
 }
 for(let s=0;s<N;s++)for(let x=0;x<I.W;x++){const y=s-x;if(y<0||!has(I,x,y))continue;
  if(!has(I,x,y-1)){
   poly(c,[P(x,y),P(x+1,y),P(x+1,y,WH),P(x,y,WH)],I.wa);
   poly(c,[P(x,y),P(x+1,y),P(x+1,y,9),P(x,y,9)],I.trim);
   line(c,P(x,y,WH),P(x+1,y,WH),shade(I.wa,.35),3);
   if(I.style==='violet'||I.style==='neon'){c.save();c.shadowBlur=9;c.shadowColor=I.style==='neon'?'#ec4899':'#a855f7';line(c,P(x,y,WH-5),P(x+1,y,WH-5),I.style==='neon'?'#f472b6':'#c084fc',2);c.restore()}
   wallDeco(c,I,(u,z)=>P(x+u,y,z));
   if(x%3===1&&I.win!==false)windowY(c,I,x,y);
  }
  if(!has(I,x-1,y)){
   poly(c,[P(x,y),P(x,y+1),P(x,y+1,WH),P(x,y,WH)],I.wb);
   poly(c,[P(x,y),P(x,y+1),P(x,y+1,9),P(x,y,9)],I.trim);
   line(c,P(x,y,WH),P(x,y+1,WH),shade(I.wb,.3),3);
   if(I.style==='violet'||I.style==='neon'){c.save();c.shadowBlur=9;c.shadowColor=I.style==='neon'?'#ec4899':'#a855f7';line(c,P(x,y,WH-5),P(x,y+1,WH-5),I.style==='neon'?'#f472b6':'#c084fc',2);c.restore()}
   wallDeco(c,I,(u,z)=>P(x,y+u,z));
   if(x===0&&y===I.door)drawDoor(c,I,o.doorHot);
  }
 }
}
function diamond(c,x,y,w,h,fill,stroke){poly(c,[P(x,y),P(x+w,y),P(x+w,y+h),P(x,y+h)],fill,stroke,1.5)}

/* Avatars */
function drawSeated(c,a,L,fr,flip){
 const [sx,sy]=P(a.x,a.y),z=a.sit.z,hipY=sy-z+2,sh=22-z,dx=a.sit.dir[0]-a.sit.dir[1],dy=(a.sit.dir[0]+a.sit.dir[1])*.5;
 c.save();c.globalAlpha=a.fade;c.imageSmoothingEnabled=false;
 const spr=spriteFor(L,a.dir,fr),bh=CLY+1;
 const body=()=>{c.save();c.translate(sx,sy);if(flip)c.scale(-1,1);{const kk=spr.width/CW;c.drawImage(spr,0,0,spr.width,bh*kk,-CCX*2,4-z-bh*2,CW*2,bh*2)};c.restore()};
 const leg=(L.top==='dress'||L.bot==='shorts')?L.skin:L.pants,kx=sx+dx*13,ky=hipY-2+dy*13;
 const legs=()=>{c.lineCap='round';c.lineJoin='round';
 c.strokeStyle='#17101f';c.lineWidth=9;c.beginPath();c.moveTo(sx,hipY-2);c.lineTo(kx,ky);c.lineTo(kx,ky+11);c.stroke();
 c.strokeStyle=leg;c.lineWidth=6;c.beginPath();c.moveTo(sx,hipY-2);c.lineTo(kx,ky);c.lineTo(kx,ky+11);c.stroke();
 c.fillStyle='#e4e1ee';c.fillRect(kx-3,ky+10,7,3)};
 if(dy<0){legs();body()}else{body();legs()}
 c.restore();
}
/* Personnages : sprites pixel-art « chibi » (grosse tête, petit corps) sur une grille native de 26x40 px, contour 1 px,
   agrandis x2 sans lissage. Dessin original, entièrement généré en code (aucun sprite d'un autre jeu). */
const pickI=(a,i)=>a[((i%a.length)+a.length)%a.length];
const hatOk=i=>{const id=pickI(AV.hat,i);return !AV.hatLock[id]||S.unl.has('hat:'+id)||(S.isAdmin&&S.god)};
const lookColors=l=>Number.isInteger(l.cb)?CR_LOOK(l):Number.isInteger(l.kb)&&l.kb>=0&&l.kb<KB.length?KB_LOOK(l.kb):({skin:pickI(AV.skin,l.skin|0),hair:pickI(AV.hair,l.hair|0),hs:pickI(AV.hs,l.hs|0),hat:hatOk(l.hat|0)?pickI(AV.hat,l.hat|0):'none',hatc:pickI(AV.shirt,l.hatc|0),acc:pickI(AV.acc,l.acc|0),top:pickI(AV.top,l.top|0),shirt:pickI(AV.shirt,l.shirt|0),bot:pickI(AV.bot,l.bot|0),pants:pickI(AV.pants,l.pants|0)});
const hashStr=s=>{let h=7;for(const ch of s)h=(h*31+ch.charCodeAt(0))>>>0;return h};
const botLook=(name,col,hair)=>{const h=hashStr(name);return{skin:pickI(AV.skin,h),hair,hs:pickI(AV.hs,h>>>3),hat:['none','none','cap','beanie','band','none'][(h>>>11)%6],hatc:pickI(AV.shirt,h>>>13),acc:pickI(AV.acc,h>>>7),top:pickI(AV.top,h>>>9),shirt:col,bot:pickI(AV.bot,h>>>15),pants:pickI(AV.pants,h>>>5)}};
const spr_h=()=>window.HotelChars.H;
function drawAvatar(c,a){
 const now=performance.now(),[sx,sy]=P(a.x,a.y),flip=(a.dir===1||a.dir===2);
 let fr=0;
 if(a.moving)fr=[1,0,3,0][Math.floor(a.ph/1.6)%4];
 else if(a.sleep)fr=6;
 else if(a.waveUntil>now)fr=4+(Math.floor(now/230)%2);
 if(a.sit)return drawSeated(c,a,a.look,fr,flip);
 c.save();c.globalAlpha=a.fade;
 c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(sx,sy,15,7,0,0,7);c.fill();
 c.imageSmoothingEnabled=false;
 c.save();c.translate(sx,sy);if(flip)c.scale(-1,1);
 c.drawImage(spriteFor(a.look,a.dir,fr),-CCX*2,-CFEET*2,CW*2,spr_h()*2);
 c.restore();
 if(a.sleep){
  c.textAlign='center';c.strokeStyle='#1a1022';c.lineWidth=3;c.fillStyle='#fff';
  for(let i=0;i<3;i++){const u=((now/1000)*.55+i/3)%1;c.globalAlpha=a.fade*(1-u);c.font='700 '+(11+i*3)+'px Display,sans-serif';const zx=sx+12+u*12,zy=sy-62-u*22;c.strokeText('z',zx,zy);c.fillText('z',zx,zy)}
 }
 c.restore();
}
const LOOKPREV={};
function lookPreview(l){
 if(Number.isInteger(l.kb)&&l.kb>=0&&l.kb<KB.length)return 'chars/kb_'+String(l.kb).padStart(2,'0')+'.png';
 const key=JSON.stringify(l)+'|'+S.unl.size;if(LOOKPREV[key])return LOOKPREV[key];const kbOk=!Number.isInteger(l.kb)||window.HotelChars.kbReady(l.kb);
 const k=document.createElement('canvas');k.width=90;k.height=126;const c=k.getContext('2d');
 c.imageSmoothingEnabled=false;c.fillStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(45,116,26,8,0,0,7);c.fill();
 {const sp=spriteFor(lookColors(l),0,0);c.drawImage(sp,0,0,sp.width,sp.height,9,-4,81,130)}
 if(!kbOk)return k.toDataURL();
 return LOOKPREV[key]=k.toDataURL();
}
const STARS=Array.from({length:120},(_,i)=>{const r=n=>{const x=Math.sin(i*127.1+n*311.7)*43758.5453;return x-Math.floor(x)};return{x:r(1),y:r(2),s:r(3)<.12?2:1,p:r(4)*6.28,c:r(5)<.2?'#c4b5fd':r(5)<.35?'#fde68a':'#ffffff'}});
function drawStars(c,cw,ch,now){STARS.forEach(s=>{c.globalAlpha=.3+.5*(.5+.5*Math.sin(now/900+s.p));c.fillStyle=s.c;c.fillRect(Math.round(s.x*cw),Math.round(s.y*ch),s.s,s.s)});c.globalAlpha=1}
/* Fond : ville violette de nuit, pleine lune, nuages, façon illustration de l'hôtel. Dessiné une fois en petit (pixel-art) puis agrandi. */
let BD=null;
function backdrop(cw,ch){
 if(BD&&BD.cw===cw&&BD.ch===ch)return BD.cv;
 const U=4,pw=Math.ceil(cw/U),ph=Math.ceil(ch/U),k=document.createElement('canvas');k.width=pw;k.height=ph;const c=k.getContext('2d');
 let seed=7;const r=()=>{seed=(seed*1664525+1013904223)|0;return((seed>>>8)&65535)/65535};
 const g=c.createLinearGradient(0,0,0,ph);g.addColorStop(0,'#08040f');g.addColorStop(.38,'#1a0c3d');g.addColorStop(.74,'#3d1a80');g.addColorStop(1,'#5a27b0');
 c.fillStyle=g;c.fillRect(0,0,pw,ph);
 // lune
 const mx=Math.round(pw*.84),my=Math.round(ph*.2),mr=Math.max(8,Math.round(Math.min(pw,ph)*.1));
 const hg=c.createRadialGradient(mx,my,mr*.6,mx,my,mr*3);hg.addColorStop(0,'rgba(190,150,255,.45)');hg.addColorStop(1,'rgba(190,150,255,0)');c.fillStyle=hg;c.fillRect(mx-mr*3,my-mr*3,mr*6,mr*6);
 c.fillStyle='#e9dcff';c.beginPath();c.arc(mx,my,mr,0,7);c.fill();
 c.fillStyle='#cdb6f5';[[-.35,-.2,.28],[.25,.1,.22],[-.1,.45,.2],[.3,-.45,.14]].forEach(q=>{c.beginPath();c.arc(mx+q[0]*mr,my+q[1]*mr,q[2]*mr,0,7);c.fill()});
 // nuages
 c.fillStyle='rgba(120,70,200,.35)';[[.12,.16,18],[.46,.1,24],[.7,.3,16]].forEach(q=>{const x=q[0]*pw,y=q[1]*ph,w=q[2];c.fillRect(x,y,w,2);c.fillRect(x+3,y-2,w-8,2);c.fillRect(x+6,y-4,w-16,2)});
 // villes (3 plans)
 const layers=[{col:'#2b1566',base:.84,min:.14,max:.34,w:[6,12],lit:.18},{col:'#1e0e4a',base:.9,min:.12,max:.3,w:[7,14],lit:.28},{col:'#120730',base:1,min:.08,max:.24,w:[8,16],lit:.4}];
 layers.forEach(L=>{
  for(let x=-4;x<pw;){const w=Math.round(L.w[0]+r()*(L.w[1]-L.w[0])),h=Math.round((L.min+r()*(L.max-L.min))*ph),y=Math.round(L.base*ph)-h;
   c.fillStyle=L.col;c.fillRect(x,y,w,h+ph);
   if(r()<.25){c.fillRect(x+Math.floor(w/2),y-4,1,4)}
   for(let wy=y+3;wy<y+h-2;wy+=4)for(let wx=x+2;wx<x+w-2;wx+=3)if(r()<L.lit){c.fillStyle=r()<.6?'#ffd98a':r()<.5?'#c4a0ff':'#7be3ff';c.globalAlpha=.55+r()*.4;c.fillRect(wx,wy,1,2);c.globalAlpha=1}
   x+=w+Math.round(r()*2);}
 });
 BD={cw,ch,cv:k};return k;
}
function drawBackdrop(c,cw,ch,now){
 c.save();c.imageSmoothingEnabled=false;c.drawImage(backdrop(cw,ch),0,0,cw,ch);c.restore();
 drawStars(c,cw,ch*.55,now);
}
function rrect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function drawTag(c,a,now){
 const [sx,sy]=P(a.x,a.y);c.save();c.globalAlpha=a.fade;c.font='600 11px Body,sans-serif';c.textAlign='center';
const tw=c.measureText(a.name).width+12,ty=sy-(a.sit?a.sit.z+66:92);
 rrect(c,sx-tw/2,ty-9,tw,15,7);c.fillStyle=a===me?'rgba(139,92,246,.9)':'rgba(10,8,18,.78)';c.fill();
 c.fillStyle='#fff';c.fillText(a.name,sx,ty+2);
 if(a.say&&now<a.sayUntil){
  c.textAlign='left';c.font='700 12px Body,sans-serif';const nm=a.name+': ',w1=c.measureText(nm).width;c.font='500 12px Body,sans-serif';
  const bw=Math.min(220,w1+c.measureText(a.say).width+18),by=ty-36,bx=sx-bw/2;
  rrect(c,bx-1.5,by-1.5,bw+3,26,9);c.fillStyle='#1a1022';c.fill();
  rrect(c,bx,by,bw,23,8);c.fillStyle='#fff';c.fill();
  poly(c,[[sx-5.5,by+22],[sx+5.5,by+22],[sx,by+30]],'#1a1022');poly(c,[[sx-4,by+21],[sx+4,by+21],[sx,by+27]],'#fff');
  c.font='700 12px Body,sans-serif';c.fillStyle=a===me?'#6d28d9':'#1c1033';c.fillText(nm,bx+9,by+16);
  c.font='500 12px Body,sans-serif';c.fillStyle='#1c1033';c.fillText(a.say,bx+9+w1,by+16,bw-w1-14);
 }
 c.restore();
}

/* ---------- Logique de pièce ---------- */
function localCells(d,rot){const k=rk(rot),[w,h]=dims(d,rot),r=[];
 if(d.segs){d.segs.forEach(sg=>segCells(d,k,sg).forEach(q=>r.push(q)));return r}
 for(let i=0;i<w;i++)for(let j=0;j<h;j++)r.push([i,j]);return r}
function itemCells(it){const d=DEF[it.type];return localCells(d,it.rot).map(q=>[it.x+q[0],it.y+q[1]])}
function blockedSet(R){const g=new Set();R.items.forEach(it=>{const d=DEF[it.type];if(d.flat)return;if(d.small){if(d.pk&&!surfAt(R,it.x,it.y,it.id))g.add(it.x+','+it.y);return}itemCells(it).forEach(c=>g.add(c[0]+','+c[1]))});return g}
function surfAt(R,cx,cy,ignore){for(const it of R.items){if(it.id===ignore)continue;const d=DEF[it.type];if(d.surf&&itemCells(it).some(c=>c[0]===cx&&c[1]===cy))return it}return null}
function canPlace(R,d,x,y,rot,ignore){
 const I=R.int,[w,h]=dims(d,rot);
 if(d.small){
  if(!has(I,x,y))return false;
  if(!surfAt(R,x,y,ignore)){
   // objets de packs : posables aussi au sol (case libre, hors zone de la porte, sans joueur dessus)
   if(!d.pk)return false;
   if(y===I.door&&x<=1)return false;
   if(R.av.some(a=>Math.floor(a.x)===x&&Math.floor(a.y)===y))return false;
   for(const it of R.items){if(it.id===ignore)continue;const o=DEF[it.type];if(o.flat)continue;if(o.small){if(it.x===x&&it.y===y)return false;continue}if(itemCells(it).some(c=>c[0]===x&&c[1]===y))return false}
   return true;
  }
  return !R.items.some(it=>it.id!==ignore&&DEF[it.type].small&&it.x===x&&it.y===y);
 }
 const mk=d.segs?new Set(localCells(d,rot).map(q=>q[0]+','+q[1])):null;
 for(let i=0;i<w;i++)for(let j=0;j<h;j++){
  if(mk&&!mk.has(i+','+j))continue;
  const cx=x+i,cy=y+j;
  if(!has(I,cx,cy))return false;
  if(!d.flat){
   if(cy===I.door&&cx<=1)return false;
   if(R.av.some(a=>Math.floor(a.x)===cx&&Math.floor(a.y)===cy&&!(a.sit&&a.sit.id===ignore)))return false;
  }
  for(const it of R.items){if(it.id===ignore)continue;if(DEF[it.type].small)continue;if(!!DEF[it.type].flat!==!!d.flat)continue;if(itemCells(it).some(c=>c[0]===cx&&c[1]===cy))return false}
 }
 return true;
}
function smallsOn(R,host){const cs=itemCells(host);return R.items.filter(o=>DEF[o.type].small&&cs.some(c=>c[0]===o.x&&c[1]===o.y))}
function sortItems(R){R.items=R.items.filter(i=>!DEF[i.type].small).concat(R.items.filter(i=>DEF[i.type].small))}
function addItem(R,type,x,y,rot){if(canPlace(R,DEF[type],x,y,rot)){R.items.push({id:uidN++,type,x,y,rot});return true}return false}
function itemAt(R,tx,ty){for(let i=R.items.length-1;i>=0;i--){const it=R.items[i];if(itemCells(it).some(c=>c[0]===tx&&c[1]===ty))return it}return null}
function findPath(R,sx,sy,tx,ty){
 const I=R.int,bl=blockedSet(R),K=(x,y)=>x+','+y;
 if(!has(I,tx,ty)||bl.has(K(tx,ty)))return null;
 const q=[[sx,sy]],prev=new Map([[K(sx,sy),null]]);
 while(q.length){const [x,y]=q.shift();if(x===tx&&y===ty)break;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,k=K(nx,ny);if(prev.has(k)||!has(I,nx,ny)||bl.has(k))continue;prev.set(k,[x,y]);q.push([nx,ny])}}
 if(!prev.has(K(tx,ty)))return null;
 const path=[];let c=[tx,ty];while(c&&!(c[0]===sx&&c[1]===sy)){path.unshift(c);c=prev.get(K(c[0],c[1]))}
 return path;
}
function walkTo(a,tx,ty,cb){
 const mid=a.path&&a.path.length,st=mid?a.path[0]:[Math.floor(a.x),Math.floor(a.y)];
 const p=findPath(cur,st[0],st[1],tx,ty);if(!p)return false;
 a.sit=null;a.path=mid?[st,...p]:p;a.onArrive=cb||null;
 if(!a.path.length&&cb){a.onArrive=null;cb()}
 return true;
}
/* Sièges : on clique un canapé / une chaise, l'avatar marche jusqu'à une case libre à côté puis s'assoit */
function seatFree(R,cx,cy,self){return !R.av.some(o=>o!==self&&o.sit&&o.sit.cx===cx&&o.sit.cy===cy)}
function sitOn(a,it,cx,cy){
 const R=cur,d=DEF[it.type];if(!d.seat||!seatFree(R,cx,cy,a))return false;
 const rk4=rk(it.rot);let dir=[[0,1],[1,0],[0,-1],[-1,0]][rk4],adir=[1,0,3,2][rk4];
 if(d.segs&&d.segs.length>1){const rel=[cx-it.x,cy-it.y];const si=d.segs.findIndex(sg=>segCells(d,rk4,sg).some(q=>q[0]===rel[0]&&q[1]===rel[1]));
  if(si>0){dir=[[1,0],[0,1],[-1,0],[0,-1]][rk4];adir=[0,1,2,3][[[1,0],[0,1],[-1,0],[0,-1]].findIndex(v=>v[0]===dir[0]&&v[1]===dir[1])]}}
 const front=[cx+dir[0],cy+dir[1]],side=[[cx+dir[1],cy+dir[0]],[cx-dir[1],cy-dir[0]]],back=[cx-dir[0],cy-dir[1]];
 const cand=[front,...side,back];
 const go=(nx,ny)=>walkTo(a,nx,ny,()=>{a.path=[[cx,cy]];a.onArrive=()=>{a.x=cx+.5;a.y=cy+.5;a.moving=false;a.dir=adir;a.sit={id:it.id,cx,cy,z:d.seat,dir}}});
 for(const [nx,ny] of cand){if(has(R.int,nx,ny)&&go(nx,ny))return true}
 if(Math.floor(a.x)===cx&&Math.floor(a.y)===cy){a.dir=adir;a.sit={id:it.id,cx,cy,z:d.seat,dir};return true}
 return false;
}
function fixSeats(R){R.av.forEach(a=>{if(!a.sit)return;const it=R.items.find(i=>i.id===a.sit.id);if(!it||!DEF[it.type].seat||!itemCells(it).some(c=>c[0]===a.sit.cx&&c[1]===a.sit.cy))a.sit=null})}
function seatItems(R){return R.items.filter(i=>DEF[i.type].seat)}
function makeAv(name,col,hair){return{name,col,hair,look:botLook(name,col,hair),dir:0,x:.5,y:.5,path:[],moving:false,ph:0,speed:2.6,fade:1,say:null,sayUntil:0,next:performance.now()+1500+Math.random()*2500}}
function say(a,t){a.say=t;a.sayUntil=performance.now()+4000}
function spawnBot(R,b,fadeIn){
 const a=makeAv(b[0],b[1],b[2]);a.speed=2.2;a.bot=true;a.x=.5;a.y=R.int.door+.5;if(fadeIn)a.fade=0;R.av.push(a);return a;
}
function botLeave(a){a.leaving=true;if(!walkTo(a,0,cur.int.door,()=>{a.out=true}))a.out=true}
function logEv(t){S.log.unshift(t);S.log=S.log.slice(0,6);if(S.tab==='room')renderPanel()}

function later(fn,ms){S.timers.push(setTimeout(fn,ms))}
function clearTimers(){S.timers.forEach(clearTimeout);S.timers=[]}

/* ---------- Multijoueur (mode serveur) : présence et chat, par interrogation toutes les 1,2 s ---------- */
const NET={t:null,cursor:0,say:null,busy:false,errs:0};
function roomKey(){if(!cur)return null;if(cur===home||cur.owner==='me')return 'me';return cur.lounge?'l:'+String(cur.owner).replace(/^L:/,''):'u:'+cur.owner}
function remoteLook(l){l=l&&typeof l==='object'?l:{};const o=lookColors(l);o.hat=pickI(AV.hat,l.hat|0);return o}
function remoteStep(a,dt,now){
 if(a.fade<1&&!a.leaving)a.fade=Math.min(1,a.fade+dt*2.2);
 if(a.leaving){a.fade=Math.max(0,a.fade-dt*2.5);return}
 if(a.sit){a.moving=false;return}
 const dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy);
 if(d>.03){const sp=Math.min(d,Math.max(2.6,d*2.2)*dt);a.x+=dx/d*sp;a.y+=dy/d*sp;a.moving=true;a.ph+=dt*10;if(Math.abs(dx)>Math.abs(dy))a.dir=dx>0?0:2;else a.dir=dy>0?1:3}
 else a.moving=false;
}
function netApply(body){
 if(!body||S.view!=='room'||!cur)return;
 const users=Array.isArray(body.users)?body.users:[],seen=new Set();
 users.forEach(u=>{
  if(!u||typeof u.uid!=='string')return;seen.add(u.uid);
  let a=cur.av.find(o=>o.uid===u.uid);
  const x=+u.x,y=+u.y;if(!isFinite(x)||!isFinite(y)||!has(cur.int,Math.floor(x),Math.floor(y)))return;
  if(!a){a=makeAv(String(u.name||'Joueur').slice(0,24),'#2dd4bf','#1c1033');a.remote=true;a.uid=u.uid;a.fade=0;a.x=x;a.y=y;a.tx=x;a.ty=y;cur.av.push(a)}
  a.look=remoteLook(u.look);a.tx=x;a.ty=y;a.name=String(u.name||'Joueur').slice(0,24);
  if(u.sit&&typeof u.sit==='object'){
   const it=itemAt(cur,u.sit.cx|0,u.sit.cy|0);
   if(it&&DEF[it.type].seat){const d=DEF[it.type];a.x=(u.sit.cx|0)+.5;a.y=(u.sit.cy|0)+.5;a.tx=a.x;a.ty=a.y;a.dir=(u.dir|0)&3;a.sit={id:it.id,cx:u.sit.cx|0,cy:u.sit.cy|0,z:d.seat,dir:Array.isArray(u.sit.v)?[+u.sit.v[0]||0,+u.sit.v[1]||0]:[0,1]}}
  }else a.sit=null;
  if(u.wave)a.waveUntil=performance.now()+2600;
 });
 cur.av.forEach(a=>{if(a.remote&&!seen.has(a.uid)&&!a.leaving){a.leaving=true;a.out=true}});
 (Array.isArray(body.chat)?body.chat:[]).forEach(m=>{
  const a=cur.av.find(o=>o.uid===m.uid);if(a&&typeof m.text==='string')say(a,m.text.slice(0,60));
 });
 if(typeof body.cursor==='number')NET.cursor=body.cursor;
}
function netTick(){
 if(NET.busy||S.view!=='room'||!me||HotelBackend.mode!=='remote')return;
 const k=roomKey();if(!k)return;
 NET.busy=true;const said=NET.say;
 HotelBackend.sync({room:k,x:+me.x.toFixed(2),y:+me.y.toFixed(2),dir:me.dir|0,sit:me.sit?{cx:me.sit.cx,cy:me.sit.cy,v:me.sit.dir}:null,look:S.look,say:said,cur:NET.cursor,wave:!!(me.waveUntil&&performance.now()<me.waveUntil)})
  .then(b=>{NET.busy=false;if(b){NET.errs=0;if(NET.say===said)NET.say=null;netApply(b)}else if(++NET.errs>=5){NET.errs=0}})
  .catch(()=>{NET.busy=false});
}
function netStart(){netStop(false);if(HotelBackend.mode!=='remote')return;NET.cursor=0;NET.say=null;NET.t=setInterval(netTick,1200);setTimeout(netTick,150)}
function netStop(leave){if(NET.t){clearInterval(NET.t);NET.t=null}if(leave&&HotelBackend.mode==='remote')HotelBackend.sync({leave:true})}
function enterRoom(key,p){
 clearTimers();netStop(false);
 let R;
 if(key==='me'){R=home;R.int=mkInt(home.shape,home.style)}
 else{R={owner:key,p,lounge:!!p.lounge,int:mkInt(p.shape,p.style),items:[],av:[]};(p.lay||[]).filter(l=>DEF[l[0]]).slice().sort((a,b)=>(DEF[a[0]].small?1:0)-(DEF[b[0]].small?1:0)).forEach(l=>addItem(R,l[0],l[1],l[2],l[3]))}
 R.av=[];cur=R;S.hold=null;S.edit=false;
 if(key!=='me'&&!R.lounge){S.visited.add(key);ach('hotelNeighbor');setTimeout(checkUnlocks,1500)}
 me=makeAv('Toi','#8b5cf6','#1c1033');me.look=lookColors(S.look);me.x=.5;me.y=R.int.door+.5;me.fade=0;R.av.push(me);
 walkTo(me,3,R.int.door);
 if(R.lounge&&key!=='me')ach('hotelLounge');
 S.view='room';showView();netStart();
}
function exitRoom(){
 if(S.edit){toast('Termine la décoration avant de sortir.');return}
 if(S.view!=='room')return;
 if(me.exiting)return;
 me.exiting=true;
 const go=()=>{netStop(true);me.out=true;$('#view').classList.add('fade');setTimeout(()=>{clearTimers();S.view='hall';showView();$('#view').classList.remove('fade')},260)};
 if(!walkTo(me,0,cur.int.door,go)){go()}
}
function visit(id){
 const p=S.rooms.find(x=>x.id===id);
 const blocked=()=>{toast((p?p.name:'Ce joueur')+' a bloqué l’accès à sa chambre.');const el=document.querySelector('[data-pid="'+id+'"]');if(el){el.classList.remove('shake');void el.offsetWidth;el.classList.add('shake')}};
 if(!p||!p.open){blocked();return}
 HotelBackend.room(id).then(r=>{
  if(!r||r.error==='blocked'){blocked();return}
  if(r.error){toast('Chambre introuvable pour le moment.');return}
  $('#view').classList.add('fade');
  setTimeout(()=>{enterRoom(id,r);$('#view').classList.remove('fade');toast('Tu entres chez '+r.name+'. La porte est derrière toi.')},220);
 });
}
function goHome(){$('#view').classList.add('fade');setTimeout(()=>{enterRoom('me');$('#view').classList.remove('fade')},220)}

/* ---------- Mise à jour / rendu ---------- */
function update(dt,now){
 if(S.view!=='room')return;
 cur.av.forEach(a=>{
  if(a.fade<1&&!a.leaving&&!a.exiting)a.fade=Math.min(1,a.fade+dt*2.2);
  if(a.leaving&&a.out)a.fade=Math.max(0,a.fade-dt*2.5);
  if(a.exiting&&a.out)a.fade=Math.max(0,a.fade-dt*3);
  if(a.remote){remoteStep(a,dt,now);return}
  if(a.path&&a.path.length){
   const t=a.path[0],cx=t[0]+.5,cy=t[1]+.5,dx=cx-a.x,dy=cy-a.y,d=Math.hypot(dx,dy),sp=a.speed*dt;if(d>.01)a.dir=Math.abs(dx)>Math.abs(dy)?(dx>0?0:2):(dy>0?1:3);
   if(d<=sp){a.x=cx;a.y=cy;a.path.shift();if(!a.path.length){a.moving=false;const f=a.onArrive;a.onArrive=null;if(f)f()}}
   else{a.x+=dx/d*sp;a.y+=dy/d*sp;a.moving=true;a.ph+=dt*10}
  }else a.moving=false;
  if(a.moving){a.idle=0;a.sleep=false}else{a.idle=(a.idle||0)+dt;if(!a.bot&&a.idle>30)a.sleep=true}
  if(a.bot&&!a.leaving&&!a.moving&&now>a.next){
   if(a.sit&&Math.random()<.45){a.next=now+2500+Math.random()*4000;return}
   if(Math.random()<.3){const sl=seatItems(cur);if(sl.length){const it=pickOf(sl),d=DEF[it.type],cs=itemCells(it),c0=pickOf(cs);if(sitOn(a,it,c0[0],c0[1])){a.next=now+4000+Math.random()*5000;return}}}
   if(a.sleep)a.sleep=false;
   else if(Math.random()<.07){a.sleep=true;a.next=now+7000+Math.random()*4000;return}
   for(let k=0;k<12;k++){if(walkTo(a,rnd(cur.int.W),rnd(cur.int.H)))break}
   a.next=now+1500+Math.random()*3500;if(Math.random()<.22&&!(a.say&&now<a.sayUntil))say(a,pickOf(PHRASES));
  }
 });
 cur.av=cur.av.filter(a=>!(a.leaving&&a.out&&a.fade<=0));
}
function anchorFor(h,tx,ty){return h.t==='placed'?[tx-h.off[0],ty-h.off[1]]:[tx,ty]}
function draw(now){
 const cv=$('#cv'),c=cv.getContext('2d'),dpr=window.devicePixelRatio||1,par=cv.parentElement,cw=par.clientWidth,ch=par.clientHeight;
 if(!cw||!ch)return;
 if(cv.width!==Math.round(cw*dpr)||cv.height!==Math.round(ch*dpr)){cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr)}
 const R=cur,I=R.int;
 const minx=-I.H*TW/2-10,maxx=I.W*TW/2+10,miny=-WH-14,maxy=(I.W+I.H)*TH/2+24;
 const s=Math.min((cw-16)/(maxx-minx),(ch-16)/(maxy-miny),1.5);
 V={s,ox:cw/2-(minx+maxx)/2*s,oy:ch/2-(miny+maxy)/2*s};
 c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,cw,ch);drawBackdrop(c,cw,ch,now);
 c.setTransform(dpr*s,0,0,dpr*s,dpr*V.ox,dpr*V.oy);
 drawRoom(c,I,{doorHot:S.doorHot});
 if(S.edit){for(let x=0;x<I.W;x++)for(let y=0;y<I.H;y++)if(has(I,x,y))diamond(c,x,y,1,1,null,'rgba(185,162,251,.28)')}
 const hv=S.hv,H=S.hold;
 if(hv&&!H&&has(I,hv.tx,hv.ty))diamond(c,hv.tx,hv.ty,1,1,'rgba(139,92,246,.28)','rgba(185,162,251,.9)');
 let ghost=null;
 if(S.edit&&H&&hv){
  const d=DEF[H.t==='inv'?H.type:R.items.find(i=>i.id===H.id).type],rot=H.t==='inv'?H.rot:R.items.find(i=>i.id===H.id).rot,[ax,ay]=anchorFor(H,hv.tx,hv.ty),[w,h]=dims(d,rot);
  const ok=canPlace(R,d,ax,ay,rot,H.t==='placed'?H.id:null);
  const hs=d.small?surfAt(R,ax,ay,H.t==='placed'?H.id:null):null;
  ghost={d,ax,ay,rot,w,h,ok,z:hs?DEF[hs.type].surf:0,hk:hs?hs.x+DEF[hs.type].w+hs.y+DEF[hs.type].h:0};
  diamond(c,ax,ay,w,h,ok?'rgba(45,212,191,.35)':'rgba(251,113,133,.4)',ok?'#2dd4bf':'#fb7185');
 }
 const heldId=H&&H.t==='placed'?H.id:null;
 R.items.forEach(it=>{const d=DEF[it.type];if(d.flat)drawItem(c,d,it.x,it.y,it.rot,it.id===heldId?.3:null)});
 if(ghost&&ghost.d.flat)drawItem(c,ghost.d,ghost.ax,ghost.ay,ghost.rot,.7);
 const list=[];
 R.items.forEach(it=>{const d=DEF[it.type];if(d.flat)return;const [w,h]=dims(d,it.rot);
  if(d.small){const hs=surfAt(R,it.x,it.y);if(!hs){if(d.pk)list.push({k:it.x+1+it.y+1+.02,f:()=>drawItem(c,d,it.x,it.y,it.rot,it.id===heldId?.3:null,0)});return}const hd=DEF[hs.type],[hw,hh]=dims(hd,hs.rot);list.push({k:hs.x+hw+hs.y+hh+.02,f:()=>drawItem(c,d,it.x,it.y,it.rot,it.id===heldId?.3:null,hd.surf)});return}
  itemDraws(c,it,it.id===heldId?.3:null).forEach(q=>list.push(q))});
 R.av.forEach(a=>{let k=a.x+a.y+1;if(a.sit){const it=R.items.find(i=>i.id===a.sit.id);if(it){const [w,h]=dims(DEF[it.type],it.rot);k=it.x+w+it.y+h+.01}}list.push({k,f:()=>drawAvatar(c,a)})});
 if(ghost&&!ghost.d.flat)list.push({k:(ghost.d.small&&ghost.hk?ghost.hk+.03:ghost.ax+ghost.w+ghost.ay+ghost.h+.01),f:()=>drawItem(c,ghost.d,ghost.ax,ghost.ay,ghost.rot,.7,ghost.z)});
 list.sort((a,b)=>a.k-b.k).forEach(e=>e.f());
 R.av.forEach(a=>drawTag(c,a,now));
}
function frame(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;
 update(dt,now);if(S.view==='room')draw(now);
 requestAnimationFrame(frame);
}

/* ---------- Entrées ---------- */
const cv=$('#cv');
function pick(ev){
 const r=cv.getBoundingClientRect(),rx=(ev.clientX-r.left-V.ox)/V.s,ry=(ev.clientY-r.top-V.oy)/V.s,a=rx/(TW/2),b=ry/(TH/2);
 return{rx,ry,tx:Math.floor((a+b)/2),ty:Math.floor((b-a)/2)};
}
function inPoly(p,x,y){let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++){if(((p[i][1]>y)!==(p[j][1]>y))&&(x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0]))r=!r}return r}
cv.addEventListener('pointermove',ev=>{
 if(S.view!=='room')return;
 const p=pick(ev);S.hv=p;S.doorHot=inPoly(doorPoly(cur.int),p.rx,p.ry);
 const hi=!S.edit&&has(cur.int,p.tx,p.ty)?itemAt(cur,p.tx,p.ty):null;
 cv.style.cursor=S.doorHot||S.edit||(hi&&DEF[hi.type].seat)?'pointer':'default';
});
cv.addEventListener('pointerleave',()=>{S.hv=null;S.doorHot=false});
cv.addEventListener('pointerdown',ev=>{
 if(S.view!=='room')return;
 const p=pick(ev);S.hv=p;
 if(inPoly(doorPoly(cur.int),p.rx,p.ry)){exitRoom();return}
 if(S.edit){editClick(p.tx,p.ty);return}
 if(has(cur.int,p.tx,p.ty)){
  const it=itemAt(cur,p.tx,p.ty);
  if(it&&DEF[it.type].seat){
   if(me.sit&&me.sit.cx===p.tx&&me.sit.cy===p.ty)return;
   if(!seatFree(cur,p.tx,p.ty,me)){toast('Cette place est prise.');return}
   if(!sitOn(me,it,p.tx,p.ty))toast('Impossible de t’asseoir ici.');else ach('hotelSit');
   return;
  }
  if(!walkTo(me,p.tx,p.ty))toast('Impossible d’aller là.')
 }
});
function editClick(tx,ty){
 const R=cur,H=S.hold;
 if(H){
  if(H.t==='inv'){
   const d=DEF[H.type];
   if(canPlace(R,d,tx,ty,H.rot)){R.items.push({id:uidN++,type:H.type,x:tx,y:ty,rot:H.rot});if(!unlim()){S.inv[H.type]--;if(S.inv[H.type]<=0){delete S.inv[H.type];S.hold=null}}}
   else toast('Emplacement impossible.');
  }else{
   const it=R.items.find(i=>i.id===H.id),[ax,ay]=anchorFor(H,tx,ty);
   if(ax===it.x&&ay===it.y){S.hold=null}
   else if(canPlace(R,DEF[it.type],ax,ay,it.rot,it.id)){it.x=ax;it.y=ay;S.hold=null}
   else toast('Emplacement impossible.');
  }
 }else{
  const it=itemAt(R,tx,ty);if(it){
   if(DEF[it.type].surf){const sm=smallsOn(R,it);if(sm.length){sm.forEach(o=>{R.items.splice(R.items.indexOf(o),1);giveBack(o.type)});toast(sm.length+' objet'+(sm.length>1?'s':'')+' rangé'+(sm.length>1?'s':'')+' dans l’inventaire.')}}
   S.hold={t:'placed',id:it.id,off:[tx-it.x,ty-it.y]};
  }
 }
 refresh();
}
function rotate(){
 const H=S.hold;if(!H)return;
 if(H.t==='inv'){H.rot=DEF[H.type].sp?(H.rot?0:1):(H.rot+1)%4}
 else{const it=cur.items.find(i=>i.id===H.id),nr=DEF[it.type].sp?(it.rot?0:1):(it.rot+1)%4;if(DEF[it.type].small){it.rot=nr;H.off=[0,0]}else if(canPlace(cur,DEF[it.type],it.x,it.y,nr,it.id)){it.rot=nr;H.off=[0,0]}else toast('Pas la place pour pivoter.')}
 refresh();
}
function store(){
 const H=S.hold;if(!H)return;
 if(H.t==='placed'){const i=cur.items.findIndex(x=>x.id===H.id);const it=cur.items[i];if(DEF[it.type].surf)smallsOn(cur,it).forEach(o=>{cur.items.splice(cur.items.indexOf(o),1);giveBack(o.type)});cur.items.splice(cur.items.findIndex(x=>x.id===H.id),1);giveBack(it.type)}
 S.hold=null;refresh();
}
const canEdit=()=>S.view==='room'&&(cur===home||(cur.lounge&&S.isAdmin));
function setEdit(on){
 if(on&&!canEdit()){toast(cur.lounge?'Seuls les admins peuvent modifier un salon public.':'Rentre dans ta chambre pour décorer.');return}
 const was=S.edit;S.edit=on;S.hold=null;
 if(!on&&was&&cur.lounge)saveLoungeNow();
 refresh();
}
const giveBack=t=>{if(!unlim())S.inv[t]=(S.inv[t]||0)+1};
function loungeData(){return{id:cur.p.id,name:cur.p.room,shape:cur.p.shape,style:cur.p.style,perm:true,lay:cur.items.map(i=>[i.type,i.x,i.y,i.rot])}}
function saveLoungeNow(){HotelBackend.saveLounge(loungeData()).then(ok=>toast(ok?'Salon enregistré.':'Enregistré en local seulement : le serveur n’a pas répondu.'))}
window.addEventListener('keydown',e=>{
 if(e.target&&e.target.tagName==='INPUT')return;
 if(S.edit&&(e.key==='r'||e.key==='R'))rotate();
 if(e.key==='Escape'&&S.edit){S.hold=null;refresh()}
});
$('#chat').addEventListener('submit',e=>{
 e.preventDefault();const i=$('#msg'),t=i.value.trim();if(!t||S.view!=='room')return;
 say(me,t);if(HotelBackend.mode==='remote')NET.say=t.slice(0,60);i.value='';me.sleep=false;me.idle=0;if(/(^|\s)(o\/|\\o)(\s|$)/.test(t))me.waveUntil=performance.now()+2600;
});
$('#btnWave').onclick=()=>{if(S.view==='room'&&me){me.sleep=false;me.idle=0;me.waveUntil=performance.now()+2600}};
$('#btnEdit').onclick=()=>setEdit(true);
$('#btnDone').onclick=()=>setEdit(false);
$('#btnRot').onclick=rotate;
$('#btnStore').onclick=store;
$('#btnExit').onclick=()=>{S.view==='hall'?goHome():exitRoom()};

let tt=0;
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>el.classList.remove('on'),2600)}

/* ---------- Interface ---------- */
const ICONS={},PREV={};
function icon(id){
 if(ICONS[id])return ICONS[id];
 if(DEF[id].pk)return DEF[id].file;
 if(DEF[id].sp&&(window.HotelSprites||{})[id])return ICONS[id]=window.HotelSprites[id].u;
 const d=DEF[id],k=document.createElement('canvas');k.width=k.height=112;const c=k.getContext('2d');
 const minx=-d.h*32,maxx=d.w*32,miny=-d.maxZ,maxy=(d.w+d.h)*16,s=Math.min(100/(maxx-minx),100/(maxy-miny));
 c.translate(56-(minx+maxx)/2*s,56-(miny+maxy)/2*s);c.scale(s,s);drawItem(c,d,0,0,0);
 return ICONS[id]=k.toDataURL();
}
function prevLook(sh,st){
 const key=sh+'|'+st;if(PREV[key])return PREV[key];
 const I=mkInt(sh,st),k=document.createElement('canvas');k.width=320;k.height=200;const c=k.getContext('2d');
 const minx=-I.H*32-6,maxx=I.W*32+6,miny=-WH-6,maxy=(I.W+I.H)*16+14,s=Math.min(304/(maxx-minx),184/(maxy-miny));
 c.translate(160-(minx+maxx)/2*s,100-(miny+maxy)/2*s);c.scale(s,s);drawRoom(c,I,{});
 return PREV[key]=k.toDataURL();
}
const coinHtml=n=>'<span class="price"><i class="coin"></i>'+n+'</span>';

function buyLook(k,id){
 const d=(k==='shape'?SHAPES:STYLES)[id],key=k+':'+id;
 if(!isUnl(k,d)){S.tab='ach';renderPanel();return}
 if(!S.owned.has(key)){if(!god()){if(S.coins<d.price){toast('Il te manque '+(d.price-S.coins)+' pièces.');return}S.coins-=d.price}S.owned.add(key);ach('hotelShop');toast((k==='shape'?'Forme':'Style')+' « '+d.name+' » acheté'+(god()?' (mode admin : gratuit)':'')+'.')}
 ach('hotelStyle');
 applyLook(k,id);
}
function applyLook(k,id){
 const old=home.items;if(k==='shape')home.shape=id;else home.style=id;
 home.int=mkInt(home.shape,home.style);home.items=[];let back=0;
 old.slice().sort((a,b)=>(DEF[a.type].small?1:0)-(DEF[b.type].small?1:0)).forEach(it=>{if(canPlace(home,DEF[it.type],it.x,it.y,it.rot))home.items.push(it);else{S.inv[it.type]=(S.inv[it.type]||0)+1;back++}});
 if(cur===home&&me){if(k==='shape'){me.path=[];me.x=.5;me.y=home.int.door+.5;home.av.forEach(a=>{if(a!==me){a.x=.5;a.y=home.int.door+.5;a.path=[]}})}}
 S.hold=null;
 toast((k==='shape'?'Forme':'Style')+' appliqué'+(back?' · '+back+' meuble'+(back>1?'s':'')+' rangé'+(back>1?'s':'')+' dans l’inventaire':'')+'.');
 refresh();
}
function buyItem(id){const d=DEF[id];if(!god()){if(S.coins<d.price){toast('Il te manque '+(d.price-S.coins)+' pièces.');return}S.coins-=d.price}S.inv[id]=(S.inv[id]||0)+1;ach('hotelShop');toast(d.name+' ajouté à l’inventaire.');refresh()}
function loungeLook(k,id){
 const R=cur,old=R.items;R.p[k]=id;R.int=mkInt(R.p.shape,R.p.style);R.items=[];
 old.slice().sort((a,b)=>(DEF[a.type].small?1:0)-(DEF[b.type].small?1:0)).forEach(it=>{if(canPlace(R,DEF[it.type],it.x,it.y,it.rot))R.items.push(it)});
 if(k==='shape'&&me){me.path=[];me.sit=null;me.x=.5;me.y=R.int.door+.5;R.av.forEach(a=>{if(a!==me){a.path=[];a.sit=null;a.x=.5;a.y=R.int.door+.5}})}
 S.hold=null;saveLoungeNow();refresh();
}
function deleteLounge(id){
 if(!S.delArm){S.delArm=true;toast('Clique encore une fois sur « Supprimer le salon » pour confirmer.');setTimeout(()=>{S.delArm=false},5000);return}
 S.delArm=false;
 HotelBackend.deleteLounge(id).then(()=>{toast('Salon supprimé.');S.edit=false;exitToHall()});
}
function exitToHall(){clearTimers();S.view='hall';showView()}
function enterLounge(id,edit){
 HotelBackend.lounge(id).then(l=>{
  if(!l||l.error){toast('Salon introuvable pour le moment.');return}
  const p={id:l.id,lounge:true,name:'Salon public',room:l.name,shape:SHAPES[l.shape]?l.shape:'petit',style:STYLES[l.style]?l.style:'violet',lay:l.lay||[],open:true};
  $('#view').classList.add('fade');
  setTimeout(()=>{enterRoom('L:'+l.id,p);$('#view').classList.remove('fade');if(edit&&S.isAdmin)setEdit(true);else toast('Tu entres dans '+l.name+'. Ce salon est toujours ouvert.')},220);
 });
}
function createLounge(){
 const n=($('#lgNewName')||{}).value,sh=($('#lgNewShape')||{}).value||'grand',st=($('#lgNewStyle')||{}).value||'violet';
 if(!n||!n.trim()){toast('Donne un nom au salon.');return}
 const l={id:'L'+Date.now().toString(36),name:n.trim().slice(0,40),shape:sh,style:st,perm:true,lay:[]};
 HotelBackend.saveLounge(l).then(()=>enterLounge(l.id,true));
}
function setOpen(v){
 S.open=v;
 if(!v){home.av.filter(a=>a.bot).forEach(botLeave);logEv('Accès fermé : les visiteurs ont été raccompagnés');clearTimers();toast('Ta chambre est fermée aux visites.')}
 else{logEv('Accès rouvert');toast('Ta chambre est ouverte aux visites.')}
 refresh();
}

const icoLock='<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="5" width="8" height="6" rx="1.5" fill="currentColor"/><path d="M4 5V3.6a2 2 0 0 1 4 0V5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
const UN=UNLOCKS,SRC={launcher:'Succès',egg:'Easter egg',season:'Saison',hotel:'Hôtel',theme:'Thème',sub:'Abonné'};
const THEME_STYLE={default:'violet',b2logo:'violet',neon:'neon',retro:'retro',minecraft:'pixel',gold:'or',matrix:'matrix',anomia:'anomia',cubic:'cubique',noel:'noel',subman:'abonne',ggpadur:'ggpadur',vice:'retro'};
const isUnl=(k,d)=>god()||((!d.sub||S.themes.sub)&&(!d.lock||S.unl.has(k+':'+d.id)));
const lockTxt=d=>{if(d.sub&&!S.themes.sub)return 'Réservé aux abonnés';const u=UN.find(x=>x.id===d.lock);return u?u.name:''};
const rwChip=r=>r[0]==='style'?'Style · '+STYLES[r[1]].name:r[0]==='shape'?'Forme · '+SHAPES[r[1]].name:r[0]==='hat'?'Chapeau · '+AV.hatName[AV.hat.indexOf(r[1])]:r[0]==='item'?'Meuble · '+DEF[r[1]].name:'+'+r[1]+' pièces';
function grant(rw){
 const out=[];
 rw.forEach(([k,v])=>{
  if(k==='style'||k==='shape'){S.unl.add(k+':'+v);S.owned.add(k+':'+v)}
  else if(k==='item'){S.unl.add('item:'+v);S.inv[v]=(S.inv[v]||0)+1}
  else if(k==='hat')S.unl.add('hat:'+v);
  else if(k==='coins')S.coins+=v;
  out.push(rwChip([k,v]));
 });
 return out;
}
function inSeason(f,t){const n=new Date(),v=(n.getMonth()+1)*100+n.getDate(),a=f[0]*100+f[1],b=t[0]*100+t[1];return a<=b?(v>=a&&v<=b):(v>=a||v<=b)}
const themeHas=k=>S.themes.all?(k!=='subman'||S.themes.sub):(S.themes.unlocked||[]).includes(k)||(k==='subman'&&S.themes.sub);
function testUnlock(u){
 if(u._force)return true;
 if(u.theme&&themeHas(u.theme))return true;
 if(u.src==='launcher')return !!S.launcher[u.key];
 if(u.src==='egg')return !!S.eggs[u.key];
 if(u.src==='season')return inSeason(u.from,u.to);
 if(u.src==='theme')return themeHas(u.key);
 if(u.src==='sub')return !!S.themes.sub&&(S.themes.months||0)>=(u.min||0);
 if(u.src==='hotel')return !!u.test(S);
 return false;
}
function checkUnlocks(silent){
 let n=0,last='';
 UN.forEach(u=>{if(S.claimed.has(u.id)||!testUnlock(u))return;S.claimed.add(u.id);n++;last='Débloqué : '+u.name+' · '+grant(u.rw).join(', ')});
 if(!n)return;
 toast(silent&&n>1?n+' nouveaux déblocages (onglet Succès).':last);
 refresh();
}
/* ===== Panneau latéral (refonte 2.1.0) : Inventaire · Boutique · Chambre · Personnage · Succès ===== */
const CAT_N={siege:'Sièges',table:'Tables',rangement:'Rangement',lit:'Lits',lumiere:'Lumière',deco:'Déco',tech:'Tech',petit:'Petits objets',plante:'Plantes',sol:'Au sol'};
const CAT_ORDER=['siege','table','rangement','lit','lumiere','deco','tech','petit','plante','sol'];
const catOf=d=>d.cat==='succes'?'deco':d.cat;
const srcOf=d=>d.pk?d.theme:'Classiques';
const nrm=t=>String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const esc=t=>String(t).replace(/"/g,'&quot;');
const ALLI=()=>DEFS.concat(PROPDEFS);
const FS={inv:{q:'',c:'all',t:'',n:60},shop:{q:'',c:'all',t:'',n:60},pal:{q:'',c:'all',t:'',n:60}};
const poolOf=p=>p==='inv'?Object.keys(S.inv).filter(k=>S.inv[k]>0&&DEF[k]).map(k=>DEF[k]):ALLI();
function filt(F,pool){
 const q=nrm(F.q.trim());
 return pool.filter(d=>(F.c==='all'||(F.c==='lockd'?!!d.lock:F.c==='sub'?!!d.sub:catOf(d)===F.c))&&(!F.t||srcOf(d)===F.t)&&(!q||nrm(d.name+' '+srcOf(d)).includes(q)));
}
function fbar(p,ph){
 const F=FS[p],pool=poolOf(p),cnt=k=>pool.filter(d=>k==='lockd'?!!d.lock:k==='sub'?!!d.sub:catOf(d)===k).length;
 const keys=CAT_ORDER.filter(k=>cnt(k)>0);if(p!=='inv'){if(cnt('lockd'))keys.push('lockd');if(cnt('sub'))keys.push('sub')}
 const nm={lockd:'Débloquables',sub:'Abonnés'};
 const ths=[...new Set(pool.map(srcOf))].sort((a,b)=>a==='Classiques'?-1:b==='Classiques'?1:a.localeCompare(b,'fr'));
 return '<div class="fbar"><input type="search" data-fq="'+p+'" placeholder="'+ph+'" value="'+esc(F.q)+'" aria-label="Rechercher">'+
  (ths.length>1?'<select data-ft="'+p+'" aria-label="Collection"><option value="">Toutes les collections</option>'+ths.map(t=>'<option'+(F.t===t?' selected':'')+'>'+t+'</option>').join('')+'</select>':'')+
  '<div class="cats"><button type="button" data-act="fc" data-f="'+p+'" data-c="all" class="'+(F.c==='all'?'on':'')+'">Tout <i>'+pool.length+'</i></button>'+keys.map(k=>'<button type="button" data-act="fc" data-f="'+p+'" data-c="'+k+'" class="'+(F.c===k?'on':'')+'">'+(nm[k]||CAT_N[k])+' <i>'+cnt(k)+'</i></button>').join('')+'</div></div>';
}
const tileHtml=(d,badge)=>'<button type="button" class="tile'+(S.hold&&S.hold.t==='inv'&&S.hold.type===d.id?' on':'')+'" data-act="pick" data-t="'+d.id+'" title="'+esc(d.name)+'"><img alt="" loading="lazy" src="'+(d.pk?d.file:icon(d.id))+'"'+(d.pk?' style="object-fit:contain"':'')+'><span>'+d.name+'</span>'+(badge?'<em>×'+badge+'</em>':'')+'</button>';
function rowHtml(d){
 const lk=!isUnl('item',d);
 const tags=[d.w+'×'+d.h,d.seat?'assis':'',d.surf?'surface':'',d.small?(d.pk?'sur table ou au sol':'sur une table'):'',d.flat?'au sol':'',d.pk?d.theme:''].filter(Boolean).join(' · ');
 return '<div class="row'+(lk?' lock':'')+'"><img alt="" loading="lazy" src="'+(d.pk?d.file:icon(d.id))+'"'+(d.pk?' style="object-fit:contain"':'')+'><div><b>'+d.name+'</b><br>'+(lk?'<small class="lk">'+icoLock+' '+lockTxt(d)+'</small>':'<small style="color:var(--mute)">'+tags+(d.lock?' · succès':'')+'</small>')+'</div>'+
  (lk?'<button type="button" class="btn" data-act="gotoach">Voir</button>':(d.price?coinHtml(d.price)+'<button type="button" class="btn" data-act="buy" data-t="'+d.id+'">Acheter</button>':'<small style="color:var(--mute)">Cadeau</small>'))+'</div>';
}
function fillList(p){
 const L=document.getElementById('list-'+p);if(!L)return;
 const F=FS[p],list=filt(F,poolOf(p)),part=list.slice(0,F.n);
 const info=document.getElementById('cnt-'+p);if(info)info.textContent=list.length+' objet'+(list.length>1?'s':'');
 L.innerHTML=(p==='shop'?part.map(rowHtml).join(''):part.map(d=>tileHtml(d,p==='inv'?S.inv[d.id]:0)).join(''))+
  (list.length>F.n?'<button type="button" class="btn more" data-act="more" data-f="'+p+'">Afficher plus ('+(list.length-F.n)+')</button>':'')+
  (list.length?'':'<p class="empty">Aucun objet ne correspond.</p>');
}
const phead=(t,sub,extra)=>'<div class="ph"><div><h2>'+t+'</h2><p>'+sub+'</p></div>'+(extra||'')+'</div>';
function panelInv(){
 let h='';
 if(unlim()){
  h+=phead('Tous les objets',(cur.lounge?'Salon public':'Mode admin')+' : quantité illimitée, rien à débloquer.');
  h+='<p class="hint">Choisis un objet, puis une case.'+(cur.lounge?' Clique sur « Terminer » pour enregistrer.':'')+'</p>';
  h+=fbar('pal','Rechercher un objet (ex. trône, lanterne)')+'<div class="cntline"><span id="cnt-pal"></span></div><div class="tiles" id="list-pal"></div>';
  return h;
 }
 const n=Object.keys(S.inv).reduce((a,k)=>a+(DEF[k]&&S.inv[k]>0?S.inv[k]:0),0);
 h+=phead('Inventaire',n?n+' objet'+(n>1?'s':'')+' à poser. Touche un objet, puis une case de ta chambre.':'Tu n’as aucun objet à poser.');
 if(!n)return h+'<div class="emptybox"><p>Ton inventaire est vide.</p><button type="button" class="btn pri" data-act="goshop" data-s="items">Aller à la boutique</button></div>';
 return h+fbar('inv','Rechercher dans l’inventaire')+'<div class="cntline"><span id="cnt-inv"></span></div><div class="tiles" id="list-inv"></div>';
}
function panelShop(){
 const owned=k=>Object.values(k).filter(d=>S.owned.has((k===SHAPES?'shape:':'style:')+d.id)).length;
 let h=phead('Boutique','Tu as <b class="gold">'+(god()?'∞':S.coins)+'</b> pièces.');
 h+='<div class="seg3">'+[['items','Meubles'],['shape','Formes'],['style','Styles']].map(([k,n])=>'<button type="button" data-act="shop" data-s="'+k+'" class="'+(S.shop===k?'on':'')+'">'+n+'</button>').join('')+'</div>';
 if(S.shop==='items')return h+fbar('shop','Rechercher (ex. canapé, dragon, lanterne)')+'<div class="cntline"><span id="cnt-shop"></span></div><div class="rows" id="list-shop"></div>';
 const K=S.shop,src=K==='shape'?SHAPES:STYLES;
 h+='<p class="hint">'+(K==='shape'?'La forme change le plan de ta chambre.':'Le style change les couleurs et les murs.')+' Possédés : '+owned(src)+' / '+Object.keys(src).length+'.</p>';
 if(K==='style'){const cs=THEME_STYLE[S.themes.current],cd=cs&&STYLES[cs];if(cd){const ok=isUnl('style',cd)&&(S.owned.has('style:'+cs)||S.coins>=cd.price);h+='<div class="sec slim">Style assorti à ton thème « '+(S.themes.current||'')+' » : <b>'+cd.name+'</b> '+(home.style===cs?'(déjà appliqué)':(ok?'<button type="button" class="btn pri" data-act="look" data-k="style" data-i="'+cs+'">Appliquer</button>':'(à débloquer)'))+'</div>'}}
 h+='<div class="cards">'+Object.values(src).map(d=>{
  const key=K+':'+d.id,act=(K==='shape'?home.shape:home.style)===d.id,own=S.owned.has(key),lk=!isUnl(K,d);
  const pv=prevLook(K==='shape'?d.id:home.shape,K==='style'?d.id:home.style);
  const sub=K==='shape'?d.W+'×'+d.H+' · '+cells(d)+' cases':d.tag;
  return '<div class="card'+(act?' cur':'')+(lk?' lock':'')+'"><img class="prev" alt="Aperçu '+d.name+'" src="'+pv+'"><b>'+d.name+'</b>'+(lk?'<small class="lk">'+icoLock+' '+lockTxt(d)+'</small>':'<small>'+sub+'</small>')+
   (lk?'<button type="button" class="btn" data-act="gotoach">Voir le déblocage</button>':'<button type="button" class="btn'+(own||god()||S.coins>=d.price?' pri':'')+'" data-act="look" data-k="'+K+'" data-i="'+d.id+'"'+(act?' disabled':'')+'>'+(act?'Actif':own?'Appliquer':'Acheter · '+d.price)+'</button>')+'</div>';
 }).join('')+'</div>';
 return h;
}
function panelRoom(){
 const lg=!!(cur.lounge&&S.isAdmin&&S.view==='room');
 const R=lg?{shape:cur.p.shape,style:cur.p.style,n:cur.items.length}:{shape:home.shape,style:home.style,n:home.items.length};
 let h=phead(lg?'Salon public':'Ma chambre',lg?'Réglages du salon (admin).':'Forme, style et accès.');
 h+='<div class="sec roomsum"><img class="rprev" alt="Aperçu" src="'+prevLook(R.shape,R.style)+'"><div class="rinfo"><dl><dt>Forme</dt><dd>'+SHAPES[R.shape].name+'</dd><dt>Style</dt><dd>'+STYLES[R.style].name+'</dd><dt>Meubles</dt><dd>'+R.n+' posé'+(R.n>1?'s':'')+'</dd></dl></div></div>';
 if(lg){
  h+='<div class="sec"><h3>Réglages</h3><p>Ce salon reste ouvert en permanence, même vide.</p><label class="lgf">Nom<input id="lgName" maxlength="40" value="'+esc(cur.p.room)+'"></label><label class="lgf">Forme<select id="lgShape">'+Object.values(SHAPES).map(x=>'<option value="'+x.id+'"'+(x.id===cur.p.shape?' selected':'')+'>'+x.name+'</option>').join('')+'</select></label><label class="lgf">Style<select id="lgStyle">'+Object.values(STYLES).map(x=>'<option value="'+x.id+'"'+(x.id===cur.p.style?' selected':'')+'>'+x.name+'</option>').join('')+'</select></label></div>';
  h+='<div class="btnrow g3"><button type="button" class="btn pri" data-act="lg-edit">Décorer le salon</button><button type="button" class="btn" data-act="lg-save">Enregistrer</button><button type="button" class="btn" data-act="lg-del">Supprimer</button></div>';
  return h;
 }
 h+='<div class="btnrow g3"><button type="button" class="btn pri" data-act="edit">Décorer ma chambre</button><button type="button" class="btn" data-act="goshop" data-s="shape">Changer la forme</button><button type="button" class="btn" data-act="goshop" data-s="style">Changer le style</button></div>';
 h+='<div class="sec"><h3>Visites</h3><div class="sw"><span>Autoriser les visites</span><button type="button" role="switch" aria-checked="'+S.open+'" aria-label="Autoriser les visites" data-act="open"></button></div><p class="sub">Quand l’accès est fermé, les visiteurs sont raccompagnés vers la porte.</p></div>';
 if(S.isAdmin)h+='<div class="sec"><h3>Mode admin</h3><div class="sw"><span>Argent illimité, tout débloqué</span><button type="button" role="switch" aria-checked="'+S.god+'" aria-label="Mode admin" data-act="god"></button></div><p class="sub">Pour décorer ou tester sans rien dépenser. Réservé aux admins.</p></div>';
 h+='<div class="sec"><h3>Activité</h3>'+(S.log.length?'<ul class="log">'+S.log.map(l=>'<li>'+l+'</li>').join('')+'</ul>':'<p class="sub">Aucune visite pour l’instant.</p>')+'</div>';
 return h;
}
function panelPerso(){
 const swat=(k,n,arr)=>'<div class="avl"><small>'+n+'</small><div class="sw2">'+arr.map((c,i)=>'<button type="button" aria-label="'+n+' '+(i+1)+'" style="background:'+c+'" class="'+(((S.look[k]|0)===i)?'on':'')+'" data-act="avt" data-k="'+k+'" data-i="'+i+'"></button>').join('')+'</div></div>';
 const chips=(k,n,arr,lockFn)=>'<div class="avl"><small>'+n+'</small><div class="sw2 txt">'+arr.map((t,i)=>{const lk=lockFn?lockFn(i):'';return '<button type="button"'+(lk?' disabled title="Verrouillé : '+lk+'"':'')+' class="'+(((S.look[k]|0)===i)?'on':'')+(lk?' lk':'')+'" data-act="avt" data-k="'+k+'" data-i="'+i+'">'+(lk?icoLock+' ':'')+t+'</button>'}).join('')+'</div></div>';
 const hatLk=i=>{const id=AV.hat[i];return AV.hatLock[id]&&!S.unl.has('hat:'+id)&&!god()?AV.hatLock[id]:''};
 let h=phead('Mon personnage','Apparence visible par les autres joueurs.');
const isCr=Number.isInteger(S.look.cb);
 h+='<div class="avhero">'+(isCr?'<canvas id="crprev" class="avprev crprev" width="120" height="192"></canvas>':'<img class="avprev" alt="Aperçu du personnage" src="'+lookPreview(S.look)+'">')+'</div>';
 h+='<div class="sec"><h3>Personnages Kannibal</h3><p class="mut">Choisis ton personnage Kannibal.</p><div class="presets">'+KB.map(p=>'<button type="button" class="preset'+(S.look.kb===p.i?' on':'')+'" data-act="kbskin" data-i="'+p.i+'" title="'+p.name+'"><img alt="" src="'+lookPreview({kb:p.i})+'"><span>'+p.name+'</span></button>').join('')+'</div></div>';
 if(!isCr)return h;
 const g=S.look.cg|0;
 const grid=(cat,title,field,none,off)=>{const L=crList(g,cat);if(!L.length)return'';
  return '<div class="sec"><h3>'+title+'</h3><div class="pkg">'+(none?'<button type="button" class="pk none'+(!(S.look[field]|0)?' on':'')+'" data-act="crset" data-f="'+field+'" data-v="0" title="Aucun">∅</button>':'')+L.map((x,i)=>{const v=i+off;return '<button type="button" class="pk'+((S.look[field]|0)===v?' on':'')+'" data-act="crset" data-f="'+field+'" data-v="'+v+'"><img alt="" src="'+crUrl(x.k)+'"></button>'}).join('')+'</div></div>'};
 h+='<div class="sec"><h3>Mon personnage</h3><div class="row2"><button type="button" class="btn'+(g?'':' pri')+'" data-act="crg" data-i="0">Homme</button><button type="button" class="btn'+(g?' pri':'')+'" data-act="crg" data-i="1">Femme</button></div></div>';
 h+='<div class="sec"><h3>Teint</h3><div class="sw2">'+crList(g,'body').map((x,i)=>'<button type="button" aria-label="Teint '+(i+1)+'" style="background:'+x.s+'" class="'+((S.look.cb|0)===i?'on':'')+'" data-act="crset" data-f="cb" data-v="'+i+'"></button>').join('')+'</div></div>'+grid('eyes','Yeux','ce',false,1)+grid('mouth','Bouche','cm',false,1)+grid('hair','Coiffure','ch',true,1)+grid('hat','Chapeau, casque et couronne','cc',true,1)+grid('top','Haut','ct',true,1)+grid('bot','Bas','cp',true,1)+grid('shoe','Chaussures','cs',true,1)+grid('face','Lunettes, bijoux et masques','ca',true,1)+grid('oth','Ailes, sacs, compagnons et objets','ca2',true,1);
 return h;
}
function panelAch(){
 const done=UN.filter(u=>S.claimed.has(u.id)).length,tot=UN.length,F=S.af;
 let h=phead('Succès','Déblocages qui arrivent tout seuls, depuis ton compte et le launcher.','<span class="chip">'+done+' / '+tot+'</span>');
 h+='<div class="bar big"><i style="width:'+Math.round(done/Math.max(1,tot)*100)+'%"></i></div>';
 h+='<div class="seg3">'+[['all','Tous'],['todo','À obtenir'],['done','Obtenus']].map(([k,n])=>'<button type="button" data-act="af" data-f="'+k+'" class="'+(F===k?'on':'')+'">'+n+'</button>').join('')+'</div>';
 const list=UN.filter(u=>F==='all'||(F==='done')===S.claimed.has(u.id));
 if(!list.length)return h+'<p class="empty">Rien à afficher ici.</p>';
 const groups={};list.forEach(u=>(groups[u.src]=groups[u.src]||[]).push(u));
 Object.keys(SRC).filter(k=>groups[k]).forEach(k=>{
  h+='<h4 class="gh">'+SRC[k]+' <i>'+groups[k].filter(u=>S.claimed.has(u.id)).length+' / '+groups[k].length+'</i></h4>';
  h+=groups[k].map(u=>{
   const d=S.claimed.has(u.id),pg=u.prog?u.prog(S):null;
   return '<div class="ach'+(d?' done':'')+'"><div class="ah"><b>'+u.name+'</b></div><small>'+u.desc+'</small>'+(pg?'<div class="bar"><i style="width:'+Math.round(pg[0]/pg[1]*100)+'%"></i></div><div class="ar"><span>'+pg[0]+' / '+pg[1]+'</span></div>':'')+'<div class="ar"><span>Récompense</span><span>'+u.rw.map(rwChip).join(' · ')+'</span></div>'+(S.dev&&!d?'<button type="button" class="btn" data-act="sim" data-a="'+u.id+'">Simuler (mode test)</button>':'')+'</div>';
  }).join('');
 });
 return h;
}
function renderPanel(){
 const el=$('#pbody');
 document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
 const keep=el.dataset.tab===S.tab?el.scrollTop:0;
 el.innerHTML=S.tab==='inv'?panelInv():S.tab==='shop'?panelShop():S.tab==='room'?panelRoom():S.tab==='perso'?panelPerso():panelAch();
 el.dataset.tab=S.tab;
 if(S.tab==='inv'&&unlim())fillList('pal');else if(S.tab==='inv')fillList('inv');
 if(S.tab==='shop'&&S.shop==='items')fillList('shop');
 el.scrollTop=keep;
 if(S.tab==='perso'){const cv=document.getElementById('crprev');if(cv&&Number.isInteger(S.look.cb))drawCreator(cv,lookColors(S.look))}
 const badge=document.getElementById('badge-inv');if(badge){const n=Object.values(S.inv).reduce((a,b)=>a+(b>0?b:0),0);badge.textContent=n&&!unlim()?n:'';}
}
$('#pbody').addEventListener('input',e=>{const p=e.target.dataset.fq;if(!p)return;FS[p].q=e.target.value;FS[p].n=60;clearTimeout(fillList.t);fillList.t=setTimeout(()=>fillList(p),120)});
$('#pbody').addEventListener('change',e=>{const p=e.target.dataset.ft;if(!p)return;FS[p].t=e.target.value;FS[p].n=60;fillList(p)});
$('#pbody').addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act;
 if(a==='pick'){
  if(!canEdit()){toast('Rentre dans ta chambre pour décorer.');return}
  S.edit=true;S.hold={t:'inv',type:b.dataset.t,rot:0};refresh();
 }else if(a==='shop'){S.shop=b.dataset.s;renderPanel()}
 else if(a==='fc'){const F=FS[b.dataset.f];F.c=b.dataset.c;F.n=60;renderPanel()}
 else if(a==='more'){FS[b.dataset.f].n+=60;fillList(b.dataset.f)}
 else if(a==='af'){S.af=b.dataset.f;renderPanel()}
 else if(a==='god'){S.god=!S.god;toast(S.god?'Mode admin activé : argent illimité, tout débloqué.':'Mode admin désactivé.');refresh()}
 else if(a==='look')buyLook(b.dataset.k,b.dataset.i);
 else if(a==='buy')buyItem(b.dataset.t);
 else if(a==='kbskin'){S.look={kb:+b.dataset.i};if(me)me.look=lookColors(S.look);refresh()}
 else if(a==='crstart'||a==='crg'){S.look=CR_DEFAULT(+b.dataset.i);if(me)me.look=lookColors(S.look);refresh()}
 else if(a==='crset'){S.look[b.dataset.f]=+b.dataset.v;if(me)me.look=lookColors(S.look);refresh()}
 else if(a==='preset'){const p=PRESETS[+b.dataset.i];if(p){S.look=Object.assign({},p.look);if(!hatOk(S.look.hat|0)){toast('Le casque se débloque avec le succès « Pilier » : il sera visible dès que tu l’auras.')}if(me)me.look=lookColors(S.look);refresh()}}
 else if(a==='avt'){S.look[b.dataset.k]=+b.dataset.i;if(me)me.look=lookColors(S.look);refresh()}
 else if(a==='open')setOpen(!S.open);
 else if(a==='lg-edit')setEdit(true);
 else if(a==='lg-save'){const n=($('#lgName')||{}).value;if(n&&n.trim())cur.p.room=n.trim().slice(0,40);saveLoungeNow();refresh()}
 else if(a==='lg-del')deleteLounge(cur.p.id);
 else if(a==='edit')setEdit(true);
 else if(a==='goshop'){S.tab='shop';S.shop=b.dataset.s;renderPanel()}
 else if(a==='gotoach'){S.tab='ach';renderPanel()}
 else if(a==='sim'){const u=UN.find(x=>x.id===b.dataset.a);u._force=true;checkUnlocks()}
});
$('#pbody').addEventListener('change',e=>{
 const t=e.target;if(!cur.lounge||!S.isAdmin)return;
 if(t.id==='lgShape')loungeLook('shape',t.value);else if(t.id==='lgStyle')loungeLook('style',t.value);
});
document.querySelector('.tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.tab=b.dataset.tab;renderPanel()}});

function loungeHall(){
 let h='<h3 class="hh">Salons publics</h3><p class="hs">Toujours ouverts, même quand il n’y a personne. Ils sont créés par l’équipe.</p><div class="grid">';
 if(!S.lounges.length)h+='<p class="hint">Aucun salon public pour l’instant.</p>';
 S.lounges.forEach(l=>{
  h+='<div class="room lounge" data-lid="'+l.id+'"><div class="who"><span class="av" style="background:#2dd4bf">★</span><div><b>'+l.name+'</b><small>'+mkInt(SHAPES[l.shape]?l.shape:'petit',STYLES[l.style]?l.style:'violet').name+'</small></div></div><div class="meta"><span class="chip ok">Toujours ouvert</span><span class="chip">'+(l.vis||0)+' présent'+((l.vis||0)>1?'s':'')+'</span></div><div style="display:flex;gap:6px"><button type="button" class="btn pri" data-go="L:'+l.id+'" style="flex:1">Entrer</button>'+(S.isAdmin?'<button type="button" class="btn" data-lg="edit" data-id="'+l.id+'">Modifier</button><button type="button" class="btn" data-lg="del" data-id="'+l.id+'" title="Supprimer ce salon">Supprimer</button>':'')+'</div></div>';
 });
 h+='</div>';
 if(S.isAdmin)h+='<form class="lgnew" id="lgNew"><b>Créer un salon public</b><input id="lgNewName" maxlength="40" placeholder="Nom du salon"><select id="lgNewShape">'+Object.values(SHAPES).map(x=>'<option value="'+x.id+'"'+(x.id==='grand'?' selected':'')+'>'+x.name+'</option>').join('')+'</select><select id="lgNewStyle">'+Object.values(STYLES).map(x=>'<option value="'+x.id+'">'+x.name+'</option>').join('')+'</select><button type="submit" class="btn pri">Créer et décorer</button></form>';
 return h;
}
function renderHall(){
 const el=$('#hall');
 let h='<img class="banner" src="logo.jpg" alt="Kannibal Hôtel"><h2>Hall de l’hôtel</h2><p>Chaque chambre n’a qu’une porte, pour entrer comme pour sortir. Choisis celle que tu veux ouvrir. '+(HotelBackend.mode==='remote'?'':'<span style="color:var(--gold)">Mode local : tes données restent sur cet ordinateur. Les chambres des autres joueurs apparaîtront ici quand le serveur sera relié.</span>')+'</p><div class="grid">';
 h+='<div class="room home"><div class="who"><span class="av" style="background:#8b5cf6;color:#fff">B</span><div><b>Ma chambre</b><small>'+home.int.name+'</small></div></div><div class="meta"><span class="chip '+(S.open?'ok':'bad')+'">'+(S.open?'Ouverte':'Fermée')+'</span><span class="chip">'+home.items.length+' meubles</span></div><button type="button" class="btn pri" data-go="me">Rentrer chez moi</button></div>';
 h+='</div>';
 h+=loungeHall();h+='<h3 class="hh">Chambres des joueurs</h3><div class="grid">';
 if(!(S.rooms||[]).length)h+='<p class="hint">Aucune chambre à visiter pour l’instant.</p>';
 (S.rooms||[]).forEach(p=>{
  h+='<div class="room" data-pid="'+p.id+'"><div class="who"><span class="av" style="background:'+p.col+'">'+p.name[0]+'</span><div><b>'+p.room+'</b><small>'+p.name+' · '+mkInt(p.shape,p.style).name+'</small></div></div><div class="meta">'+(p.open?'<span class="chip ok">Ouverte</span><span class="chip">'+p.vis+' visiteur'+(p.vis>1?'s':'')+'</span>':'<span class="chip bad">Accès bloqué</span>')+'</div><button type="button" class="btn'+(p.open?' pri':'')+'" data-go="'+p.id+'">Frapper à la porte</button></div>';
 });
 el.innerHTML=h+'</div>';
}
$('#hall').addEventListener('click',e=>{
 const m=e.target.closest('[data-lg]');if(m){
  if(m.dataset.lg==='del'){
   if(S.delId!==m.dataset.id){S.delId=m.dataset.id;m.textContent='Confirmer ?';toast('Clique encore sur « Confirmer ? » pour supprimer ce salon.');setTimeout(()=>{if(S.delId===m.dataset.id){S.delId=null;m.textContent='Supprimer'}},5000);return}
   S.delId=null;HotelBackend.deleteLounge(m.dataset.id).then(()=>{toast('Salon supprimé.');return HotelBackend.lounges()}).then(r=>{S.lounges=r||[];renderHall()});return;
  }
  enterLounge(m.dataset.id,true);return}
 const b=e.target.closest('[data-go]');if(!b)return;
 const g=b.dataset.go;g==='me'?goHome():g.startsWith('L:')?enterLounge(g.slice(2),false):visit(g);
});
$('#hall').addEventListener('submit',e=>{if(e.target.id==='lgNew'){e.preventDefault();createLounge()}});

function showView(){
 const room=S.view==='room';
 $('#cv').style.display=room?'block':'none';$('#hall').hidden=room;
 if(!room){renderHall();HotelBackend.rooms().then(r=>{S.rooms=r||[];if(S.view==='hall')renderHall()});HotelBackend.lounges().then(r=>{S.lounges=r||[];if(S.view==='hall')renderHall()})}
 refresh();
}
window.addEventListener('kbchars',()=>{try{for(const k in LOOKPREV)delete LOOKPREV[k];if(typeof refresh==='function')refresh()}catch(e){}});
function refresh(){
 fixSeats(cur);checkAch();
 $('#coins').textContent=god()?'∞':S.coins;
 const room=S.view==='room',own=room&&cur===home,ced=room&&cur.lounge&&S.isAdmin;
 const t=$('#rTitle'),sub=$('#rSub'),chip=$('#rChip'),ex=$('#btnExit');
 if(!room){t.textContent='Hall de l’hôtel';sub.textContent='Dehors, devant les portes';chip.hidden=true;ex.textContent='Rentrer chez moi'}
 else if(own){t.textContent='Ma chambre';sub.textContent=home.int.name+' · propriétaire';chip.hidden=false;chip.className='chip '+(S.open?'ok':'bad');chip.textContent=S.open?'Ouverte':'Fermée';ex.textContent='Sortir par la porte'}
 else if(cur.lounge){t.textContent=cur.p.room;sub.textContent='Salon public · '+cur.int.name;chip.hidden=false;chip.className='chip ok';chip.textContent='Toujours ouvert';ex.textContent='Sortir par la porte'}
 else{t.textContent=cur.p.room;sub.textContent='Chez '+cur.p.name+' · '+cur.int.name;chip.hidden=false;chip.className='chip';chip.textContent='Visiteur';ex.textContent='Sortir par la porte'}
 $('#dock').hidden=!room;
 $('#chat').hidden=S.edit;$('#btnEdit').hidden=S.edit||!(own||ced);$('#editbar').hidden=!S.edit;
 const H=S.hold;
 if(S.edit){
  const nm=H?DEF[H.t==='inv'?H.type:cur.items.find(i=>i.id===H.id).type].name:'';
  $('#editHint').textContent=!H?'Choisis un meuble dans l’inventaire ou touche un meuble posé.':(H.t==='inv'?'Touche une case pour poser « '+nm+' ».':'Touche une case pour déplacer « '+nm+' ».');
  $('#btnRot').disabled=!H;$('#btnStore').disabled=!H;$('#btnStore').textContent=H&&H.t==='inv'?'Annuler':(cur.lounge?'Retirer':'Ranger');
 }
  renderPanel();
 scheduleSave();
}

/* ---------- Sauvegarde ---------- */
/* Gain de pièces : 1 pièce par minute de jeu réellement actif dans l'hôtel
   (launcher au premier plan, aucun jeu Anomia / KannibAventure en cours). */
const COIN_EVERY=60;
function presence(d){
 const on=!!d.active;
 if(on!==S.active){S.active=on;const c=$('#coinPill');if(c){c.classList.toggle('paused',!on);c.title=on?'Tu gagnes 1 pièce par minute passée dans l’hôtel.':'Gain en pause : le launcher doit être au premier plan et aucun jeu ne doit être lancé.'}}
 if(!on||!S.ready)return;
 S.play=(S.play||0)+(d.dt||5);S.tot=(S.tot||0)+(d.dt||5);checkAch();
 let n=0;while(S.play>=COIN_EVERY){S.play-=COIN_EVERY;n++}
 if(n){S.coins+=n;const el=$('#coins');if(el){el.textContent=S.coins;const p=$('#coinPill');if(p){p.classList.remove('gain');void p.offsetWidth;p.classList.add('gain')}}if(S.tab==='shop')renderPanel()}
 scheduleSave();
}
function snapshot(){return{v:1,look:S.look,coins:S.coins,play:Math.floor(S.play||0),tot:Math.floor(S.tot||0),months:S.themes.months||0,owned:[...S.owned],unl:[...S.unl],claimed:[...S.claimed],visited:[...S.visited],inv:S.inv,open:S.open,shape:home.shape,style:home.style,items:home.items.map(i=>({type:i.type,x:i.x,y:i.y,rot:i.rot}))}}
let saveT=0,lastSnap='';
function scheduleSave(){
 clearTimeout(saveT);
 saveT=setTimeout(()=>{const j=JSON.stringify(snapshot());if(j===lastSnap)return;lastSnap=j;HotelBackend.save(JSON.parse(j))},700);
}
const START_ITEMS=[['shelf',0,0,0],['lamp',1,0,0],['sofa',2,0,0],['arcade',5,0,0],['tv',0,1,1],['rug',2,1,0],['table',2,2,0],['mug',2,2,0],['plant',5,5,0]];
function applyProfile(p){
 home.items=[];
 if(!p){START_ITEMS.forEach(l=>addItem(home,l[0],l[1],l[2],l[3]));return}
 if(p.look&&typeof p.look==='object'&&Number.isInteger(p.look.kb)&&p.look.kb>=0&&p.look.kb<KB.length)S.look={kb:p.look.kb};else if(p.look&&typeof p.look==='object'){S.look=Object.assign({},DEFAULT_LOOK)}
 if(p.look&&typeof p.look==='object'&&S.look.kb===undefined&&S.look.cb===undefined)for(const k of ['skin','hair','hs','hat','hatc','acc','top','shirt','bot','pants'])if(Number.isInteger(p.look[k]))S.look[k]=p.look[k];
 S.coins=Number(p.coins)||0;S.play=Number(p.play)||0;S.tot=Number(p.tot)||0;S.owned=new Set(p.owned||['shape:petit','style:violet']);S.unl=new Set(p.unl||[]);S.claimed=new Set(p.claimed||[]);S.visited=new Set((p.visited||[]).filter(v=>!['nyx','melo','rex','zak','lune'].includes(v)));S.inv=p.inv||{};S.open=p.open!==false;
 home.shape=SHAPES[p.shape]?p.shape:'petit';home.style=STYLES[p.style]?p.style:'violet';home.int=mkInt(home.shape,home.style);
 (p.items||[]).slice().sort((a,b)=>((DEF[a.type]||{}).small?1:0)-((DEF[b.type]||{}).small?1:0)).forEach(i=>{if(DEF[i.type])addItem(home,i.type,i.x,i.y,i.rot)});
}
function applyVars(v){if(!v)return;const r=document.documentElement.style;if(v.violet){r.setProperty('--violet',v.violet);r.setProperty('--violet-hi',v.violetHi||v.violet)}if(v.bg)r.setProperty('--bg',v.bg);if(v.panel)r.setProperty('--panel',v.panel)}

/* ---------- Démarrage ---------- */
let booted=false;
async function boot(init){
 S.dev=!!init.dev;S.launcher=init.achievements||{};S.eggs=init.eggs||{};S.user=init.user||{};S.isAdmin=!!(S.user.admin||init.dev);if(init.themes)S.themes=Object.assign(S.themes,init.themes);
 applyVars(init.vars);
 const mode=await HotelBackend.init(!!init.remote);
 applyProfile(await HotelBackend.load());
 $('#modeTxt').textContent=mode==='remote'?'Synchronisé':'Sauvegarde locale';$('#modeChip').classList.toggle('on',mode==='remote');
 if(S.user.name){const u=$('#userChip');u.textContent=S.user.name;u.hidden=false}
 enterRoom('me');
 S.ready=true;
 checkUnlocks(true);
 requestAnimationFrame(frame);
}
function start(init){if(booted)return;booted=true;boot(init||{}).catch(e=>{console.error('[hotel]',e)})}
window.addEventListener('message',e=>{
 const d=e.data||{};
 if(d.a==='init')start(d);
 else if(d.a==='presence')presence(d);
 else if(d.a==='unlocks'){S.launcher=d.achievements||S.launcher;S.eggs=d.eggs||S.eggs;if(d.themes)S.themes=Object.assign(S.themes,d.themes);checkUnlocks();if(S.tab==='shop')renderPanel()}
});
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!S.edit&&S.view==='hall'&&parent!==window)parent.postMessage({a:'hotelQuit'},'*')});
window.addEventListener('beforeunload',()=>{clearTimeout(saveT);if(booted)HotelBackend.save(snapshot())});
if(parent===window){setInterval(()=>presence({active:document.hasFocus()&&!document.hidden,dt:5}),5000)}
if(parent===window){window.__H={S,home,DEF,icon,prevLook,STYLES,get V(){return V},get cur(){return cur},get me(){return me},addItem,checkUnlocks,refresh,renderPanel}}
if(parent===window){start({dev:true,achievements:{},eggs:{},user:{name:'Joueur test'}})}
else{try{parent.postMessage({a:'hotelReady'},'*')}catch(e){}setTimeout(()=>start({}),2500)}
})();
