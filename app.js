{
const $=s=>document.querySelector(s);
const cv=$('#cv'),c=cv.getContext('2d');
const VW=352,TS=32,VIEW=11;
function resize(){const r=cv.getBoundingClientRect(),d=Math.min(3,devicePixelRatio||1);if(r.width<1||r.height<1)return; // 大きさが一瞬 0 で渡ることがある (落とし穴の表)
 cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);}
addEventListener('resize',resize);
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- サウンド ---------- */
let AC=null;
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC}
function tone(f,d,type='square',v=.08,at=0){const a=ac();if(!a)return;const t=a.currentTime+at,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.02)}
function seq(notes,step=.1,type='square',v=.07){notes.forEach((n,i)=>{if(n)tone(n,step*1.6,type,v,i*step)})}
const SE={
 cur:()=>tone(880,.05,'square',.04),
 hit:()=>{tone(220,.08,'sawtooth',.1);tone(110,.12,'square',.08,.04)},
 crit:()=>seq([880,1320,1760,660],.05,'sawtooth',.08),
 hurt:()=>{tone(90,.2,'sawtooth',.12);tone(60,.25,'square',.08,.05)},
 enc:()=>seq([523,494,523,494,523,659,784],.06),
 win:()=>seq([523,659,784,1047,0,784,1047],.11,'square',.07),
 lv:()=>seq([392,523,659,784,659,784,1047],.12,'triangle',.12),
 spell:()=>seq([1200,1500,1800,2100,2400],.04,'triangle',.08),
 heal:()=>seq([784,988,1175,1568],.08,'triangle',.1),
 fire:()=>{for(let i=0;i<6;i++)tone(300-i*30,.1,'sawtooth',.06,i*.04)},
 run:()=>seq([600,500,400,300],.05),
 inn:()=>seq([523,659,784,659,784,1047],.2,'triangle',.1),
 buy:()=>seq([988,1319],.07),
 boss:()=>seq([131,0,131,123,117,110],.14,'sawtooth',.1),
 dead:()=>seq([392,370,349,330,311,294],.2,'triangle',.1),
 step:()=>tone(160,.03,'triangle',.03),
 shiny:()=>seq([1568,2093,1568,2093,2637],.06,'triangle',.09)
};

/* ---------- マップ ---------- */
const MAP=[
"^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^",
"^........~~.......^^^^^^^^^^^^wwwwww^^^^",
"^..ff....~~.......^^^..C.^^^^wwffwwwww^^",
"^.fff....~~......^^^.....^^^^wwwYwwwwww^",
"^..ff....~~......^^..fff..^^^wwwwwwffww^",
"^.......~~.......^^..fff...wwwwwwwwffww^",
"^.......~~..fff..^^.......^^^wwwwwwwwww^",
"^.......=...ffff.^^^^.^^^^^^^^wwffwwwww^",
"^......~~....ff...^^^..^^^^^^^wwfffwww^^",
"^......~~...........ff....^^^^^wwwwww^^^",
"^.T....~~.........ffff.....^^^wwwwwfww^^",
"^......~~..........ff......^^wwwffwwww^^",
"^.....~~......~~...........^^wwwwwwwww^^",
"^.ff..~~.....~~~~....fff...^^^wwwwwww^^^",
"^.fff.~~.....~~~~...ffff...^^^^wwwww^^^^",
"^..f..~~......~~.....ff....^^^^^^^^^^^^^",
"^.....~~...................^^^^^^^^^^^^^",
"^^^^^^^^^^^^^^^^^sss^^^^^^^^^^^^^^^^^^^^",
"^^^^^^^^~~ssssssssssssssssssssss^^^^^^^^",
"^^^^^^^~~~ssssffsssssssssssssffs^^^^^^^^",
"^^^^^^~~~~ssssssssssssssssMsssss^^^^^^^^",
"~~~~~~~~~~sssssssssssffssssssss^^^^^^^^^",
"~~~~~~~~~~~sssssssssssssssss~~~~~~~~~~~~",
"~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
"~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
"~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~"];
const MW=MAP[0].length,MH=MAP.length;
const tile=(x,y)=>(x<0||y<0||x>=MW||y>=MH)?'~':MAP[y][x];
const pass=t=>!'^~'.includes(t);
const groundAt=(x,y)=>y>=17?'s':x>=28?'w':'g'; // はま・ゆきやま・草原
let TOWN,CASTLE;const TPOS={};
MAP.forEach((r,y)=>[...r].forEach((t,x)=>{if('TMY'.includes(t))TPOS[t]={x,y};if(t==='C')CASTLE={x,y}}));TOWN=TPOS.T;
// 川の西側(はじまりの地)
const Z1=new Set();
{const q=[[TOWN.x,TOWN.y]];Z1.add(TOWN.x+','+TOWN.y);while(q.length){const[x,y]=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,t=tile(nx,ny),k=nx+','+ny;if(!Z1.has(k)&&pass(t)&&t!=='='){Z1.add(k);q.push([nx,ny])}}}}
const zoneAt=(x,y)=>Z1.has(x+','+y)?1:x>=28||(y<=8&&x>=17)?3:2;
// でてくる モンスターの くみあわせ (つよさは zoneAt の 1〜3)
const regionAt=(x,y)=>y>=17?'beach':x>=28?'snow':zoneAt(x,y);

/* ---------- まち ---------- */
// tier: ぶきや・ぼうぐやで うる いちばん つよい だんかい
const TOWNS={T:{name:'はじまりの まち',tier:2},M:{name:'みなとまち',tier:3,extra:'うらないし'},Y:{name:'やまのさと',tier:4,extra:'しゅぎょうば'}};
const sellAt=lv=>Object.keys(TOWNS).find(k=>TOWNS[k].tier>=lv);

/* ---------- たからばこ・ほしのかけら ---------- */
// k: herb(やくそう)・gold・str(ちから)・mhp(さいだいHP)・star(ほしのかけら。まおうを たおしたあと だけ でる)
const CHESTS=[
 {id:'c1',x:3,y:3,k:'herb',n:3},{id:'c2',x:1,y:16,k:'gold',n:50},{id:'c3',x:14,y:7,k:'gold',n:150},
 {id:'c4',x:23,y:14,k:'herb',n:5},{id:'c5',x:26,y:16,k:'gold',n:300},{id:'c6',x:12,y:1,k:'str',n:3},{id:'c7',x:24,y:4,k:'mhp',n:10},
 {id:'c8',x:12,y:21,k:'gold',n:200},{id:'c9',x:37,y:5,k:'herb',n:5},{id:'c10',x:36,y:11,k:'mhp',n:15},
 {id:'k1',x:2,y:13,k:'star'},{id:'k2',x:1,y:1,k:'star'},{id:'k3',x:13,y:8,k:'star'},{id:'k4',x:19,y:11,k:'star'},{id:'k5',x:26,y:5,k:'star'}];
const STARS=CHESTS.filter(b=>b.k==='star').length;
const chestAt=(x,y)=>CHESTS.find(b=>b.x===x&&b.y===y&&!P.chest[b.id]&&(b.k!=='star'||P.boss));
const kakera=()=>CHESTS.filter(b=>b.k==='star'&&P.chest[b.id]).length;
async function openChest(b){
 P.chest[b.id]=1;SE.buy();
 if(b.k==='star'){SE.shiny();await say(`たからばこを あけた！\nほしのかけらを てにいれた！ (${kakera()}／${STARS})`);
  if(kakera()>=STARS)await say('ほしのかけらが 5つ そろった！\nまおうの しろの おくで なにかが ひかっている……');}
 else if(b.k==='herb'){P.herb=Math.min(20,P.herb+b.n);await say(`たからばこを あけた！\nやくそうを ${b.n}こ てにいれた！`)}
 else if(b.k==='gold'){P.gold+=b.n;await say(`たからばこを あけた！\n${b.n}ゴールドを てにいれた！`)}
 else if(b.k==='str'){P.str+=b.n;await say(`たからばこを あけた！\nちからのたねを たべた！\nちからが ${b.n} あがった！`)}
 else{P.mhp+=b.n;P.hp+=b.n;await say(`たからばこを あけた！\nいのちのきのみを たべた！\nさいだいHPが ${b.n} あがった！`)}
 hideMsg();
}

/* ---------- データ ---------- */
const WEAPONS=[{n:'すで',a:0,p:0},{n:'こんぼう',a:4,p:30},{n:'どうのつるぎ',a:10,p:120},{n:'はがねのつるぎ',a:20,p:450},{n:'ひかりのつるぎ',a:32,p:1200}];
const ARMORS=[{n:'ふだんぎ',d:0,p:0},{n:'ぬののふく',d:3,p:20},{n:'かわのよろい',d:8,p:100},{n:'てつのよろい',d:16,p:400},{n:'ひかりのよろい',d:26,p:1100}];
const SPELLS=[
 {n:'いやしのひかり',lv:2,mp:3,k:'heal'},
 {n:'ひばな',lv:3,mp:2,k:'atk',min:9,max:13,fx:'fire'},
 {n:'いかずち',lv:7,mp:5,k:'atk',min:30,max:38,fx:'bolt'},
 {n:'ほしのいのり',lv:11,mp:8,k:'full'},
 {n:'りゅうせいぐん',lv:15,mp:10,k:'atk',min:75,max:92,fx:'star'}];
const NEED=[0,0,6,18,38,68,110,165,240,330,440,580,750,950,1200,1500,1850,2250,2700,3200,3800];
const EN={
 poteri:{name:'ぽてりん',hp:7,atk:6,def:2,agi:3,exp:2,g:3},
 chupi:{name:'ちゅぴ',hp:5,atk:7,def:1,agi:9,exp:3,g:3},
 moku:{name:'もくもく',hp:10,atk:7,def:4,agi:4,exp:4,g:5,sp:{r:.2,t:'からだを ふくらませて たいあたり！',min:4,max:7}},
 homu:{name:'ほむぎつね',hp:18,atk:19,def:7,agi:10,exp:12,g:12,sp:{r:.3,t:'ひのこを ふいた！',min:7,max:11,fx:'fire'}},
 kurage:{name:'くらげっち',hp:16,atk:17,def:6,agi:7,exp:11,g:11,sp:{r:.25,t:'しびれる しょくしゅで ペチン！',min:6,max:10}},
 iwa:{name:'いわごろん',hp:28,atk:21,def:16,agi:2,exp:16,g:16},
 kanikko:{name:'かにっこ',hp:20,atk:18,def:12,agi:6,exp:13,g:12,sp:{r:.25,t:'ハサミで ちょきん！',min:7,max:11}},
 hotaten:{name:'ほたてん',hp:16,atk:16,def:10,agi:8,exp:12,g:14,sp:{r:.25,t:'みずでっぽうを とばした！',min:6,max:10}},
 yukidarun:{name:'ゆきだるん',hp:50,atk:38,def:16,agi:5,exp:32,g:34,sp:{r:.25,t:'ゆきだまを なげつけた！',min:15,max:21}},
 koorin:{name:'こおりん',hp:38,atk:42,def:12,agi:24,exp:31,g:33,sp:{r:.3,t:'つめたい いぶきを はいた！',min:14,max:20}},
 munya:{name:'ムーニャ',hp:42,atk:40,def:13,agi:22,exp:30,g:32,sp:{r:.3,t:'つばさで かぜを おこした！',min:14,max:20}},
 kujira:{name:'そらくじら',hp:58,atk:42,def:15,agi:6,exp:36,g:38,sp:{r:.25,t:'しおを ふきかけた！',min:16,max:22}},
 moriguma:{name:'モリグマ',hp:60,atk:17,def:8,agi:4,exp:40,g:60,sc:1.1,big:true,sp:{r:.3,t:'じめんを ドシンと たたいた！',min:5,max:9,all:true}},
 raigaru:{name:'ライガル',hp:170,atk:38,def:16,agi:16,exp:140,g:300,sc:1.1,big:true,sp:{r:.3,t:'かみなりを おとした！',min:13,max:19,all:true,fx:'bolt'}},
 meteora:{name:'メテオラ',hp:1000,atk:84,def:38,agi:28,exp:0,g:0,sc:.82,big:true,sp:{r:.35,t:'りゅうせいを ふらせた！',min:28,max:38,fx:'star',all:true}},
 boss:{name:'ノクタール',hp:320,atk:62,def:22,agi:18,exp:0,g:0,sc:.92,big:true,sp:{r:.3,t:'くらやみの ほのおを はいた！',min:24,max:32,fx:'fire',all:true}}
};
const ZONE={1:['poteri','chupi','moku'],2:['homu','kurage','iwa'],3:['munya','kujira'],beach:['kanikko','hotaten','kurage'],snow:['yukidarun','koorin','munya']};
// 中ボス(道をふさいでいる)
const GUARDS=[
 {id:'moriguma',x:8,y:7,zone:1,where:'はしの まんなか',
  hi:['おおきな クマが はしを ふさいでいる！','モリグマ「ここは おれの はしだ！\nとおりたければ ちからを みせろ！」'],
  ok:'はしを わたれるように なった！\nむこうがわには もっと つよい モンスターが いるぞ。'},
 {id:'raigaru',x:21,y:7,zone:3,where:'しろへの やまみち',
  hi:['バチバチと かみなりの おとが する……','ライガル「まおうさまの しろへは\nいかせないぞ！ ガルルル！」'],
  ok:'やまみちが ひらいた！\nこの さきに まおうの しろが ある。'}];
const guardAt=(x,y)=>GUARDS.find(g=>g.x===x&&g.y===y&&!P.mb[g.id]);
// 目標とおすすめ
const STAGES=[
 {goal:'はしを ふさぐ モリグマを たおそう！',lv:4,cap:1},
 {goal:'やまみちの ライガルを たおそう！',lv:9,cap:2},
 {goal:'まおう ノクタールを たおそう！',lv:13,cap:3},
 {goal:'ほしのかけらを あつめよう！',lv:18,cap:4},
 {goal:'へいわな せかいを ぼうけんしよう！',lv:20,cap:4}];
