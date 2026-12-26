// Simulated player, to tune difficulty
const S_=typeof Sim!=='undefined'?Sim:require('../src/sim.js');const {N,B,TOWERS}=S_;
function bot(S,style){
 const c=N/2;let think=0,log=[];
 const cnt=t=>S.b.filter(b=>b.type===t).length;
 function spot(type,score){let best=null;for(let y=0;y<N;y++)for(let x=0;x<N;x++){if(S_.canPlace(S,type,x,y))continue;const s=score(x,y);if(s!==null&&(!best||s>best[0]))best=[s,x,y];}if(best)S_.place(S,type,best[1],best[2]);return !!best}
 const dist=(x,y)=>Math.hypot(x+.5-c,y+.5-c);
 const onroad=(x,y,s=1)=>S_.roadside(S,x,y,s)&&!S.road[S_.I(x,y)];
 function extend(tx,ty){ // build road toward target
  let best=null;for(let k=0;k<N*N;k++)if(S.x.linked[k]){const x=k%N,y=k/N|0,d=Math.abs(x-tx)+Math.abs(y-ty);if(!best||d<best[0])best=[d,x,y]}
  let[,x,y]=best;let g=0;while(Math.abs(x-tx)+Math.abs(y-ty)>1&&g++<14){if(Math.abs(x-tx)>Math.abs(y-ty))x+=Math.sign(tx-x);else y+=Math.sign(ty-y);S_.place(S,'road',x,y)}}
 const home=(x,y)=>onroad(x,y)?-dist(x,y)-(S.road[S_.I(x,y)]?9:0):null;
 let roadN=0;
 return function(){
  think-=.05;if(think>0)return;think=style.slow||2;
  if(!style.act)return;const e=S.x.eco,rt=S_.gatesFor(S.day).map(g=>S_.route(S,g));
  const twr=S.b.filter(b=>TOWERS.includes(b.type)).length;
  const res=(type,t)=>{let b=null;for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(!S_.canPlace(S,type,x,y)){const n=S_.inReach(S,x,y,2,t);const s=Math.min(9,n)-dist(x,y)*.7;if(!b||s>b[0])b=[s,x,y]}if(b){if(!onroad(b[1],b[2]))extend(b[1],b[2]);S_.place(S,type,b[1],b[2])}};
  if(cnt('lumber')<1){res('lumber',S_.TREE);return}
  const mk=S.b.find(b=>b.type==='market'&&b.staffed);if(mk&&S.gold>220){if(S.wood<60)S_.trade(S,mk,0);if(S.stone<60)S_.trade(S,mk,1)}
  if(S.wood<40&&cnt('lumber')<1+S.day/2&&e.idle>=2){res('lumber',S_.TREE);return}
  const wantT=style.towers(S.day);
  if(twr<wantT&&(e.idle>=1)){
   const type=cnt('arrow')<2?'arrow':cnt('cannon')<=cnt('arrow')/2?'cannon':cnt('frost')<cnt('cannon')/2?'frost':'arrow';
   const g=twr%rt.length,cells=rt[g].slice(-9,-2);
   if(spot(type,(x,y)=>{if(S.road[S_.I(x,y)])return null;let n=0;for(const[a,b]of cells)if(Math.hypot(a-x,b-y)<4)n++;return n-dist(x,y)*.15}))return;}
  if(e.foodCap-e.pop<4&&e.idle>=0){if(!spot('farm',(x,y)=>onroad(x,y,2)?-dist(x,y)*.6:null)&&S.gold>40&&S.wood>40)extend(4+Math.random()*26|0,4+Math.random()*26|0);return}
  if(cnt('quarry')<(S.day>5?2:1)&&e.idle>=3&&twr>=2){res('quarry',S_.ROCK);return}
  if(cnt('well')<1&&cnt('house')>=3){spot('well',(x,y)=>onroad(x,y)?S.b.filter(b=>b.type==='house'&&Math.max(Math.abs(b.x-x),Math.abs(b.y-y))<=4).length:null);return}
  if(cnt('market')<1&&cnt('house')>=5&&e.idle>2){spot('market',(x,y)=>onroad(x,y)?S.b.filter(b=>b.type==='house'&&Math.max(Math.abs(b.x-x),Math.abs(b.y-y))<=5).length:null);return}
  if(cnt('house')<4+S.day*1.5&&e.pop<e.foodCap){if(!spot('house',home)&&S.gold>40&&S.wood>30)extend(6+Math.random()*22|0,6+Math.random()*22|0);return}
  if(cnt('lumber')<2&&S.day>3&&e.idle>=2){res('lumber',S_.TREE);return}
  if(style.army&&cnt('barracks')<1&&S.day>=2){spot('barracks',(x,y)=>onroad(x,y,2)?-dist(x,y):null);return}
  if(style.army&&S.u.length<2+S.day){const b=S.b.find(b=>b.type==='barracks');if(b)S_.train(S,b,S.u.length%2?'archer':'footman')}
  if(S.day>3){const t=S.b.filter(b=>S_.upgradeCost(b)&&TOWERS.includes(b.type)).sort((a,b)=>a.level-b.level)[0];if(t&&S.gold>120)S_.upgrade(S,t)}
 }
}
function play(seed,diff,style){const S=S_.create(seed,diff),go=bot(S,style);while(!S.over&&S.t<3000){S_.step(S);go()}
 const e=S.x.eco;return{seed,diff,over:S.over,day:S.day,min:(S.t/60).toFixed(1),pop:e&&e.pop,peak:S.stats.peak,tw:S.b.filter(b=>TOWERS.includes(b.type)).length,gold:S.gold|0,wood:S.wood|0,stone:S.stone|0,keep:(S.b.find(b=>b.type==='keep')||{hp:0}).hp|0,lost:S.stats.lost}
}
const styles={idle:{act:false},lazy:{act:true,slow:6,towers:d=>d*.7},steady:{act:true,towers:d=>1+d*1.1,army:true},sharp:{act:true,slow:1,towers:d=>2+d*1.6,army:true}};
if(typeof process!=='undefined')for(const d of [process.argv[2]])for(const s in styles){const r=[];for(let i=1;i<=4;i++)r.push(play(i*77,d,styles[s]));console.log(d,s,r.map(x=>`${x.over||'-'}@${x.day} ${x.min}m pk${x.peak} tw${x.tw} g${x.gold}/w${x.wood}/s${x.stone} k${x.keep}`).join(' | '))}
