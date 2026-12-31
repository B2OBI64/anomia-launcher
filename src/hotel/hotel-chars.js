/* Hôtel Kannibal : personnages.
   Style « Kannibal » inspiré de l'illustration de l'hôtel : grosse tête, sweat noir à capuche, casquette à couronne,
   cheveux violets, casque audio, baskets blanches, double contour (sombre + blanc) façon autocollant.
   Dessin original, entièrement généré en code, sur une grille native de 30x48 px (affichée x2, sans lissage). */
(()=>{
'use strict';
const hexRgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const shade=(h,a)=>'rgb('+hexRgb(h).map(v=>Math.round(a>=0?v+(255-v)*a:v*(1+a))).join(',')+')';
const lum=h=>{const [r,g,b]=hexRgb(h);return .299*r+.587*g+.114*b};

/* Les listes ne font que grandir : les indices déjà enregistrés par les joueurs restent valides. */
const AV={
 skin:['#ffdcc0','#f1c19a','#d79a6b','#a8693f','#7a4a2c','#4e2f1d'],
 hair:['#241a2e','#5a3a1e','#c9622b','#e8c85a','#e0508c','#3b8cf0','#cfd3da','#9b4de0','#d63a2a','#3fbf6a','#6d28d9','#7a4a2c'],
 hs:['short','spiky','long','bob','bun','mohawk','afro','pony','messy','wavy'],
 hsName:['Courts','Pointes','Longs','Carré','Chignon','Crête','Afro','Queue','Ébouriffés','Ondulés'],
 hat:['none','cap','beanie','band','santa','tophat','crown','phones'],hatName:['Aucun','Casquette','Bonnet','Bandeau','Père Noël','Haut-de-forme','Couronne','Casque'],
 hatLock:{santa:'Événement de Noël',tophat:'Millionnaire',crown:'Fidèle au poste',phones:'Pilier'},
 acc:['none','glasses','shades','beard','stache'],accName:['Aucun','Lunettes','Solaires','Barbe','Moustache'],
 top:['tee','hood','tank','stripe','dress'],topName:['T-shirt','Sweat','Débardeur','Rayé','Robe'],
 bot:['pants','shorts'],botName:['Pantalon','Short'],
 shirt:['#8b5cf6','#ef4444','#38bdf8','#f59e0b','#22c55e','#ec4899','#e5e7eb','#1f2937','#fb923c','#14b8a6','#17121f','#f5f3ff'],
 pants:['#1e293b','#475569','#7c2d12','#14532d','#4c1d95','#0f172a','#a8a29e','#17131f']
};

/* Les personnages de l'illustration (réglages complets, indices dans les listes ci-dessus). */
const PRESETS=[
 {name:'Capitaine',look:{skin:2,hair:0,hs:0,hat:1,hatc:10,acc:0,top:1,shirt:10,bot:0,pants:7}},
 {name:'Éclair',look:{skin:1,hair:10,hs:8,hat:0,hatc:7,acc:0,top:1,shirt:10,bot:0,pants:7}},
 {name:'Casque',look:{skin:1,hair:11,hs:2,hat:7,hatc:0,acc:0,top:1,shirt:10,bot:0,pants:7}},
 {name:'Solaire',look:{skin:2,hair:7,hs:1,hat:0,hatc:7,acc:2,top:1,shirt:10,bot:0,pants:7}},
 {name:'Chignon',look:{skin:1,hair:1,hs:4,hat:0,hatc:7,acc:0,top:1,shirt:11,bot:0,pants:7}},
 {name:'Blanc',look:{skin:2,hair:0,hs:0,hat:1,hatc:10,acc:0,top:1,shirt:11,bot:0,pants:7}},
 {name:'Violette',look:{skin:1,hair:10,hs:9,hat:7,hatc:10,acc:0,top:1,shirt:10,bot:0,pants:7}},
 {name:'Ondine',look:{skin:0,hair:7,hs:9,hat:0,hatc:7,acc:0,top:1,shirt:10,bot:0,pants:7}}
];
const DEFAULT_LOOK=Object.assign({},PRESETS[1].look);

const W=30,Hh=48,CX=15,HY=8,NY=HY+15,LY=NY+9;
const FEET=LY+10; /* ligne du sol dans l'image : sert à poser le sprite sur la case */
const DK='#17101f';

function dilate(src,col,eight){
 const o=document.createElement('canvas');o.width=src.width;o.height=src.height;const c=o.getContext('2d');
 const d=eight?[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]:[[1,0],[-1,0],[0,1],[0,-1]];
 d.forEach(v=>c.drawImage(src,v[0],v[1]));
 c.globalCompositeOperation='source-in';c.fillStyle=col;c.fillRect(0,0,o.width,o.height);
 return o;
}

/* frame : 0 debout, 1 et 3 marche, 4 et 5 salut, 6 endormi */
function makeSprite(L,front,frame){
 const a=document.createElement('canvas');a.width=W;a.height=Hh;const c=a.getContext('2d');
 const R=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(CX+x,y,w,h)};
 const Hd=(x,y,w,h,col)=>R(x,HY+y,w,h,col);
 const sk=L.skin,sd=shade(sk,-.18),sdd=shade(sk,-.36),hc=L.hair,hd=shade(hc,-.32),hl=shade(hc,.3);
 const walk=frame===1||frame===3,sleep=frame===6,wave=frame===4||frame===5;
 const dress=L.top==='dress',short=L.bot==='shorts';
 const sc=L.shirt,dark=lum(sc)<70,ssh=shade(sc,dark?.12:-.2),slt=shade(sc,dark?.22:.22);
 const legCol=(dress||short)?sk:L.pants,legSh=(dress||short)?sd:shade(L.pants,-.3);

 /* masque de pixels avec ombrage automatique (cheveux, casquette) */
 const paint=(rects,col,tex)=>{
  const m=new Set();rects.forEach(([x,y,w,h])=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)m.add((x+i)+','+(y+j))});
  const dk=shade(col,-.3),lt=shade(col,.3);
  m.forEach(k=>{
   const [x,y]=k.split(',').map(Number);
   const up=m.has(x+','+(y-1)),dn=m.has(x+','+(y+1)),rt=m.has((x+1)+','+y);
   let cc=col;
   if(!up)cc=((x+y)&1)?lt:col;
   else if(!dn||!rt)cc=dk;
   else if(tex&&((x*3+y*5)%13===0))cc=dk;
   else if(tex&&((x+y*2)%17===0))cc=lt;
   Hd(x,y,1,1,cc);
  });
  return m;
 };

 /* ---- cheveux de derrière (vus de face) ---- */
 const hs=L.hs;
 if(front){
  if(hs==='long')paint([[-10,5,3,16],[7,5,3,16]],hc,true);
  if(hs==='bob')paint([[-10,5,3,9],[7,5,3,9]],hc,true);
  if(hs==='pony')paint([[8,3,3,13]],hc,true);
  if(hs==='wavy')paint([[-10,5,3,11],[7,5,3,11]],hc,true);
 }

 /* ---- jambes + baskets ---- */
 const lo=i=>{if(!walk)return{dx:0,up:0};return((frame===1)===(i===0))?{dx:1,up:2}:{dx:-1,up:0}};
 const leg=(x,i)=>{
  const o=lo(i),X=x+o.dx,len=6-o.up;
  R(X,LY,4,len,legCol);R(X+3,LY,1,len,legSh);
  if(short&&!dress){R(X,LY,4,3,L.pants);R(X+3,LY,1,3,shade(L.pants,-.3));R(X,LY+3,4,1,shade(L.pants,-.4))}
  else if(!dress)R(X,LY+len-1,4,1,shade(L.pants,-.18));
  const sy=LY+6-o.up;
  R(X-1,sy,6,2,'#fbf9ff');R(X-1,sy+2,6,1,'#b9b2cf');R(X+3,sy,2,1,'#e4dff2');R(X-1,sy+1,2,1,'#e4dff2');
  R(X+1,sy,1,1,'#a78bfa'); /* petit détail violet sur la languette */
 };
 leg(-5,0);leg(1,1);

 /* ---- bras de derrière ---- */
 const swing=walk?(frame===1?1:-1):0;
 const sleeve={tee:3,stripe:3,dress:3,hood:7,tank:0}[L.top];
 const arm=(x,far)=>{
  const col=far?ssh:sc;
  R(x,NY+1,2,8,far?sd:sk);
  if(sleeve){R(x,NY+1,2,sleeve,col);R(x,NY+sleeve,2,1,shade(sc,dark?.08:-.3))}
  if(L.top==='stripe')R(x,NY+2,2,1,slt);
  R(x,NY+8,2,1,far?sdd:sd);
 };
 arm(-7,true);

 /* ---- torse ---- */
 if(L.top==='tank'){R(-5,NY,11,9,sk);R(-4,NY+1,9,8,sc);R(-4,NY,2,1,sc);R(2,NY,2,1,sc);R(4,NY+1,1,8,ssh);R(-4,NY+8,9,1,ssh)}
 else{
  R(-5,NY,11,9,sc);R(5,NY,1,9,ssh);R(-5,NY+8,11,1,ssh);R(-5,NY,3,1,slt);
  if(L.top==='stripe')[2,4,6].forEach(r=>R(-5,NY+r,11,1,slt));
  if(L.top==='hood'){
   R(-6,NY-1,12,2,slt);R(-6,NY+1,12,1,ssh);               // capuche roulée autour du cou
   if(front){
    R(-2,NY+2,1,5,dark?'#9b6dff':'#f4f4f8');R(1,NY+2,1,5,dark?'#9b6dff':'#f4f4f8'); // cordons
    R(-2,NY+7,1,1,dark?'#d8c8ff':'#d4d4de');R(1,NY+7,1,1,dark?'#d8c8ff':'#d4d4de');
    R(-4,NY+6,9,3,ssh);R(-4,NY+6,9,1,dark?'#2a2238':shade(sc,-.3)); // poche kangourou
    const lg=dark?'#c4b5fd':'#7c3aed';px(c,CX+2,NY+3,lg);px(c,CX+4,NY+3,lg);px(c,CX+2,NY+4,lg);px(c,CX+3,NY+4,lg);px(c,CX+4,NY+4,lg); // couronne
    px(c,CX+3,NY+2,lg);
   }else{R(-5,NY,11,3,ssh);R(-4,NY+1,9,1,slt)}
  }
  if(L.top==='dress'||L.top==='tee'||L.top==='stripe'){if(front)R(-2,NY,4,1,sd)}
 }
 if(dress){R(-5,LY-1,11,1,sc);R(-6,LY,13,3,sc);R(-6,LY+2,13,1,slt);R(6,LY,1,3,ssh)}

 /* ---- bras de devant ---- */
 if(wave){
  const wx=9+(frame===5?1:0);
  R(6,NY+1,3,3,sleeve?sc:sk);R(7,NY-2,3,4,sleeve?sc:sk);R(wx,NY-9,2,8,sleeve?sc:sk);
  R(wx,NY-8,1,7,shade(sc,dark?.15:-.2));
  R(wx-1,NY-12,4,4,sk);R(wx-1,NY-12,4,1,sd);R(wx+2,NY-11,1,3,sd);
 }else arm(5,false);

 /* ---- tête ---- */
 const widths=[8,12,14,16,16,16,16,16,16,16,16,14,12,10,6];
 widths.forEach((w,y)=>Hd(-w/2,y,w,1,sk));
 Hd(-6,13,10,1,sd);Hd(-4,14,6,1,sd);Hd(-8,9,1,2,sd);
 if(front){
  Hd(-9,6,1,4,sk);Hd(-9,9,1,1,sd);Hd(8,6,1,4,sk);Hd(8,9,1,1,sd);   // oreilles
  if(sleep){Hd(-4,8,2,1,DK);Hd(2,8,2,1,DK)}
  else{
   Hd(-3,7,2,3,DK);Hd(3,7,2,3,DK);Hd(-3,7,1,1,'#ffffff');Hd(3,7,1,1,'#ffffff');  // yeux + reflet
   Hd(-4,6,3,1,hd);Hd(2,6,3,1,hd);                                                // sourcils
  }
  Hd(0,10,1,1,sd);                                                               // nez
  Hd(-1,11,1,1,'#7a2f35');Hd(0,12,3,1,'#7a2f35');Hd(3,11,1,1,'#7a2f35');Hd(1,12,1,1,'#e0707a'); // sourire
  c.fillStyle='rgba(236,110,100,.2)';c.fillRect(CX-6,HY+10,2,2);c.fillRect(CX+4,HY+10,2,2);
 }

 /* ---- cheveux de dessus ---- */
 const cap=[[-6,-2,12,1],[-8,-1,16,1],[-9,0,18,5]];
 if(front){
  const fringe=[[-9,5,6,2],[1,5,8,2],[-9,7,2,3],[7,7,2,3]];
  if(hs==='mohawk'){paint([[-1,-7,4,2],[-2,-5,6,2],[-2,-3,6,3],[-1,0,4,3]],hc,true);Hd(-8,3,2,5,sd);Hd(7,3,2,5,sd)}
  else if(hs==='afro')paint([[-8,-8,16,2],[-10,-6,20,3],[-11,-3,22,6],[-11,3,4,6],[7,3,4,6],[-9,9,3,2]],hc,true);
  else if(hs==='messy'||hs==='wavy'){
   paint(cap.concat([[-10,-3,20,3],[-9,-5,5,2],[-3,-6,6,2],[3,-5,5,2]]).concat(hs==='messy'
     ?[[-9,5,5,3],[-4,5,3,2],[-1,5,3,3],[2,5,3,2],[5,5,4,3],[-10,7,3,4],[7,7,3,4]]
     :[[-10,5,6,3],[-4,5,3,2],[1,5,9,3],[-10,8,3,6],[7,8,3,6]]),hc,true);
  }else{
   paint(cap.concat(fringe),hc,true);
   if(hs==='spiky')paint([[-8,-5,3,3],[-4,-7,3,5],[0,-8,3,6],[4,-7,3,5],[7,-5,2,3],[-9,5,2,3],[0,5,2,3]],hc,true);
   if(hs==='long'||hs==='bob'||hs==='pony')paint([[-10,0,2,10],[8,0,2,10]],hc,true);
   if(hs==='bun')paint([[2,-7,6,5],[3,-8,4,1]],hc,true);
  }
 }else{
  const back=[[-6,-2,12,1],[-8,-1,16,1],[-10,0,20,13],[-9,13,18,2]];
  if(hs==='mohawk'){paint([[-1,-7,4,2],[-2,-5,6,2],[-2,-3,6,16]],hc,true);Hd(-8,3,2,8,sd);Hd(7,3,2,8,sd)}
  else if(hs==='afro')paint([[-8,-8,16,2],[-10,-6,20,3],[-11,-3,22,16],[-9,13,18,2]],hc,true);
  else{
   paint(back,hc,true);
   if(hs==='messy'||hs==='wavy')paint([[-10,-3,20,3],[-9,-5,5,2],[-3,-6,6,2],[3,-5,5,2],[-11,3,22,12]],hc,true);
   if(hs==='spiky')paint([[-8,-5,3,3],[-4,-7,3,5],[0,-8,3,6],[4,-7,3,5],[7,-5,2,3]],hc,true);
   if(hs==='long'||hs==='wavy')paint([[-10,13,20,10]],hc,true);
   if(hs==='bob')paint([[-10,13,20,4]],hc,true);
   if(hs==='bun')paint([[2,-7,6,5],[3,-8,4,1]],hc,true);
   if(hs==='pony')paint([[-2,13,5,12]],hc,true),Hd(-2,12,5,1,'#f8fafc');
  }
 }

 /* ---- accessoires de visage ---- */
 if(front){
  if(L.acc==='glasses'){const F='#2a2a38';Hd(-5,6,5,1,F);Hd(-5,9,5,1,F);Hd(-5,7,1,2,F);Hd(-1,7,1,2,F);Hd(1,6,5,1,F);Hd(1,9,5,1,F);Hd(1,7,1,2,F);Hd(5,7,1,2,F);Hd(-1,7,2,1,F);Hd(-9,7,4,1,F)}
  if(L.acc==='shades'){Hd(-5,6,5,4,'#120f1a');Hd(1,6,5,4,'#120f1a');Hd(-1,7,2,1,'#120f1a');Hd(-9,7,4,1,'#120f1a');Hd(-4,6,2,1,'#7c6fb0');Hd(2,6,2,1,'#7c6fb0');Hd(-4,7,1,1,'#4b4280');Hd(2,7,1,1,'#4b4280')}
  if(L.acc==='beard'){Hd(-8,10,2,4,hc);Hd(7,10,2,4,hc);Hd(-7,13,14,1,hc);Hd(-5,14,10,1,hd);Hd(-4,10,3,1,hc);Hd(2,10,5,1,hc)}
  if(L.acc==='stache')Hd(-3,10,7,1,hc);
 }else if(L.acc==='glasses'||L.acc==='shades')Hd(-9,7,18,1,'#2a2a38');

 /* ---- chapeaux ---- */
 const t=L.hat,hatCol=L.hatc||'#17121f';
 const hdk=shade(hatCol,-.3),hlt=shade(hatCol,.3);
 if(t==='cap'){
  const dome=[[-6,-5,12,1],[-8,-4,16,1],[-9,-3,18,6]];
  paint(dome,hatCol,false);
  if(front){
   Hd(-12,2,24,2,hdk);Hd(-11,2,22,1,hlt);Hd(-12,3,24,1,shade(hatCol,-.45));            // visière
   const lg=lum(hatCol)<110?'#f4f0ff':'#2a2238';
   Hd(-2,-3,1,1,lg);Hd(0,-3,1,1,lg);Hd(2,-3,1,1,lg);Hd(-2,-2,5,2,lg);                   // couronne brodée
  }else{Hd(-9,3,18,2,hdk);Hd(-1,-4,2,1,hlt)}
 }
 if(t==='beanie'){paint([[-5,-7,10,1],[-8,-6,16,1],[-9,-5,18,5]],hatCol,false);Hd(-9,0,18,3,hlt);for(let x=-9;x<9;x+=2)Hd(x,0,1,3,hatCol);Hd(-2,-10,4,3,hlt);Hd(-1,-11,2,1,hlt)}
 if(t==='band'){Hd(-9,1,18,3,hatCol);Hd(-9,3,18,1,hdk);Hd(-13,3,4,1,hatCol);Hd(-13,4,3,2,hdk)}
 if(t==='santa'){const r='#d63a3a',rd='#a52626';paint([[-5,-6,10,1],[-8,-5,14,1],[-9,-4,18,5]],r,false);Hd(-12,-4,5,3,r);Hd(-13,-2,4,4,r);Hd(-9,1,18,3,'#f6f6f8');Hd(5,-4,1,5,rd);Hd(-14,1,5,4,'#ffffff');Hd(-12,4,3,1,'#d9dbe4')}
 if(t==='tophat'){Hd(-11,0,22,1,'#1b1b24');Hd(-7,-8,14,8,hatCol);Hd(6,-8,1,8,hdk);Hd(-6,-8,10,1,hlt);Hd(-7,-3,14,2,'#d9b13a');Hd(6,-3,1,2,'#a8841c')}
 if(t==='crown'){const g='#f6c744',gd='#c8961e';Hd(-8,-1,16,3,g);Hd(-8,1,16,1,gd);Hd(-8,-4,3,3,g);Hd(-3,-5,3,4,g);Hd(1,-5,3,4,g);Hd(5,-4,3,3,g);if(front){Hd(-1,0,2,1,'#e5384f');Hd(-8,-1,2,1,'#fde68a')}}
 if(t==='phones'){
  const d='#2a2440';
  Hd(-8,-3,16,1,d);Hd(-9,-2,2,1,d);Hd(7,-2,2,1,d);Hd(-10,-1,1,5,d);Hd(9,-1,1,5,d);Hd(-9,-4,18,1,shade(d,.25));
  Hd(-12,4,4,7,d);Hd(8,4,4,7,d);Hd(-11,5,2,5,hatCol);Hd(9,5,2,5,hatCol);
  Hd(-11,5,1,5,'#c4b5fd');Hd(9,5,1,5,'#c4b5fd');Hd(-12,4,4,1,shade(d,.3));Hd(8,4,4,1,shade(d,.3));
 }

 /* ---- double contour : sombre puis blanc (autocollant) ---- */
 const o1=dilate(a,DK,false),o2=dilate(o1,'rgba(246,241,255,.92)',true);
 const k=document.createElement('canvas');k.width=W;k.height=Hh;const kc=k.getContext('2d');
 kc.drawImage(o2,0,0);kc.drawImage(o1,0,0);kc.drawImage(a,0,0);
 return k;
}
function px(c,x,y,col){c.fillStyle=col;c.fillRect(x,y,1,1)}