const stageNo=()=>P.star?4:P.boss?3:P.mb.raigaru?2:P.mb.moriguma?1:0;
const ZNAME={1:'はじまりの ちほう',2:'はしの むこう',3:'しろの ちかく'};
function starGoal(){const n=kakera();if(n>=STARS)return'ほしのかけらが そろった！\nまおうの しろの おくへ いこう！';
 const left={};CHESTS.filter(b=>b.k==='star'&&!P.chest[b.id]).forEach(b=>{const z=ZNAME[zoneAt(b.x,b.y)];left[z]=(left[z]||0)+1});
 return`ほしのかけらを あつめよう！ (${n}／${STARS})\nのこり：`+Object.entries(left).map(([z,k])=>`${z} ${k}`).join('・')}
const recW=()=>P.w<STAGES[stageNo()].cap?P.w+1:0;
const recA=()=>P.a<STAGES[stageNo()].cap?P.a+1:0;
const recHerb=()=>P.herb<5;
function goalText(){const s=STAGES[stageNo()];
 const g=[];if(recW())g.push(WEAPONS[recW()].n);if(recA())g.push(ARMORS[recA()].n);
 const hint=stageNo()>=1&&!P.visit.M?'\n(はしの みなみに みなとまちが あるよ)':stageNo()>=2&&!P.visit.Y?'\n(しろの ひがしに やまのさとが あるよ)':'';
 return `つぎの もくひょう：\n${stageNo()===3?starGoal():s.goal}${hint}\nめやす Lv ${s.lv}（いま Lv ${P.lv}）`+(g.length?`\nおすすめ：${g.join('・')}`:'\nそうびは ばっちり！');}
// なかまモンスター:Lv1のつよさ・せいちょう[HP,こうげき,しゅび,すばやさ]・とくぎ
const PALS={
 poteri:{hp:14,atk:6,def:4,agi:4,gr:[5,2,2,1],sk:{n:'いやしのはっぱ',k:'heal',b:12,m:2.5},d:'みんなの きずを なおしてくれる'},
 chupi:{hp:11,atk:7,def:2,agi:10,gr:[4,3,1,2],sk:{n:'つつきれんだ',k:'multi'},d:'すばやく 2かい こうげき'},
 moku:{hp:18,atk:6,def:6,agi:3,gr:[6,2,2,1],sk:{n:'もこもこたいあたり',k:'power',mul:1.6},d:'からだが じょうぶ'},
 homu:{hp:13,atk:8,def:3,agi:7,gr:[4,3,1,2],sk:{n:'ひのこ',k:'mag',b:6,m:2.2,fx:'fire'},d:'ほのおで こうげき'},
 kurage:{hp:13,atk:6,def:4,agi:6,gr:[4,2,1,1],sk:{n:'しびれしょくしゅ',k:'stun',b:4,m:1.6,fx:'bolt'},d:'てきを しびれさせる'},
 iwa:{hp:22,atk:7,def:9,agi:1,gr:[7,2,3,0],sk:{n:'いわおとし',k:'power',mul:1.8},d:'とても かたい'},
 munya:{hp:15,atk:9,def:4,agi:12,gr:[5,3,1,2],sk:{n:'かぜのつばさ',k:'mag',b:8,m:2.5,fx:'bolt'},d:'かぜで こうげき'},
 kujira:{hp:26,atk:8,def:5,agi:2,gr:[8,3,2,0],sk:{n:'しおのシャワー',k:'healall',b:8,m:1.6},d:'みんなを まとめて なおす'},
 kanikko:{hp:16,atk:8,def:6,agi:4,gr:[5,3,2,1],sk:{n:'ハサミクラッシュ',k:'power',mul:1.7},d:'かたい ハサミで こうげき'},
 hotaten:{hp:14,atk:6,def:6,agi:5,gr:[5,2,2,1],sk:{n:'しんじゅの ひかり',k:'healall',b:6,m:1.4},d:'みんなを すこし なおす'},
 yukidarun:{hp:24,atk:7,def:7,agi:2,gr:[8,2,3,0],sk:{n:'ゆきだまドーン',k:'power',mul:1.7},d:'からだが おおきくて じょうぶ'},
 koorin:{hp:14,atk:9,def:3,agi:11,gr:[4,3,1,2],sk:{n:'こおりのいぶき',k:'stun',b:7,m:2.2,fx:'bolt'},d:'こおらせて うごきを とめる'}
};
const JOIN={1:[1,4,.3],2:[4,9,.22],3:[8,14,.15]}; // [さいていLv,さいこうLv,なかまになる確率]
const MAXPAL=3;
function makePal(id,zone,sh){const b=PALS[id],[mn,mx]=JOIN[zone],lv=Math.max(mn,Math.min(mx,P.lv)),g=b.gr,k=lv-1,mhp=b.hp+g[0]*k;
 const p={id,lv,exp:NEED[lv],hp:mhp,mhp,atk:b.atk+g[1]*k,def:b.def+g[2]*k,agi:b.agi+g[3]*k};
 if(sh){p.sh=1;for(const q of['mhp','atk','def','agi'])p[q]=Math.ceil(p[q]*1.15);p.hp=p.mhp} // 色ちがいは 1.15 ばい
 return p}
const palName=p=>EN[p.id].name+(p.sh?'★':'');
const members=()=>[{name:'ゆうしゃ',o:P,hero:true},...P.pals.map(p=>({name:palName(p),o:p}))];
const atkOf=m=>m.hero?atk():m.o.atk, defOf=m=>m.hero?def():m.o.def;
const allDown=()=>members().every(m=>m.o.hp<=0);
let trail=[];
function resetTrail(){trail=[0,1,2].map(()=>({x:P.x,y:P.y}))}

/* ---------- セーブ ---------- */
const SKEY='chiisana-yuusha-v1';
let P;
function newP(){P={lv:1,hp:15,mhp:15,mp:4,mmp:4,str:5,vit:3,agi:5,exp:0,gold:40,w:0,a:0,herb:2,x:TOWN.x+1,y:TOWN.y,dir:2,boss:false,pals:[],box:[],mb:{},dex:{},chest:{},star:false,home:'T',visit:{T:1}};resetTrail()}
function save(){try{localStorage.setItem(SKEY,JSON.stringify(P))}catch(e){}}
function load(){try{const s=localStorage.getItem(SKEY);return s?JSON.parse(s):null}catch(e){return null}}
const atk=()=>P.str+WEAPONS[P.w].a, def=()=>P.vit+ARMORS[P.a].d;

/* ---------- ウィンドウ ---------- */
const goldEl=$('#gold'),msgEl=$('#msg'),mt=$('#mt'),nx=$('#nx'),menuEl=$('#menu'),statEl=$('#stat');
let tapRes=null,typing=null;
function show(text){msgEl.style.display='block';mt.textContent=text;nx.style.display='none'}
function hideMsg(){msgEl.style.display='none'}
function say(text){
 held=-1;holdLock=true;
 return new Promise(res=>{
  msgEl.style.display='block';nx.style.display='none';
  let i=0;mt.textContent='';
  clearInterval(typing);
  const done=()=>{clearInterval(typing);typing=null;mt.textContent=text;nx.style.display='inline';tapRes=()=>{tapRes=null;SE.cur();res()}};
  typing=setInterval(()=>{i++;mt.textContent=text.slice(0,i);if(i>=text.length)done()},28);
  tapRes=()=>done();
 });
}
function advance(){if(tapRes)tapRes()}
let menuSel=0,menuItems=[],menuRes=null,menuT=0;
function choose(opts,{cols=1,withMsg=false}={}){
 held=-1;holdLock=true;
 return new Promise(res=>{
  menuEl.className='win'+(cols===1?' one':'')+(withMsg?' withmsg':'');
  menuEl.style.display='grid';
  menuItems=opts;menuSel=0;menuT=performance.now();
  menuEl.innerHTML='';
  opts.forEach((o,i)=>{
   const b=document.createElement('button');
   const lab=typeof o==='string'?o:o.t;
   b.textContent=lab;
   if(o.s){const s=document.createElement('small');s.textContent=o.s;b.appendChild(s)}
   if(o.off)b.classList.add('off');
   b.addEventListener('click',e=>{e.stopPropagation();if(performance.now()-menuT<180)return;pick(i)});
   menuEl.appendChild(b);
  });
  hl();
  menuRes=res;
 });
}
function hl(){[...menuEl.children].forEach((b,i)=>b.classList.toggle('sel',i===menuSel))}
function pick(i){if(!menuRes)return;const r=menuRes;menuRes=null;menuEl.style.display='none';SE.cur();r(i)}
function menuMove(d){if(!menuRes)return;const cols=menuEl.classList.contains('one')?1:2,n=menuItems.length;
 if(d===0)menuSel=(menuSel-cols+n)%n;else if(d===2)menuSel=(menuSel+cols)%n;else if(d===1&&cols===2)menuSel=(menuSel+1)%n;else if(d===3&&cols===2)menuSel=(menuSel-1+n)%n;SE.cur();hl()}
function updStat(){
 statEl.innerHTML='';
 const ms=state==='battle'?members():[members()[0]];
 statEl.style.gridTemplateColumns=`repeat(${ms.length},minmax(0,1fr))`;
 statEl.classList.toggle('party',ms.length>1);
 ms.forEach(m=>{
  const col=document.createElement('div');col.className='col'+(m.o.hp<=0?' down':m.o.hp<=m.o.mhp/4?' low':'');
  const lines=[m.hero?`ゆうしゃ Lv${P.lv}`:m.name,`HP ${m.o.hp}${ms.length>1?'':'／'+m.o.mhp}`];
  if(m.hero)lines.push(`MP ${P.mp}${ms.length>1?'':'／'+P.mmp}`);else lines.push(`Lv ${m.o.lv}`);
  if(state==='field')lines.push(`G  ${P.gold}`);
  lines.forEach(l=>{const d=document.createElement('div');d.textContent=l;col.appendChild(d)});
  statEl.appendChild(col);
 });
}

/* ---------- 描画ヘルパー ---------- */
const OL='#2b2340';
function ell(x,y,rx,ry,r=0){c.beginPath();c.ellipse(x,y,rx,ry,r,0,Math.PI*2)}
function fs(fill,lw=4){c.fillStyle=fill;c.fill();if(lw){c.lineWidth=lw;c.strokeStyle=OL;c.lineJoin='round';c.stroke()}}
function poly(pts){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath()}
function eye(x,y,r,col=OL){ell(x,y,r*.8,r);c.fillStyle=col;c.fill();ell(x-r*.25,y-r*.4,r*.32,r*.36);c.fillStyle='#fff';c.fill();ell(x+r*.25,y+r*.38,r*.15,r*.15);c.fill()}
function cheek(x,y,r){ell(x,y,r,r*.6);c.fillStyle='rgba(255,110,140,.55)';c.fill()}
function smile(x,y,w){c.beginPath();c.arc(x,y,w,.15*Math.PI,.85*Math.PI);c.lineWidth=3.5;c.strokeStyle=OL;c.lineCap='round';c.stroke()}
function shine(x,y,rx,ry){ell(x,y,rx,ry,-.5);c.fillStyle='rgba(255,255,255,.5)';c.fill()}
function mirror(f){f(1);c.save();c.scale(-1,1);f(-1);c.restore()}

