
function initThemes({root,$,tg,storage,storageKey,fluidMotion,fluidHaptic}){
let fluidThemeTimer;
const themeOrder=['neon','light'];
const themeNames={light:'Neon Light',neon:'Neon Dark'};
const themeColors={light:['#f5f5fa','#ffffff'],neon:['#08080c','#08080c']};
function getTheme(){const fallback=window.matchMedia?.('(prefers-color-scheme: dark)').matches?'neon':'light';try{const saved=storage.getItem(storageKey+'-theme');if(saved==='dark'){try{storage.setItem(storageKey+'-theme','neon')}catch(e){}return 'neon'}return themeOrder.includes(saved)?saved:fallback}catch(e){return fallback}}
function themeApply(t){if(!themeOrder.includes(t))t='neon';const [bg,bottom]=themeColors[t];root.dataset.theme=t;document.querySelector('meta[name=theme-color]').content=bg;const next=themeOrder[(themeOrder.indexOf(t)+1)%themeOrder.length];$('theme').setAttribute('aria-label','Включить тему '+themeNames[next]);$('theme').title=$('theme').getAttribute('aria-label');document.querySelectorAll('[data-select-theme]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.selectTheme===t)));try{tg?.setHeaderColor(bg);tg?.setBackgroundColor(bg);tg?.setBottomBarColor?.(bottom)}catch(e){}}
function setTheme(t){if(!themeOrder.includes(t)||root.dataset.theme===t)return;try{storage.setItem(storageKey+'-theme',t)}catch(e){}if(fluidMotion()){root.classList.add('fluid-theme');clearTimeout(fluidThemeTimer);fluidThemeTimer=setTimeout(()=>root.classList.remove('fluid-theme'),400)}themeApply(t);fluidHaptic()}
themeApply(getTheme());$('theme').onclick=()=>setTheme(themeOrder[(themeOrder.indexOf(root.dataset.theme)+1)%themeOrder.length]);document.querySelectorAll('[data-select-theme]').forEach(b=>b.onclick=()=>setTheme(b.dataset.selectTheme));

}

export { initThemes };
