/** Resource ordering is stable; only the number of outstanding jobs is bounded.
 * Failed jobs reject after all started work settles, so callers keep ownership. */
export async function runBoundedLoads<T>(jobs:Array<()=>Promise<T>>,limit=3):Promise<T[]>{
 if(!Number.isInteger(limit)||limit<1)throw new Error('Invalid load concurrency');
 const results:T[]=new Array(jobs.length);let next=0;const failures:unknown[]=[];
 async function worker():Promise<void>{while(next<jobs.length){const i=next++;try{results[i]=await jobs[i]();}catch(e){failures.push(e);}}}
 await Promise.all(Array.from({length:Math.min(limit,jobs.length)},()=>worker()));
 if(failures.length)throw failures[0];return results;
}