/* ---------- モンスター ---------- */
const MON={
 poteri(t){
  mirror(()=>{ell(22,52,15,8);fs('#5aa63a')});
  ell(0,10,52,46);fs('#a3e374');shine(-22,-14,14,8);
  c.beginPath();c.moveTo(0,-34);c.quadraticCurveTo(3,-48,0,-56);c.lineWidth=9;c.strokeStyle=OL;c.stroke();c.lineWidth=4;c.strokeStyle='#3f8a2a';c.stroke();
  const sw=Math.sin(t*3)*.12;
  c.save();c.translate(0,-56);c.rotate(sw);
  mirror(()=>{c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(14,-26,34,-12);c.quadraticCurveTo(18,4,0,0);fs('#5fc44a',3.5)});
  c.restore();
  eye(-17,4,9);eye(17,4,9);cheek(-33,18,7);cheek(33,18,7);smile(0,14,8);
 },
 chupi(t){
  const f=Math.sin(t*10)*.25;
  c.save();c.translate(-44,12);c.rotate(.5+f);ell(0,0,13,22);fs('#68b9ef');c.restore();
  c.save();c.translate(44,12);c.rotate(-.5-f);ell(0,0,13,22);fs('#68b9ef');c.restore();
  mirror(()=>{c.beginPath();c.moveTo(12,50);c.lineTo(12,60);c.moveTo(12,60);c.lineTo(4,64);c.moveTo(12,60);c.lineTo(20,64);c.lineWidth=4;c.strokeStyle='#ff9d2e';c.lineCap='round';c.stroke()});
  ell(0,6,48,48);fs('#94d6ff');
  ell(0,22,30,25);c.fillStyle='#effaff';c.fill();
  shine(-22,-18,12,7);
  c.beginPath();c.moveTo(-4,-40);c.quadraticCurveTo(-10,-62,4,-60);c.quadraticCurveTo(-2,-52,6,-42);fs('#94d6ff',3.5);
  eye(-17,-6,9);eye(17,-6,9);cheek(-31,10,6);cheek(31,10,6);
  poly([[-9,6],[9,6],[0,18]]);fs('#ffb13b',3);
 },
 moku(t){
  const P=[[-32,4,25],[32,4,25],[0,-22,30],[-18,26,23],[18,26,23],[-22,-14,20],[22,-14,20],[0,8,34]];
  P.forEach(([x,y,r])=>{ell(x,y,r,r);c.lineWidth=9;c.strokeStyle=OL;c.stroke()});
  P.forEach(([x,y,r])=>{ell(x,y,r,r);c.fillStyle='#f6f2ff';c.fill()});
  shine(-28,-14,10,6);
  mirror(()=>{c.beginPath();c.arc(26,-30,9,Math.PI*.9,Math.PI*2.3);c.lineWidth=5;c.strokeStyle='#c9a85c';c.lineCap='round';c.stroke()});
  ell(0,10,24,20);fs('#b9a6ea',3.5);
  eye(-9,7,5.5);eye(9,7,5.5);cheek(-15,17,4);cheek(15,17,4);
  mirror(()=>{ell(14,50,8,6);fs('#b9a6ea',3)});
 },
 homu(t){
  const s=Math.sin(t*4)*4;
  c.beginPath();c.moveTo(20,36);c.quadraticCurveTo(66,40,56,-4+s);c.quadraticCurveTo(50,20,22,22);fs('#ffa04a');
  const fl=1+Math.sin(t*12)*.08;
  c.save();c.translate(56,-8+s);c.scale(fl,fl);
  c.beginPath();c.moveTo(-12,6);c.quadraticCurveTo(-14,-14,0,-30);c.quadraticCurveTo(4,-16,12,-20);c.quadraticCurveTo(18,0,8,10);c.quadraticCurveTo(0,14,-12,6);fs('#ff5b36',3.5);
  c.beginPath();c.moveTo(-5,5);c.quadraticCurveTo(-6,-8,1,-16);c.quadraticCurveTo(8,-4,5,6);c.closePath();c.fillStyle='#ffe14a';c.fill();
  c.restore();
  mirror(()=>{ell(16,54,9,7);fs('#ffa04a',3.5)});
  ell(0,32,30,24);fs('#ffa04a');ell(0,38,16,14);c.fillStyle='#fff1d6';c.fill();
  mirror(()=>{poly([[36,-20],[30,-62],[8,-38]]);fs('#ffa04a');poly([[30,-26],[27,-50],[15,-38]]);c.fillStyle='#fff1d6';c.fill()});
  ell(0,-10,40,33);fs('#ffa04a');shine(-20,-28,11,6);
  ell(0,6,19,12);c.fillStyle='#fff1d6';c.fill();
  ell(0,-1,4.5,3.5);c.fillStyle=OL;c.fill();
  eye(-16,-14,8);eye(16,-14,8);cheek(-30,0,6);cheek(30,0,6);smile(0,4,5);
 },
 kurage(t){
  for(let i=-3;i<=3;i++){
   const x0=i*12;c.beginPath();c.moveTo(x0,20);
   for(let k=1;k<=4;k++){c.lineTo(x0+Math.sin(t*4+i+k)*5,20+k*11)}
   c.lineCap='round';c.lineJoin='round';c.lineWidth=12;c.strokeStyle=OL;c.stroke();c.lineWidth=6;c.strokeStyle='#f7a6d6';c.stroke();
  }
  c.beginPath();c.moveTo(-52,22);c.bezierCurveTo(-56,-58,56,-58,52,22);c.quadraticCurveTo(0,36,-52,22);fs('#ffc8ea');
  [[-30,-18,6],[28,-24,5],[6,-36,4]].forEach(([x,y,r])=>{ell(x,y,r,r);c.fillStyle='#ff9fd2';c.fill()});
  shine(-24,-26,12,7);
  eye(-16,0,8);eye(16,0,8);cheek(-30,12,6);cheek(30,12,6);smile(0,9,6);
 },
 iwa(t){
  mirror(()=>{ell(58,20,13,11);fs('#8f8aa3')});
  poly([[-50,44],[-58,4],[-36,-36],[0,-50],[38,-40],[58,-2],[50,44]]);fs('#aaa6bd');
  poly([[-36,-36],[0,-50],[38,-40],[14,-28],[-14,-30]]);c.fillStyle='#c4c0d4';c.fill();
  c.beginPath();c.moveTo(-40,30);c.lineTo(-28,20);c.lineTo(-30,8);c.moveTo(34,34);c.lineTo(26,22);c.lineWidth=3;c.strokeStyle='#6d6884';c.stroke();
  c.beginPath();c.moveTo(-12,-46);c.quadraticCurveTo(0,-62,16,-46);c.closePath();fs('#7bc35a',3);
  eye(-17,0,8);eye(17,0,8);
  mirror(()=>{c.beginPath();c.moveTo(8,-14);c.lineTo(26,-10);c.lineWidth=4;c.strokeStyle=OL;c.lineCap='round';c.stroke()});
  c.beginPath();c.moveTo(-6,20);c.lineTo(6,20);c.lineWidth=4;c.stroke();
 },
 munya(t){
  const f=Math.sin(t*8)*.2;
  mirror(()=>{c.save();c.translate(30,0);c.rotate(-f);c.beginPath();c.moveTo(0,-6);c.lineTo(50,-34);c.lineTo(46,0);c.lineTo(36,-4);c.lineTo(32,18);c.lineTo(20,10);c.lineTo(0,18);c.closePath();fs('#5a3e8f');c.restore()});
  mirror(()=>{poly([[34,-14],[30,-56],[6,-34]]);fs('#8a64c8');poly([[28,-22],[26,-46],[14,-34]]);c.fillStyle='#ffb3d9';c.fill()});
  ell(0,8,42,40);fs('#8a64c8');shine(-20,-12,11,6);
  ell(0,28,22,16);c.fillStyle='#c7b0ef';c.fill();
  c.beginPath();c.arc(0,-20,9,Math.PI*.15,Math.PI*1.85);c.arc(4,-20,7,Math.PI*1.75,Math.PI*.25,true);c.closePath();c.fillStyle='#ffe27a';c.fill();
  eye(-16,2,9,'#2b2340');eye(16,2,9,'#2b2340');
  mirror(()=>{poly([[5,17],[10,17],[7.5,24]]);c.fillStyle='#fff';c.fill()});
  cheek(-30,16,6);cheek(30,16,6);
 },
 kujira(t){
  c.save();c.translate(52,-4);c.rotate(Math.sin(t*3)*.15);
  c.beginPath();c.moveTo(-6,10);c.quadraticCurveTo(12,0,14,-24);c.quadraticCurveTo(22,-10,34,-26);c.quadraticCurveTo(30,6,4,22);c.closePath();fs('#4f9be6');c.restore();
  ell(-4,12,62,40);fs('#5fadf2');
  c.save();ell(-4,12,62,40);c.clip();ell(-8,46,52,24);c.fillStyle='#e8f6ff';c.fill();
  for(let i=0;i<4;i++){c.beginPath();c.moveTo(-40+i*14,30);c.lineTo(-36+i*14,44);c.lineWidth=2;c.strokeStyle='#b9dcf6';c.stroke()}c.restore();
  ell(-4,12,62,40);c.lineWidth=4;c.strokeStyle=OL;c.stroke();
  shine(-26,-12,14,7);
  ell(-14,40,13,7,.5);fs('#4f9be6',3.5);
  eye(-38,6,9);cheek(-46,20,6);smile(-48,16,7);
  const s=(t*2)%1;
  [[-10,-34],[-18,-42],[-2,-44]].forEach(([x,y],i)=>{ell(x,y-s*8,5,6);fs('#bfe6ff',2.5)});
 },
 moriguma(t){
  mirror(()=>{ell(36,-46,15,15);fs('#9a6a3e');ell(36,-46,8,8);c.fillStyle='#ecc196';c.fill()});
  mirror(()=>{c.save();c.translate(54,22);c.rotate(-.3+Math.sin(t*3)*.08);ell(0,0,15,22);fs('#8a5c32');c.restore()});
  mirror(()=>{ell(26,60,17,10);fs('#8a5c32')});
  ell(0,10,56,54);fs('#a8743f');shine(-26,-24,14,8);
  ell(0,30,34,28);c.fillStyle='#ecc89e';c.fill();
  c.beginPath();c.moveTo(0,18);c.quadraticCurveTo(-14,30,0,46);c.quadraticCurveTo(14,30,0,18);fs('#6fbf4a',3);
  ell(0,-2,19,13);c.fillStyle='#f4dcbc';c.fill();
  ell(0,-8,7,5);c.fillStyle=OL;c.fill();
  smile(0,-2,6);
  eye(-19,-18,8);eye(19,-18,8);
  mirror(()=>{c.beginPath();c.moveTo(10,-32);c.lineTo(28,-28);c.lineWidth=4;c.strokeStyle=OL;c.lineCap='round';c.stroke()});
  cheek(-34,-4,6);cheek(34,-4,6);
  ell(-20,-56,5,9);fs('#fff2e0',3);
  c.beginPath();c.ellipse(-20,-62,15,10,0,Math.PI,0);c.closePath();fs('#e2574c',3.5);
  [[-26,-66],[-14,-64]].forEach(([x,y])=>{ell(x,y,2.5,2.5);c.fillStyle='#fff';c.fill()});
 },
 raigaru(t){
  const fl=Math.floor(t*8)%2;
  poly([[24,30],[60,14],[48,8],[74,-22],[50,-16],[58,-42],[34,-4],[46,-2],[20,20]]);fs('#fff36a');
  mirror(()=>{ell(22,58,14,9);fs('#f5b800')});
  ell(0,26,40,34);fs('#ffcf2a');
  ell(0,34,22,22);c.fillStyle='#fff8e0';c.fill();
  mirror(()=>{c.beginPath();c.moveTo(38,16);c.lineTo(28,20);c.moveTo(39,30);c.lineTo(28,32);c.lineWidth=4;c.strokeStyle=OL;c.lineCap='round';c.stroke()});
  mirror(()=>{poly([[42,-36],[36,-74],[12,-54]]);fs('#ffcf2a');poly([[36,-44],[33,-64],[20,-52]]);c.fillStyle='#ffb3c8';c.fill()});
  ell(0,-22,48,38);fs('#ffcf2a');shine(-24,-42,12,7);
  c.beginPath();c.moveTo(-8,-58);c.lineTo(-4,-46);c.moveTo(0,-60);c.lineTo(0,-46);c.moveTo(8,-58);c.lineTo(4,-46);c.lineWidth=4;c.strokeStyle=OL;c.lineCap='round';c.stroke();
  mirror(()=>{c.beginPath();c.moveTo(34,-16);c.lineTo(48,-20);c.moveTo(34,-6);c.lineTo(48,-4);c.lineWidth=4;c.stroke()});
  ell(0,-6,19,12);c.fillStyle='#fff8e0';c.fill();
  poly([[-5,-12],[5,-12],[0,-6]]);c.fillStyle=OL;c.fill();
  mirror(()=>{poly([[5,0],[10,0],[7.5,7]]);c.fillStyle='#fff';c.fill()});
  eye(-19,-26,9,'#2a4fa8');eye(19,-26,9,'#2a4fa8');
  mirror(()=>{c.beginPath();c.moveTo(8,-40);c.lineTo(30,-36);c.lineWidth=4.5;c.strokeStyle=OL;c.lineCap='round';c.stroke()});
  if(fl){c.strokeStyle='#fff36a';c.lineWidth=3;[[-66,-30],[64,-60],[-58,40]].forEach(([x,y])=>{c.beginPath();c.moveTo(x,y);c.lineTo(x+8,y+8);c.lineTo(x+2,y+10);c.lineTo(x+10,y+20);c.stroke()})}
 },
 kanikko(t){ // かに: ハサミを ふる
  const w=Math.sin(t*5)*.25;
  mirror(()=>{for(let i=0;i<3;i++){c.beginPath();c.moveTo(30,22+i*7);c.lineTo(52,30+i*9);c.lineTo(56,44+i*7);c.lineCap='round';c.lineWidth=6;c.strokeStyle=OL;c.stroke();c.lineWidth=3;c.strokeStyle='#e8604a';c.stroke()}});
  mirror(()=>{c.beginPath();c.moveTo(24,2);c.lineTo(36,-8);c.lineWidth=8;c.strokeStyle=OL;c.stroke();c.lineWidth=4;c.strokeStyle='#ff7a5c';c.stroke();
   c.save();c.translate(42,-14);c.rotate(-.3+w);ell(0,0,14,11);fs('#ff7a5c');poly([[2,-4],[20,-16],[14,2]]);c.fillStyle='#fbf4e3';c.fill();c.restore()});
  ell(0,18,44,30);fs('#ff7a5c');shine(-20,6,10,5);
  ell(0,28,26,12);c.fillStyle='#ffb39c';c.fill();
  mirror(()=>{c.beginPath();c.moveTo(12,-4);c.lineTo(15,-20);c.lineWidth=4;c.strokeStyle=OL;c.lineCap='round';c.stroke()});
  eye(-15,-26,8);eye(15,-26,8);
  smile(0,16,7);cheek(-27,16,5);cheek(27,16,5);
 },
 hotaten(t){ // ほたて: からが ぱかぱか ひらく
  const o=Math.max(0,Math.sin(t*2))*7;
  c.beginPath();c.moveTo(-52,4);c.quadraticCurveTo(-50,50,0,52);c.quadraticCurveTo(50,50,52,4);c.closePath();fs('#ffd0dc');
  ell(0,4-o*.4,10,9);c.fillStyle='#fff';c.fill();c.lineWidth=2.5;c.strokeStyle=OL;c.stroke();shine(-3,1-o*.4,3,2);
  c.save();c.translate(0,-o);
  c.beginPath();c.ellipse(0,6,54,52,0,Math.PI,0);c.closePath();fs('#ff9fb8');
  for(let i=-2;i<=2;i++){c.beginPath();c.moveTo(i*4,4);c.lineTo(i*20,-38+Math.abs(i)*6);c.lineWidth=3;c.strokeStyle='#e8708e';c.stroke()}
  shine(-26,-18,11,6);c.restore();
  eye(-15,26,7);eye(15,26,7);cheek(-28,36,5);cheek(28,36,5);smile(0,34,5);
 },
 yukidarun(t){ // ゆきだるま: えだの うでを ふる
  mirror(()=>{c.beginPath();c.moveTo(38,20);c.lineTo(66,2+Math.sin(t*4)*5);c.moveTo(56,8);c.lineTo(62,-6);c.lineWidth=4;c.strokeStyle='#7a4a24';c.lineCap='round';c.stroke()});
  ell(0,30,46,36);fs('#f4f8ff');
  [-2,12,26].forEach(y=>{ell(0,y+14,4,4);c.fillStyle=OL;c.fill()});
  ell(0,-24,34,30);fs('#ffffff');shine(-14,-38,9,5);
  c.beginPath();c.roundRect(-32,-4,64,12,6);fs('#4aa3e0',3);
  c.beginPath();c.roundRect(12,2,12,26,5);fs('#4aa3e0',3);
  poly([[-20,-48],[20,-48],[15,-72],[-15,-72]]);fs('#e2574c',3.5);
  eye(-12,-26,6);eye(12,-26,6);
  poly([[-1,-19],[-1,-13],[16,-16]]);fs('#ff9d2e',2.5);
  cheek(-22,-14,5);cheek(22,-14,5);
 },
 koorin(t){ // こおりの ようせい: はねを ふるわせる
  const f=Math.sin(t*9)*.18;
  mirror(()=>{c.save();c.translate(22,-6);c.rotate(-f);ell(26,-12,26,14,-.5);c.fillStyle='rgba(205,242,255,.75)';c.fill();c.lineWidth=3;c.strokeStyle=OL;c.stroke();c.restore()});
  poly([[0,-58],[40,0],[0,52],[-40,0]]);fs('#8fdcff');
  poly([[0,-58],[40,0],[0,0]]);c.fillStyle='#bdeeff';c.fill();
  poly([[0,0],[40,0],[0,52]]);c.fillStyle='#6cc6f0';c.fill();
  poly([[0,-58],[40,0],[0,52],[-40,0]]);c.lineWidth=4;c.strokeStyle=OL;c.lineJoin='round';c.stroke();
  shine(-14,-24,7,4);
  eye(-12,-2,7);eye(12,-2,7);smile(0,10,5);cheek(-22,8,5);cheek(22,8,5);
 },
 meteora(t){ // ほしの まじん: 星の からだ・まわる 小さな星・金の ふち
  const star=(r1,r2,rot)=>{c.beginPath();for(let j=0;j<10;j++){const r=j%2?r2:r1,a=-Math.PI/2+j*Math.PI/5+rot;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.closePath()};
  for(let i=0;i<5;i++){const a=t*.8+i*1.2566;c.save();c.translate(Math.cos(a)*96,Math.sin(a)*40-6);star(11,5,t*2);fs('#ffe27a',3);c.restore()}
  c.save();c.translate(0,10);const w=Math.sin(t*2)*.04;
  star(84,44,w);c.lineJoin='round';fs('#ffcf3a',6);
  star(70,36,w);c.fillStyle='#2f3f9e';c.fill();
  star(50,26,w);c.fillStyle='#4b62c8';c.fill();
  for(let i=0;i<7;i++){ell(hash(i,4)*80-40,hash(4,i)*60-30,1.8,1.8);c.fillStyle='#fff';c.fill()}
  shine(-20,-22,10,5);
  eye(-15,2,10,'#ffcf3a');eye(15,2,10,'#ffcf3a');
  mirror(()=>{c.beginPath();c.moveTo(6,-14);c.lineTo(26,-10);c.lineWidth=4.5;c.strokeStyle=OL;c.lineCap='round';c.stroke()});
  c.beginPath();c.moveTo(-9,20);c.quadraticCurveTo(0,26,9,20);c.lineWidth=3.5;c.strokeStyle=OL;c.stroke();
  c.restore();
 },
 boss(t){
  const f=Math.sin(t*2)*.08;
  mirror(()=>{c.save();c.translate(36,-10);c.rotate(-f);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(40,-70,90,-56);c.quadraticCurveTo(78,-36,86,-20);c.quadraticCurveTo(66,-24,64,-2);c.quadraticCurveTo(44,-10,38,14);c.quadraticCurveTo(20,4,0,20);c.closePath();fs('#3a2560');c.restore()});
  mirror(()=>{ell(26,62,16,10);fs('#5a359c')});
  ell(0,24,58,50);fs('#6a3fb0');
  ell(0,36,34,34);c.fillStyle='#e3c8ff';c.fill();
  for(let i=0;i<3;i++){c.beginPath();c.moveTo(-22,22+i*14);c.quadraticCurveTo(0,28+i*14,22,22+i*14);c.lineWidth=2.5;c.strokeStyle='#bf9fe6';c.stroke()}
  mirror(()=>{ell(54,22,12,14);fs('#6a3fb0')});
  mirror(()=>{c.beginPath();c.moveTo(22,-62);c.quadraticCurveTo(46,-80,40,-104);c.quadraticCurveTo(56,-84,34,-54);c.closePath();fs('#ffe9a8')});
  ell(0,-40,46,36);fs('#6a3fb0');shine(-22,-58,12,6);
  poly([[-20,-74],[-22,-92],[-10,-82],[0,-96],[10,-82],[22,-92],[20,-74]]);fs('#ffcf3a',3.5);
  ell(0,-84,3.5,3.5);c.fillStyle='#ff3b6b';c.fill();
  ell(0,-24,24,14);c.fillStyle='#8d63d1';c.fill();
  eye(-18,-44,10,'#c8173d');eye(18,-44,10,'#c8173d');
  mirror(()=>{c.beginPath();c.moveTo(6,-60);c.lineTo(28,-54);c.lineWidth=4.5;c.strokeStyle=OL;c.lineCap='round';c.stroke()});
  c.beginPath();c.moveTo(-14,-22);c.quadraticCurveTo(0,-12,14,-22);c.lineWidth=3.5;c.stroke();
  mirror(()=>{poly([[6,-19],[12,-19],[9,-11]]);c.fillStyle='#fff';c.fill()});
 }
};

/* ---------- 色ちがい・かげ (ずかん) ---------- */
// 色ちがいは 色相を回す (灰色・白・黒の輪郭は そのまま)。かげは ぜんぶ 1 色にする
const SHINY={kanikko:{h:-130},hotaten:{h:150},yukidarun:{h:120},koorin:{h:-160},poteri:{h:-60},chupi:{h:130},moku:{h:150,s:1.6},homu:{h:180},kurage:{h:-150},iwa:{h:-200,s:3},munya:{h:-100},kujira:{h:-170}};
let TINT=null; // {h,s} か 'shadow'
function hexHsl(v){let m=/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);if(!m)return null;let h=m[1];if(h.length===3)h=[...h].map(x=>x+x).join('');
 const r=parseInt(h.slice(0,2),16)/255,g=parseInt(h.slice(2,4),16)/255,b=parseInt(h.slice(4,6),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
 let hh=0,ss=0;if(d){ss=d/(1-Math.abs(2*l-1));hh=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;hh*=60}return[hh,ss,l]}
function tintCol(v){
 if(typeof v!=='string')return v;
 if(TINT==='shadow')return /^rgba/.test(v)?'rgba(0,0,0,0)':v===OL?'#1b1626':'#3d3656';
 if(v===OL)return v;const q=hexHsl(v);if(!q||q[1]<.08)return v;
 return `hsl(${(q[0]+TINT.h+720)%360},${Math.min(100,q[1]*(TINT.s||1)*100)}%,${q[2]*100}%)`}
for(const k of['fillStyle','strokeStyle']){const pd=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,k);
 Object.defineProperty(c,k,{get(){return pd.get.call(this)},set(v){pd.set.call(this,TINT?tintCol(v):v)}})}
