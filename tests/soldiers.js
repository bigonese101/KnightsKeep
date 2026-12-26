const Sim=require('../src/sim.js');let stuck=0,bad=0;
for(let i=1;i<=200;i++){const S=Sim.create(i*31,'normal');for(const u of S.u){const k=S.x.occ[Sim.I(u.x|0,u.y|0)];if(k)stuck++}
 const k=Sim.route(S,0)[6];Sim.order(S,S.u.map(u=>u.id),k[0]+.5,k[1]+.5);for(let t=0;t<900;t++)Sim.step(S);if(S.u.some(u=>Math.hypot(u.x-k[0]-.5,u.y-k[1]-.5)>1.8))bad++}
console.log('start inside a building:',stuck,'| maps where soldiers failed to arrive:',bad,'of 200');
