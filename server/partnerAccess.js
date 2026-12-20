export function portalHeaders(req,res){
 if(req.headers.origin==='https://www.canta.pro'){
  res.setHeader('Access-Control-Allow-Origin',req.headers.origin)
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers','authorization, content-type')
  res.setHeader('Vary','Origin')
 }
}
// Call only after authenticatedUser validates the same bearer with Supabase.
export function hasSecondFactor(req,user){
 try{
  const token=req.headers.authorization.match(/^Bearer (\S+)$/)[1]
  const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString())
  return claims.sub===user.id&&claims.aal==='aal2'&&user.factors?.some(f=>f.factor_type==='totp'&&f.status==='verified')===true
 }catch{return false}
}
export function publicSettings(env){
 const key=env.VITE_SUPABASE_ANON_KEY
 if(!key)return null
 try{
  if(!/^sb_publishable_[\w-]+$/.test(key)&&JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role!=='anon')return null
  const url='https://sbkncnhukkvsfdbossen.supabase.co'
  if(new URL(env.VITE_SUPABASE_URL).origin!==url)return null
  return {url,key}
 }catch{return null}
}
