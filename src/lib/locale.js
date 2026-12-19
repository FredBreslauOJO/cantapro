function preferred(){
 if(typeof window==='undefined'||typeof location==='undefined')return 'pt';
 let value=new URLSearchParams(location.search).get('lang');
 try{value ||= localStorage.getItem('canta-lang')}catch{}
 value ||= navigator.language?.slice(0,2);
 return ['en','es'].includes(value)?value:'pt';
}
export const lang=preferred();
export const locale=lang==='pt'?'pt-BR':lang;
export const t=(pt,en,es)=>lang==='en'?en:lang==='es'?es:pt;
if(typeof document!=='undefined'){
 document.documentElement.lang=locale;
 document.title=t('Canta.Pro | Letras e repertórios','Canta.Pro | Lyrics and setlists','Canta.Pro | Letras y repertorios');
 try{localStorage.setItem('canta-lang',lang)}catch{}
}

export function interpolate(text,...values){
 let i=0;
 return text.replace(/@(?!canta\.pro)/g,()=>String(values[i++]));
}
