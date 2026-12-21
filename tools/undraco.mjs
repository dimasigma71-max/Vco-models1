import {NodeIO} from '@gltf-transform/core';
import {KHRDracoMeshCompression,KHRMaterialsUnlit} from '@gltf-transform/extensions';
import draco3d from 'draco3d';
import fs from 'fs';
const decoder=await draco3d.createDecoderModule();
const io=new NodeIO().registerExtensions([KHRDracoMeshCompression,KHRMaterialsUnlit]).registerDependencies({'draco3d.decoder':decoder});
fs.mkdirSync('/tmp/rigtest/glbs-plain',{recursive:true});
for(const f of fs.readdirSync('/home/user/Vco-models1').filter(x=>x.endsWith('.glb'))){
  try{
    const doc=await io.read('/home/user/Vco-models1/'+f);
    for(const ext of doc.getRoot().listExtensionsUsed()){try{ext.dispose()}catch(e){}}
    await io.write('/tmp/rigtest/glbs-plain/'+f,doc);
    console.log('decoded',f);
  }catch(e){console.log('skip',f,e.message.slice(0,80))}
}
