import { exponer } from './global.js';
import * as __este from './30-cripto.js';
import {
  SYNC, nameOf, scheduleRender, // 40-sync.js
} from './vv.js';
exponer(__este);
/* ---------- Criptografía: SHA-256, ECDSA P-256, AES-GCM ---------- */
export const SHA_K=new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
export function sha256Bytes(bytes){
  const l=bytes.length, n=((l+9+63)>>6)<<6, m=new Uint8Array(n); m.set(bytes); m[l]=0x80;
  const dv=new DataView(m.buffer); dv.setUint32(n-4,(l*8)>>>0); dv.setUint32(n-8,Math.floor(l/0x20000000));
  let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19; const w=new Uint32Array(64);
  for(let i=0;i<n;i+=64){
    for(let j=0;j<16;j++) w[j]=dv.getUint32(i+j*4);
    for(let j=16;j<64;j++){const a=w[j-15],b=w[j-2]; const s0=((a>>>7)|(a<<25))^((a>>>18)|(a<<14))^(a>>>3); const s1=((b>>>17)|(b<<15))^((b>>>19)|(b<<13))^(b>>>10); w[j]=(w[j-16]+s0+w[j-7]+s1)|0;}
    let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
    for(let j=0;j<64;j++){const S1=((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7)); const ch=(e&f)^(~e&g); const t1=(h+S1+ch+SHA_K[j]+w[j])|0; const S0=((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10)); const mj=(a&b)^(a&c)^(b&c); const t2=(S0+mj)|0; h=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0;}
    h0=(h0+a)|0;h1=(h1+b)|0;h2=(h2+c)|0;h3=(h3+d)|0;h4=(h4+e)|0;h5=(h5+f)|0;h6=(h6+g)|0;h7=(h7+h)|0;
  }
  return [h0,h1,h2,h3,h4,h5,h6,h7].map(x=>(x>>>0).toString(16).padStart(8,"0")).join("");
}
export const sha256=str=>sha256Bytes(new TextEncoder().encode(String(str)));
export function b64(buf){const u=new Uint8Array(buf); let s=""; for(let i=0;i<u.length;i+=0x8000) s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000)); return btoa(s);}
export const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function deriveAes(pass,salt,iter){const base=await crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveKey"]); return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:iter,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);}
export async function encryptPk8(pk8,pass){const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12)), iter=310000; const aes=await deriveAes(pass,salt,iter); const ct=await crypto.subtle.encrypt({name:"AES-GCM",iv},aes,pk8); return {alg:"PBKDF2-SHA256/AES-256-GCM",iter,salt:b64(salt),iv:b64(iv),ct:b64(ct)};}
export async function decryptPk8(f,pass){const it=f.enc.iter; if(!Number.isInteger(it)||it<100000||it>10000000) throw new Error("La clave pide un número de iteraciones no válido: el fichero está dañado o manipulado."); const aes=await deriveAes(pass,unb64(f.enc.salt),it); try{return await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(f.enc.iv)},aes,unb64(f.enc.ct));}catch(e){throw new Error("Frase de paso incorrecta.");}}
export async function createKeyPair(pass){const kp=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},true,["sign","verify"]); const pk8=await crypto.subtle.exportKey("pkcs8",kp.privateKey); const spki=await crypto.subtle.exportKey("spki",kp.publicKey); return {spki:b64(spki),fp:sha256Bytes(new Uint8Array(spki)),enc:await encryptPk8(pk8,pass)};}
export async function unlockKey(f,pass){const pk8=await decryptPk8(f,pass); return crypto.subtle.importKey("pkcs8",pk8,{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);}
export async function signStr(key,str){return b64(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,new TextEncoder().encode(str)));}
export const PUBK={}; export function pubKeyOf(spki){if(!PUBK[spki]) PUBK[spki]=crypto.subtle.importKey("spki",unb64(spki),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]); return PUBK[spki];}
export async function verifyStr(spki,sig,str){try{const k=await pubKeyOf(spki); return await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},k,unb64(sig),new TextEncoder().encode(str));}catch(e){return false;}}
export const VCACHE={}; export function vcheck(spki,sig,str){if(!spki||!sig) return false; const k=sha256(spki+"|"+sig+"|"+str); if(k in VCACHE) return VCACHE[k]; VCACHE[k]=null; verifyStr(spki,sig,str).then(ok=>{VCACHE[k]=ok; scheduleRender();}); return null;}
export const fpShort=fp=>fp?fp.slice(0,16).match(/.{4}/g).join(" "):"—";
export const fpGroups=fp=>fp?fp.match(/.{4}/g).join(" "):"—";
export const gv=id=>{const el=document.getElementById(id); return el?el.value:"";};
export function toast(msg){const el=document.getElementById("toast"); if(!el) return; el.textContent=msg; el.hidden=false; clearTimeout(toast.t); toast.t=setTimeout(()=>{el.hidden=true;},5000);}
export function curAuthor(){return SYNC.sessKey?SYNC.sessKey.nombre:null;}
export function authorLabel(a){return !a?"—":/^u_/.test(a)?nameOf(a):a;}

