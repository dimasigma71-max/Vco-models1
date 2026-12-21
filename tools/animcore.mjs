// VCO procedural GLB animation core — single source of truth.
// These functions are copied VERBATIM into index.html (keep in sync!).
import * as THREE from 'three/build/three.module.js';

/* --- bone name matching (Mixamo + "thigh.L_039"-style rigs) --- */
export function glbNormName(name){
  return String(name||'').toLowerCase()
    .replace(/mixamorig:?/g,'')
    .replace(/[\s._-]+/g,'')
    .replace(/[0-9]+$/,'');
}
export function glbSideOf(n){
  if(/left|l$/.test(n))return'L';
  if(/right|r$/.test(n))return'R';
  return'';
}
export function glbMatchPart(n,part){
  switch(part){
    case 'thigh':return/(thigh|upleg|upperleg|legup)/.test(n);
    case 'shin':return/(shin|calf|loleg|lowerleg|leglo)/.test(n);
    case 'foot':return/(foot|ankle)/.test(n);
    case 'upperArm':return/(upperarm|uparm)/.test(n)||(/(^|left|right)arm/.test(n)&&!/fore|lower/.test(n));
    case 'forearm':return/(forearm|lowarm|elbow)/.test(n);
    case 'hand':return/hand/.test(n)&&!/finger|thumb|palm/.test(n);
    case 'spine':return/(spine|chest|torso)/.test(n);
    case 'neck':return/neck/.test(n);
    case 'head':return/head/.test(n);
    case 'hip':return/(hip|pelvis)/.test(n);
  }
  return false;
}
export function glbFindBone(bones,part,side){
  for(const b of bones){
    const n=glbNormName(b.name);
    if(!glbMatchPart(n,part))continue;
    const s=glbSideOf(n);
    if(side){ if(s&&s!==side)continue; if(!s)continue; }
    return b;
  }
  return null;
}

/* --- rig build: collect bones + rest world orientations --- */
const _pa1=new THREE.Quaternion(),_pa2=new THREE.Quaternion(),_pa3=new THREE.Quaternion(),_pa4=new THREE.Quaternion();
const _pa5=new THREE.Euler();
export function buildAnimRig(model){
  const bones=[];
  model.traverse(o=>{if(o.isBone)bones.push(o)});
  const rig={model,bones};
  for(const part of ['thigh','shin','foot','upperArm','forearm','hand']){
    rig[part+'L']=glbFindBone(bones,part,'L');
    rig[part+'R']=glbFindBone(bones,part,'R');
  }
  for(const part of ['hip','spine','neck','head'])rig[part]=glbFindBone(bones,part,'');
  model.updateMatrixWorld(true);
  for(const b of bones){
    b.userData.vcoRestQ=b.quaternion.clone();
    b.userData.vcoRestWQ=new THREE.Quaternion();
    b.getWorldQuaternion(b.userData.vcoRestWQ);
  }
  return rig;
}

/* --- pose: set bone to rest composed with world-axis rotation (X,Y,Z order), slerped --- */
export function poseTo(b,ax,ay,az,k){
  if(!b)return;
  if(!b.userData.vcoRestQ){b.userData.vcoRestQ=b.quaternion.clone();b.userData.vcoRestWQ=new THREE.Quaternion();b.getWorldQuaternion(b.userData.vcoRestWQ);}
  if(ax===0&&ay===0&&az===0){b.quaternion.slerp(b.userData.vcoRestQ,k);return;}
  _pa5.set(ax,ay,az,'XYZ');
  _pa2.setFromEuler(_pa5);                        // R (world order XYZ)
  _pa1.copy(b.userData.vcoRestWQ).invert();     // inv(Wrest)
  _pa3.copy(_pa1).multiply(_pa2).multiply(b.userData.vcoRestWQ); // Δ = inv(Wrest)·R·Wrest
  _pa4.copy(b.userData.vcoRestQ).multiply(_pa3); // L' = Lrest·Δ
  b.quaternion.slerp(_pa4,k);
}