function drawMon(id,T,mode){TINT=mode==='shadow'?'shadow':mode?SHINY[id]||{h:180}:null;try{MON[id](T)}finally{TINT=null}}
// 色ちがいの きらきら (いまの座標の まわりに 4 つ)
function sparkle(T,r){for(let i=0;i<4;i++){const a=i*1.57+T*.7,k=(Math.sin(T*5+i*2)+1)/2;if(k<.35)continue;
 const x=Math.cos(a)*r,y=Math.sin(a)*r*.8,z=4+k*6;c.save();c.translate(x,y);c.globalAlpha=k;c.fillStyle='#fff6a8';
 c.beginPath();for(let j=0;j<8;j++){const rr=j%2?z*.3:z,aa=j*Math.PI/4;c.lineTo(Math.cos(aa)*rr,Math.sin(aa)*rr)}c.closePath();c.fill();c.restore()}}

/* ---------- フィールド描画 ---------- */
function hash(x,y){let h=x*374761393+y*668265263;h=(h^(h>>13))*1274126177;return ((h^(h>>16))>>>0)/4294967295}
function drawGrass(px,py,x,y){c.fillStyle='#78c955';c.fillRect(px,py,TS,TS);
 if(hash(x,y)>.45){c.fillStyle='#5fb043';const a=hash(y,x)*20+4,b=hash(x+7,y)*20+6;c.fillRect(px+a,py+b,2,5);c.fillRect(px+a+4,py+b+1,2,4)}}
function drawTile(t,x,y,px,py,T){
 if(t==='~'||t==='='){c.fillStyle='#3f95e0';c.fillRect(px,py,TS,TS);
  c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=2;const o=Math.sin(T*2+x+y)*3;c.beginPath();c.moveTo(px+5+o,py+10);c.quadraticCurveTo(px+9+o,py+7,px+13+o,py+10);c.moveTo(px+17-o,py+22);c.quadraticCurveTo(px+21-o,py+19,px+25-o,py+22);c.stroke();
  if(t==='='){c.fillStyle='#b5793e';c.fillRect(px,py+3,TS,TS-6);c.fillStyle='#8c5a2b';for(let i=0;i<4;i++)c.fillRect(px+i*8+7,py+3,2,TS-6);c.fillStyle='#6b4420';c.fillRect(px,py+3,TS,3);c.fillRect(px,py+TS-6,TS,3)}
  return}
 const gnd=t==='s'||t==='w'?t:groundAt(x,y);
 if(gnd==='s'){c.fillStyle='#f1dc9c';c.fillRect(px,py,TS,TS);if(hash(x,y)>.6){c.fillStyle='#e0c47c';c.fillRect(px+hash(y,x)*24+3,py+hash(x+3,y)*24+3,3,2)}}
 else if(gnd==='w'){c.fillStyle='#eef6ff';c.fillRect(px,py,TS,TS);if(hash(x,y)>.55){c.fillStyle='#cfe2f6';c.fillRect(px+hash(y,x)*22+4,py+hash(x+5,y)*22+4,4,3)}}
 else drawGrass(px,py,x,y);
 if(t==='f'&&gnd==='s'){c.fillStyle='#8a5a2b';c.fillRect(px+15,py+12,3,17);c.fillStyle='#3fae4a';[[-1,0],[1,0],[0,-1]].forEach(([a,b])=>{ell(px+16+a*8,py+11+b*4,9,4,a*.4);c.fill()})}
 else if(t==='f'&&gnd==='w'){poly([[px+16,py+3],[px+27,py+27],[px+5,py+27]]);c.fillStyle='#2f7a4a';c.fill();poly([[px+16,py+3],[px+21,py+13],[px+11,py+13]]);c.fillStyle='#fff';c.fill()}
 else if(t==='f'){c.fillStyle='#6b4a2a';c.fillRect(px+14,py+20,4,9);ell(px+16,py+15,12,12);c.fillStyle='#2f8a3a';c.fill();ell(px+12,py+11,5,4);c.fillStyle='#4fae4f';c.fill()}
 else if(t==='^'){poly([[px+2,py+30],[px+16,py+3],[px+30,py+30]]);c.fillStyle='#9a7c5c';c.fill();poly([[px+16,py+3],[px+30,py+30],[px+20,py+30]]);c.fillStyle='#7b5f44';c.fill();poly([[px+11,py+13],[px+16,py+3],[px+21,py+13],[px+16,py+11]]);c.fillStyle='#fff';c.fill()}
 else if(t==='M'||t==='Y'){const cols=t==='M'?['#2fb0a8','#ff9d2e']:['#7a5a9e','#3f8a5a'];[[3,12,cols[0]],[17,6,cols[1]]].forEach(([ox,oy,col])=>{c.fillStyle='#fff3dc';c.fillRect(px+ox,py+oy+7,12,10);poly([[px+ox-2,py+oy+8],[px+ox+6,py+oy],[px+ox+14,py+oy+8]]);c.fillStyle=t==='Y'?'#fff':col;c.fill();c.fillStyle=col;c.fillRect(px+ox+4,py+oy+11,4,6)});if(t==='M'){c.fillStyle='#b5793e';c.fillRect(px+18,py+27,12,3);c.fillStyle='#fff';poly([[px+24,py+19],[px+24,py+27],[px+29,py+26]]);c.fill()}}
 else if(t==='T'){[[3,12,'#e2574c'],[17,6,'#4c7be2']].forEach(([ox,oy,col])=>{c.fillStyle='#fff3dc';c.fillRect(px+ox,py+oy+7,12,10);poly([[px+ox-2,py+oy+8],[px+ox+6,py+oy],[px+ox+14,py+oy+8]]);c.fillStyle=col;c.fill();c.fillStyle='#6b4420';c.fillRect(px+ox+4,py+oy+11,4,6)})}
 else if(t==='C'){const dark=!P.boss;c.fillStyle=dark?'#5b5470':'#d9d3e8';c.fillRect(px+4,py+10,24,20);c.fillRect(px+2,py+4,7,26);c.fillRect(px+23,py+4,7,26);c.fillStyle=dark?'#2b2340':'#7b6f99';c.fillRect(px+13,py+20,6,10);
  poly([[px+16,py-6],[px+16,py+4],[px+24,py-1]]);c.fillStyle=dark?'#9b3fd0':'#ffcf3a';c.fill()}
}
function drawHero(px,py,dir,T,moving){
 const b=moving?Math.abs(Math.sin(T*16))*2:0;
 c.save();c.translate(px+16,py+18-b);
 ell(0,13+b,9,3);c.fillStyle='rgba(0,0,0,.2)';c.fill();
 c.fillStyle='#2f4fae';c.beginPath();c.roundRect(-7,0,14,12,4);c.fill();
 c.fillStyle='#f3c79b';ell(0,-6,9,8);c.fill();
 c.fillStyle='#7a3f1c';
 if(dir===0){ell(0,-7,9.5,8);c.fill()}
 else{c.beginPath();c.ellipse(0,-9,9.5,6,0,Math.PI,0);c.fill();
  if(dir!==3){c.fillStyle=OL;c.fillRect(dir===1?1:-4,-6,2,3)}
  if(dir!==1){c.fillStyle=OL;c.fillRect(dir===3?-1:2,-6,2,3)}}
 c.fillStyle='#d6455a';c.fillRect(-7,-1,14,2);
 if(dir!==3){c.fillStyle='#ccd';c.fillRect(8,-2,2,10);c.fillStyle='#b5793e';c.fillRect(6,6,6,2)}
 c.restore();
}
function drawChest(px,py,star,T){
 c.save();c.translate(px+16,py+18);
 ell(0,9,11,3);c.fillStyle='rgba(0,0,0,.25)';c.fill();
 c.beginPath();c.roundRect(-10,-6,20,14,3);fs(star?'#5d48b8':'#b5793e',2.5);
 c.beginPath();c.roundRect(-10,-11,20,7,[5,5,1,1]);fs(star?'#7a63d6':'#cf9450',2.5);
 c.fillStyle='#ffd34a';c.fillRect(-2,-6,4,5);
 if(star)sparkle(T,16);
 c.restore();
}
let mv=null; // 移動中
function drawField(T){
 let cx=P.x,cy=P.y;
 if(mv){const k=mv.t;cx=mv.fx+(mv.tx-mv.fx)*k;cy=mv.fy+(mv.ty-mv.fy)*k}
 const ox=VW/2-TS/2-cx*TS, oy=VW/2-TS/2-cy*TS;
 const x0=Math.floor(cx)-6,y0=Math.floor(cy)-6;
 for(let y=y0;y<=y0+12;y++)for(let x=x0;x<=x0+12;x++)drawTile(tile(x,y),x,y,Math.round(ox+x*TS),Math.round(oy+y*TS),T);
 for(const b of CHESTS){if(P.chest[b.id]||(b.k==='star'&&!P.boss))continue;if(Math.abs(b.x-cx)>7||Math.abs(b.y-cy)>7)continue;drawChest(ox+b.x*TS,oy+b.y*TS,b.k==='star',T)}
 for(const g of GUARDS){if(P.mb[g.id])continue;const sx=ox+g.x*TS+16,sy=oy+g.y*TS+16;
  c.save();c.translate(sx,sy);ell(0,13,13,4);c.fillStyle='rgba(0,0,0,.25)';c.fill();
  c.translate(0,-2+Math.sin(T*3)*1.5);c.scale(.26,.26);MON[g.id](T);c.restore();
  if(Math.floor(T*2)%2){c.fillStyle='#fff';c.strokeStyle=OL;c.lineWidth=3;c.font='900 14px sans-serif';c.textAlign='center';c.strokeText('!',sx+14,sy-12);c.fillText('!',sx+14,sy-12)}}
 for(let i=P.pals.length-1;i>=0;i--){
  let a=trail[i]||P,px=a.x,py=a.y;
  if(mv){const b=i===0?mv.from:trail[i-1];px=a.x+(b.x-a.x)*mv.t;py=a.y+(b.y-a.y)*mv.t}
  const p=P.pals[i],sx=ox+px*TS+16,sy=oy+py*TS+17;
  c.save();c.translate(sx,sy);
  ell(0,12,9,3);c.fillStyle='rgba(0,0,0,.2)';c.fill();
  c.translate(0,-Math.abs(Math.sin(T*(mv?16:4)+i))*2);c.scale(.2,.2);
  if(p.hp<=0)c.globalAlpha=.45;
  drawMon(p.id,T+i,p.sh);if(p.sh)sparkle(T+i,70);c.restore();
 }
 drawHero(VW/2-TS/2,VW/2-TS/2,P.dir,T,!!mv);
}

