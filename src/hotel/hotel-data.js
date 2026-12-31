(function(){
'use strict';
/* Formes de pièces. Chaque forme est une grille : « x » = case de sol, « . » = vide. Ligne = y, colonne = x.
   La porte est sur le mur de gauche (x = 0) à la ligne « door » : cette case doit exister. */
const SHAPES={};
const SH=(id,name,price,rows,door,extra)=>{const W=Math.max(...rows.map(r=>r.length));SHAPES[id]=Object.assign({id,name,W,H:rows.length,rows,door,price},extra||{})};
SH('petit','Petit carré',0,['xxxxxx','xxxxxx','xxxxxx','xxxxxx','xxxxxx','xxxxxx'],3);
SH('cabine','Cabine',120,['xxxx','xxxx','xxxx','xxxx','xxxx'],2);
SH('rect','Rectangle',250,['xxxxxxxx','xxxxxxxx','xxxxxxxx','xxxxxxxx','xxxxxxxx','xxxxxxxx'],3);
SH('couloir','Couloir long',300,['xxxxxxxxxxx','xxxxxxxxxxx','xxxxxxxxxxx','xxxxxxxxxxx'],2,{lock:'home'});
SH('lshape','En L',450,['...xxxxx','...xxxxx','...xxxxx','xxxxxxxx','xxxxxxxx','xxxxxxxx','xxxxxxxx','xxxxxxxx'],5);
SH('salle','Salle',500,['xxxxxxxxxx','xxxxxxxxxx','xxxxxxxxxx','xxxxxxxxxx','xxxxxxxxxx','xxxxxxxxxx','xxxxxxxxxx','xxxxxxxxxx'],4);
SH('ushape','En U',550,['xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','xxx...xxx','xxx...xxx','xxx...xxx','xxx...xxx','xxx...xxx'],1);
SH('tshape','En T',550,['xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','...xxx...','...xxx...','...xxx...','...xxx...'],1);
SH('zigzag','En Z',500,['xxxx....','xxxx....','xxxxxxxx','xxxxxxxx','....xxxx','....xxxx'],1);
SH('couloirl','Couloir en L',400,['xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','xxx......','xxx......','xxx......','xxx......','xxx......','xxx......'],1);
SH('octo','Octogone',650,['..xxxx..','.xxxxxx.','xxxxxxxx','xxxxxxxx','xxxxxxxx','xxxxxxxx','.xxxxxx.','..xxxx..'],3);
SH('alcoves','Alcôves',650,['xxx.xxx.xxx','xxx.xxx.xxx','xxxxxxxxxxx','xxxxxxxxxxx','xxxxxxxxxxx','xxxxxxxxxxx','xxxxxxxxxxx'],4);
SH('grand','Grand carré',700,['xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','xxxxxxxxx'],4);
SH('croix','Croix',800,['...xxx...','...xxx...','...xxx...','xxxxxxxxx','xxxxxxxxx','xxxxxxxxx','...xxx...','...xxx...','...xxx...'],4);
SH('lbig','Grand L',900,['.....xxxxx','.....xxxxx','.....xxxxx','.....xxxxx','.....xxxxx','xxxxxxxxxx','xxxxxxxxxx','xxxxxxxxxx','xxxxxxxxxx','xxxxxxxxxx'],7);
SH('vaste','Vaste salle',1100,Array(12).fill('xxxxxxxxxxxx'),6);
const STYLES={
 violet:{id:'violet',name:'Kannibal',tag:'Violet du launcher',price:0,fl:['#4a3a72','#43346a'],wa:'#6d4fc4',wb:'#553aa3',trim:'#2d2058',pat:'plain'},
 classique:{id:'classique',name:'Classique',tag:'Parquet et boiseries',price:150,fl:['#a0714f','#966846'],wa:'#dccdb4',wb:'#bfae93',trim:'#6b4a30',pat:'wain'},
 conteneur:{id:'conteneur',name:'Conteneur',tag:'Tôle ondulée, esprit chantier',price:300,fl:['#59606c','#525966'],wa:'#c2542a',wb:'#9a3f1c',trim:'#3b2a20',grid:'rgba(251,146,60,.28)',pat:'ribs',win:false},
 beton:{id:'beton',name:'Béton brut',tag:'Gris, nu, industriel',price:350,fl:['#4b5563','#434c5a'],wa:'#707886',wb:'#596070',trim:'#374151',pat:'seams'},
 neon:{id:'neon',name:'Néon',tag:'Rose et cyan sur fond sombre',price:800,fl:['#1b1033','#150c2a'],wa:'#3a1466',wb:'#290e4a',trim:'#ec4899',grid:'rgba(236,72,153,.28)',pat:'glow'},
 luxe:{id:'luxe',name:'Marbre et or',tag:'Noir, filets dorés',price:1200,fl:['#222838','#1a1f2c'],wa:'#31364a',wb:'#252a3b',trim:'#c9a227',pat:'wain',lock:'rich'},
 quarantaine:{id:'quarantaine',name:'Quarantaine',tag:'Zone sécurisée de ZOMBIK',price:500,fl:['#2b3a32','#25322b'],wa:'#3f5144',wb:'#2f3d34',trim:'#1a1f1a',grid:'rgba(250,204,21,.2)',pat:'hazard',lock:'veteran'},
 retro:{id:'retro',name:'Rétro 80',tag:'Damier et bandes pastel',price:500,fl:['#e5e7eb','#1f2937'],wa:'#ec6fb0',wb:'#b8478a',trim:'#22d3ee',pat:'stripe',lock:'vice'},
 noel:{id:'noel',name:'Chalet de Noël',tag:'Bois, sapin et guirlandes',price:500,fl:['#8b5a3c','#7e5036'],wa:'#1f5d3a',wb:'#17492d',trim:'#b91c1c',pat:'garland',lock:'noel'},
 studio:{id:'studio',name:'Studio',tag:'Murs gris clair, sol vert olive',price:200,fl:['#a3a15a','#9a9852'],wa:'#bcbdd2',wb:'#a2a3bb',trim:'#6b6c85',pat:'plain'}
};
const mkInt=(sh,st)=>Object.assign({},SHAPES[sh],STYLES[st],{id:sh+'|'+st,shape:sh,style:st,name:STYLES[st].name+' · '+SHAPES[sh].name});
const has=(I,x,y)=>x>=0&&y>=0&&x<I.W&&y<I.H&&I.rows[y][x]==='x';
const cells=I=>{let n=0;for(let x=0;x<I.W;x++)for(let y=0;y<I.H;y++)if(has(I,x,y))n++;return n};

const books=[];
[10,40,70].forEach((z,r)=>['#f43f5e','#38bdf8','#fbbf24','#a78bfa','#34d399'].forEach((c,i)=>books.push([.1+i*.16,.54,.13,.06,z,z+20-((i+r)%3)*3,c])));
const leg=(x,y,z1,c)=>[x,y,.1,.1,0,z1,c];
const DEFS=[
 {id:'sofa',name:'Canapé',w:2,h:1,price:120,parts:[[0,0,1,1,0,12,'#4c1d95'],[0,0,1,.3,12,40,'#6d28d9'],[0,0,.1,1,12,28,'#6d28d9'],[.9,0,.1,1,12,28,'#6d28d9'],[.1,.3,.4,.7,12,19,'#8b5cf6'],[.5,.3,.4,.7,12,19,'#8b5cf6']]},
 {id:'armchair',name:'Fauteuil',w:1,h:1,price:70,parts:[[0,0,1,1,0,10,'#134e4a'],[0,0,1,.3,10,38,'#0f766e'],[0,0,.15,1,10,26,'#0f766e'],[.85,0,.15,1,10,26,'#0f766e'],[.15,.3,.7,.7,10,18,'#2dd4bf']]},
 {id:'table',name:'Table basse',w:1,h:1,price:40,parts:[leg(.14,.14,18,'#713f12'),leg(.76,.14,18,'#713f12'),leg(.14,.76,18,'#713f12'),leg(.76,.76,18,'#713f12'),[.1,.1,.8,.8,18,24,'#a16207']]},
 {id:'chair',name:'Chaise',w:1,h:1,price:30,parts:[[.14,.14,.12,.12,0,14,'#374151'],[.74,.14,.12,.12,0,14,'#374151'],[.14,.74,.12,.12,0,14,'#374151'],[.74,.74,.12,.12,0,14,'#374151'],[.12,.12,.76,.76,14,20,'#f59e0b'],[.12,.12,.76,.12,20,44,'#d97706']]},
 {id:'plant',name:'Plante',w:1,h:1,price:25,parts:[[.28,.28,.44,.44,0,14,'#b45309'],[.2,.2,.6,.6,14,34,'#15803d'],[.3,.3,.4,.4,34,52,'#22c55e'],[.4,.4,.2,.2,52,62,'#4ade80']]},
 {id:'lamp',name:'Lampadaire',w:1,h:1,price:35,glow:'#fde68a',parts:[[.3,.3,.4,.4,0,4,'#334155'],[.45,.45,.1,.1,4,58,'#475569'],[.28,.28,.44,.44,58,76,'#fde68a']]},
 {id:'shelf',name:'Bibliothèque',w:1,h:1,price:90,parts:[[.04,.04,.92,.5,0,100,'#78350f'],...books]},
 {id:'arcade',name:'Borne d’arcade',w:1,h:1,price:150,glow:'#22d3ee',parts:[[.1,.1,.8,.8,0,66,'#1e1b4b'],[.1,.1,.8,.8,66,76,'#8b5cf6'],[.2,.9,.6,.05,36,62,'#22d3ee'],[.2,.9,.6,.1,24,30,'#312e81'],[.3,.92,.1,.06,30,33,'#f43f5e'],[.55,.92,.1,.06,30,33,'#fbbf24']]},
 {id:'bed',name:'Lit',w:1,h:2,price:110,parts:[[0,0,1,1,0,10,'#1f2937'],[0,0,1,.05,10,36,'#374151'],[.06,.05,.88,.93,10,18,'#e5e7eb'],[.12,.08,.76,.18,18,24,'#ffffff'],[.06,.38,.88,.6,18,23,'#8b5cf6']]},
 {id:'tv',name:'Télé',w:1,h:1,price:95,glow:'#38bdf8',parts:[[.1,.1,.8,.8,0,18,'#1f2937'],[0,.3,1,.15,18,52,'#0f172a'],[.06,.45,.88,.03,22,48,'#38bdf8']]},
 {id:'cube',name:'Cube néon',w:1,h:1,price:80,glow:'#ec4899',parts:[[.18,.18,.64,.64,0,44,'#ec4899'],[.18,.18,.64,.64,44,46,'#f9a8d4']]},
 {id:'crate',name:'Caisse',w:1,h:1,price:45,parts:[[.1,.1,.8,.8,0,30,'#a16207'],[.08,.08,.84,.84,30,33,'#78350f'],[.1,.9,.8,.04,12,16,'#713f12']]},
 {id:'trophy',name:'Trophée doré',w:1,h:1,price:140,glow:'#fbbf24',lock:'hunter',parts:[[.25,.25,.5,.5,0,10,'#1f2937'],[.42,.42,.16,.16,10,26,'#fbbf24'],[.3,.3,.4,.4,26,46,'#fbbf24']]},
 {id:'goldarcade',name:'Borne dorée',w:1,h:1,price:300,glow:'#fbbf24',lock:'streak',parts:[[.1,.1,.8,.8,0,66,'#78350f'],[.1,.1,.8,.8,66,76,'#fbbf24'],[.2,.9,.6,.05,36,62,'#fde68a'],[.2,.9,.6,.1,24,30,'#92400e'],[.3,.92,.1,.06,30,33,'#f43f5e'],[.55,.92,.1,.06,30,33,'#22d3ee']]},
 {id:'tree',name:'Sapin',w:1,h:1,price:90,glow:'#fca5a5',lock:'noel',parts:[[.42,.42,.16,.16,0,10,'#78350f'],[.15,.15,.7,.7,10,28,'#15803d'],[.25,.25,.5,.5,28,46,'#16a34a'],[.35,.35,.3,.3,46,62,'#22c55e'],[.43,.43,.14,.14,62,70,'#fde047'],[.2,.84,.08,.08,16,20,'#ef4444'],[.62,.78,.08,.08,22,26,'#38bdf8'],[.4,.7,.08,.08,36,40,'#fde047']]},
 {id:'rug',name:'Tapis',w:2,h:2,price:60,flat:true,parts:[[0,0,1,1,0,2,'#5b21b6'],[.08,.08,.84,.84,2,3,'#7c3aed'],[.3,.3,.4,.4,3,4,'#c4b5fd']]},
 {id:'bamboo',name:'Bambou',w:1,h:1,price:35,parts:[[.25,.25,.5,.5,0,14,'#c2571a'],[.22,.22,.56,.56,14,18,'#e2711d'],[.3,.3,.4,.4,18,19,'#3b2a1a'],[.32,.32,.07,.07,19,78,'#4ade80'],[.55,.3,.07,.07,19,94,'#22c55e'],[.42,.55,.07,.07,19,70,'#86efac'],[.6,.58,.07,.07,19,58,'#4ade80'],[.31,.31,.09,.09,40,42,'#15803d'],[.54,.29,.09,.09,52,54,'#15803d'],[.41,.54,.09,.09,36,38,'#15803d'],[.2,.3,.14,.06,70,74,'#16a34a'],[.5,.2,.14,.06,88,92,'#16a34a']]},
 {id:'papierlamp',name:'Lampe papier',w:1,h:1,price:55,glow:'#fef3c7',parts:[[.3,.3,.4,.4,0,5,'#2b8aa3'],[.44,.44,.12,.12,5,20,'#94a3b8'],[.28,.28,.44,.44,20,92,'#fafaf9'],[.26,.26,.48,.48,38,40,'#d6d3d1'],[.26,.26,.48,.48,58,60,'#d6d3d1'],[.26,.26,.48,.48,76,78,'#d6d3d1'],[.28,.28,.44,.44,92,94,'#e7e5e4']]},
 {id:'sofawhite',name:'Canapé blanc',w:2,h:1,price:130,parts:[[0,0,1,1,0,12,'#d6d3d1'],[0,0,1,.3,12,40,'#f5f5f4'],[0,0,.1,1,12,28,'#e7e5e4'],[.9,0,.1,1,12,28,'#e7e5e4'],[.1,.3,.8,.7,12,19,'#fafafa'],[.1,.3,.14,.7,19,32,'#7dd3fc'],[.76,.3,.14,.7,19,32,'#7dd3fc']]},
 {id:'desk',name:'Bureau',w:2,h:1,price:85,parts:[[0,0,1,1,28,33,'#e0b377'],[.02,.04,.28,.92,0,28,'#cf9b5e'],[.04,.94,.24,.03,8,10,'#8a5a2b'],[.04,.94,.24,.03,18,20,'#8a5a2b'],[.88,.04,.08,.08,0,28,'#8a5a2b'],[.88,.88,.08,.08,0,28,'#8a5a2b'],[.52,.3,.3,.4,33,35,'#475569'],[.52,.3,.3,.04,35,52,'#38bdf8']]},
 {id:'dj',name:'Platines DJ',w:2,h:1,price:180,glow:'#a78bfa',parts:[[0,.05,1,.9,0,26,'#1f2937'],[0,.05,1,.9,26,30,'#111827'],[.06,.15,.4,.7,30,32,'#374151'],[.1,.2,.32,.6,32,33,'#0b0b10'],[.2,.4,.12,.2,33,34,'#f43f5e'],[.54,.15,.4,.7,30,32,'#374151'],[.58,.2,.32,.6,32,33,'#0b0b10'],[.68,.4,.12,.2,33,34,'#22d3ee'],[.46,.2,.08,.6,30,34,'#6b7280']]},
 {id:'rugg',name:'Tapis gris',w:2,h:2,price:50,flat:true,parts:[[0,0,1,1,0,2,'#3b4258'],[.07,.07,.86,.86,2,3,'#9aa3b8'],[.14,.14,.72,.72,3,4,'#59627c'],[.2,.2,.6,.6,4,5,'#8b94ab']]},
 {id:'cat',name:'Chat orange',w:1,h:1,price:55,parts:[[.3,.3,.42,.42,0,10,'#f59e0b'],[.34,.34,.34,.34,10,19,'#fbbf24'],[.34,.34,.08,.08,19,23,'#f59e0b'],[.6,.34,.08,.08,19,23,'#f59e0b'],[.1,.55,.08,.3,0,16,'#f59e0b']]},
 {id:'panda',name:'Peluche panda',w:1,h:1,price:45,parts:[[.25,.25,.5,.5,0,16,'#f8fafc'],[.2,.3,.08,.4,2,12,'#111827'],[.72,.3,.08,.4,2,12,'#111827'],[.28,.28,.44,.44,16,30,'#ffffff'],[.28,.28,.1,.1,30,34,'#111827'],[.62,.28,.1,.1,30,34,'#111827'],[.3,.7,.12,.04,22,25,'#111827'],[.58,.7,.12,.04,22,25,'#111827']]},
 {id:'goldpile',name:'Lingots d’or',w:1,h:1,price:400,glow:'#fbbf24',lock:'rich',parts:[[.1,.1,.8,.8,0,10,'#fbbf24'],[.1,.1,.8,.8,10,12,'#fde68a'],[.2,.2,.6,.6,12,22,'#f59e0b'],[.2,.2,.6,.6,22,24,'#fde68a'],[.3,.3,.4,.4,24,32,'#fbbf24'],[.15,.8,.15,.15,10,13,'#fde047']]}
];

/* ===== 2.1.0 : sièges, surfaces, objets à poser, catégories ===== */
const META={
 sofa:{seat:19,cat:'siege'},armchair:{seat:18,cat:'siege'},chair:{seat:20,cat:'siege'},
 table:{surf:24,cat:'table'},plant:{cat:'deco'},lamp:{cat:'lumiere'},shelf:{cat:'rangement'},arcade:{cat:'tech'},bed:{cat:'lit'},tv:{cat:'tech'},
 cube:{cat:'lumiere'},crate:{cat:'rangement'},trophy:{cat:'deco'},goldarcade:{cat:'tech'},tree:{cat:'deco'},rug:{cat:'deco'}
};
DEFS.forEach(d=>Object.assign(d,META[d.id]||{}));
const L4=(c,z,x0=.1,x1=.8,y0=.1,y1=.8,s=.1)=>[[x0,y0,s,s,0,z,c],[x1,y0,s,s,0,z,c],[x0,y1,s,s,0,z,c],[x1,y1,s,s,0,z,c]];
const sofaN=(n,base,back,cush)=>{const p=[[0,0,1,1,0,12,base],[0,0,1,.3,12,40,back],[0,0,.5/n,1,12,28,back],[1-.5/n,0,.5/n,1,12,28,back]];for(let i=0;i<n;i++)p.push([.06+i*(.88/n),.3,.88/n-.02,.7,12,19,cush]);return p};
const ADD=[
 /* Sièges */
 {id:'stool',name:'Tabouret',cat:'siege',seat:16,w:1,h:1,price:20,parts:[[.3,.3,.4,.4,0,12,'#78350f'],[.2,.2,.6,.6,12,16,'#d97706']]},
 {id:'bench',name:'Banc en bois',cat:'siege',seat:15,w:2,h:1,price:55,parts:[...L4('#78350f',10,.05,.85,.15,.65),[0,.1,1,.8,10,15,'#b45309']]},
 {id:'pouf',name:'Pouf',cat:'siege',seat:14,w:1,h:1,price:40,parts:[[.12,.12,.76,.76,0,14,'#be185d'],[.2,.2,.6,.6,14,16,'#ec4899']]},
 {id:'gaming',name:'Fauteuil gamer',cat:'siege',seat:18,w:1,h:1,price:160,parts:[[.3,.3,.4,.4,0,8,'#111827'],[.15,.15,.7,.7,8,18,'#1f2937'],[.15,.12,.7,.2,18,58,'#dc2626'],[.22,.14,.56,.08,24,50,'#111827']]},
 {id:'sofa3',name:'Grand canapé',cat:'siege',seat:19,w:3,h:1,price:200,parts:sofaN(3,'#1e3a8a','#2563eb','#60a5fa')},
 {id:'sofaled',name:'Canapé cuir',cat:'siege',seat:19,w:2,h:1,price:170,parts:sofaN(2,'#292524','#44403c','#78716c')},
 /* Tables et surfaces */
 {id:'dtable',name:'Table à manger',cat:'table',surf:28,w:2,h:1,price:90,parts:[...L4('#713f12',24,.04,.84,.12,.78),[0,.05,1,.9,24,28,'#a16207']]},
 {id:'desk',name:'Bureau',cat:'table',surf:30,w:2,h:1,price:110,parts:[[.03,.12,.12,.78,0,26,'#374151'],[.85,.12,.12,.78,0,26,'#374151'],[0,.05,1,.9,26,30,'#92400e']]},
 {id:'counter',name:'Comptoir',cat:'table',surf:40,w:2,h:1,price:140,parts:[[0,.1,1,.8,0,36,'#374151'],[0,.05,1,.9,36,40,'#9ca3af'],[.1,.9,.8,.05,10,14,'#fbbf24']]},
 {id:'night',name:'Table de chevet',cat:'table',surf:23,w:1,h:1,price:35,parts:[[.12,.12,.76,.76,0,20,'#78350f'],[.08,.08,.84,.84,20,23,'#a16207'],[.4,.88,.2,.06,10,13,'#fde68a']]},
 {id:'dresser',name:'Commode',cat:'rangement',surf:27,w:2,h:1,price:100,parts:[[0,.1,1,.8,0,24,'#a16207'],[0,.05,1,.9,24,27,'#78350f'],[.2,.9,.14,.05,12,15,'#fde68a'],[.66,.9,.14,.05,12,15,'#fde68a']]},
 /* Rangement / grosses pièces */
 {id:'wardrobe',name:'Armoire',cat:'rangement',w:1,h:1,price:130,parts:[[.06,.06,.88,.88,0,104,'#78350f'],[.06,.06,.88,.88,104,108,'#a16207'],[.46,.94,.04,.04,40,70,'#fde68a'],[.54,.94,.04,.04,40,70,'#fde68a']]},
 {id:'fridge',name:'Frigo',cat:'rangement',w:1,h:1,price:120,parts:[[.1,.1,.8,.8,0,88,'#e5e7eb'],[.1,.9,.8,.04,52,54,'#9ca3af'],[.78,.92,.05,.05,58,80,'#6b7280']]},
 {id:'piano',name:'Piano',cat:'deco',w:2,h:1,price:260,parts:[[0,.1,1,.8,0,38,'#111827'],[0,.05,1,.9,38,42,'#1f2937'],[0,.55,1,.4,38,40,'#f9fafb'],[.05,.1,.9,.1,42,64,'#0b0f19']]},
 {id:'jukebox',name:'Jukebox',cat:'tech',w:1,h:1,price:180,glow:'#f472b6',parts:[[.1,.1,.8,.8,0,64,'#7f1d1d'],[.1,.1,.8,.8,64,72,'#f59e0b'],[.2,.9,.6,.06,26,56,'#f472b6'],[.3,.92,.4,.05,14,20,'#fde68a']]},
 {id:'speaker',name:'Enceinte',cat:'tech',w:1,h:1,price:75,parts:[[.2,.2,.6,.6,0,52,'#111827'],[.3,.8,.4,.04,32,44,'#9ca3af'],[.35,.8,.3,.04,10,22,'#9ca3af']]},
 {id:'fireplace',name:'Cheminée',cat:'lumiere',w:1,h:1,price:150,glow:'#fb923c',parts:[[.05,.05,.9,.9,0,70,'#57534e'],[.2,.92,.6,.05,6,34,'#f97316'],[.3,.94,.4,.04,8,22,'#fde047']]},
 {id:'ficus',name:'Grande plante',cat:'deco',w:1,h:1,price:55,parts:[[.28,.28,.44,.44,0,16,'#b45309'],[.4,.4,.2,.2,16,60,'#78350f'],[.1,.1,.8,.8,60,92,'#16a34a'],[.25,.25,.5,.5,92,110,'#22c55e']]},
 /* Petits objets : se posent sur une table */
 {id:'laptop',name:'Ordinateur portable',cat:'petit',small:true,w:1,h:1,price:30,glow:'#38bdf8',parts:[[.2,.25,.6,.5,0,3,'#9ca3af'],[.2,.25,.6,.06,3,22,'#111827'],[.24,.27,.52,.02,6,19,'#38bdf8']]},
 {id:'mug',name:'Tasse',cat:'petit',small:true,w:1,h:1,price:8,parts:[[.38,.38,.24,.24,0,9,'#f9fafb'],[.42,.42,.16,.16,9,10,'#78350f']]},
 {id:'vase',name:'Vase fleuri',cat:'petit',small:true,w:1,h:1,price:15,parts:[[.35,.35,.3,.3,0,14,'#0e7490'],[.3,.3,.4,.4,14,24,'#f472b6'],[.42,.42,.16,.16,24,30,'#fde047']]},
 {id:'pizza',name:'Pizza',cat:'petit',small:true,w:1,h:1,price:12,parts:[[.15,.15,.7,.7,0,2,'#f9fafb'],[.2,.2,.6,.6,2,5,'#f59e0b'],[.3,.3,.15,.15,5,6,'#dc2626'],[.55,.5,.15,.15,5,6,'#dc2626'],[.4,.6,.12,.12,5,6,'#16a34a']]},
 {id:'console',name:'Console de jeu',cat:'petit',small:true,w:1,h:1,price:35,parts:[[.2,.3,.6,.4,0,6,'#e5e7eb'],[.26,.34,.2,.3,6,7,'#1f2937'],[.6,.36,.1,.1,6,8,'#ef4444'],[.6,.54,.1,.1,6,8,'#22c55e']]},
 {id:'books',name:'Pile de livres',cat:'petit',small:true,w:1,h:1,price:10,parts:[[.2,.2,.6,.6,0,5,'#2563eb'],[.25,.22,.55,.55,5,9,'#dc2626'],[.2,.25,.6,.55,9,13,'#16a34a']]},
 {id:'candle',name:'Bougie',cat:'petit',small:true,w:1,h:1,price:6,glow:'#fde68a',parts:[[.42,.42,.16,.16,0,12,'#fef3c7'],[.47,.47,.06,.06,12,17,'#f59e0b']]},
 {id:'dlamp',name:'Lampe de bureau',cat:'petit',small:true,w:1,h:1,price:18,glow:'#fde68a',parts:[[.3,.3,.4,.4,0,3,'#374151'],[.46,.46,.08,.08,3,22,'#6b7280'],[.28,.28,.44,.3,22,30,'#fde68a']]},
 {id:'cactus',name:'Cactus',cat:'petit',small:true,w:1,h:1,price:9,parts:[[.3,.3,.4,.4,0,8,'#b45309'],[.36,.36,.28,.28,8,26,'#22c55e'],[.2,.4,.16,.1,14,18,'#16a34a']]},
 /* Débloquables : chaque objet est lié à un succès du launcher (voir UNLOCKS) */
 {id:'cone',name:'Cône de chantier',cat:'succes',lock:'u_km100',w:1,h:1,price:25,parts:[[.15,.15,.7,.7,0,4,'#374151'],[.25,.25,.5,.5,4,22,'#f97316'],[.28,.28,.44,.44,22,26,'#f97316'],[.3,.3,.4,.4,12,16,'#f9fafb']]},
 {id:'tires',name:'Pile de pneus',cat:'siege',seat:24,lock:'u_cars3',w:1,h:1,price:50,parts:[[.1,.1,.8,.8,0,8,'#111827'],[.1,.1,.8,.8,8,16,'#1f2937'],[.1,.1,.8,.8,16,24,'#111827'],[.3,.3,.4,.4,24,25,'#6b7280']]},
 {id:'helmet',name:'Casque de moto',cat:'petit',small:true,lock:'u_moto',w:1,h:1,price:20,parts:[[.28,.28,.44,.44,0,14,'#dc2626'],[.3,.7,.4,.1,5,11,'#0f172a']]},
 {id:'buoy',name:'Bouée',cat:'succes',lock:'u_boat',w:1,h:1,price:40,parts:[[.15,.15,.7,.7,0,10,'#f9fafb'],[.15,.15,.7,.2,0,10,'#ef4444'],[.15,.65,.7,.2,0,10,'#ef4444'],[.38,.38,.24,.24,0,10,'#0a0f1a']]},
 {id:'plane',name:'Maquette d’avion',cat:'petit',small:true,lock:'u_plane',w:1,h:1,price:30,parts:[[.45,.2,.1,.6,4,9,'#e5e7eb'],[.15,.4,.7,.14,5,8,'#9ca3af'],[.4,.15,.2,.1,6,12,'#38bdf8'],[.46,.2,.08,.1,0,5,'#6b7280']]},
 {id:'hospbed',name:'Lit d’hôpital',cat:'lit',lock:'u_ko',w:1,h:2,price:90,parts:[[.1,.05,.8,.1,0,12,'#9ca3af'],[.1,.85,.8,.1,0,12,'#9ca3af'],[.05,.05,.9,.9,12,20,'#e5e7eb'],[.1,.12,.8,.3,20,26,'#f9fafb'],[.05,.9,.9,.05,20,36,'#9ca3af']]},
 {id:'monitor',name:'Moniteur cardiaque',cat:'tech',lock:'u_coma',w:1,h:1,price:80,glow:'#22c55e',parts:[[.3,.3,.4,.4,0,40,'#1f2937'],[.15,.3,.7,.4,40,72,'#111827'],[.2,.68,.6,.03,48,66,'#22c55e'],[.3,.68,.1,.03,54,60,'#bbf7d0']]},
 {id:'cashreg',name:'Caisse enregistreuse',cat:'petit',small:true,lock:'u_invoice',w:1,h:1,price:45,parts:[[.15,.2,.7,.6,0,12,'#78350f'],[.2,.25,.6,.3,12,24,'#d97706'],[.25,.2,.5,.1,24,30,'#fde68a']]},
 {id:'cake',name:'Gâteau d’anniversaire',cat:'petit',small:true,lock:'u_birthday',w:1,h:1,price:40,glow:'#fde68a',parts:[[.15,.15,.7,.7,0,8,'#f9a8d4'],[.25,.25,.5,.5,8,15,'#fef3c7'],[.46,.46,.08,.08,15,22,'#38bdf8'],[.47,.47,.06,.06,22,26,'#f59e0b']]},
 {id:'bonsai',name:'Bonsaï',cat:'petit',small:true,lock:'u_newlife',w:1,h:1,price:35,parts:[[.25,.3,.5,.4,0,6,'#7c2d12'],[.46,.46,.08,.08,6,18,'#78350f'],[.2,.2,.6,.6,18,32,'#15803d'],[.3,.3,.4,.4,32,40,'#22c55e']]},
 {id:'workbench',name:'Établi de mécano',cat:'table',surf:34,lock:'u_custom',w:2,h:1,price:130,parts:[[.03,.15,.1,.7,0,30,'#ef4444'],[.87,.15,.1,.7,0,30,'#ef4444'],[0,.08,1,.84,30,34,'#6b7280'],[.1,.9,.8,.04,12,22,'#374151'],[.45,.1,.1,.1,34,44,'#fbbf24']]},
 {id:'bossdesk',name:'Bureau de direction',cat:'table',surf:32,lock:'u_job',w:2,h:1,price:200,parts:[[0,.05,1,.9,0,28,'#3f2a14'],[0,.03,1,.94,28,32,'#1f2937'],[.1,.9,.3,.06,10,22,'#fbbf24'],[.6,.9,.3,.06,10,22,'#fbbf24']]},
 {id:'safe',name:'Coffre-fort',cat:'rangement',lock:'u_100k',w:1,h:1,price:150,parts:[[.1,.1,.8,.8,0,48,'#374151'],[.14,.88,.72,.06,6,42,'#4b5563'],[.4,.92,.2,.06,22,32,'#fbbf24']]},
 {id:'cash',name:'Liasse de billets',cat:'petit',small:true,lock:'u_30k',w:1,h:1,price:25,parts:[[.25,.25,.5,.5,0,3,'#16a34a'],[.28,.28,.44,.44,3,5,'#22c55e'],[.4,.4,.2,.2,5,6,'#fde047']]},
 {id:'throne',name:'Trône',cat:'siege',seat:24,lock:'u_500h',w:1,h:1,price:300,glow:'#fbbf24',parts:[[.1,.1,.8,.8,0,24,'#7f1d1d'],[.15,.1,.7,.2,24,90,'#991b1b'],[.1,.1,.1,.8,24,40,'#fbbf24'],[.8,.1,.1,.8,24,40,'#fbbf24'],[.12,.1,.76,.1,90,98,'#fbbf24']]},
 {id:'diamondtrophy',name:'Trophée de diamant',cat:'deco',lock:'u_hunter25',w:1,h:1,price:250,glow:'#67e8f9',parts:[[.25,.25,.5,.5,0,10,'#1f2937'],[.4,.4,.2,.2,10,24,'#67e8f9'],[.28,.28,.44,.44,24,50,'#22d3ee'],[.38,.38,.24,.24,50,60,'#a5f3fc']]},
 {id:'mic',name:'Micro de streamer',cat:'petit',small:true,lock:'u_viewer',w:1,h:1,price:30,parts:[[.3,.3,.4,.4,0,3,'#111827'],[.46,.46,.08,.08,3,22,'#6b7280'],[.38,.38,.24,.24,22,32,'#a855f7']]},
 {id:'aquarium',name:'Aquarium',cat:'lumiere',lock:'u_fish',w:1,h:1,price:140,glow:'#22d3ee',parts:[[.05,.05,.9,.9,0,22,'#1f2937'],[.1,.1,.8,.8,22,56,'#0ea5e9'],[.25,.3,.2,.12,34,40,'#f97316'],[.55,.5,.18,.1,42,46,'#fde047'],[.1,.1,.8,.8,56,60,'#1f2937']]},
 {id:'vitrine',name:'Vitrine de collection',cat:'rangement',lock:'u_collector',w:1,h:1,price:160,glow:'#a78bfa',parts:[[.1,.1,.8,.8,0,20,'#1f2937'],[.12,.12,.76,.76,20,86,'#312e81'],[.25,.3,.2,.2,28,40,'#facc15'],[.55,.3,.2,.2,28,38,'#f472b6'],[.4,.55,.2,.2,52,66,'#22d3ee'],[.1,.1,.8,.8,86,92,'#1f2937']]},
 {id:'egg',name:'Œuf secret',cat:'petit',small:true,lock:'u_secret',w:1,h:1,price:50,glow:'#a78bfa',parts:[[.32,.32,.36,.36,0,8,'#7c3aed'],[.3,.3,.4,.4,8,18,'#8b5cf6'],[.38,.38,.24,.24,18,24,'#c4b5fd']]},
 {id:'grassblock',name:'Bloc d’herbe',cat:'succes',lock:'u_kb10',w:1,h:1,price:60,parts:[[.15,.15,.7,.7,0,30,'#7c4a21'],[.15,.15,.7,.7,30,40,'#4ade80'],[.15,.85,.7,.01,20,30,'#16a34a']]},
 {id:'craft',name:'Table de craft',cat:'table',surf:36,lock:'u_kb25',w:1,h:1,price:90,parts:[[.1,.1,.8,.8,0,30,'#78350f'],[.08,.08,.84,.84,30,36,'#a16207'],[.2,.2,.6,.6,36,37,'#d4a373']]},
 {id:'diamondblock',name:'Bloc de diamant',cat:'succes',lock:'u_kb50',glow:'#67e8f9',w:1,h:1,price:200,parts:[[.15,.15,.7,.7,0,40,'#22d3ee'],[.15,.15,.7,.7,40,42,'#a5f3fc'],[.3,.85,.4,.05,10,30,'#67e8f9']]},
 {id:'enchbook',name:'Livre enchanté',cat:'petit',small:true,lock:'u_kbadv',glow:'#a78bfa',w:1,h:1,price:55,parts:[[.2,.2,.6,.6,0,5,'#4c1d95'],[.22,.22,.56,.56,5,7,'#f9fafb'],[.3,.3,.4,.4,7,8,'#c4b5fd']]}
];
ADD.forEach(d=>DEFS.push(d));
const cl=(x,y,w,h,z0,z1,c)=>[x/3,y/3,w/3,h/3,z0,z1,c];
/* ===== Objets réservés aux abonnés de la chaîne ===== */
[
 {id:'subsofa',name:'Canapé Abonné',cat:'siege',seat:19,w:2,h:1,price:150,sub:true,glow:'#a855f7',parts:sofaN(2,'#3b0764','#7e22ce','#c084fc')},
 {id:'subtable',name:'Table VIP',cat:'table',surf:28,w:2,h:1,price:120,sub:true,parts:[[.04,.12,.1,.76,0,24,'#4c1d95'],[.86,.12,.1,.76,0,24,'#4c1d95'],[0,.05,1,.9,24,28,'#a855f7'],[.05,.1,.9,.8,28,29,'#e9d5ff']]},
 {id:'subneon',name:'Néon Abonné',cat:'lumiere',w:1,h:1,price:90,sub:true,glow:'#d946ef',parts:[[.3,.3,.4,.4,0,4,'#1f2937'],[.44,.44,.12,.12,4,70,'#a855f7'],[.3,.4,.4,.2,70,84,'#e879f9']]},
 {id:'substatue',name:'Statue Kannibal',cat:'deco',w:1,h:1,price:220,sub:true,glow:'#c084fc',parts:[[.15,.15,.7,.7,0,18,'#312e81'],[.3,.3,.4,.4,18,60,'#7c3aed'],[.25,.25,.5,.5,60,84,'#a855f7'],[.3,.3,.4,.4,84,96,'#e9d5ff'],[.28,.28,.44,.44,96,102,'#fde047']]},
 {id:'subrug',name:'Tapis violet',cat:'deco',flat:true,w:2,h:2,price:60,sub:true,parts:[[0,0,1,1,0,2,'#6d28d9'],[.08,.08,.84,.84,2,3,'#a855f7'],[.3,.3,.4,.4,3,4,'#e9d5ff']]},
 {id:'suborchid',name:'Orchidée',cat:'petit',small:true,w:1,h:1,price:25,sub:true,parts:[[.35,.35,.3,.3,0,9,'#6d28d9'],[.46,.46,.08,.08,9,26,'#16a34a'],[.3,.3,.4,.4,26,34,'#e879f9'],[.4,.4,.2,.2,34,38,'#fdf4ff']]},
 {id:'submed3',name:'Médaille 3 mois',cat:'petit',small:true,w:1,h:1,price:0,sub:true,lock:'u_sub3',parts:[[.3,.3,.4,.4,0,3,'#92400e'],[.38,.38,.24,.24,3,6,'#d97706']]},
 {id:'submed6',name:'Médaille 6 mois',cat:'petit',small:true,w:1,h:1,price:0,sub:true,lock:'u_sub6',parts:[[.3,.3,.4,.4,0,3,'#6b7280'],[.38,.38,.24,.24,3,6,'#e5e7eb']]},
 {id:'submed12',name:'Trophée 12 mois',cat:'petit',small:true,w:1,h:1,price:0,sub:true,lock:'u_sub12',glow:'#fde047',parts:[[.3,.3,.4,.4,0,4,'#78350f'],[.42,.42,.16,.16,4,14,'#fbbf24'],[.32,.32,.36,.36,14,26,'#fde047']]}
].forEach(x=>DEFS.push(x));


/* ===== Styles supplémentaires (certains liés aux thèmes du launcher) ===== */
Object.assign(STYLES,{
 or:{id:'or',name:'Or',tag:'Thème Or du launcher',price:0,fl:['#3a2f12','#30260e'],wa:'#4a3a14',wb:'#382c0f',trim:'#facc15',pat:'diag',lock:'th_gold'},
 matrix:{id:'matrix',name:'Matrix',tag:'Thème Matrix du launcher',price:0,fl:['#04120a','#030d07'],wa:'#052e16',wb:'#03200f',trim:'#00ff41',grid:'rgba(0,255,65,.25)',pat:'digits',lock:'th_matrix'},
 anomia:{id:'anomia',name:'Anomia',tag:'Thème Anomia du launcher',price:0,fl:['#0f2a2e','#0b2226'],wa:'#134e4a',wb:'#0d3b38',trim:'#2dd4bf',pat:'city',lock:'th_anomia'},
 cubique:{id:'cubique',name:'Cubique',tag:'Thème Cubique du launcher',price:0,fl:['#7c3f12','#6e360f'],wa:'#c2570c',wb:'#9a4309',trim:'#f97316',pat:'cubes',lock:'th_cubic'},
 ggpadur:{id:'ggpadur',name:'GG Padur',tag:'Thème GG Padur du launcher',price:0,fl:['#2a0f3a','#220c2e'],wa:'#5b1b7a',wb:'#45145e',trim:'#c04df0',pat:'stars',lock:'th_ggpadur'},
 abonne:{id:'abonne',name:'Abonné',tag:'Thème réservé aux abonnés',price:0,fl:['#2a1a4a','#22153e'],wa:'#4c2a8a',wb:'#391f6c',trim:'#a855f7',pat:'dots',lock:'th_subman'},
 brique:{id:'brique',name:'Loft en briques',tag:'Briques rouges, esprit atelier',price:300,fl:['#6b4f3a','#5f4533'],wa:'#9a3412',wb:'#7c2d12',trim:'#292524',pat:'brick',lock:'u_house2'},
 cyber:{id:'cyber',name:'Cyberpunk',tag:'Noir, jaune acide, circuits',price:700,fl:['#0f0f1a','#0a0a14'],wa:'#1a1033',wb:'#120a26',trim:'#facc15',grid:'rgba(250,204,21,.25)',pat:'tech',lock:'u_1000h'},
 biblio:{id:'biblio',name:'Bibliothèque',tag:'Boiseries sombres et vert profond',price:350,fl:['#78350f','#6b2f0c'],wa:'#14532d',wb:'#0f3f22',trim:'#78350f',pat:'wain',lock:'u_kbenc'},
 pastel:{id:'pastel',name:'Pastel',tag:'Rose et bleu tendre',price:200,fl:['#fde8f0','#f9d9e6'],wa:'#dbeafe',wb:'#c7dbfa',trim:'#f9a8d4',pat:'dots'},
 scandi:{id:'scandi',name:'Scandinave',tag:'Bois clair, murs blancs',price:250,fl:['#e7d3b5','#dcc5a2'],wa:'#f5f5f4',wb:'#e7e5e4',trim:'#a8a29e',pat:'plain'},
 foret:{id:'foret',name:'Forêt',tag:'Mousse, feuillage et bois',price:350,fl:['#365314','#2f4a11'],wa:'#166534',wb:'#14532d',trim:'#854d0e',pat:'leaves'},
 ocean:{id:'ocean',name:'Océan',tag:'Bleu profond et vagues',price:400,fl:['#0c4a6e','#0a4062'],wa:'#0369a1',wb:'#075985',trim:'#e0f2fe',pat:'waves'},
 sakura:{id:'sakura',name:'Sakura',tag:'Cerisiers et tatami',price:450,fl:['#d4a373','#c8996a'],wa:'#fbcfe8',wb:'#f0b6d4',trim:'#7c2d12',pat:'petals'},
 espace:{id:'espace',name:'Espace',tag:'Nuit étoilée',price:600,fl:['#0b1026','#080c1d'],wa:'#111a3d',wb:'#0c1330',trim:'#818cf8',pat:'stars',win:false},
 vapor:{id:'vapor',name:'Vaporwave',tag:'Soleil rose et grilles',price:550,fl:['#3b0764','#2e0553'],wa:'#f0abfc',wb:'#c084fc',trim:'#22d3ee',grid:'rgba(34,211,238,.3)',pat:'sun'},
 desert:{id:'desert',name:'Désert',tag:'Sable et dunes',price:300,fl:['#d6a96a','#c99b5c'],wa:'#f2d6a2',wb:'#e0c088',trim:'#92400e',pat:'dunes'},
 igloo:{id:'igloo',name:'Igloo',tag:'Blocs de glace',price:400,fl:['#bae6fd','#a5d8f5'],wa:'#e0f2fe',wb:'#bae6fd',trim:'#38bdf8',pat:'brick',patc:'rgba(255,255,255,.75)'},
 pixel:{id:'pixel',name:'Pixel',tag:'Pierre et herbe, façon Minecraft',price:250,fl:['#6b7280','#4b5563'],wa:'#78716c',wb:'#57534e',trim:'#4ade80',pat:'pixel'}
});
STYLES.noel.theme='noel';STYLES.retro.theme='vice';

/* Anciens meubles en sprites (canapés, fauteuils, chaises, tables, meubles, lits…) retirés : on ne garde que les meubles Kannibal et la sélection de packs. */
(window.HotelSpriteDefs||[]).filter(()=>false).forEach(s=>{const o=Object.assign({parts:[]},s);if(s.id==='subcounter')Object.assign(o,{name:'Canapé d’angle Abonné',sub:true,lock:'u_sub1',counter:true,cushions:true,glow:'#a855f7',price:0});DEFS.push(o)});
const PROPDEFS=(window.HotelProps||[]).filter(p=>!(window.HotelRetired&&window.HotelRetired.has(p.i))).map(p=>({id:p.i,name:p.n,theme:p.t,cat:p.c,w:p.w,h:p.h,price:p.p,sp:true,pk:true,pw:p.pw,ph:p.ph,parts:[],file:'props/'+p.i+'.png',seat:p.seat,surf:p.surf,small:/s/.test(p.f||'')||undefined,flat:/f/.test(p.f||'')||undefined,maxZ:p.ph}));
const DEF={};DEFS.forEach(d=>{DEF[d.id]=d;d.maxZ=d.sp?Math.round(d.ph*(d.w+d.h)*32*(d.fit||1)/d.pw):Math.max(...d.parts.map(p=>p[5]))});
PROPDEFS.forEach(p=>{if(p.seat===undefined)delete p.seat;if(p.surf===undefined)delete p.surf;DEF[p.id]=p});
/* Plus aucun personnage ni chambre fictifs : seuls les vrais joueurs (via le serveur) peuvent apparaître. */
const PL=[],BOTS=[],PHRASES=[];

/* Déblocages : chaque entrée relie un contenu de l'hôtel à un succès du launcher (src:'launcher', key = clé de config.achievements),
   à un easter egg (src:'egg'), à une période de l'année (src:'season') ou à une progression dans l'hôtel (src:'hotel').
   Pour changer une règle, modifie simplement la ligne correspondante. Les clés de succès sont celles de config.js. */
const UNLOCKS=[
 {id:'rich',name:'Millionnaire',desc:'Avoir 1 000 000 $ cumulés sur Anomia.',src:'launcher',key:'millionaire',rw:[['style','luxe'],['item','goldpile'],['hat','tophat']]},
 {id:'veteran',name:'Pilier',desc:'Avoir joué 100 heures sur Anomia.',src:'launcher',key:'playtime100h',rw:[['style','quarantaine'],['hat','phones'],['coins',150]]},
 {id:'home',name:'Chez soi',desc:'Acheter ta première maison sur Anomia.',src:'launcher',key:'hasHouse',rw:[['shape','couloir']]},
 {id:'hunter',name:'Chasseur de succès confirmé',desc:'Débloquer 10 succès.',src:'launcher',key:'hunter10',rw:[['item','trophy']]},
 {id:'streak',name:'Fidèle au poste',desc:'Te connecter 30 jours d’affilée.',src:'launcher',key:'loginStreak30',rw:[['item','goldarcade'],['hat','crown'],['coins',200]]},
 {id:'vice',name:'Thème Vice City',desc:'Trouver l’easter egg Vice City du launcher.',src:'egg',key:'vicecity',rw:[['style','retro']]},
 {id:'noel',name:'Événement de Noël',desc:'Disponible du 1er décembre au 5 janvier.',src:'season',from:[12,1],to:[1,5],rw:[['style','noel'],['item','tree'],['hat','santa']]},
 {id:'explorer',name:'Visiteur curieux',desc:'Visiter 3 chambres différentes à l’hôtel.',src:'hotel',test:S=>S.visited.size>=3,prog:S=>[Math.min(3,S.visited.size),3],rw:[['coins',100]]}
];

/* ===== Déblocages 2.1.0 ===== */
const LK=(id,name,desc,key,rw)=>({id,name,desc,src:'launcher',key,rw});
UNLOCKS.forEach(u=>{if(u.id==='noel')u.theme='noel';if(u.id==='vice')u.theme='vice'});
[
 ['th_gold','Thème Or','Débloquer le thème Or du launcher (code Konami).','gold','or'],
 ['th_matrix','Thème Matrix','Débloquer le thème Matrix du launcher.','matrix','matrix'],
 ['th_anomia','Thème Anomia','Débloquer le thème Anomia du launcher.','anomia','anomia'],
 ['th_cubic','Thème Cubique','Débloquer le thème Cubique du launcher.','cubic','cubique'],
 ['th_ggpadur','Thème GG Padur','Débloquer le thème GG Padur du launcher.','ggpadur','ggpadur'],
 ['th_subman','Thème Abonné','Avoir le thème réservé aux abonnés (abonnement Twitch).','subman','abonne']
].forEach(([id,name,desc,key,st])=>UNLOCKS.push({id,name,desc,src:'theme',key,rw:[['style',st]]}));
UNLOCKS.push(
 LK('u_house2','Magnat de l’immobilier','Posséder 2 logements ou plus sur Anomia.','houseCollector2',[['style','brique'],['coins',100]]),
 LK('u_1000h','Légende vivante','Avoir joué 1 000 heures sur Anomia.','playtime1000h',[['style','cyber'],['coins',300]]),
 LK('u_kbenc','Encyclopédiste','Obtenir 60 progrès sur KannibAventure.','kbAdvCount60',[['style','biblio']]),
 LK('u_km100','Sur la route','Parcourir 100 km en voiture.','drivingDistance100',[['item','cone']]),
 LK('u_cars3','Collectionneur','Posséder 3 véhicules ou plus.','vehicleCollector3',[['item','tires']]),
 LK('u_moto','Deux-roues','Obtenir le permis moto.','licenceMoto',[['item','helmet']]),
 LK('u_boat','Marin d’eau douce','Obtenir le permis bateau.','licenceBateau',[['item','buoy']]),
 LK('u_plane','Pilote','Obtenir le permis avion.','licenceAvion',[['item','plane']]),
 LK('u_ko','Premier K.O.','Se faire mettre K.O. pour la première fois.','firstKO',[['item','hospbed']]),
 LK('u_coma','Entre la vie et la mort','Tomber dans le coma pour la première fois.','firstComa',[['item','monitor']]),
 LK('u_invoice','Bon contribuable','Payer sa première facture.','firstInvoicePaid',[['item','cashreg']]),
 LK('u_birthday','Joyeux anniversaire !','Se connecter le jour de l’anniversaire du serveur.','serverBirthday',[['item','cake']]),
 LK('u_newlife','Nouvelle vie','Créer un 2ème personnage.','newLife',[['item','bonsai']]),
 LK('u_custom','Sur mesure','Personnaliser ta voiture.','customizedVehicle',[['item','workbench']]),
 LK('u_job','Vie active','Avoir ton premier métier.','hasJob',[['item','bossdesk']]),
 LK('u_100k','Bien loti','Avoir récolté 100 000 $.','money100k',[['item','safe']]),
 LK('u_30k','Petit pécule','Avoir récolté 30 000 $.','money30k',[['item','cash']]),
 LK('u_500h','Vétéran','Avoir joué 500 heures sur Anomia.','playtime500h',[['item','throne'],['coins',200]]),
 LK('u_hunter25','Chasseur de succès d’élite','Débloquer 25 succès.','hunter25',[['item','diamondtrophy']]),
 LK('u_viewer','Viewers','Regarder un live depuis le launcher.','viewer',[['item','mic']]),
 LK('u_fish','T’aime la pêche','Succès secret du launcher.','peche',[['item','aquarium']]),
 LK('u_collector','Collectionneur de thèmes','Débloquer tous les thèmes secrets.','collector',[['item','vitrine']]),
 LK('u_secret','Chercheur de secrets','Trouver des easter eggs cachés dans le launcher.','secretSeeker',[['item','egg']]),
 LK('u_kb10','Aventurier','Jouer 10 heures sur KannibAventure.','kbHours10',[['item','grassblock']]),
 LK('u_kb25','Baroudeur','Jouer 25 heures sur KannibAventure.','kbHours25',[['item','craft']]),
 LK('u_kb50','Pilier du serveur','Jouer 50 heures sur KannibAventure.','kbHours50',[['item','diamondblock']]),
 LK('u_kbadv','Érudit','Obtenir 30 progrès sur KannibAventure.','kbAdvCount30',[['item','enchbook']])
);

/* Succès du launcher liés à l'hôtel (définis dans config.js, section launcher) */
UNLOCKS.push(
 LK('h_welcome','Bienvenue à l’hôtel','Entrer dans l’hôtel pour la première fois.','hotelWelcome',[['coins',50]]),
 LK('h_shop','Premier achat','Acheter un objet, une forme ou un style.','hotelShop',[['coins',25]]),
 LK('h_style','Nouveau chez-soi','Changer la forme ou le style de ta chambre.','hotelStyle',[['coins',50]]),
 LK('h_sit','Prends place','T’asseoir sur un siège.','hotelSit',[['coins',25]]),
 LK('h_decor','Décorateur','Avoir 10 meubles dans ta chambre.','hotelDecor',[['coins',75]]),
 LK('h_pro','Architecte d’intérieur','Avoir 30 meubles dans ta chambre.','hotelPro',[['coins',150]]),
 LK('h_rich','Tirelire','Avoir 1 000 pièces en même temps.','hotelRich',[['coins',100]]),
 LK('h_lounge','Mondain','Entrer dans un salon public.','hotelLounge',[['coins',50]]),
 LK('h_neighbor','Bon voisin','Rendre visite à la chambre d’un autre joueur.','hotelNeighbor',[['coins',75]]),
 LK('h_1h','Habitué','Passer 1 heure à l’hôtel.','hotelHabitue',[['coins',100]]),
 LK('h_10h','Résident','Passer 10 heures à l’hôtel.','hotelResident',[['coins',300]])
);

[['u_sub1','Abonné de la chaîne','Être abonné à la chaîne Twitch.',0,[['coins',150]]],
 ['u_sub3','3 mois d’affilée','Être abonné 3 mois d’affilée.',3,[['item','submed3'],['coins',100]]],
 ['u_sub6','6 mois d’affilée','Être abonné 6 mois d’affilée.',6,[['item','submed6'],['coins',200]]],
 ['u_sub12','1 an d’abonnement','Être abonné 12 mois d’affilée.',12,[['item','submed12'],['coins',400]]]
].forEach(([id,name,desc,min,rw])=>UNLOCKS.push({id,name,desc,src:'sub',min,rw}));

window.HotelData={PROPDEFS,SHAPES,STYLES,mkInt,has,cells,DEFS,DEF,PL,BOTS,PHRASES,UNLOCKS};
})();
