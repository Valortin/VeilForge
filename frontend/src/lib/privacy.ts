import type { StoredIndex } from "./types";
export type VaultEnvelope={format:"veilforge-vault";version:1;algorithm:"AES-GCM";kdf:"PBKDF2-SHA256";iterations:number;salt:string;iv:string;data:string};
const toBase64=(bytes:Uint8Array):string=>{let value="";for(const b of bytes)value+=String.fromCharCode(b);return btoa(value);};
const fromBase64=(value:string):Uint8Array=>Uint8Array.from(atob(value),char=>char.charCodeAt(0));
async function vaultKey(passphrase:string,salt:Uint8Array,iterations:number){
 const raw=await crypto.subtle.importKey("raw",new TextEncoder().encode(passphrase),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",salt:new Uint8Array(salt),iterations,hash:"SHA-256"},raw,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
export async function encryptVault(data:StoredIndex,passphrase:string):Promise<VaultEnvelope>{
 if(passphrase.length<12)throw new Error("Use a passphrase of at least 12 characters.");
 const salt=crypto.getRandomValues(new Uint8Array(16));const iv=crypto.getRandomValues(new Uint8Array(12));
 const iterations=310000;const key=await vaultKey(passphrase,salt,iterations);
 const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(data)));
 return {format:"veilforge-vault",version:1,algorithm:"AES-GCM",kdf:"PBKDF2-SHA256",iterations,salt:toBase64(salt),iv:toBase64(iv),data:toBase64(new Uint8Array(cipher))};
}
export async function decryptVault(box:VaultEnvelope,passphrase:string):Promise<StoredIndex>{
 if(!box||box.format!=="veilforge-vault"||box.version!==1||box.algorithm!=="AES-GCM"||box.kdf!=="PBKDF2-SHA256"||box.iterations!==310000) throw new Error("Unsupported encrypted vault format.");
 const salt=fromBase64(box.salt),iv=fromBase64(box.iv),data=fromBase64(box.data);
 if(salt.length!==16||iv.length!==12||data.length<16||data.length>2000000)throw new Error("Encrypted vault has invalid dimensions.");
 const key=await vaultKey(passphrase,salt,box.iterations);
 let plaintext:ArrayBuffer;
 try{ plaintext=await crypto.subtle.decrypt({name:"AES-GCM",iv:new Uint8Array(iv)},key,new Uint8Array(data)); }
 catch{throw new Error("Incorrect passphrase or tampered vault.");}
 const result:unknown=JSON.parse(new TextDecoder().decode(plaintext));
 if(!result||typeof result!=="object"||!("composition" in result)||!Array.isArray((result as StoredIndex).composition)||typeof (result as StoredIndex).name!=="string")throw new Error("Vault contents are not a valid index.");
 const rows=(result as StoredIndex).composition;
 if(rows.length<2||rows.length>100||rows.some(x=>typeof x?.weight!=="number"||!Number.isFinite(x.weight)||typeof x?.asset?.id!=="string"))throw new Error("Invalid index allocation in vault.");
 return result as StoredIndex;
}
export function checkPolicy(holdingsPct:number[],limitPct:number):{ok:boolean;message:string}{
 if(!Number.isFinite(limitPct)||limitPct<=0||limitPct>100)throw new Error("Position limit must be between 1% and 100%.");
 if(holdingsPct.length<2||holdingsPct.some(x=>!Number.isFinite(x)||x<0))throw new Error("Enter valid non-negative allocations for at least two holdings.");
 const total=holdingsPct.reduce((a,b)=>a+b,0);
 if(Math.abs(total-100)>0.1)throw new Error(`Allocations must total 100%, but currently total ${total.toFixed(2)}%.`);
 const largest=Math.max(...holdingsPct);
 return {ok:largest<=limitPct+1e-8,message:largest<=limitPct+1e-8?`Largest holding ${largest.toFixed(2)}% is within ${limitPct}% policy`:`Largest holding ${largest.toFixed(2)}% exceeds ${limitPct}% policy`};
}
