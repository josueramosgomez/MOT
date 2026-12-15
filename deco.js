/* Iconos de línea en el menú y fuera emojis decorativos de títulos (propuesta de diseño «Sereno») */
(()=>{const I={panel:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',estudio:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',nuevo:'<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/>',hist:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',sync:'<path d="M17.5 19a4.5 4.5 0 0 0 0-9h-1.3A7 7 0 1 0 5 16.3"/><path d="M12 13v8M9 18l3 3 3-3"/>'};
 const EM=/^[\s ]*(?:(?![◀▶←-⇿])[\p{Extended_Pictographic}☀-➿][️‍]?)+[\s ]*/u;
 function nav(){document.querySelectorAll('.nav[data-v]').forEach(b=>{if(b.dataset.ic)return;const v=b.dataset.v;b.dataset.ic=1;const t=b.textContent.replace(EM,'').trim();b.innerHTML=`<svg viewBox="0 0 24 24">${I[v]||''}</svg><span>${t}</span>`})}
 function strip(root){root.querySelectorAll('h1,h2,.kl,.bx>.bh,.ck>.bh,label.lb,.tgrp>small,.arbd>summary,.mapa summary b,.modo b,.btn:not(.iaqb):not(.vec)').forEach(el=>{if(el.closest('#iapanel'))return;const n=el.firstChild;if(n&&n.nodeType==3&&EM.test(n.nodeValue))n.nodeValue=n.nodeValue.replace(EM,'')})}
 let q=0;const run=()=>{q=0;nav();strip(document.body)};
 new MutationObserver(()=>{if(!q){q=1;requestAnimationFrame(run)}}).observe(document.documentElement,{childList:true,subtree:true});
 document.addEventListener('DOMContentLoaded',run)})();