const SPR={};
/* d : 0 = vers +x (bas droite), 1 = vers +y (bas gauche), 2 = vers -x (haut gauche), 3 = vers -y (haut droite) */
function spriteFor(L,d,frame){
 const front=d<2,key=JSON.stringify(L)+'|'+front+'|'+frame;
 if(SPR[key])return SPR[key];
 return SPR[key]=makeSprite(L,front,frame);
}

/* Personnages Kannibal : illustrations de l'hôtel (chars/kb_XX.png), dessinées au bas de la case, mises à l'échelle 4x de la grille native. */
const KB_N=26,KB_K=4,KB_IMG=[];
const KB_NAMES=['Éclair','Croix','Couronne','Casque couronne','Afro','KNBT','Solaire','Lunettes','Capuche blanche','Barbe','Casque','Capitaine','Violet fou','Longue brune','Casque violet','Violette','Chignon noir','Casque long','Blanche','Chignons','Ondine','Casque bleu','Bouclée','Néon','Masquée','Casquette'];
function kbList(){return Array.from({length:KB_N},(_,i)=>({id:'kb'+i,i,name:KB_NAMES[i]||('Kannibal '+(i+1)),src:'chars/kb_'+String(i).padStart(2,'0')+'.png'}))}
function kbImg(i){
 if(!KB_IMG[i]){const im=new Image();im.onload=()=>{try{window.dispatchEvent(new Event('kbchars'))}catch(e){}};im.src='chars/kb_'+String(i).padStart(2,'0')+'.png';KB_IMG[i]=im}
 return KB_IMG[i];
}
function kbReady(i){const im=kbImg(i);return im.complete&&im.naturalWidth>0}
const KBS={};
function kbSprite(i,d,frame){
 const im=kbImg(i),K=KB_K,cw=W*K,ch=Hh*K;
 const key=i+'|'+(d<2?'f':'b')+'|'+frame;
 if(KBS[key])return KBS[key];
 const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
 if(!(im.complete&&im.naturalWidth>0))return cv;
 const c=cv.getContext('2d');c.imageSmoothingEnabled=true;
 const fy=FEET*K;let dx=0,dy=0,rot=0;
 if(frame===1){dy=-6;rot=-.035}else if(frame===3){dy=-6;rot=.035}
 else if(frame===4){dy=-4;rot=-.05}else if(frame===5){dy=-10;rot=.05}
 else if(frame===6){rot=-1.45;dx=-4}
 c.translate(cw/2,fy);c.rotate(rot);if(d>=2)c.filter='brightness(.82)';
 c.drawImage(im,-im.naturalWidth/2+dx,-im.naturalHeight+dy);
 return KBS[key]=cv;
}
const _sf=spriteFor;
/* Créateur : calques (corps, bas, chaussures, haut, cheveux, chapeau, accessoires) posés sur un corps chauve, à des hauteurs fixes. */
const LYR=window.HotelLayers||{m:{},f:{},BH:158};
const CR_IMG={};
const crUrl=k=>'chars/t_'+String(k).padStart(3,'0')+'.png';
const crLayerUrl=k=>'chars/c_'+String(k).padStart(3,'0')+'.png';
function crImg(k){if(!CR_IMG[k]){const im=new Image();im.onload=()=>{try{window.dispatchEvent(new Event('kbchars'))}catch(e){}};im.src=crLayerUrl(k);CR_IMG[k]=im}return CR_IMG[k]}
const crOk=k=>{const im=crImg(k);return im.complete&&im.naturalWidth>0};
const crList=(g,cat)=>((LYR[g==1?'f':'m']||{})[cat])||[];
const CR_MAP=[['ce','eyes'],['cm','mouth'],['cp','bot'],['cs','shoe'],['ct','top'],['ch','hair'],['cc','hat'],['ca','face'],['ca2','oth']];
function crParts(L){
 const g=L.cg|0,tbl=LYR[g?'f':'m'];if(!tbl)return[];
 const out=[];const body=(tbl.body||[])[L.cb|0]||(tbl.body||[])[0];if(body)out.push({cat:'body',e:body});
 CR_MAP.forEach(([f,cat])=>{const v=L[f]|0;if(v>0){const e=(tbl[cat]||[])[v-1];if(e)out.push({cat,e})}});
 return out.sort((a,b)=>(a.e.z||0)-(b.e.z||0));
}
const CRB={};
function crBase(L){
 const parts=crParts(L);if(!parts.length)return null;
 if(!parts.every(p=>crOk(p.e.k)))return null;
 const key=parts.map(p=>p.e.k).join(',');if(CRB[key])return CRB[key];
 const K=KB_K,cw=W*K,ch=Hh*K;
 const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;const c=cv.getContext('2d');c.imageSmoothingEnabled=true;
 parts.forEach(p=>{c.drawImage(crImg(p.e.k),0,0,cw,ch)});
 return CRB[key]=cv;
}
/* animation commune (marche, salut, sommeil) appliquée à une image de personnage posée au sol */
function crAnim(src,d,frame){
 const K=KB_K,cw=W*K,ch=Hh*K,fy=FEET*K,cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
 if(!src)return cv;
 const c=cv.getContext('2d');c.imageSmoothingEnabled=true;let dx=0,dy=0,rot=0;
 if(frame===1){dy=-6;rot=-.035}else if(frame===3){dy=-6;rot=.035}else if(frame===4){dy=-4;rot=-.05}else if(frame===5){dy=-10;rot=.05}else if(frame===6){rot=-1.45;dx=-4}
 c.translate(cw/2,fy);c.rotate(rot);if(d>=2)c.filter='brightness(.82)';
 c.drawImage(src,-cw/2+dx,-fy+dy);
 return cv;
}
const CRS={};
function creatorSprite(L,d,frame){
 const base=crBase(L);
 if(!base){const cv=document.createElement('canvas');cv.width=W*KB_K;cv.height=Hh*KB_K;return cv}
 const key=JSON.stringify([L.cg,L.cb,L.ce,L.cm,L.ch,L.cc,L.ct,L.cp,L.cs,L.ca,L.ca2])+'|'+(d<2?'f':'b')+'|'+frame;
 return CRS[key]||(CRS[key]=crAnim(base,d,frame));
}
/* aperçu vivant (canvas dans le DOM : pas d'export, donc pas de souci avec file://) */
function drawCreator(cv,L){
 const base=crBase(L),c=cv.getContext('2d');c.clearRect(0,0,cv.width,cv.height);if(!base)return false;
 c.imageSmoothingEnabled=true;c.drawImage(base,0,0,base.width,base.height,0,0,cv.width,cv.height);return true;
}
function spriteForKb(L,d,frame){if(L&&L.cr)return creatorSprite(L,d,frame);if(L&&typeof L.kb==='number')return kbSprite(L.kb,d,frame);return _sf(L,d,frame)}
const KB_LOOK=i=>({kb:i,skin:'#d7a37c',pants:'#17131f',hat:'none',top:'hoodie',bot:'long'});
const CR_FIELDS=['cg','cb','ce','cm','ch','cc','ct','cp','cs','ca','ca2'];
const CR_LOOK=l=>{const o={cr:1,skin:'#d7a37c',pants:'#17131f',hat:'none',top:'hoodie',bot:'long'};CR_FIELDS.forEach(k=>{o[k]=l[k]|0});return o};
const CR_DEFAULT=g=>({cg:g,cb:0,ce:1,cm:1,ch:1,cc:0,ct:1,cp:1,cs:1,ca:0,ca2:0});
window.HotelChars={AV,PRESETS,KB:kbList(),KB_LOOK,CR_LOOK,CR_DEFAULT,CR_FIELDS,crList,drawCreator,crUrl,kbReady,DEFAULT_LOOK:{kb:0},W,H:Hh,CX,LY,FEET,spriteFor:spriteForKb,makeSprite,shade};
})();
