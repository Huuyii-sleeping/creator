import {type Bounds2D} from "./CourtLayout";

export function subtractGroundRegions(regions: readonly Bounds2D[], exclusions: readonly Bounds2D[]): Bounds2D[] {
  let result = [...regions];
  for (const cut of exclusions) {
    const next: Bounds2D[] = [];
    for (const a of result) {
      const west=Math.max(a.west,cut.west),east=Math.min(a.east,cut.east);
      const north=Math.max(a.north,cut.north),south=Math.min(a.south,cut.south);
      if(west>=east||north>=south){next.push(a);continue;}
      next.push(...[
        {west:a.west,east:a.east,north:a.north,south:north},
        {west:a.west,east:a.east,north:south,south:a.south},
        {west:a.west,east:west,north,south},{west:east,east:a.east,north,south},
      ].filter(r=>r.east-r.west>1e-6&&r.south-r.north>1e-6));
    }
    result=next;
  }
  return result;
}

// Keep every covered point, but give overlapping road junctions just one top face.
export function unionGroundRegions(bounds: readonly Bounds2D[]): Bounds2D[] {
  const result: Bounds2D[] = [];
  for (const boundsToAdd of bounds) {
    let additions = [boundsToAdd];
    for (const existing of result) {
      const next: Bounds2D[] = [];
      for (const a of additions) {
        const west = Math.max(a.west, existing.west), east = Math.min(a.east, existing.east);
        const north = Math.max(a.north, existing.north), south = Math.min(a.south, existing.south);
        if (west >= east || north >= south) {next.push(a); continue;}
        next.push(...[
          {west:a.west, east:a.east, north:a.north, south:north},
          {west:a.west, east:a.east, north:south, south:a.south},
          {west:a.west, east:west, north, south},
          {west:east, east:a.east, north, south},
        ].filter(r => r.east-r.west > 1e-6 && r.south-r.north > 1e-6));
      }
      additions = next;
    }
    result.push(...additions);
  }
  return result;
}

export function groundSurfaceMeshData(regions: readonly Bounds2D[], height = 0): {
  positions: number[]; normals: number[]; uvs: number[]; indices: number[];
} {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (const b of regions) {
    const n = positions.length / 3, w = b.east - b.west, d = b.south - b.north;
    positions.push(b.west,height,b.north, b.west,height,b.south, b.east,height,b.south, b.east,height,b.north);
    for (let i = 0; i < 4; i++) normals.push(0,1,0);
    uvs.push(0,0, 0,d, w,d, w,0);
    indices.push(n,n+1,n+2, n,n+2,n+3);
  }
  return {positions,normals,uvs,indices};
}

// Short triangles keep Ammo raycasts and capsule contacts stable on large campus aprons.
export function tileGroundRegions(regions:readonly Bounds2D[],span=8):Bounds2D[]{
  if(!Number.isFinite(span)||span<=0)throw new RangeError("Ground tile span must be positive");
  const tiles:Bounds2D[]=[];
  for(const b of regions)for(let x=b.west;x<b.east;x+=span)for(let z=b.north;z<b.south;z+=span)
    tiles.push({west:x,east:Math.min(x+span,b.east),north:z,south:Math.min(z+span,b.south)});
  return tiles;
}
