import {supabase} from './supabase'
export function normalize(value){
 const code=String(value||'').trim().toLowerCase().replace(/[ -]/g,'')
 return /^([a-z][a-z0-9]{3,19}|[a-f0-9]{32})$/.test(code)?code:''
}
export function remember(value){
 const code=normalize(value)
 if(!code){localStorage.removeItem('cpRef');localStorage.removeItem('cpRefTime');return}
 localStorage.cpRef=code
 localStorage.cpRefTime=Date.now()
}
export async function partnerRequest(action,fields={}){
 const {data:{session}}=await supabase.auth.getSession()
 if(!session)throw Error('Entre novamente para continuar.')
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),20000)
 let response,payload
 try{response=await fetch('/api/partners',{signal:controller.signal,method:'POST',cache:'no-store',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({action,...fields})})
 if(response.ok)payload=await response.json()
 }catch{throw Error('Sem confirmação do servidor. Confira sua conexão e atualize o painel.')}
 finally{clearTimeout(timer)}
 if(response.status===401)throw Error('Sua sessão expirou. Entre novamente.')
 if(response.status===403)throw Error('Por segurança, saia e entre novamente para autorizar esta ação.')
 if(action==='link'&&response.status===400)throw Object.assign(Error('Código inválido ou conta não elegível. Confira o código ou remova para continuar.'),{invalid:true})
 if(!response.ok)throw Error('Não foi possível concluir. Verifique os dados e tente novamente.')
 return payload
}