/* ---------- バトル描画 ---------- */
let B=null; // バトル状態
function drawBattle(T){
 const z=B.zone;
 const sky=z===5?['#060a2a','#24306e']:z===4?['#1a0f2e','#4a2270']:z===3?['#ff9e6b','#7a5ec9']:z===2?['#8fd0ff','#d8f1ff']:['#9fe0ff','#e8fbff'];
 let sx=0,sy=0;if(B.shake>0){sx=(Math.random()-.5)*B.shake;sy=(Math.random()-.5)*B.shake;B.shake*=.85;if(B.shake<.5)B.shake=0}
 c.save();c.translate(sx,sy);
 let g=c.createLinearGradient(0,0,0,VW);g.addColorStop(0,sky[0]);g.addColorStop(.62,sky[1]);c.fillStyle=g;c.fillRect(-10,-10,VW+20,VW+20);
 if(z<4){c.fillStyle='rgba(255,255,255,.8)';[[60,50],[270,80]].forEach(([x,y],i)=>{const xx=(x+T*6*(i+1))%(VW+80)-40;ell(xx,y,26,10);c.fill();ell(xx+18,y-6,18,10);c.fill()})}
 else{for(let i=0;i<30;i++){c.fillStyle=`rgba(255,255,255,${.3+.3*Math.sin(T*2+i)})`;c.fillRect(hash(i,1)*VW,hash(1,i)*160,2,2)}}
 c.fillStyle=z===5?'#161c48':z===4?'#2a1846':z===3?'#5e8a4a':'#6fc24e';c.fillRect(-10,196,VW+20,200);
 c.fillStyle=z===5?'#27316e':z===4?'#3a2560':z===3?'#77a35c':'#85d462';ell(VW/2,222,120,26);c.fill();
 ell(VW/2,222,120,26);c.strokeStyle='rgba(0,0,0,.12)';c.lineWidth=3;c.stroke();
 const e=B.e;
 if(e.alpha>0){
  const s=(e.sc||1)*(1+(e.pop||0));
  const bob=Math.sin(T*3)*4,br=1+Math.sin(T*3)*.025;
  c.save();c.globalAlpha=e.alpha;
  ell(VW/2,222,60*s,13);c.fillStyle='rgba(0,0,0,.22)';c.fill();
  const visible=!(e.flash>0&&Math.floor(e.flash*20)%2===0);
  if(visible){c.translate(VW/2+(e.lunge||0)*0,(e.sc?172:158)+bob+(e.lunge||0)*20);c.scale(s*br,s/br);drawMon(e.id,T,e.sh);if(e.sh)sparkle(T,90)}
  c.restore();
  if(e.flash>0)e.flash-=1/60;
 }
 // エフェクト
 B.fx=B.fx.filter(f=>{f.t+=1/60;const k=f.t/f.d;if(k>=1)return false;drawFx(f,k);return true});
 drawEnemyHp(e);
 c.restore();
 if(B.red>0){c.fillStyle=`rgba(255,40,40,${B.red*.35})`;c.fillRect(0,0,VW,VW);B.red-=.05}
 if(B.white>0){c.fillStyle=`rgba(255,255,255,${B.white})`;c.fillRect(0,0,VW,VW);B.white-=.04}
}
function drawEnemyHp(e){
 if(e.alpha<=0)return;
 const mhp=EN[e.id].hp,hp=Math.max(0,e.hp);
 if(e.dhp===undefined)e.dhp=hp;
 e.dhp+=(hp-e.dhp)*.12;if(Math.abs(e.dhp-hp)<.3)e.dhp=hp;
 const x=236,y=100,w=108,h=48;
 c.save();c.globalAlpha=Math.min(1,e.alpha*1.5);
 c.beginPath();c.roundRect(x,y,w,h,7);c.fillStyle='rgba(0,0,0,.85)';c.fill();c.lineWidth=2.5;c.strokeStyle='#fff';c.stroke();
 c.fillStyle='#fff';c.textAlign='left';c.font='800 12px "Hiragino Maru Gothic ProN",sans-serif';
 c.fillText(e.name,x+8,y+16);
 const bx=x+8,by=y+22,bw=w-16,bh=8,r=e.dhp/mhp;
 c.fillStyle='#3a3546';c.beginPath();c.roundRect(bx,by,bw,bh,4);c.fill();
 c.fillStyle=r>.5?'#5be07a':r>.2?'#ffd23f':'#ff5a5a';
 if(r>0){c.beginPath();c.roundRect(bx,by,Math.max(4,bw*r),bh,4);c.fill()}
 c.fillStyle='#fff';c.textAlign='right';c.font='800 11px "Hiragino Maru Gothic ProN",sans-serif';
 c.fillText(`HP ${hp}／${mhp}`,x+w-8,y+43);
 c.restore();
}
function drawFx(f,k){
 const X=VW/2,Y=140;
 if(f.k==='slash'){c.strokeStyle='#fff';c.lineCap='round';for(let i=0;i<3;i++){const kk=Math.min(1,k*2-i*.2);if(kk<=0)continue;c.globalAlpha=1-k;c.lineWidth=6;c.beginPath();c.moveTo(X-60+i*22,Y-60);c.lineTo(X-60+i*22+90*kk,Y-60+120*kk);c.stroke()}c.globalAlpha=1}
 else if(f.k==='fire'||f.k==='efire'){for(let i=0;i<14;i++){const a=i/14*Math.PI*2,r=20+k*60,yy=(f.k==='efire'?260:Y);ell(X+Math.cos(a)*r*(f.k==='efire'?1.8:1),yy+Math.sin(a)*r*.6-k*30,10*(1-k)+3,12*(1-k)+3);c.fillStyle=i%2?'#ffcf3a':'#ff5b36';c.globalAlpha=1-k;c.fill()}c.globalAlpha=1}
 else if(f.k==='bolt'){c.globalAlpha=1-k;c.strokeStyle='#fff6a0';c.lineWidth=7;c.beginPath();let x=X+10,y=0;c.moveTo(x,y);while(y<Y+30){x+=rnd(-18,18);y+=22;c.lineTo(x,y)}c.stroke();c.globalAlpha=1}
 else if(f.k==='star'){for(let i=0;i<9;i++){const sx=hash(i,3)*VW,sy=-20+k*280-hash(3,i)*120;c.fillStyle=i%2?'#ffe27a':'#fff';ell(sx+k*60,sy,6,6);c.fill();c.strokeStyle='rgba(255,230,120,.6)';c.lineWidth=3;c.beginPath();c.moveTo(sx+k*60,sy);c.lineTo(sx+k*60-30,sy-50);c.stroke()}}
 else if(f.k==='heal'){for(let i=0;i<12;i++){c.fillStyle=`rgba(150,255,190,${1-k})`;ell(hash(i,9)*VW,VW-k*VW*hash(9,i)-40,4,4);c.fill()}}
}

/* ---------- ずかん ---------- */
// P.dex[id] = {s:であった かず, k:たおした かず, j:なかまに した, shs:いろちがいを みた, shj:いろちがいを なかまに した}
const DEX=['poteri','chupi','moku','homu','kurage','iwa','kanikko','hotaten','munya','kujira','yukidarun','koorin','moriguma','raigaru','boss','meteora'];
const DEXW={poteri:'はじまりの そうげん',chupi:'はじまりの そうげん',moku:'はじまりの もり',homu:'はしの むこう',kurage:'はしの むこう',iwa:'はしの むこう',munya:'しろの ちかくの やま',kujira:'しろの ちかくの やま',moriguma:'はしの まんなか',raigaru:'しろへの やまみち',kanikko:'みなみの はま',hotaten:'みなみの はま',yukidarun:'ひがしの ゆきやま',koorin:'ひがしの ゆきやま',boss:'まおうの しろ',meteora:'まおうの しろの おく'};
const dexOf=id=>P.dex[id]||(P.dex[id]={});
// 前の版の記録から わかる ぶんを うめる (なかま・たおした ボス)。保存が あっても 足りない物だけ 足す
function dexFill(){for(const p of[...P.pals,...P.box]){const d=dexOf(p.id);d.s=Math.max(d.s||0,1);d.j=1;if(p.sh){d.shs=1;d.shj=1}}
 for(const g of GUARDS)if(P.mb[g.id]){const d=dexOf(g.id);d.s=Math.max(d.s||0,1);d.k=Math.max(d.k||0,1)}
 if(P.boss){const d=dexOf('boss');d.s=Math.max(d.s||0,1);d.k=Math.max(d.k||0,1)}
 if(P.star){const d=dexOf('meteora');d.s=Math.max(d.s||0,1);d.k=Math.max(d.k||0,1)}}
const dexSeen=()=>DEX.filter(id=>P.dex[id]&&P.dex[id].s).length;
const dexJoined=()=>Object.keys(PALS).filter(id=>P.dex[id]&&P.dex[id].j).length;
async function dexReward(){ // なかまを 8 しゅるい ぜんぶ そろえたら 1 かいだけ
 if(P.dexRew||dexJoined()<Object.keys(PALS).length)return;
 P.dexRew=1;P.gold+=1000;SE.lv();updStat();save();
 await say('ずかんの なかまが ぜんぶ そろった！\nごほうびに 1000ゴールドを もらった！');
}
let dexSel=0,dexRes=null;
function dexOpen(){hideMsg();statEl.style.display='none';dexSel=0;state='dex';SE.cur();
 return new Promise(r=>{dexRes=()=>{dexRes=null;state='field';r()}}).then(()=>dexReward())}
function dexMove(d){const n=DEX.length;
 if(d===0)dexSel=dexSel-4>=0?dexSel-4:dexSel;else if(d===2)dexSel=Math.min(n-1,dexSel+4);
 else if(d===1)dexSel=(dexSel+1)%n;else dexSel=(dexSel-1+n)%n;SE.cur()}
