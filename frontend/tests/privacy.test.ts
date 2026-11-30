import {describe,expect,it} from "vitest";
import {checkPolicy,encryptVault,decryptVault} from "../src/lib/privacy";
import type {StoredIndex} from "../src/lib/types";
import {webcrypto} from "node:crypto";
import {atob,btoa} from "node:buffer";
Object.defineProperty(globalThis,"crypto",{value:webcrypto,configurable:true});
Object.defineProperty(globalThis,"btoa",{value:(data:string)=>btoa(data),configurable:true});
Object.defineProperty(globalThis,"atob",{value:(data:string)=>atob(data),configurable:true});
const item:StoredIndex={id:"test",name:"Private sample",theme:"Custom",weighting:"equal",maxWeight:0.5,createdAt:"2026-11-29",source:"csv",composition:[{asset:{id:"btc",symbol:"BTC",name:"Bitcoin",price:1,marketCap:null,volume24h:null,change24h:null},weight:0.5},{asset:{id:"eth",symbol:"ETH",name:"Ethereum",price:1,marketCap:null,volume24h:null,change24h:null},weight:0.5}]};
describe("confidential policy preview",()=>{
 it("checks policy without posting portfolio data",()=>{expect(checkPolicy([30,35,35],35).ok).toBe(true);expect(checkPolicy([60,40],50).ok).toBe(false);});
 it("rejects invalid allocations",()=>{expect(()=>checkPolicy([60,60],50)).toThrow(/100%/);});
});
describe("encrypted vault",()=>{
 it("round trips using PBKDF2 AES-GCM",async()=>{const box=await encryptVault(item,"a long secret passphrase 2026");expect(JSON.stringify(box)).not.toContain("Bitcoin");const restored=await decryptVault(box,"a long secret passphrase 2026");expect(restored.name).toBe(item.name);});
 it("rejects wrong passwords",async()=>{const box=await encryptVault(item,"a long secret passphrase 2026");await expect(decryptVault(box,"this is a wrong password")).rejects.toThrow(/Incorrect passphrase/);});
});
