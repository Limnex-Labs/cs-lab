import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32,deflateSync} from 'node:zlib';
import {changedRows} from './lib/paint-diff.mjs';

function chunk(type,data){
  const result=Buffer.alloc(12+data.length);
  result.writeUInt32BE(data.length);
  result.write(type,4);
  data.copy(result,8);
  result.writeUInt32BE(crc32(result.subarray(4,-4)),result.length-4);
  return result;
}

// 两列相同、五行相同。首行传原色，其余行用已知差值独立编码。
function png(rgb,filtered=true){
  const header=Buffer.alloc(13);
  header.writeUInt32BE(2);
  header.writeUInt32BE(5,4);
  header[8]=8;
  header[9]=rgb.length===3?2:6;
  const zeros=rgb.map(()=>0);
  const plain=[0,...rgb,...rgb];
  const rows=filtered?[plain,[1,...rgb,...zeros],[2,...zeros,...zeros],
    [3,...rgb.map(v=>Math.ceil(v/2)),...zeros],[4,...zeros,...zeros]]:Array(5).fill(plain);
  const data=deflateSync(Buffer.from(rows.flat()));
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
    chunk('IDAT',data.subarray(0,4)),chunk('IDAT',data.subarray(4)),chunk('IEND',Buffer.alloc(0))]);
}

test('Edge 截图按通道还原 5 种 PNG 行过滤器，跨 IDAT 比对 RGB 与 RGBA',()=>{
  for(const rgb of [[7,129,248],[7,129,248,255]]){
    const original=png(rgb);
    for(const offset of [0,3,4]){
      const next=rgb.slice();
      next[1]+=offset;
      assert.deepEqual(changedRows(original,png(next,false),{width:2,height:5}),Array(5).fill(offset>3));
    }
    assert.throws(()=>changedRows(original,original,{width:3,height:5}),/尺寸/);
    assert.throws(()=>changedRows(original,original.subarray(0,46),{width:2,height:5}),/截断/);
  }
});