const DX0=52,DCW=82,DCH=70; // ます目の上・はば・たかさ
const DPG=12; // 1 ページの かず
function dexCell(i){i%=DPG;return{x:10+(i%4)*DCW+2,y:DX0+Math.floor(i/4)*DCH}}
function drawDex(T){
 c.fillStyle='#fbf4e3';c.fillRect(0,0,VW,VW);
 c.textAlign='left';c.fillStyle=OL;c.font='900 20px "Hiragino Maru Gothic ProN",sans-serif';c.fillText('ずかん'+(P.dexRew?' 👑':''),14,32);
 c.font='700 13px "Hiragino Maru Gothic ProN",sans-serif';c.textAlign='right';
 c.fillText(`みつけた ${dexSeen()}/${DEX.length}　なかま ${dexJoined()}/${Object.keys(PALS).length}`,VW-12,31);
 const pg=Math.floor(dexSel/DPG),np=Math.ceil(DEX.length/DPG);
 c.textAlign='center';c.fillStyle='#8c7754';c.font='700 11px sans-serif';c.fillText(`${pg+1}／${np} ページ`,VW/2,46);
 DEX.forEach((id,i)=>{if(Math.floor(i/DPG)!==pg)return;const{x,y}=dexCell(i),d=P.dex[id]||{},sel=i===dexSel;
  c.fillStyle=sel?'#ffe9a8':'#efe2c4';c.beginPath();c.roundRect(x,y,DCW-6,DCH-6,10);c.fill();
  if(sel){c.lineWidth=3;c.strokeStyle='#d6455a';c.stroke()}
  c.save();c.translate(x+(DCW-6)/2,y+32);const big=EN[id].big;c.scale(big?.2:.27,big?.2:.27);
  drawMon(id,T+i,d.s?(d.shj?true:null):'shadow');c.restore();
  c.font='800 11px sans-serif';c.textAlign='left';c.fillStyle='#8c7754';c.fillText('No.'+(i+1),x+5,y+13);
  c.textAlign='right';
  if(PALS[id]&&d.j){c.fillStyle='#d6455a';c.fillText('♥',x+DCW-11,y+13)}
  if(!PALS[id]&&d.k){c.fillStyle='#4a64c8';c.fillText('✔',x+DCW-11,y+13)}
  if(d.shs){c.fillStyle=d.shj?'#e0a400':'#c9b98f';c.fillText('✦',x+DCW-11,y+DCH-12)}
 });
 // せつめい
 const id=DEX[dexSel],d=P.dex[id]||{},y=DX0+3*DCH+2;
 c.fillStyle='#fff';c.beginPath();c.roundRect(10,y,VW-20,VW-y-8,10);c.fill();c.lineWidth=3;c.strokeStyle=OL;c.stroke();
 c.textAlign='left';c.fillStyle=OL;c.font='900 15px "Hiragino Maru Gothic ProN",sans-serif';
 c.fillText(d.s?EN[id].name:'？？？',22,y+22);
 c.font='700 12px "Hiragino Maru Gothic ProN",sans-serif';
 const L=d.s?[`であった ${d.s}　たおした ${d.k||0}`+(PALS[id]?`　なかま ${d.j?'○':'－'}`:''),
   PALS[id]?(d.j?`とくぎ：${PALS[id].sk.n}`:'まだ なかまに なっていない')+(d.shs?`　いろちがい ${d.shj?'なかま':'みた'}`:''):(d.k?'たおした！':'まだ たおしていない')]
  :[`ばしょ：${DEXW[id]}`,'まだ であっていない'];
 if(d.s)L.push(`ばしょ：${DEXW[id]}`);
 L.forEach((l,k)=>c.fillText(l,22,y+42+k*17));
 c.textAlign='right';c.fillStyle='#8c7754';c.font='700 11px sans-serif';c.fillText('B で とじる',VW-22,y+22);
}

/* ---------- タイトル ---------- */
function drawTitle(T){
 let g=c.createLinearGradient(0,0,0,VW);g.addColorStop(0,'#2a5fbf');g.addColorStop(.7,'#9fe0ff');c.fillStyle=g;c.fillRect(0,0,VW,VW);
 c.fillStyle='#6fc24e';c.fillRect(0,262,VW,90);
 c.fillStyle='#fff';c.textAlign='center';c.font='900 40px "Hiragino Maru Gothic ProN",sans-serif';
 c.lineWidth=8;c.strokeStyle=OL;c.strokeText('ちいさなゆうしゃ',VW/2,72);c.fillText('ちいさなゆうしゃ',VW/2,72);
 c.font='700 15px "Hiragino Maru Gothic ProN",sans-serif';c.fillStyle='#ffe27a';c.fillText('〜 ノクタールの しろ 〜',VW/2,100);
 const ids=['poteri','chupi','moku','homu','kurage'];
 ids.forEach((id,i)=>{c.save();c.translate(42+i*67,232+Math.sin(T*3+i)*5);c.scale(.42,.42);MON[id](T+i);c.restore()});
}

/* ---------- ゲーム進行 ---------- */
let state='title',busy=false,held=-1,steps=0;
const DIRS=[[0,-1],[1,0],[0,1],[-1,0]];
function tryStep(d){
 P.dir=d;const[dx,dy]=DIRS[d],tx=P.x+dx,ty=P.y+dy,t=tile(tx,ty);
 if(!pass(t))return;
 mv={fx:P.x,fy:P.y,tx,ty,t:0,from:{x:P.x,y:P.y}};SE.step();
}
async function onArrive(from){
 const t=tile(P.x,P.y);steps++;
 const gd=guardAt(P.x,P.y);
 if(gd){busy=true;const went=await guardEvent(gd);if(!went){P.x=from.x;P.y=from.y;resetTrail()}save();busy=false;return}
 if(TOWNS[t]){busy=true;await town(t);P.x=from.x;P.y=from.y;resetTrail();save();busy=false;return}
 const ch=chestAt(P.x,P.y);
 if(ch){busy=true;statEl.style.display='none';await openChest(ch);save();busy=false;return}
 if(t==='C'&&!P.boss){busy=true;const went=await castle();if(!went){P.x=from.x;P.y=from.y}save();busy=false;return}
 if(t==='C'&&P.boss){busy=true;await starGate();save();hideMsg();P.x=from.x;P.y=from.y;resetTrail();busy=false;return}
 const rate=t==='f'?1/8:t==='='?0:1/18;
 if(steps>3&&Math.random()<rate){
  busy=true;const z=zoneAt(P.x,P.y);let list=ZONE[regionAt(P.x,P.y)];
  if(z===1&&t==='f'&&Math.random()<.25)list=['moku'];
  await battle(list[rnd(0,list.length-1)],z);busy=false;
 }
}
async function guardEvent(g){
 statEl.style.display='none';
 SE.boss();
 for(const l of g.hi)await say(l);
 show(`${EN[g.id].name}と たたかう？（めやす Lv ${STAGES[GUARDS.indexOf(g)].lv}）`);
 const k=await choose(['たたかう','やめておく'],{withMsg:true});
 if(k!==0){hideMsg();return false}
 await battle(g.id,g.zone);return true;
}
let inTown=false;
async function town(ch='T'){
 const TW=TOWNS[ch];
 statEl.style.display='none';inTown=true;
 const first=!P.visit[ch];P.visit[ch]=1;P.home=ch;
 await say(`${TW.name} へ ようこそ！`+(first&&ch!=='T'?`\nここの ぶきやでは ${WEAPONS[TW.tier].n}を うっているよ。`:''));
 await say(goalText()+'\n(お店の ★が いまの おすすめだよ)');
 const star=r=>r&&r<=TW.tier;
 while(true){
  show(`なにを しますか？　(${P.gold} G)`);
  const ops=['やどや',recHerb()?'どうぐや ★':'どうぐや',star(recW())?'ぶきや ★':'ぶきや',star(recA())?'ぼうぐや ★':'ぼうぐや','ぼくじょう'];if(TW.extra)ops.push(TW.extra);ops.push('まちを でる');
  let i=await choose(ops,{cols:2,withMsg:true});
  if(TW.extra&&i===5){if(ch==='M')await fortune();else await training();continue}
  if(i===ops.length-1)i=99;
  if(i===0){const cost=P.lv*2+2;
   await say(`ひとばん ${cost}ゴールドですが\nおとまりに なりますか？`);
   const k=await choose(['はい','いいえ'],{withMsg:true});
   if(k===0){if(P.gold<cost){await say('おかねが たりないようですね。');}
    else{P.gold-=cost;hideMsg();await fade();SE.inn();fullHeal();save();await say('おはようございます。\nゆうべは よく おやすみでしたね。\n(HPと MPが かいふくした！)')}}
  }else if(i===1){
   while(true){show(`やくそう 8G　もっている数：${P.herb}`+(recHerb()?'\n★ 5こ くらい もっておくと あんしん！':''));
    const k=await choose([{t:(recHerb()?'★ ':'')+'やくそうを かう',s:'8G'},'もどる'],{withMsg:true});
    if(k!==0)break;
    if(P.gold<8){await say('おかねが たりないよ！');break}
    if(P.herb>=20){await say('もう もちきれないよ！');break}
    P.gold-=8;P.herb++;SE.buy();}
  }else if(i===2||i===3){
   const L=i===2?WEAPONS:ARMORS,key=i===2?'w':'a';
   const rec=i===2?recW():recA(),there=rec&&rec>TW.tier?TOWNS[sellAt(rec)].name:'';
   show((i===2?'どの ぶきに する？':'どの ぼうぐに する？')+(there?`\n「${L[rec].n}」は ${there}で うっているよ。`:rec?`\n★ いまは「${L[rec].n}」を かおう！`+(P.gold<L[rec].p?`\n(あと ${L[rec].p-P.gold}G たりない)`:''):'\nいまの そうびで じゅうぶんだよ！'));
   const opts=L.slice(1,TW.tier+1).map((x,j)=>({t:(rec===j+1?'★ ':'')+x.n+(P[key]===j+1?' (そうび)':''),s:x.p+'G'+(rec===j+1?' これを かおう！':''),off:P[key]>=j+1}));opts.push('もどる');
   const k=await choose(opts,{withMsg:true});
   if(k<opts.length-1){const it=L[k+1];
    if(P[key]>=k+1)await say('それは もう もっているよ。');
    else if(P.gold<it.p)await say('おかねが たりないよ！');
    else{P.gold-=it.p;P[key]=k+1;SE.buy();await say(`${it.n}を そうびした！\n${i===2?'こうげき力':'しゅび力'}が ${i===2?atk():def()}に なった！`)}}
  }else if(i===4){await ranch()}
  else break;
 }
 hideMsg();save();inTown=false;
}
async function fortune(){ // みなとまちの うらないし
 await say('うらないし「ほっほ。\nおまえさんの ずかんを みて しんぜよう」');
 const un=DEX.filter(id=>!(P.dex[id]&&P.dex[id].s)&&EN[id]&&!EN[id].big);
 const nj=Object.keys(PALS).filter(id=>P.dex[id]&&P.dex[id].s&&!P.dex[id].j);
 await say(un.length?`まだ であっていない モンスターが ${un.length}ひき。\n${DEXW[un[0]]}に なにかが いるようじゃ。`:'ここらの モンスターには ぜんぶ であったようじゃな。');
 if(nj.length)await say(`なかまに なっていないのは\n${nj.slice(0,3).map(id=>EN[id].name).join('・')}${nj.length>3?' など':''}。\nなんども たたかえば こころを ひらくぞ。`);
 const sh=Object.keys(PALS).filter(id=>P.dex[id]&&P.dex[id].shs).length;
 await say(`いろちがいは 64かいに 1かい くらい あらわれる。\nいままでに みた いろちがい：${sh}しゅるい`);
}
async function palLvUp(p){ // けいけんちが たまっていれば レベルを あげる
 const g=PALS[p.id].gr;
 while(p.lv<20&&p.exp>=NEED[p.lv+1]){
  p.lv++;const dh=g[0]+rnd(0,1);p.mhp+=dh;if(p.hp>0)p.hp+=dh;p.atk+=g[1];p.def+=g[2];p.agi+=g[3];
  SE.lv();updStat();await say(`${palName(p)}の レベルが ${p.lv}に あがった！`);
 }
}
async function training(){ // やまのさとの しゅぎょうば: おかねで なかまの レベルを 1 あげる (ゆうしゃの レベルまで)
 await say('しゅぎょうば「なかまを きたえて あげよう。\nゆうしゃより つよくは できないがな」');
 while(true){
  const all=[...P.pals,...P.box];
  if(!all.length){await say('まだ なかまが いないようだな。');return}
  show(`だれを きたえる？　(${P.gold} G)`);
  const j=await choose([...all.map(p=>({t:palName(p),s:`Lv${p.lv}　${p.lv*15}G`,off:p.lv>=P.lv})),'もどる'],{withMsg:true});
  if(j>=all.length)return;
  const p=all[j],cost=p.lv*15;
  if(p.lv>=P.lv){await say('ゆうしゃより つよくは できないな。');continue}
  if(P.gold<cost){await say('おかねが たりないようだ。');continue}
  P.gold-=cost;p.exp=Math.max(p.exp,NEED[p.lv+1]);SE.hit();await say(`${palName(p)}は きびしい しゅぎょうを した！`);await palLvUp(p);save();
 }
}
function fullHeal(){P.hp=P.mhp;P.mp=P.mmp;P.pals.forEach(p=>p.hp=p.mhp)}
const palLabel=p=>({t:palName(p),s:`Lv${p.lv} HP${p.hp}/${p.mhp}`});
async function ranch(){
 await say(P.pals.length+P.box.length?'ぼくじょうへ ようこそ！\nなかまを あずけたり つれていけるよ。':'ぼくじょうへ ようこそ！\nなかまに なった モンスターを\nここで あずかって あげるよ。');
 while(true){
  show(`つれている なかま：${P.pals.length}／${MAXPAL}　ぼくじょう：${P.box.length}`);
  const k=await choose(['つれていく','あずける','なかまを みる','もどる'],{cols:2,withMsg:true});
  if(k===0){
   if(!P.box.length){await say('ぼくじょうには だれも いないよ。');continue}
   if(P.pals.length>=MAXPAL){await say(`なかまは ${MAXPAL}ひきまで つれていけるよ。\nさきに だれかを あずけてね。`);continue}
   show('だれを つれていく？');
   const j=await choose([...P.box.map(palLabel),'もどる'],{withMsg:true});
   if(j<P.box.length){const p=P.box.splice(j,1)[0];p.hp=p.mhp;P.pals.push(p);SE.buy();await say(`${palName(p)}が なかまに くわわった！`)}
  }else if(k===1){
   if(!P.pals.length){await say('つれている なかまが いないよ。');continue}
   show('だれを あずける？');
   const j=await choose([...P.pals.map(palLabel),'もどる'],{withMsg:true});
   if(j<P.pals.length){const p=P.pals.splice(j,1)[0];P.box.push(p);await say(`${palName(p)}を ぼくじょうに あずけた。`)}
  }else if(k===2){
   const all=[...P.pals,...P.box];
   if(!all.length){await say('まだ なかまが いないよ。');continue}
   const j=await choose([...all.map(palLabel),'もどる']);
   if(j<all.length)await say(palInfo(all[j]));
  }else break;
 }
}
const palInfo=p=>`${palName(p)}${p.sh?'（いろちがい）':''}　Lv ${p.lv}　HP ${p.hp}/${p.mhp}\nこうげき ${p.atk}　しゅび ${p.def}　すばやさ ${p.agi}\nとくぎ：${PALS[p.id].sk.n}\n(${PALS[p.id].d})`;
async function pickAlly(){
 const ms=members();if(ms.length===1)return ms[0];
 const k=await choose([...ms.map(m=>({t:m.name,s:`HP ${m.o.hp}/${m.o.mhp}`,off:m.o.hp<=0})),'もどる']);
 if(k>=ms.length)return null;
 if(ms[k].o.hp<=0){await say(`${ms[k].name}は ちからつきている。\n(やどやで げんきに なるよ)`);return null}
 return ms[k];
}
function fade(){return new Promise(r=>{let a=0;const o=document.createElement('div');o.style.cssText='position:absolute;inset:0;background:#000;opacity:0;transition:opacity .5s';$('#screen').appendChild(o);requestAnimationFrame(()=>o.style.opacity=1);setTimeout(()=>{o.style.opacity=0;setTimeout(()=>{o.remove();r()},500)},900)})}
async function castle(){ // returns true if entered
 statEl.style.display='none';
 await say('くらい ふんいきの しろだ……\nまおう ノクタールの けはいが する。');
 show('なかへ はいる？');
 const k=await choose(['はいる','やめておく'],{withMsg:true});
 if(k!==0){hideMsg();return false}
 SE.boss();
 await say('ノクタール「ほう…ちいさな ゆうしゃか。\nこの せかいを くらやみに してやるのだ！」');
 await battle('boss',4);return true;
}
async function starGate(){ // まおうを たおしたあとの しろ
 statEl.style.display='none';
 if(P.star){await say('しろには もう だれも いない。\nよぞらに ほしが きらきら ひかっている。');return}
 const n=kakera();
 if(n<STARS){await say(`しろの おくに ふしぎな とびらが ある。\nほしの くぼみが 5つ……\n(ほしのかけら ${n}／${STARS})`);return}
 await say('ほしのかけらが ひかりだし\nとびらが ゆっくりと ひらいた……');
 show('なかへ はいる？（めやす Lv 18）');
 const k=await choose(['はいる','やめておく'],{withMsg:true});
 if(k!==0)return;
 SE.boss();
 await say('メテオラ「ノクタールを たおしたのは おまえか。\nほしの ちからで ためして やろう！」');
 await battle('meteora',5);
}
function fieldMenu(){
 if(busy||state!=='field'||mv)return;
 busy=true;(async()=>{
  while(true){
   const i=await choose(['つよさ','じゅもん','どうぐ','ずかん','もくひょう','とじる'],{cols:2});
   if(i===0){
    let who=members()[0];
    if(P.pals.length){const ms=members();const k=await choose([...ms.map(m=>m.name),'もどる']);if(k>=ms.length)continue;who=ms[k]}
    if(who.hero)await say(`${P.star?'ほしの ':''}ゆうしゃ　Lv ${P.lv}　つぎのLvまで ${P.lv>=20?'-':NEED[P.lv+1]-P.exp}\nHP ${P.hp}/${P.mhp}　MP ${P.mp}/${P.mmp}\nこうげき ${atk()}　しゅび ${def()}　すばやさ ${P.agi}\n${WEAPONS[P.w].n} ／ ${ARMORS[P.a].n}`);
    else await say(palInfo(who.o));
   }
   else if(i===1){const hs=SPELLS.filter(s=>P.lv>=s.lv&&(s.k==='heal'||s.k==='full'));
    if(!hs.length){await say('まだ じゅもんを おぼえていない。')}
    else{const k=await choose([...hs.map(s=>({t:s.n,s:'MP'+s.mp})),'もどる']);
     if(k<hs.length){const s=hs[k];if(P.mp<s.mp)await say('MPが たりない！');else{const t=await pickAlly();if(t){P.mp-=s.mp;const h=healOn(t,healAmt(s,t));SE.heal();updStat();await say(`ゆうしゃは ${s.n}を となえた！\n${t.name}の HPが ${h} かいふくした！`)}}}}}
   else if(i===2){if(P.herb<=0)await say('なにも もっていない。');
    else{const k=await choose([{t:'やくそう',s:'×'+P.herb},'もどる']);if(k===0){const t=await pickAlly();if(t){P.herb--;const h=healOn(t,rnd(22,30));SE.heal();updStat();await say(`やくそうを つかった！\n${t.name}の HPが ${h} かいふくした！`)}}}}
   else if(i===3){await dexOpen()}
   else if(i===4){await say(goalText())}
   else break;
   updStat();
  }
  hideMsg();save();busy=false;
 })();
}
const healAmt=(s,t)=>s.k==='full'?t.o.mhp:rnd(18,24)+P.lv*3;
function healOn(t,h){const b=t.o.hp;t.o.hp=Math.min(t.o.mhp,t.o.hp+h);return t.o.hp-b}

