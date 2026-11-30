
function createMotion($){
let ready=false;
const fluidMotion=()=>!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fluidEase='cubic-bezier(.22,1,.36,1)';
const fluidAmounts=new Set(['grand','baseTotal','bonusTotal','pay1','pay2','percentBaseAmount','percentAmount','nightTotal','dayPreview']);
const fluidAnimations=new WeakMap();
function fluidAnimate(el,frames,duration=350){
 if(!fluidMotion()||!el?.animate||!el.getClientRects().length)return;
 try{fluidAnimations.get(el)?.cancel();const a=el.animate(frames,{duration,easing:fluidEase});fluidAnimations.set(el,a);a.onfinish=a.oncancel=()=>{if(fluidAnimations.get(el)===a)fluidAnimations.delete(el)}}catch(e){}
}
function setText(id,value){const el=$(id),before=el.textContent;if(id==='grand'){const text=String(value),match=/^(.*?)\s*₽$/.exec(text);if(match){const digits=match[1];el.querySelector('.amt-num').textContent=digits;el.querySelector('.amt-cur').textContent=' ₽';const units=Array.from(digits).reduce((n,c)=>n+(/[0-9]/.test(c)?0.67:0.35),0)+0.48;el.style.setProperty('--amount-units',String(Math.max(1,units)));}else{el.querySelector('.amt-num').textContent=text;el.querySelector('.amt-cur').textContent='';}}else el.textContent=value;
 if(fluidAmounts.has(id)&&before&&before!==el.textContent&&ready){fluidAnimate(el,[{opacity:.55,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}])}
}

return {fluidMotion,fluidAnimate,setText,markReady(){ready=true}};
}

export { createMotion };
