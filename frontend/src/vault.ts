const encode=new TextEncoder()
function base64(data:Uint8Array){
 let binary=''
 for(let i=0;i<data.length;i+=16384)binary+=String.fromCharCode(...data.subarray(i,i+16384))
 return btoa(binary)
}
const decode=(encoded:string)=>Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
async function derive(pass:string,salt:Uint8Array<ArrayBuffer>){
 const secret=await crypto.subtle.importKey('raw',encode.encode(pass),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},secret,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function seal(value:unknown,pass:string){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},await derive(pass,salt),encode.encode(JSON.stringify(value)))
 return {version:1,salt:base64(salt),iv:base64(iv),ciphertext:base64(new Uint8Array(bytes))}
}
export async function unseal(data:{iv:string,salt:string,ciphertext:string},pass:string){
 try{
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(data.iv)},await derive(pass,decode(data.salt)),decode(data.ciphertext))
  return JSON.parse(new TextDecoder().decode(bytes))
 }catch{throw Error('Cannot open backup. Check the passphrase or backup integrity.')}
}
