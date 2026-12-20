import {useEffect} from 'react'
import {normalize,remember,partnerRequest as send} from '../lib/referral'
import {useAuth} from '../lib/AuthContext'
if(Date.now()-Number(localStorage.cpRefTime||0)>30*86400000)remember('')
const ref=normalize(new URLSearchParams(location.search).get('ref'))
if(ref&&!localStorage.cpRef)remember(ref)
export function useReferral(){
 const {user,isOnline,isRecovery}=useAuth()

 useEffect(()=>{
 if(!user||!isOnline||isRecovery)return
 const first=normalize(user.user_metadata?.cp_ref)
 const code=localStorage.cpRef||(!localStorage.getItem('cpLinked-'+user.id)&&first)
 if(code)send('link',{code}).then(()=>{remember('');localStorage.setItem('cpLinked-'+user.id,'1')}).catch(e=>{if(e.invalid){if(!localStorage.cpRef)remember(code);localStorage.setItem('cpLinked-'+user.id,'1')}})
 },[user,isOnline,isRecovery])
}

export default function Partners(){
 useEffect(()=>{location.replace('https://www.canta.pro/parceiros')},[])
 return <a href="https://www.canta.pro/parceiros">Abrir portal de parceiros</a>
}
