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
/* st = {phase, amp, time, running, onGround, velY, armed, ak, aim, punch, driving,
         speed, steer, emotion} */
export function animateGLBRig(rig,dt,st){
  if(!rig)return;
  dt=dt||0.016;
  const k=1-Math.exp(-14*dt);
  const ph=st.phase||0,amp=Math.max(0,Math.min(1.15,st.amp||0)),t=st.time||0;
  const running=!!st.running,armed=!!st.armed,ak=!!st.ak,aiming=!!st.aim;
  const driving=!!st.driving,onGround=st.onGround!==false;
  const steer=st.steer||0;
  const ud=rig.userData||(rig.userData={});

  /* ===== Эмоции (GCO 0.7.12 «Emotion Animations») ===== */
  if(st.emotion&&onGround&&!driving){
    if(ud._bobApplied){rig.model.position.y-=ud._bobApplied;ud._bobApplied=0;}
    const e=String(st.emotion);
    if(e==='wave'){
      poseTo(rig.hip,0,0.08,0,k);
      poseTo(rig.spine,-0.02,-0.12,0.05,k);
      poseTo(rig.head,0.02,-0.18,0,k);
      poseTo(rig.thighL,-0.05,0,0.02,k);poseTo(rig.thighR,0.05,0,-0.02,k);
      poseTo(rig.shinL,0.08,0,0,k);poseTo(rig.shinR,0.06,0,0,k);
      poseTo(rig.footL,0,0,0,k);poseTo(rig.footR,0,0,0,k);
      poseTo(rig.upperArmR,-0.42,0,-2.45,k);          // рука вверх
      poseTo(rig.forearmR,-0.35+Math.sin(t*7)*0.18,0,-0.55+Math.sin(t*7)*0.42,k); // приветствие
      poseTo(rig.handR,0,0,Math.sin(t*7)*0.3,k);
      poseTo(rig.upperArmL,-0.10,0,0.16,k);
      poseTo(rig.forearmL,-0.32,0,0.12,k);
      poseTo(rig.handL,0,0,0,k);
      return;
    }
    if(e==='cheer'){
      const b=Math.sin(t*4.2);
      const bob=Math.abs(b)*0.05;rig.model.position.y+=bob;ud._bobApplied=bob;
      poseTo(rig.hip,0,0,0,k);
      poseTo(rig.spine,-0.06+b*0.03,0,0,k);
      poseTo(rig.head,-0.18,0,0,k);
      poseTo(rig.thighL,-0.12-0.10*Math.abs(b),0,0.05,k);poseTo(rig.thighR,-0.12-0.10*Math.abs(b),0,-0.05,k);
      poseTo(rig.shinL,0.30+0.18*Math.abs(b),0,0,k);poseTo(rig.shinR,0.30+0.18*Math.abs(b),0,0,k);
      poseTo(rig.footL,-0.12,0,0,k);poseTo(rig.footR,-0.12,0,0,k);
      poseTo(rig.upperArmR,-0.25,0,-2.62-b*0.22,k);poseTo(rig.forearmR,-0.30,0,-0.42,k);
      poseTo(rig.upperArmL,-0.25,0,2.62+b*0.22,k);poseTo(rig.forearmL,-0.30,0,0.42,k);
      poseTo(rig.handR,0,0,0,k);poseTo(rig.handL,0,0,0,k);
      return;
    }
    // dance (по умолчанию)
    const b=t*5.4,b2=t*2.7;
    const bob=Math.abs(Math.sin(b))*0.045;rig.model.position.y+=bob;ud._bobApplied=bob;
    poseTo(rig.hip,0.04*Math.abs(Math.sin(b)),Math.sin(b2)*0.30,Math.sin(b2)*0.10,k);
    poseTo(rig.spine,0.06+Math.abs(Math.sin(b))*0.06,-Math.sin(b2)*0.22,Math.sin(b2)*0.13,k);
    poseTo(rig.head,-0.02,Math.sin(b2)*0.30,Math.sin(b2*1.3)*0.16,k);
    poseTo(rig.thighL,-0.22-0.22*Math.sin(b),0,0.06,k);poseTo(rig.thighR,-0.22+0.22*Math.sin(b),0,-0.06,k);
    poseTo(rig.shinL,0.52+0.26*Math.sin(b),0,0,k);poseTo(rig.shinR,0.52-0.26*Math.sin(b),0,0,k);
    poseTo(rig.footL,-0.16,0,0,k);poseTo(rig.footR,-0.16,0,0,k);
    poseTo(rig.upperArmR,-0.45,0,-1.35-Math.sin(b)*1.05,k);
    poseTo(rig.forearmR,-1.25-Math.sin(b)*0.35,0,-0.45,k);
    poseTo(rig.upperArmL,-0.45,0,1.35+Math.sin(b)*1.05,k);
    poseTo(rig.forearmL,-1.25+Math.sin(b)*0.35,0,0.45,k);
    poseTo(rig.handR,0,0,Math.sin(b)*0.2,k);poseTo(rig.handL,0,0,-Math.sin(b)*0.2,k);
    return;
  }

  /* ===== Смерть: тело обмякает, руки-ноги в стороны (ragdoll-lite) ===== */
  if(st.dead){
    const dk=1-Math.exp(-8*dt);
    poseTo(rig.thighL,-0.35,0.12,0.25,dk);poseTo(rig.thighR,-0.18,-0.12,-0.30,dk);
    poseTo(rig.shinL,0.55,0,0,dk);poseTo(rig.shinR,0.80,0,0,dk);
    poseTo(rig.footL,-0.15,0,0,dk);poseTo(rig.footR,-0.10,0,0,dk);
    poseTo(rig.hip,0.55,0,0.15,dk);
    poseTo(rig.spine,0.62,0.12,0,dk);
    poseTo(rig.head,0.35,-0.15,0,dk);
    if(rig.upperArmL)poseTo(rig.upperArmL,0.15,0,1.25,dk);
    if(rig.upperArmR)poseTo(rig.upperArmR,0.10,0,-1.30,dk);
    if(rig.forearmL)poseTo(rig.forearmL,-0.35,0,0.25,dk);
    if(rig.forearmR)poseTo(rig.forearmR,-0.30,0,-0.25,dk);
    return;
  }

  /* ===== Приземление: короткое амортизирующее приседание ===== */
  if(onGround&&ud.vcoWasAir)ud.vcoLandT=0.24;
  ud.vcoWasAir=!onGround;
  let land=0;
  if(ud.vcoLandT>0){ud.vcoLandT=Math.max(0,ud.vcoLandT-dt);land=ud.vcoLandT/0.24;}
  const crouch=land*land;
  const crch=st.crouch?1:0;

  /* ===== Шаг: асимметричный цикл (мах/опора), привязан к фазе ===== */
  const phq=ph-0.22*Math.sin(2*ph);          // толчок короче маха — как у человека
  const s=Math.sin(phq);
  const legAmp=amp*(running?0.86:0.62);
  const kneeLift=amp*(running?1.25:0.8);
  const legPose=(phLeg,thigh,shin,foot)=>{
    const sw=Math.sin(phLeg);
    const bend=Math.pow(Math.max(0,Math.cos(phLeg*0.92)),2); // колено гнётся в махе, прямо в опоре
    poseTo(thigh,-sw*legAmp-(running?0.10:0.04)-crouch*0.42-crch*0.62,0,0,k);
    poseTo(shin,0.13+bend*kneeLift+Math.max(0,-sw)*0.20+crouch*0.85+crch*1.05,0,0,k);
    poseTo(foot,0.16-0.62*bend-0.22*sw*legAmp-Math.max(0,-sw)*0.22-crouch*0.35+crch*0.35,0,0,k);
  };
  const lean=0.05+amp*(running?0.17:0.09)+(aiming?0.06:0)+crouch*0.22;

  /* ===== Корпус: таз вращается и покачивается, спина — в противоход ===== */
  const breath=Math.sin(t*1.8)*0.012;
  poseTo(rig.hip,crouch*0.55-crch*0.28,s*0.075*amp+(st.turn||0)*0.10,s*0.030*amp-(st.turn||0)*0.24,k);
  poseTo(rig.spine,lean+breath+crch*0.18,-s*0.105*amp+(st.turn||0)*0.05+(aiming?-0.10:0)+0.30*(st.punch>0?Math.sin(Math.min(1,st.punch*1.25)*Math.PI):0)+steer*0.10,s*0.022*amp-(st.turn||0)*0.32,k);
  poseTo(rig.head,-lean*0.55+Math.sin(t*0.85)*0.02,s*0.065*amp+(st.look||0)*0.85+(amp<0.06?Math.sin(t*0.31)*0.05:0),-0.12*(st.punch>0?Math.sin(Math.min(1,st.punch*1.25)*Math.PI):0),k);

  /* ===== Ноги ===== */
  if(!onGround){
    const up=st.velY>0;
    poseTo(rig.thighL,up?-0.75:-0.42,0,0,k);
    poseTo(rig.thighR,up?-0.55:-0.22,0,0,k);
    poseTo(rig.shinL,up?1.25:0.85,0,0,k);
    poseTo(rig.shinR,up?1.0:0.6,0,0,k);
    poseTo(rig.footL,-0.30,0,0,k);
    poseTo(rig.footR,-0.20,0,0,k);
  }else if(driving){
    poseTo(rig.thighL,-1.05,0,0,k);poseTo(rig.thighR,-1.05,0,0,k);
    poseTo(rig.shinL,1.15,0,0,k);poseTo(rig.shinR,1.15,0,0,k);
    poseTo(rig.footL,-0.15,0,0,k);poseTo(rig.footR,-0.15,0,0,k);
  }else{
    legPose(phq,rig.thighL,rig.shinL,rig.footL);
    legPose(phq+Math.PI,rig.thighR,rig.shinR,rig.footR);
  }

  /* ===== Руки: мах В ПРОТИВОФАЗЕ ноге той же стороны ===== */
  let aUR,aFR,aUL,aFL;
  const hit=Math.sin(Math.min(1,Math.max(0,st.punch||0)*1.25)*Math.PI);      // кросс правой (пик ~0.45)
  const jab=Math.sin(Math.min(1,Math.max(0,(st.punch||0))/0.32)*Math.PI);    // джеб левой в начале
  if(!onGround){
    aUR=[-1.15,0,-0.55];aFR=[-0.75,0,-0.35];
    aUL=[-1.15,0,0.55];aFL=[-0.75,0,0.35];
  }else if(driving){
    aUR=[-0.64+steer*0.10,0.09,-0.56+steer*0.24];aFR=[-0.87,0.05,-0.48+steer*0.16];
    aUL=[-0.64-steer*0.10,-0.09,0.56+steer*0.24];aFL=[-0.87,-0.05,0.48+steer*0.16];
  }else if(armed&&ak){
    aUR=[-0.84,0.05,-0.63];aFR=[-0.59,0.10,-0.89];
    aUL=[-0.94,0.22,0.91];aFL=[-0.55,0.08,0.61];
  }else if(armed&&aiming){
    aUR=[-0.95,-0.08,-0.52];aFR=[-0.88,0.05,-0.74];
    aUL=[-0.94,0.24,1.01];aFL=[-0.68,0.03,0.83];
  }else if(armed){ // пистолет опущен/в руке
    aUR=[-0.82,-0.08,-0.58];aFR=[-0.72,0.05,-0.66];
    const sw=amp*(running?0.5:0.3);
    aUL=[-0.12+s*sw,0,0.28];aFL=[-0.38-Math.max(0,s)*0.25*amp,0,0.28];
  }else if(amp>0.05){ // бег/ходьба без оружия — правая рука вперёд когда левая нога вперёд (s>0)
    const sw=amp*(running?0.82:0.58);
    const elbow=running?1.15:0.34;
    aUR=[-0.35-s*sw,0,-0.42];aFR=[-elbow+Math.max(0,-s)*0.30*amp,0,-0.30];
    aUL=[-0.35+s*sw,0,0.42];aFL=[-elbow+Math.max(0,s)*0.30*amp,0,0.30];
  }else{ // idle: лёгкое дыхание и покачивание
    const sway=Math.sin(t*1.1)*0.035;
    aUR=[-0.12+sway,0,-0.28];aFR=[-0.38,0,-0.28];
    aUL=[-0.12-sway,0,0.28];aFL=[-0.38,0,0.28];
  }
  // удар поверх позы: джеб левой (начало), кросс правой (середина)
  if(hit>0){
    const mixTo=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
    aUR=mixTo(aUR,[-1.10,0,-0.85],hit);
    aFR=mixTo(aFR,[-0.25,0,-0.30],hit);
    aUL=mixTo(aUL,[-0.45,0,0.75],hit*0.5);
    aFL=mixTo(aFL,[-0.9,0,0.5],hit*0.5);
  }
  if(jab>0.02&&hit<0.05){
    const mixTo=(a,b,f)=>[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
    aUL=mixTo(aUL,[-1.05,0,0.80],jab);
    aFL=mixTo(aFL,[-0.28,0,0.35],jab);
    aUR=mixTo(aUR,[-0.55,0,-0.75],jab*0.55);
    aFR=mixTo(aFR,[-0.95,0,-0.45],jab*0.55);
  }
  poseTo(rig.upperArmR,aUR[0],aUR[1],aUR[2],k);
  poseTo(rig.forearmR,aFR[0],aFR[1],aFR[2],k);
  poseTo(rig.upperArmL,aUL[0],aUL[1],aUL[2],k);
  poseTo(rig.forearmL,aFL[0],aFL[1],aFL[2],k);
  poseTo(rig.handR,0,0,0,k);
  poseTo(rig.handL,0,0,0,k);

  /* ===== Вертикальный боб + присед при приземлении (без накопления) ===== */
  if(ud._bobApplied){rig.model.position.y-=ud._bobApplied;ud._bobApplied=0;}
  let bob=0;
  if(onGround&&amp>0.05)bob+=Math.abs(Math.sin(ph))*0.028*amp*(running?1.6:1);
  if(crouch>0.01)bob-=crouch*0.16;
  if(crch)bob-=crch*0.13;
  if(bob!==0){rig.model.position.y+=bob;ud._bobApplied=bob;}
}
