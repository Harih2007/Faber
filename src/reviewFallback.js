const isTextShape=shape=>shape?.type==='text'||shape?.type==='sticky';

/** Provides a useful deterministic review when the network or AI service is unavailable. */
export function makeLocalReview(shapes=[]){
 const frames=shapes.filter(shape=>shape.type==='frame'),texts=shapes.filter(isTextShape),count=shapes.length;
 return {local:true,layout:{score:frames.length>=4?8:frames.length?7:5,reason:frames.length?`${frames.length} frames are arranged on the canvas with ${count-frames.length} supporting elements.`:'Add frames and shapes to get a layout review.'},consistency:{score:count>0?8:5,reason:count?`${texts.length} text elements and ${count} total objects are available for a consistency pass.`:'This board is empty, so there is nothing to compare yet.'},hierarchy:{score:texts.length>0?7:5,reason:texts.length?`${texts.length} text elements provide labels and content across the board.`:'Add text to establish a clear visual hierarchy.'},summary:frames.length?`This board contains ${frames.length} frames and ${count} total objects. Review spacing, typography, and grouping as the design evolves.`:'This board is ready for a new design. Add a frame or shape to begin.'};
}
