import {lang,t} from '../lib/locale.js';
export default function Language(){
 return <select className="block ml-auto mb-2 border-2 border-black bg-white text-black text-xs font-bold rounded-lg p-2" aria-label={t('Idioma','Language','Idioma')} value={lang} onChange={event=>{
   const url=new URL(location.href);
   url.searchParams.set('lang',event.target.value);
   location.replace(url.href);
 }}>
  <option value="pt">Português</option><option value="es">Español</option><option value="en">English</option>
 </select>
}
