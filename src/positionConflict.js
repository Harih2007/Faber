/** True when distinct peers moved one shape away from the same starting position. */
export function hasPositionConflict(moves){
 if(new Set(moves.map(move=>move.client)).size<2)return false;
 const positions=new Set(moves.map(move=>`${move.value.x},${move.value.y}`));
 const bases=new Set(moves.map(move=>`${move.value.baseX},${move.value.baseY}`));
 return positions.size>1&&bases.size===1;
}
