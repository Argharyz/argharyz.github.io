import {readFile,mkdir,open} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {limit,partSize,paths} from '../worker/core.mjs';

export async function assemble(records,root='.',out='dist'){
  for(const row of records){
    if(row.deleted||!row.parts)continue;
    const files=paths(row);
    assert(files.length&&files.length<=Math.ceil(limit/(partSize-3))&&row.bytes<=limit);
    await mkdir(join(out,'uploads'),{recursive:true});
    const target=await open(join(out,row.raw),'wx');
    try{
      let total=0;
      for(const [i,path] of files.entries()){
        const bytes=await readFile(join(root,path));
        assert(bytes.length>0&&bytes.length<=partSize);
        const oid=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
        assert.equal(oid,row.parts[i],'Corrupt Git part '+path);
        await target.writeFile(bytes);
        total+=bytes.length;
      }
      assert.equal(total,row.bytes,'Incorrect file size '+row.raw);
    }finally{await target.close()}
  }
}
