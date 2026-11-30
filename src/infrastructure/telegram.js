
function createTelegramBridge(tg,root){
function applyViewport(){
 const full=Boolean(tg?.isFullscreen);
 root.classList.toggle('tg-fullscreen',full);
 const height=Math.min(window.innerHeight||Infinity,window.visualViewport?.height||Infinity,tg?.viewportHeight||Infinity);
 if(Number.isFinite(height)&&height>0)root.style.setProperty('--app-height',`${Math.round(height)}px`);
 const stable=Math.min(window.innerHeight||Infinity,tg?.viewportStableHeight||Infinity);
 const active=document.activeElement,typing=active?.matches?.('input,textarea,select')&&!!active.closest('dialog[open]');
 const dialogHeight=typing?Math.min(stable,window.visualViewport?.height||Infinity):stable;
 if(Number.isFinite(dialogHeight)&&dialogHeight>0)root.style.setProperty('--dialog-height',`${Math.round(dialogHeight)}px`);
 const topInset=full?Math.max((Number(tg?.safeAreaInset?.top)||0)+(Number(tg?.contentSafeAreaInset?.top)||0),tg?.platform==='ios'?100:80):Math.max(Number(tg?.safeAreaInset?.top)||0,Number(tg?.contentSafeAreaInset?.top)||0);
 root.classList.toggle('compact-dialog',Number.isFinite(dialogHeight)&&dialogHeight-topInset<480);
 for(const side of ['top','bottom','left','right']){
  const system=Math.max(0,Number(tg?.safeAreaInset?.[side])||0);
  const content=Math.max(0,Number(tg?.contentSafeAreaInset?.[side])||0);
  const inset=full?system+content:Math.max(system,content);
  const fallback=full&&side==='top'?(tg?.platform==='ios'?100:80):0;
  root.style.setProperty(`--safe-${side}`,`max(env(safe-area-inset-${side},0px), ${inset}px, ${fallback}px)`);
 }
}
applyViewport();
window.addEventListener('resize',applyViewport);
window.visualViewport?.addEventListener('resize',applyViewport);
for(const event of ['viewportChanged','fullscreenChanged','fullscreenFailed','safeAreaChanged','contentSafeAreaChanged','activated']){
 try{tg?.onEvent?.(event,applyViewport)}catch(e){}
}
try{tg?.ready();tg?.expand()}catch(e){}
try{if(tg?.isVersionAtLeast?.('7.7'))tg.disableVerticalSwipes()}catch(e){}
try{if(tg?.isVersionAtLeast?.('8.0')&&!tg.isFullscreen)tg.requestFullscreen()}catch(e){}
applyViewport();
function fluidHaptic(kind='selection'){try{const h=tg?.HapticFeedback;if(kind==='selection')h?.selectionChanged?.();else h?.notificationOccurred?.(kind)}catch(e){}}

return {applyViewport,fluidHaptic};
}

export { createTelegramBridge };