/* --- master pose: one call per frame --------------------------------- */
/* st = {phase, amp, time, running, onGround, velY, armed, ak, aim, punch, driving} */
export function animateGLBRig(rig,dt,st){
  if(!rig)return;
  const k=1-Math.exp(-14*(dt||0.016));
  const ph=st.phase||0,amp=st.amp||0,t=st.time||0;
  const running=!!st.running,armed=!!st.armed,ak=!!st.ak,aiming=!!st.aim;
  const punch=st.punch||0;
  const hit=punch>0?Math.sin(Math.min(1,punch*1.25)*Math.PI):0; // 0→1→0 удар
  const s=Math.sin(ph);
  const lean=0.05+amp*(running?0.15:0.09)+(aiming?0.06:0)+(hit*0.06);
  const breath=Math.sin(t*1.8)*0.012;
  // корпус
  poseTo(rig.hip,0,s*0.03*amp,s*0.018*amp,k);
  poseTo(rig.spine,lean+breath,-s*0.10*amp+(aiming?-0.10:0)+0.30*hit,0,k);
  poseTo(rig.head,-lean*0.55+Math.sin(t*0.85)*0.02,s*0.06*amp,-0.12*hit,k);
  // ноги
  if(!st.onGround){
    const up=st.velY>0;
    poseTo(rig.thighL,up?-0.75:-0.42,0,0,k);
    poseTo(rig.thighR,up?-0.55:-0.22,0,0,k);
    poseTo(rig.shinL,up?1.25:0.85,0,0,k);
    poseTo(rig.shinR,up?1.0:0.6,0,0,k);
    poseTo(rig.footL,-0.30,0,0,k);
    poseTo(rig.footR,-0.20,0,0,k);
  }else if(st.driving){
    poseTo(rig.thighL,-1.05,0,0,k);poseTo(rig.thighR,-1.05,0,0,k);
    poseTo(rig.shinL,1.15,0,0,k);poseTo(rig.shinR,1.15,0,0,k);
    poseTo(rig.footL,-0.15,0,0,k);poseTo(rig.footR,-0.15,0,0,k);
  }else{
    const legAmp=amp*(running?0.88:0.62);
    const swL=s*legAmp,swR=-s*legAmp;
    poseTo(rig.thighL,-swL,0,0,k);
    poseTo(rig.thighR,-swR,0,0,k);
    poseTo(rig.shinL,0.18+Math.max(0,-swL)*(running?1.35:1.15),0,0,k);
    poseTo(rig.shinR,0.18+Math.max(0,-swR)*(running?1.35:1.15),0,0,k);
    poseTo(rig.footL,-0.10-swL*0.5,0,0,k);
    poseTo(rig.footR,-0.10-swR*0.5,0,0,k);
  }
  // руки — базовые цели [x,y,z]
  let aUR,aFR,aUL,aFL;
  if(!st.onGround){
    aUR=[-1.15,0,-0.55];aFR=[-0.75,0,-0.35];
    aUL=[-1.15,0,0.55];aFL=[-0.75,0,0.35];
  }else if(st.driving){
    aUR=[-0.64,0.09,-0.56];aFR=[-0.87,0.05,-0.48];
    aUL=[-0.64,-0.09,0.56];aFL=[-0.87,-0.05,0.48];
  }else if(armed&&ak){
    aUR=[-0.84,0.05,-0.63];aFR=[-0.59,0.10,-0.89];
    aUL=[-0.94,0.22,0.91];aFL=[-0.55,0.08,0.61];
  }else if(armed&&aiming){
    aUR=[-0.95,-0.08,-0.52];aFR=[-0.88,0.05,-0.74];
    aUL=[-0.94,0.24,1.01];aFL=[-0.68,0.03,0.83];
  }else if(armed){ // пистолет опущен/в руке
    aUR=[-0.82,-0.08,-0.58];aFR=[-0.72,0.05,-0.66];
    const sw=amp*(running?0.5:0.3);
    aUL=[-0.12-s*sw,0,0.28];aFL=[-0.38-Math.max(0,-s)*0.25*amp,0,0.28];
  }else if(amp>0.05){ // бег без оружия
    const sw=amp*(running?0.8:0.55);
    aUR=[-0.35+s*sw,0,-0.42];aFR=[-0.35-Math.max(0,s)*0.30*amp,0,-0.30];
    aUL=[-0.35-s*sw,0,0.42];aFL=[-0.35-Math.max(0,-s)*0.30*amp,0,0.30];
  }else{ // idle
    const sway=Math.sin(t*1.1)*0.035;
    aUR=[-0.12+sway,0,-0.28];aFR=[-0.38,0,-0.28];
    aUL=[-0.12-sway,0,0.28];aFL=[-0.38,0,0.28];
  }
  // удар поверх позы правой руки
  if(hit>0){
    const mixTo=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
    aUR=mixTo(aUR,[-1.10,0,-0.85],hit);
    aFR=mixTo(aFR,[-0.25,0,-0.30],hit);
    aUL=mixTo(aUL,[-0.45,0,0.75],hit*0.5);
    aFL=mixTo(aFL,[-0.9,0,0.5],hit*0.5);
  }
  poseTo(rig.upperArmR,aUR[0],aUR[1],aUR[2],k);
  poseTo(rig.forearmR,aFR[0],aFR[1],aFR[2],k);
  poseTo(rig.upperArmL,aUL[0],aUL[1],aUL[2],k);
  poseTo(rig.forearmL,aFL[0],aFL[1],aFL[2],k);
  poseTo(rig.handR,0,0,0,k);
  poseTo(rig.handL,0,0,0,k);
  // лёгкое подпрыгивание при беге
  if(rig._bobApplied){rig.model.position.y-=rig._bobApplied;rig._bobApplied=0;}
  if(st.onGround&&amp>0.05){
    const bob=Math.abs(Math.sin(ph))*0.03*amp*(running?1.6:1);
    rig.model.position.y+=bob;rig._bobApplied=bob;
  }
}
