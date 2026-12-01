import{test}from'node:test';import assert from'node:assert/strict';
import{runBoundedLoads}from'../assets/scripts/core/BoundedLoadQueue.ts';
test('resource queue limits in-flight work and preserves resource slot order',async()=>{
 let active=0,peak=0;const order:number[]=[];
 const result=await runBoundedLoads(Array.from({length:8},(_,i)=>async()=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,(8-i)*2));active--;order.push(i);return i*10;}),3);
 assert.equal(peak,3);assert.equal(active,0);assert.deepEqual(result,[0,10,20,30,40,50,60,70]);assert.notDeepEqual(order,[0,1,2,3,4,5,6,7]);
});
test('failed resource job settles the started queue and rejects without losing later jobs',async()=>{
 const done:number[]=[];await assert.rejects(runBoundedLoads([async()=>{throw Error('broken asset');},async()=>{done.push(1);return 1;},async()=>{done.push(2);return 2;}],2),/broken asset/);assert.deepEqual(done,[1,2]);assert.deepEqual(await runBoundedLoads([],3),[]);await assert.rejects(runBoundedLoads([],0),/concurrency/);
});
