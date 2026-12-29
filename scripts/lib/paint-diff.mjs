// Edge 的截图位于本地 CDP 会话内，只接受无交错的 8 位 RGB/RGBA。
import {inflateSync} from 'node:zlib';

function paeth(a,b,c){
  const p=a+b-c, da=Math.abs(p-a), db=Math.abs(p-b), dc=Math.abs(p-c);
  if(da<=db&&da<=dc)return a;
  return db<=dc?b:c;
}

function decode(png,width,height){
  if(png.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error('截图不是 PNG');
  const chunks=[];
  let channels;
  for(let pos=8;pos+12<=png.length;){
    const size=png.readUInt32BE(pos),type=png.toString('ascii',pos+4,pos+8);
    if(pos+12+size>png.length)throw Error('截图 PNG 数据截断');
    const data=png.subarray(pos+8,pos+8+size);
    pos+=12+size;
    if(type==='IHDR'){
      if(size!==13||data.readUInt32BE(0)!==width||data.readUInt32BE(4)!==height)throw Error('截图与裁剪区尺寸不一致');
      if(data[8]!==8||![2,6].includes(data[9])||data[10]||data[11]||data[12])throw Error('不支持的截图编码');
      channels=data[9]===2?3:4;
    }
    if(type==='IDAT')chunks.push(data);
    if(type==='IEND')break;
  }
  if(!channels||!chunks.length)throw Error('缺少截图头或像素数据');
  const stride=width*channels, length=(stride+1)*height;
  const raw=inflateSync(Buffer.concat(chunks),{maxOutputLength:length});
  if(raw.length!==length)throw Error('截图像素行不完整');
  const pixels=Buffer.alloc(stride*height);
  for(let y=0;y<height;y++){
    const src=y*(stride+1), filter=raw[src];
    if(filter>4)throw Error('未知 PNG 行过滤器 '+filter);
    for(let x=0;x<stride;x++){
      const i=y*stride+x;
      const a=x>=channels?pixels[i-channels]:0,b=y?pixels[i-stride]:0;
      const c=y&&x>=channels?pixels[i-stride-channels]:0;
      let prediction=0;
      if(filter===1)prediction=a;
      if(filter===2)prediction=b;
      if(filter===3)prediction=(a+b)>>1;
      if(filter===4)prediction=paeth(a,b,c);
      pixels[i]=raw[src+1+x]+prediction;
    }
  }
  return {channels,pixels};
}

/**
 * 比较覆盖层移除前后的两张 PNG 缓冲区，clip 为整数 CSS 像素尺寸（DPR=1）。
 * 返回每行是否存在可见差异。任一通道偏差超过 3 即扣掉该行，解码失败时中止验收。
 */
export function changedRows(before,after,{width,height}){
  const a=decode(before,width,height),b=decode(after,width,height);
  if(a.channels!==b.channels)throw Error('两次截图的像素格式不同');
  const rows=[],stride=width*a.channels;
  for(let y=0;y<height;y++){
    let changed=false;
    for(let i=y*stride;i<(y+1)*stride;i++){
      if(Math.abs(a.pixels[i]-b.pixels[i])>3){changed=true;break;}
    }
    rows.push(changed);
  }
  return rows;
}
