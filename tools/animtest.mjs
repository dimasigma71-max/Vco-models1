import * as THREE from 'three/build/three.module.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import fs from 'fs';
import {buildAnimRig,poseTo,animateGLBRig,glbFindBone,glbNormName,glbSideOf,glbMatchPart} from './animcore.mjs';

globalThis.self=globalThis;
THREE.TextureLoader.prototype.load=function(u,onLoad){const t=new THREE.Texture();if(onLoad)queueMicrotask(()=>onLoad(t));return t};
THREE.ImageBitmapLoader.prototype.load=THREE.TextureLoader.prototype.load;

let pass=0,fail=0;
function ok(cond,label){if(cond){pass++;console.log('  ✓',label)}else{fail++;console.log('  ✗ FAIL:',label)}}
function box(p,tol,label,tx,ty,tz){ok(Math.abs(p.x-tx)<=tol&&Math.abs(p.y-ty)<=tol&&Math.abs(p.z-tz)<=tol,label+' (got '+p.x.toFixed(2)+','+p.y.toFixed(2)+','+p.z.toFixed(2)+')')}

const buf=fs.readFileSync('/home/user/Vco-models1/player.glb');
const ab=buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength);

new GLTFLoader().parse(ab,'',gltf=>{
  const model=gltf.scene;
  const rig=buildAnimRig(model);
  const P=k=>{const v=new THREE.Vector3();rig[k].getWorldPosition(v);return v.clone()};
  const set=(st)=>{animateGLBRig(rig,1/60,st);model.updateMatrixWorld(true)};
  const settle=(st,n=90)=>{for(let i=0;i<n;i++)animateGLBRig(rig,1/60,st);model.updateMatrixWorld(true)};

  console.log('== 1. rig map ==');
  ok(rig.thighL&&rig.thighL.name.includes('thighL'),'thighL found: '+rig.thighL.name);
  ok(rig.upperArmR&&/upper_armR/.test(rig.upperArmR.name),'upperArmR found: '+rig.upperArmR.name);
  ok(rig.handR&&/handR/.test(rig.handR.name),'handR found: '+rig.handR.name);
  ok(rig.head&&/head/.test(rig.head.name),'head found: '+rig.head.name);
  ok(glbFindBone(rig.bones,'hand','R')===rig.handR,'glbFindBone hand R consistent');
  ok(glbNormName('thigh.L_039')==='thighl','norm thigh.L_039 -> thighl');
  ok(glbNormName('mixamorig:LeftUpLeg')==='leftupleg','norm mixamorig:LeftUpLeg');
  ok(glbSideOf('handr')==='R','side handr=R');
  ok(glbSideOf('leftforearml')==='L','side leftforearml=L');
  ok(!glbMatchPart(glbNormName('Finger_A1.R_028'),'hand'),'finger is not hand');

  console.log('== 2. idle ==');
  settle({phase:0,amp:0,time:0,onGround:true,velY:0,armed:false});
  let hl=P('handL'),hr=P('handR');
  ok(hr.y>0.95&&hr.y<1.25,'idle handR height '+hr.y.toFixed(2));
  ok(hl.y>0.95&&hl.y<1.25,'idle handL height '+hl.y.toFixed(2));
  ok(hr.x>0.30,'idle handR outside body x='+hr.x.toFixed(2));
  ok(hl.x<-0.30,'idle handL outside body x='+hl.x.toFixed(2));
  ok(Math.abs(P('footL').y)<0.15,'footL stays on ground y='+P('footL').y.toFixed(2));

  console.log('== 3. walk (phase=PI/2, amp=0.8) ==');
  settle({phase:Math.PI/2,amp:0.8,time:1,onGround:true,velY:0,armed:false,running:false});
  let fl=P('footL'),fr=P('footR');
  ok(fl.z>fr.z+0.45,'walk: left foot forward (L z '+fl.z.toFixed(2)+' > R z '+fr.z.toFixed(2)+')');
  ok(Math.abs(P('handR').z)>0.1||Math.abs(P('handL').z)>0.1,'walk: arms swing');

  console.log('== 4. run ==');
  settle({phase:Math.PI/2,amp:1,time:1,onGround:true,velY:0,armed:false,running:true});
  const runL=P('footL');
  ok(runL.z>fl.z,'run stride bigger than walk ('+runL.z.toFixed(2)+' vs '+fl.z.toFixed(2)+')');

  console.log('== 5. pistol aim ==');
  settle({phase:0,amp:0,time:2,onGround:true,velY:0,armed:true,ak:false,aim:true});
  hr=P('handR');
  box(hr,0.18,'aim pistol handR',0.22,1.29,0.47);
  ok(hr.z>0.30,'aim: handR forward');
  hl=P('handL');
  box(hl,0.22,'aim pistol handL support',0.02,1.24,0.40);

  console.log('== 6. AK hold ==');
  settle({phase:0,amp:0,time:2,onGround:true,velY:0,armed:true,ak:true,aim:false});
  hr=P('handR');hl=P('handL');
  box(hr,0.20,'AK handR',0.14,1.20,0.42);
  box(hl,0.22,'AK handL',-0.06,1.20,0.44);
  ok(hl.z>0.25&&hr.z>0.25,'AK: both hands forward');

  console.log('== 7. pistol carry (не прицел) ==');
  settle({phase:0,amp:0,time:2,onGround:true,velY:0,armed:true,ak:false,aim:false});
  hr=P('handR');
  ok(hr.z>0.15&&hr.y>1.0,'carry: handR slightly forward '+JSON.stringify(hr.toArray().map(x=>+x.toFixed(2))));

  console.log('== 8. jump/fall ==');
  settle({phase:0,amp:0,time:3,onGround:false,velY:5,armed:false});
  ok(P('footL').y>0.25,'jump: feet tucked y='+P('footL').y.toFixed(2));
  settle({phase:0,amp:0,time:3,onGround:false,velY:-5,armed:false});
  ok(P('footL').y>0.15,'fall: feet still up y='+P('footL').y.toFixed(2));

  console.log('== 9. punch ==');
  settle({phase:0,amp:0,time:4,onGround:true,velY:0,armed:false});
  const idleHR=P('handR');
  settle({phase:0,amp:0,time:4,onGround:true,velY:0,armed:false,punch:0.45});
  const punchHR=P('handR');
  ok(punchHR.z>idleHR.z+0.12,'punch extends forward ('+idleHR.z.toFixed(2)+' -> '+punchHR.z.toFixed(2)+')');
  ok(punchHR.y>1.05,'punch height ok '+punchHR.y.toFixed(2));

  console.log('== 10. driving pose ==');
  settle({phase:0,amp:0,time:5,onGround:true,velY:0,driving:true,armed:false});
  hr=P('handR');hl=P('handL');fl=P('footL');
  box(hr,0.22,'drive handR',0.26,1.15,0.41);
  ok(Math.abs(hl.x+0.26)<0.25&&hl.z>0.2,'drive handL mirror');
  ok(Math.abs(P('shinL').y-0.53)<0.35,'drive: knees bent-ish, shin y='+P('shinL').y.toFixed(2));

  console.log('== 11. stability: 600 random frames ==');
  let nan=false;
  for(let i=0;i<600;i++){
    animateGLBRig(rig,1/60,{phase:i*0.37,amp:Math.abs(Math.sin(i*0.05)),time:i*0.016,
      onGround:i%37!==0,velY:Math.sin(i*0.1)*5,armed:i%3===0,ak:i%5===0,aim:i%7===0,
      punch:(i%41<4)?(i%41)/4:0,driving:i%53===0});
    model.updateMatrixWorld(true);
    for(const kk of ['handL','handR','footL','footR','head']){
      const v=P(kk);if(!isFinite(v.x+v.y+v.z))nan=true;
    }
    if(rig.model.position.y>0.6||rig.model.position.y<-0.2)nan=true;
  }
  ok(!nan,'no NaN / no runaway model offset after 600 frames');

  // --- v3: наклон в поворот, взгляд, смерть (дельта-кватернионы мировых ориентаций) ---
  {
    const base={phase:0,amp:0,time:0,onGround:true,velY:0,running:false,armed:false,aim:false,punch:0,driving:false};
    const wq=b=>{const q=new THREE.Quaternion();b.getWorldQuaternion(q);return q};
    const dEul=(b,q0)=>{const d=wq(b).multiply(q0.clone().invert());return new THREE.Euler().setFromQuaternion(d,'XYZ')};
    const dAng=(b,q0)=>{const d=wq(b).multiply(q0.clone().invert());return 2*Math.acos(Math.min(1,Math.abs(d.w)))};
    for(let i=0;i<24;i++){animateGLBRig(rig,0.05,{...base,time:i*0.05,turn:0,look:0,dead:0});rig.model.updateMatrixWorld(true)}
    const qHip0=wq(rig.hip),qSp0=wq(rig.spine),qHd0=wq(rig.head);
    for(let i=0;i<24;i++){animateGLBRig(rig,0.05,{...base,time:i*0.05,turn:2,look:0,dead:0});rig.model.updateMatrixWorld(true)}
    const dz=dEul(rig.hip,qHip0).z;
    ok(dz<-0.25,'v3: крен таза в поворот (дельта z='+dz.toFixed(2)+' — влево при yaw+).');
    ok(dAng(rig.spine,qSp0)>0.15,'v3: спина участвует в повороте');
    for(let i=0;i<24;i++){animateGLBRig(rig,0.05,{...base,time:i*0.05,turn:0,look:0.6,dead:0});rig.model.updateMatrixWorld(true)}
    const dy=dEul(rig.head,qHd0).y;
    ok(dy>0.25||dy<-0.25,'v3: голова поворачивается к камере (дельта y='+dy.toFixed(2)+')');
    for(let i=0;i<24;i++){animateGLBRig(rig,0.05,{...base,time:i*0.05,turn:0,look:0,dead:1});rig.model.updateMatrixWorld(true)}
    ok(dAng(rig.spine,qSp0)>0.5,'v3: поза смерти — спина (угол '+dAng(rig.spine,qSp0).toFixed(2)+' рад)');
    ok(dAng(rig.head,qHd0)>0.4,'v3: поза смерти — голова (угол '+dAng(rig.head,qHd0).toFixed(2)+' рад)');
    ok(dAng(rig.hip,qHip0)>0.4,'v3: поза смерти — таз (угол '+dAng(rig.hip,qHip0).toFixed(2)+' рад)');
    for(let i=0;i<24;i++){animateGLBRig(rig,0.05,{...base,time:i*0.05,turn:0,look:0,dead:0});rig.model.updateMatrixWorld(true)}
  }

console.log('\nRESULT: '+pass+' passed, '+fail+' failed');
  process.exit(fail?1:0);
},e=>{console.error('PARSE FAIL',e&&e.stack||e);process.exit(2)});