/* ---------- バトル ---------- */
const SHINY_P=1/64; // 色ちがいが でる かくりつ
let nextShiny=false; // テスト用: つぎの せんとうを 色ちがいに
async function battle(id,zone){
 const d=EN[id];
 const sh=!!PALS[id]&&(nextShiny||Math.random()<SHINY_P);nextShiny=false;
 B={zone,boss:!!d.big,final:id==='boss',e:{id,...d,hp:d.hp,alpha:1,flash:0,pop:0,stun:0,sh},fx:[],shake:0,red:0,white:0};
 if(sh){B.e.exp*=3;B.e.g*=3}
 const dx=dexOf(id);dx.s=(dx.s||0)+1;if(sh)dx.shs=1;
 SE.enc();
 // エンカウント演出
 for(let i=0;i<3;i++){flashEl(true);await wait(70);flashEl(false);await wait(70)}
 state='battle';updStat();statEl.style.display='grid';
 if(sh){SE.shiny();await say(`おや？ いろの ちがう\n${d.name}が あらわれた！`)}
 else await say(`${d.name}が あらわれた！`);
 const e=B.e;let result=null;
 while(!result){
  updStat();
  if(P.hp>0){
   show('ゆうしゃは どうする？');
   const cmd=await choose(['たたかう','じゅもん','どうぐ','にげる'],{cols:2,withMsg:true});
   let acted=true;
   if(cmd===0){
    await say('ゆうしゃの こうげき！');
    if(Math.random()<1/24){SE.crit();B.white=.7;B.fx.push({k:'slash',t:0,d:.4});const dm=Math.max(1,Math.floor(atk()*(.9+Math.random()*.2)));await wait(250);await hitEnemy(dm,'かいしんの いちげき！\n');}
    else{B.fx.push({k:'slash',t:0,d:.35});SE.hit();await wait(250);await hitEnemy(dmgCalc(atk(),e.def),'');}
   }else if(cmd===1){
    const ls=SPELLS.filter(s=>P.lv>=s.lv);
    if(!ls.length){await say('まだ じゅもんを おぼえていない。');acted=false}
    else{const k=await choose([...ls.map(s=>({t:s.n,s:'MP'+s.mp,off:P.mp<s.mp})),'もどる']);
     if(k>=ls.length)acted=false;
     else{const s=ls[k];
      if(P.mp<s.mp){await say('MPが たりない！');acted=false}
      else if(s.k==='atk'){P.mp-=s.mp;updStat();SE.spell();await say(`ゆうしゃは ${s.n}を となえた！`);
       B.fx.push({k:s.fx,t:0,d:.7});if(s.fx==='bolt'){B.white=.6}SE.fire();await wait(500);await hitEnemy(rnd(s.min,s.max),'')}
      else{const t=await pickAlly();
       if(!t)acted=false;
       else{P.mp-=s.mp;SE.spell();await say(`ゆうしゃは ${s.n}を となえた！`);const h=healOn(t,healAmt(s,t));B.fx.push({k:'heal',t:0,d:.8});SE.heal();updStat();await say(`${t.name}の HPが ${h} かいふくした！`)}}}}
   }else if(cmd===2){
    if(P.herb<=0){await say('どうぐを なにも もっていない。');acted=false}
    else{const k=await choose([{t:'やくそう',s:'×'+P.herb},'もどる']);
     const t=k===0?await pickAlly():null;
     if(!t)acted=false;else{P.herb--;await say('ゆうしゃは やくそうを つかった！');const h=healOn(t,rnd(22,30));B.fx.push({k:'heal',t:0,d:.8});SE.heal();updStat();await say(`${t.name}の HPが ${h} かいふくした！`)}}
   }else{
    if(B.boss){await say('しかし まわりこまれてしまった！')}
    else{const ch=Math.max(.25,Math.min(.92,.55+(P.agi-e.agi)*.04));
     if(Math.random()<ch){SE.run();await say(P.pals.length?'ゆうしゃたちは にげだした！':'ゆうしゃは にげだした！');result='run'}
     else await say('しかし まわりこまれてしまった！')}
   }
   if(result)break;
   if(!acted)continue;
  }
  // なかまのターン
  for(const p of P.pals){if(e.hp<=0)break;if(p.hp>0)await palAct(p)}
  if(e.hp<=0){result='win';break}
  // 敵のターン
  if(e.stun>0){e.stun--;await say(`${e.name}は しびれて うごけない！`)}
  else await enemyTurn();
  if(allDown()){result='lose';break}
 }
 if(result==='win')await victory();
 else if(result==='lose')await defeat();
 statEl.style.display='none';hideMsg();if(state==='battle')state='field';steps=0;save();
}
async function palAct(p){
 const e=B.e,b=PALS[p.id],sk=b.sk,nm=palName(p);
 const alive=members().filter(m=>m.o.hp>0);
 const weak=alive.filter(m=>m.o.hp<m.o.mhp*.5).sort((a,c)=>a.o.hp/a.o.mhp-c.o.hp/c.o.mhp);
 const amt=()=>Math.floor((sk.b+p.lv*sk.m)*(.9+Math.random()*.2));
 if(sk.k==='heal'||sk.k==='healall'){
  if(weak.length&&Math.random()<.8){
   await say(`${nm}の ${sk.n}！`);B.fx.push({k:'heal',t:0,d:.8});SE.heal();
   if(sk.k==='heal'){const t=weak[0],h=healOn(t,amt());updStat();await say(`${t.name}の HPが ${h} かいふくした！`)}
   else{const h=amt();alive.forEach(m=>healOn(m,h));updStat();await say('みんなの HPが かいふくした！')}
   return}
 }else if(Math.random()<.35){
  await say(`${nm}の ${sk.n}！`);
  if(sk.k==='multi'){for(let i=0;i<2&&e.hp>0;i++){B.fx.push({k:'slash',t:0,d:.3});SE.hit();await wait(150);await hitEnemy(dmgCalc(p.atk,e.def),'')}}
  else if(sk.k==='power'){B.fx.push({k:'slash',t:0,d:.4});B.shake=8;SE.crit();await wait(200);await hitEnemy(dmgCalc(Math.floor(p.atk*sk.mul),e.def),'')}
  else{B.fx.push({k:sk.fx,t:0,d:.7});SE.fire();await wait(400);await hitEnemy(amt(),'');
   if(sk.k==='stun'&&e.hp>0&&Math.random()<(B.boss?.15:.45)){e.stun=1;await say(`${e.name}は しびれた！`)}}
  return}
 await say(`${nm}の こうげき！`);
 B.fx.push({k:'slash',t:0,d:.3});SE.hit();await wait(200);
 await hitEnemy(dmgCalc(p.atk,e.def),'');
}
function flashEl(on){$('#screen').style.filter=on?'invert(1)':'none'}
function dmgCalc(a,d){const b=(a-d/2)/2;let dm=Math.floor(b*(.85+Math.random()*.3));if(dm<1)dm=Math.random()<.5?1:0;return dm}
async function hitEnemy(dm,pre){
 const e=B.e;
 if(dm<=0){await say(pre+`ミス！ ${e.name}に ダメージを あたえられない！`);return}
 e.hp-=dm;e.flash=.5;
 await say(pre+`${e.name}に ${dm}の ダメージ！`);
}
function pickTarget(){const al=members().filter(m=>m.o.hp>0),w=al.map(m=>m.hero?2:1);let r=Math.random()*w.reduce((a,b)=>a+b,0);for(let i=0;i<al.length;i++){r-=w[i];if(r<0)return al[i]}return al[0]}
async function enemyTurn(){
 const e=B.e;
 await wait(150);
 let doubled=B.boss&&e.hp<EN[e.id].hp/2&&Math.random()<.35;
 for(let n=0;n<(doubled?2:1);n++){
  if(allDown())return;
  if(n===1)await say(`${e.name}は いかりくるっている！`);
  if(e.sp&&Math.random()<e.sp.r){
   if(e.sp.fx==='fire'){B.fx.push({k:'efire',t:0,d:.7});SE.fire()}
   if(e.sp.fx==='bolt'){B.white=.8;SE.fire()}
   if(e.sp.fx==='star'){B.fx.push({k:'star',t:0,d:.9});B.white=.5;SE.fire()}
   await say(`${e.name}は ${e.sp.t}`);
   if(e.sp.all){for(const m of members().filter(m=>m.o.hp>0))await hurt(m,rnd(e.sp.min,e.sp.max))}
   else await hurt(pickTarget(),rnd(e.sp.min,e.sp.max));
  }else{
   e.pop=.12;setTimeout(()=>e.pop=0,180);
   const t=pickTarget();
   await say(`${e.name}の こうげき！`);
   if(Math.random()<1/16){await say(`${t.name}は ひらりと みを かわした！`);continue}
   await hurt(t,dmgCalc(e.atk,defOf(t)));
  }
 }
}
async function hurt(m,dm){
 if(dm<=0){await say(`ミス！ ${m.name}は ダメージを うけない！`);return}
 m.o.hp=Math.max(0,m.o.hp-dm);SE.hurt();B.shake=m.hero?14:7;B.red=m.hero?1:.5;updStat();
 await say(`${m.name}は ${dm}の ダメージを うけた！`);
 if(m.o.hp<=0)await say(m.hero?'ゆうしゃは たおれてしまった！':`${m.name}は ちからつきた……`);
}
async function victory(){
 const e=B.e;
 let fadeOut=setInterval(()=>{e.alpha-=.06;if(e.alpha<=0){e.alpha=0;clearInterval(fadeOut)}},30);
 if(B.final){SE.win();{const dx=dexOf('boss');dx.k=(dx.k||0)+1}await say('ノクタールを たおした！');await ending();return}
 SE.win();
 {const dx=dexOf(e.id);dx.k=(dx.k||0)+1}
 if(e.id==='meteora'){P.star=true;fullHeal();SE.lv();await say('メテオラを たおした！');
  await say('メテオラ「みごとだ……ちいさな ゆうしゃよ。\nおまえこそ ほしの ゆうしゃだ」');
  await say('ゆうしゃは「ほしの ゆうしゃ」の\nしょうごうを てにいれた！');save();return}
 await say(`${e.name}を やっつけた！`);
 P.exp+=e.exp;P.gold+=e.g;
 await say(`けいけんち ${e.exp}ポイント かくとく！\n${e.g}ゴールドを てにいれた！`);
 while(P.lv<20&&P.exp>=NEED[P.lv+1]){
  P.lv++;SE.lv();
  const g={hp:rnd(4,7),mp:rnd(2,3),str:rnd(2,3),vit:rnd(1,2),agi:rnd(1,2)};
  P.mhp+=g.hp;P.mmp+=g.mp;P.str+=g.str;P.vit+=g.vit;P.agi+=g.agi;if(P.hp>0)P.hp+=g.hp;P.mp+=g.mp;updStat();
  await say(`ゆうしゃの レベルが ${P.lv}に あがった！`);
  await say(`さいだいHP +${g.hp}　さいだいMP +${g.mp}\nちから +${g.str}　みのまもり +${g.vit}\nすばやさ +${g.agi}`);
  for(const s of SPELLS)if(s.lv===P.lv){SE.spell();await say(`${s.n}を おぼえた！`)}
 }
 for(const p of P.pals){p.exp+=e.exp;await palLvUp(p)}
 const gd=GUARDS.find(g=>g.id===e.id);
 if(gd){P.mb[e.id]=true;SE.lv();await say(gd.ok)}
 // たおれた なかまは HP1で おきあがる
 members().forEach(m=>{if(m.o.hp<=0)m.o.hp=1});
 // なかまに なりたがる？
 const jz=Math.min(3,B.zone);
 if(PALS[e.id]&&Math.random()<(e.sh?.6:JOIN[jz][2])){
  clearInterval(fadeOut);
  await wait(400);
  fadeOut=setInterval(()=>{e.alpha+=.08;if(e.alpha>=1){e.alpha=1;clearInterval(fadeOut)}},30);
  await wait(500);
  SE.spell();
  await say(`なんと ${e.name}が おきあがり\nなかよく なりたそうに こちらを みている！`);
  show(`${e.name}を なかまに しますか？`);
  const k=await choose(['なかまに する','しない'],{withMsg:true});
  if(k===0){
   const p=makePal(e.id,jz,e.sh);
   {const dx=dexOf(e.id);dx.j=1;if(e.sh)dx.shj=1}
   SE.lv();
   if(P.pals.length<MAXPAL){P.pals.push(p);updStat();await say(`${palName(p)}が なかまに くわわった！`)}
   else{P.box.push(p);await say(`${palName(p)}が なかまに なった！\nなかまが いっぱいなので\nまちの ぼくじょうへ おくられた。`)}
   await dexReward();
  }else{
   fadeOut=setInterval(()=>{e.alpha-=.06;if(e.alpha<=0){e.alpha=0;clearInterval(fadeOut)}},30);
   await say(`${e.name}は さみしそうに さっていった。`);
  }
 }
}
async function defeat(){
 SE.dead();
 await say(P.pals.length?'ゆうしゃたちは ぜんめつした……':'ゆうしゃは たおれてしまった……');
 await say('めのまえが まっくらに なった……');
 hideMsg();statEl.style.display='none';await fade();
 const hm=TPOS[P.home]||TOWN;P.gold=Math.floor(P.gold/2);fullHeal();P.x=hm.x+1;P.y=hm.y;P.dir=2;resetTrail();state='field';
 await say('きがつくと '+TOWNS[TPOS[P.home]?P.home:'T'].name+'の まえに いた。\nゴールドが はんぶんに なってしまった。');
 hideMsg();save();
}
async function ending(){
 P.boss=true;save();
 await say('くらやみが はれて いく……');
 await say('せかいに ひかりが もどった！');
 hideMsg();statEl.style.display='none';
 state='end';endT=0;
 await new Promise(r=>{endRes=r});
 state='field';P.x=CASTLE.x;P.y=CASTLE.y+2;resetTrail();save();
 await say('そのとき そらから ほしのかけらが 5つ\nせかいの どこかへ おちていった……');
 await say('(たからばこに はいって いるらしい。\nメニューの「もくひょう」で ばしょが わかるよ)');hideMsg();
}
let endT=0,endRes=null;
function drawEnd(T){
 endT+=1/60;
 let g=c.createLinearGradient(0,0,0,VW);g.addColorStop(0,'#ffcf7a');g.addColorStop(.7,'#9fe0ff');c.fillStyle=g;c.fillRect(0,0,VW,VW);
 c.fillStyle='#6fc24e';c.fillRect(0,262,VW,90);
 c.textAlign='center';c.fillStyle='#fff';c.font='900 30px "Hiragino Maru Gothic ProN",sans-serif';c.lineWidth=7;c.strokeStyle=OL;
 c.strokeText('へいわが もどった！',VW/2,70);c.fillText('へいわが もどった！',VW/2,70);
 c.font='700 15px "Hiragino Maru Gothic ProN",sans-serif';c.fillStyle=OL;c.fillText(`Lv ${P.lv} の ちいさなゆうしゃ、ありがとう`,VW/2,104);
 const ids=['poteri','chupi','moku','homu','kurage','iwa','munya','kujira'];
 ids.forEach((id,i)=>{const x=((i*52+endT*40)%(VW+80))-40;c.save();c.translate(x,236+Math.sin(T*4+i)*6);c.scale(.32,.32);MON[id](T+i);c.restore()});
 if(endT>2){c.fillStyle=OL;c.font='700 14px sans-serif';c.globalAlpha=.5+.5*Math.sin(T*4);c.fillText('A で つづける',VW/2,330);c.globalAlpha=1}
}

