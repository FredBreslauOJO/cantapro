import {useState,useEffect} from 'react';
export function useOffer(url,lang){
 const [cents,setCents]=useState(null);
 const [available,setAvailable]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
   if(!url)return;
   setAvailable(false);
   const controller=new AbortController();
   const timer=setTimeout(()=>{controller.abort();setCents(0)},10000);
   fetch(url,{cache:'no-store',signal:controller.signal}).then(r=>r.json()).then(data=>{
     if(!controller.signal.aborted)setAvailable(data.available===true);
     if(!controller.signal.aborted)setCents([599,1199].includes(data.cents)?data.cents:0);
   }).catch(()=>{if(!controller.signal.aborted)setCents(0)}).finally(()=>clearTimeout(timer));
   return ()=>{clearTimeout(timer);controller.abort()};
 },[url,retry]);
 const price=cents?new Intl.NumberFormat(lang==='pt'?'pt-BR':lang==='es'?'es-ES':'en-US',{style:'currency',currency:'BRL',currencyDisplay:lang==='pt'?'symbol':'code'}).format(cents/100):cents===0?(lang==='pt'?'R$ 5,99 ou R$ 11,99':lang==='es'?'5,99 o 11,99 BRL':'BRL 5.99 or 11.99'):'…';
 return {available,cents,price,reload:()=>{setCents(null);setRetry(n=>n+1)}};
}
