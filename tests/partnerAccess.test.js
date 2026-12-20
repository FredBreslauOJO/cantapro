import test from 'node:test'
import assert from 'node:assert/strict'
import {hasSecondFactor,publicSettings,portalHeaders} from '../server/partnerAccess.js'
import {cleanCode} from '../server/partnerReport.js'
const token=claims=>'test.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.fixture'
test('verified identity must also have AAL2 and a verified TOTP factor',()=>{
 const request=(aal,sub='account')=>({headers:{authorization:'Bearer '+token({aal,sub})}})
 const user={id:'account',factors:[{factor_type:'totp',status:'verified'}]}
 assert.equal(hasSecondFactor(request('aal2'),user),true)
 assert.equal(hasSecondFactor(request('aal1'),user),false)
 assert.equal(hasSecondFactor(request('aal2','different'),user),false)
 assert.equal(hasSecondFactor(request('aal2'),{id:'account'}),false)
 assert.equal(hasSecondFactor({headers:{}},user),false)
})
test('portal origin and publishable key are restricted',()=>{
 const env={VITE_SUPABASE_URL:'https://sbkncnhukkvsfdbossen.supabase.co',VITE_SUPABASE_ANON_KEY:token({role:'service_role'})}
 assert.equal(publicSettings(env),null)
 env.VITE_SUPABASE_ANON_KEY=token({role:'anon'})
 assert.equal(publicSettings(env).url,env.VITE_SUPABASE_URL)
 const headers={},res={setHeader:(k,v)=>headers[k]=v}
 portalHeaders({headers:{origin:'https://example.com'}},res)
 assert.deepEqual(headers,{})
 portalHeaders({headers:{origin:'https://www.canta.pro'}},res)
 assert.equal(headers['Access-Control-Allow-Origin'],'https://www.canta.pro')
})
test('partner aliases are case independent',()=>{
 for(const v of ['MHMetal','mhmetal','MHMETAL'])assert.equal(cleanCode(v),'mhmetal')
 for(const v of ['1234','abc','mh@metal','a'.repeat(21)])assert.equal(cleanCode(v),null)
})