/* ---------- タイトル画面 ---------- */
async function titleMenu(){
 const sv=load();
 const opts=sv?['つづきから','はじめから']:['はじめから'];
 const i=await choose(opts);
 if(sv&&i===0){P=Object.assign((newP(),P),sv);P.pals=P.pals||[];P.box=P.box||[];P.mb=P.mb||{};P.dex=P.dex||{};P.chest=P.chest||{};P.home=P.home||'T';P.visit=P.visit||{T:1};dexFill();resetTrail()}
 else{if(sv){show('いまの きろくは きえてしまいます。\nほんとうに はじめから？');const k=await choose(['はい','いいえ'],{withMsg:true});hideMsg();if(k!==0)return titleMenu()}
  newP();state='field';busy=true;
  await say('まおう ノクタールが せかいを\nくらやみで つつもうと している……');
  await say('ちいさな ゆうしゃよ。\nまちで そうびを ととのえ\nきたの しろを めざすのだ！');
  hideMsg();save();busy=false;return}
 state='field';
}

/* ---------- ループ ---------- */
let last=performance.now();
function loop(now){
 const dt=Math.max(0,Math.min(.05,(now-last)/1000)); // 1 コマ目は負になりうる (落とし穴の表)
last=now;const T=now/1000;
 c.setTransform(cv.width/VW,0,0,cv.height/VW,0,0);
 if(state==='title')drawTitle(T);
 else if(state==='field'){
  if(mv){mv.t+=dt/.16;if(mv.t>=1){P.x=mv.tx;P.y=mv.ty;const f=mv.from;trail=[f,...trail].slice(0,MAXPAL);mv=null;onArrive(f)}}
  if(!mv&&!busy&&held>=0)tryStep(held);
  drawField(T);
  if(!busy&&!mv){updStat();statEl.style.display='grid'}
  }
 else if(state==='battle')drawBattle(T);
 else if(state==='end')drawEnd(T);
 else if(state==='dex')drawDex(T);
 goldEl.style.display=inTown?'block':'none';if(inTown){const g=`もちきん ${P.gold} G`;if(goldEl.textContent!==g)goldEl.textContent=g}
 requestAnimationFrame(loop);
}

/* ---------- 入力 ---------- */
const joy=$('#joy');let joyId=null,lastMenuDir=-1,holdLock=false,scrId=null;
function vecDir(x,y,dead){if(Math.hypot(x,y)<dead)return -1;return Math.abs(x)>Math.abs(y)?(x>0?1:3):(y>0?2:0)}
function setDir(d){joy.dataset.d=d;
 if(state==='dex'&&!menuRes&&!tapRes){held=-1;if(d>=0&&d!==lastMenuDir)dexMove(d);lastMenuDir=d;return}
 if(menuRes){held=-1;if(d>=0&&d!==lastMenuDir)menuMove(d);lastMenuDir=d;return}
 held=holdLock?-1:d}
function joyDir(e){const r=joy.getBoundingClientRect();return vecDir(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,r.width*.1)}
joy.addEventListener('pointerdown',e=>{e.preventDefault();ac();try{joy.setPointerCapture(e.pointerId)}catch(_){}joyId=e.pointerId;holdLock=false;lastMenuDir=-1;setDir(joyDir(e))});
joy.addEventListener('pointermove',e=>{if(e.pointerId===joyId)setDir(joyDir(e))});
const joyUp=e=>{if(e.pointerId!==joyId)return;joyId=null;joy.dataset.d=-1;held=-1;lastMenuDir=-1};
joy.addEventListener('pointerup',joyUp);joy.addEventListener('pointercancel',joyUp);
function pressA(){ac();if(state==='end'&&endT>2&&endRes){const r=endRes;endRes=null;r();return}if(menuRes){pick(menuSel);return}advance()}
function pressB(){ac();if(state==='dex'&&dexRes&&!tapRes&&!menuRes){SE.cur();dexRes();return}if(menuRes){const n=menuItems.length;pick(n-1);return}if(state==='field')fieldMenu()}
for(const[id,f]of[['#bA',pressA],['#bB',pressB]]){const el=$(id);
 el.addEventListener('pointerdown',e=>{e.preventDefault();el.classList.add('on');f()});
 const up=()=>el.classList.remove('on');el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('pointerleave',up)}
// がめんを おしても あるける(ゆびの ほうへ)
const scr=$('#screen');
function scrDir(e){const r=scr.getBoundingClientRect();return vecDir(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,r.width*.05)}
scr.addEventListener('pointerdown',e=>{ac();if(e.target.closest('#menu'))return;if(state==='end'){pressA();return}
 if(state==='dex'&&!tapRes&&!menuRes){const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*VW,y=(e.clientY-r.top)/r.height*VW;
  for(let i=Math.floor(dexSel/DPG)*DPG;i<Math.min(DEX.length,Math.floor(dexSel/DPG)*DPG+DPG);i++){const q=dexCell(i);if(x>=q.x&&x<q.x+DCW-6&&y>=q.y&&y<q.y+DCH-6){if(i!==dexSel){dexSel=i;SE.cur()}return}}return}
 if(state==='field'&&!busy&&!menuRes&&!tapRes){try{scr.setPointerCapture(e.pointerId)}catch(_){}scrId=e.pointerId;holdLock=false;held=scrDir(e);return}
 advance()});
scr.addEventListener('pointermove',e=>{if(e.pointerId===scrId&&!holdLock)held=scrDir(e)});
const scrUp=e=>{if(e.pointerId!==scrId)return;scrId=null;held=-1};
scr.addEventListener('pointerup',scrUp);scr.addEventListener('pointercancel',scrUp);
const KM={ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3};
addEventListener('keydown',e=>{if(e.key in KM){e.preventDefault();if(state==='dex'&&!menuRes)dexMove(KM[e.key]);else if(menuRes)menuMove(KM[e.key]);else{holdLock=false;held=KM[e.key]}}else if(e.key==='z'||e.key==='Enter'||e.key===' ')pressA();else if(e.key==='x'||e.key==='Escape')pressB()});
addEventListener('keyup',e=>{if(KM[e.key]===held)held=-1});
document.addEventListener('gesturestart',e=>e.preventDefault());

resize();requestAnimationFrame(loop);
titleMenu();
window.__app={state:()=>state,P:()=>P,busy:()=>busy,menu:()=>menuItems.map(o=>typeof o==='string'?o:o.t),menuOpen:()=>!!menuRes,save:()=>save(),dexSel:()=>dexSel,shiny:()=>{nextShiny=true},battle:(id,z)=>{busy=true;return battle(id,z).then(()=>{busy=false})},enemy:()=>B&&B.e,tint:v=>{TINT={h:120};const r=tintCol(v);TINT=null;return r},dex:()=>P.dex,chests:()=>CHESTS,kakera:()=>kakera(),goal:()=>goalText(),tile:(x,y)=>tile(x,y),spots:()=>({town:TOWN,towns:TPOS,castle:CASTLE,guards:GUARDS.map(g=>({x:g.x,y:g.y}))}),region:(x,y)=>regionAt(x,y),gate:()=>{busy=true;return starGate().then(()=>{hideMsg();busy=false})}}; // テストから中をのぞく入口
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
