import {draw} from './pagination';
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n>>>0;});
function crc32(data){let n=0xffffffff;for(const byte of data)n=(n>>>8)^crcTable[(n^byte)&255];return (n^0xffffffff)>>>0;}
function header(size,fields){
  const bytes=new Uint8Array(size), view=new DataView(bytes.buffer);
  for(const [at,value,length] of fields){if(length===4)view.setUint32(at,value,true);else view.setUint16(at,value,true);}
  return bytes;
}
export async function pagePng(page,mode,out=document.createElement('canvas')) {
  out.width=mode.width;
  out.height=mode.height;
  draw(out.getContext('2d', {willReadFrequently:true}),page,mode);
  return new Promise((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(Error('图片生成失败')),'image/png'));
}
export async function makeZip(snapshot,mode,onProgress){
  const local=[],central=[];let offset=0,dirSize=0;
  const out=document.createElement('canvas');out.width=mode.width;out.height=mode.height;
  for(const [i,lines] of snapshot.entries()){
    const png=await pagePng(lines,mode,out);
    const name=new TextEncoder().encode(String(i+1).padStart(Math.max(3,String(snapshot.length).length),'0')+'.png');
    const crc=crc32(new Uint8Array(await png.arrayBuffer())),size=png.size;
    local.push(header(30,[[0,0x04034b50,4],[4,20],[12,33],[14,crc,4],[18,size,4],[22,size,4],[26,name.length]]),name,png);
    central.push(header(46,[[0,0x02014b50,4],[4,20],[6,20],[14,33],[16,crc,4],[20,size,4],[24,size,4],[28,name.length],[42,offset,4]]),name);
    offset+=30+name.length+size;dirSize+=46+name.length;
    onProgress(i+1);
  }
  return new Blob([...local,...central,header(22,[[0,0x06054b50,4],[8,snapshot.length],[10,snapshot.length],[12,dirSize,4],[16,offset,4]])],{type:'application/zip'});
}
