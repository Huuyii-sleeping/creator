import assert from "node:assert/strict";
import test from "node:test";
import {appendEntranceShrub} from "../assets/scripts/world/CampusTeachingCEntranceFoliage.ts";

test("entrance leaves stay inside the existing bed and below its collision canopy",()=>{
  for(let seed=0;seed<101;seed++){
    const groups=Array.from({length:3},()=>({positions:[] as number[],indices:[] as number[]}));
    // Shrub centre is at least .42m from the inside face of an existing kerb.
    appendEntranceShrub(groups,0,.81,0,.42,.51,seed);
    for(const g of groups){
      assert.ok(g.positions.every(Number.isFinite));
      assert.ok(g.indices.every(i=>i>=0&&i<g.positions.length/3));
      for(let i=0;i<g.positions.length;i+=3){
        assert.ok(Math.abs(g.positions[i])<.51&&Math.abs(g.positions[i+2])<.51);
        assert.ok(g.positions[i+1]>.3&&g.positions[i+1]<1.35);
      }
      for(let i=0;i<g.indices.length;i+=6){
        const front=g.indices.slice(i,i+3).map(k=>g.positions.slice(k*3,k*3+3));
        const back=g.indices.slice(i+3,i+6).map(k=>g.positions.slice(k*3,k*3+3));
        assert.deepEqual(back,[front[0],front[2],front[1]],"back faces use separate vertices and reverse winding");
      }
    }
  }
});
