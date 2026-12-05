export function clamp(value,min,max){const n=Number(value);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):min;}
export function safeColor(value){const color=String(value||'#ffffff');return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(color)?color:'#ffffff';}
export function cleanShapes(input){
 if(!Array.isArray(input))return [];
 if(input.length>200)throw Object.assign(new Error('Board is limited to 200 shapes for AI requests'),{status:400});
 return input.map((shape,index)=>({id:`ai-${Date.now()}-${index}`,type:['rect','ellipse','text','sticky','frame','image','line'].includes(shape?.type)?shape.type:'rect',name:String(shape?.name||'AI shape').slice(0,80),x:clamp(shape?.x,0,10000),y:clamp(shape?.y,0,10000),w:clamp(shape?.w,1,4000),h:clamp(shape?.h,1,4000),rotation:0,fill:safeColor(shape?.fill),stroke:'#c7cdd5',strokeWidth:1,opacity:1,cornerRadius:8,text:String(shape?.text||'').slice(0,1000),fontSize:clamp(shape?.fontSize,8,96),fontFamily:'Inter',parentId:'',locked:false,hidden:false}));
}
