// MINE MATE v0.5.148 — On-screen Idle Guard
// Character model, skin handling, movement, autonomous actions and interactions.
export function createCharacterSystem({ THREE, scene, camera, renderer, status, translations, getCurrentLanguage, toggleLabel }) {
const root=new THREE.Group();scene.add(root);const projectedActor=new THREE.Vector3();let armModel='normal';
// Skin regions in 64x64 coordinates. BoxGeometry groups are +X,-X,+Y,-Y,+Z,-Z.
let skinCanvas=null,skinTexture=null,modelParts=[];
function defaultSkin(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#d9b18d';x.fillRect(0,0,64,64);x.fillStyle='#247b53';x.fillRect(0,16,64,32);x.fillRect(0,48,64,16);x.fillStyle='#20252a';x.fillRect(8,0,8,8);x.fillRect(0,8,32,8);x.fillStyle='#168b5b';x.fillRect(32,0,32,16);x.fillStyle='#8f263b';x.fillRect(9,10,2,2);x.fillRect(13,10,2,2);return c}
skinCanvas=defaultSkin();
function cropMaterial(rect){const c=document.createElement('canvas');c.width=Math.max(1,rect[2]);c.height=Math.max(1,rect[3]);const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(skinCanvas,rect[0],rect[1],rect[2],rect[3],0,0,c.width,c.height);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.magFilter=THREE.NearestFilter;tex.minFilter=THREE.NearestFilter;return new THREE.MeshStandardMaterial({map:tex,roughness:1,transparent:true,alphaTest:0.015,side:THREE.FrontSide});}
function faceMats(r){return r.map(cropMaterial)}
// Region order: right, left, top, bottom, front, back.
function cube(parent,size,center,regions){const g=new THREE.BoxGeometry(size[0]/16,size[1]/16,size[2]/16);const m=new THREE.Mesh(g,faceMats(regions));m.position.set(center[0]/16,center[1]/16,center[2]/16);m.castShadow=true;m.receiveShadow=true;parent.add(m);modelParts.push(m);return m}
function addCuboid(parent,size,center,uv,inflate=0){const [w,h,d]=size;const [u,v]=uv;const s=inflate;const W=w+2*s,H=h+2*s,D=d+2*s;const regions=[
[u+ d+w, v+d, d,h], [u, v+d, d,h], [u+d,v,w,d], [u+d+w,v,w,d], [u+d,v+d,w,h], [u+d+w+d,v+d,w,h]
];return cube(parent,[W,H,D],center,regions)}
function buildCharacter(){while(root.children.length){const o=root.children.pop();o.traverse?.(n=>{if(n.geometry)n.geometry.dispose();if(n.material)for(const m of(Array.isArray(n.material)?n.material:[n.material])){m.map?.dispose();m.dispose()}})}modelParts=[];
// Coordinates are in pixels; ground at y=0, feet touch y=0 and head top is y=32 (2 blocks total height).
const body=new THREE.Group();root.add(body);addCuboid(body,[8,12,4],[0,18,0],[16,16]);addCuboid(body,[8,12,4],[0,18,0],[16,32],.25); // jacket overlay
const headPivot=new THREE.Group();headPivot.position.set(0,24/16,0);root.add(headPivot);addCuboid(headPivot,[8,8,8],[0,4,0],[0,0]);addCuboid(headPivot,[8,8,8],[0,4,0],[32,0],.25);
const arms=[],legs=[];
for(const side of [-1,1]){const isLeft=side>0;const arm=new THREE.Group();const armWidth=armModel==='slim'?3:4;arm.position.set(side*(armWidth/2+4)/16,24/16,0);root.add(arm);const armUV=isLeft?[32,48]:[40,16];addCuboid(arm,[armWidth,12,4],[0,-6,0],armUV);addCuboid(arm,[armWidth,12,4],[0,-6,0],isLeft?[48,48]:[40,32],.2);arms.push(arm);
const leg=new THREE.Group();leg.position.set(side*2/16,12/16,0);root.add(leg);const legUV=isLeft?[16,48]:[0,16];addCuboid(leg,[4,12,4],[0,-6,0],legUV);addCuboid(leg,[4,12,4],[0,-6,0],isLeft?[0,48]:[0,32],.18);legs.push(leg)}
return {headPivot,body,arms,legs};}
let actor=buildCharacter();
let targetX=0,follow=true,wander=true,gaze=true,idleActions=true,lastWander=0;
// Responsive travel limits use the projected body bounds. The character may
// briefly cross the screen edge, then receives an inward target and turns back.
let viewMinX=-4.7,viewMaxX=4.7,movementMinX=-4.0,movementMaxX=4.0;
let boundaryReturning=false;
const characterBounds=new THREE.Box3();
const characterBoundsSize=new THREE.Vector3();
function getCharacterHalfWidth(){
 root.updateMatrixWorld(true);
 characterBounds.setFromObject(root);
 characterBounds.getSize(characterBoundsSize);
 const halfWidth=characterBoundsSize.x*.5;
 return Number.isFinite(halfWidth)?Math.max(.28,halfWidth):.48;
}
function getProjectedCharacterBounds(){
 // Project all eight corners of the current world-space body box. This catches
 // the head/chin and front-facing depth shift that a world-X width alone misses.
 root.updateMatrixWorld(true);
 camera.updateMatrixWorld(true);
 characterBounds.setFromObject(root);
 const min=characterBounds.min,max=characterBounds.max;
 let minNdcX=Infinity,maxNdcX=-Infinity;
 const corner=new THREE.Vector3();
 for(let xi=0;xi<2;xi++)for(let yi=0;yi<2;yi++)for(let zi=0;zi<2;zi++){
  corner.set(xi?max.x:min.x,yi?max.y:min.y,zi?max.z:min.z).project(camera);
  if(Number.isFinite(corner.x)){minNdcX=Math.min(minNdcX,corner.x);maxNdcX=Math.max(maxNdcX,corner.x);}
 }
 const cameraPoint=root.getWorldPosition(new THREE.Vector3()).applyMatrix4(camera.matrixWorldInverse);
 const depth=Math.max(.1,-cameraPoint.z);
 const halfViewWidth=depth*Math.tan(THREE.MathUtils.degToRad(camera.fov*.5))*camera.aspect;
 return {minNdcX,maxNdcX,halfViewWidth};
}
function applyCharacterSafeBounds(){
 // The character may briefly step beyond the visible edge, but autonomous
 // idle actions are suspended until the complete body has returned on-screen.
 const halfWidth=getCharacterHalfWidth();
 const overrun=Math.max(.22,halfWidth*.72);
 movementMinX=viewMinX-overrun;
 movementMaxX=viewMaxX+overrun;
 targetX=THREE.MathUtils.clamp(targetX,movementMinX,movementMaxX);
 if(rushStart)return false;
 root.position.x=THREE.MathUtils.clamp(root.position.x,movementMinX,movementMaxX);
 const projected=getProjectedCharacterBounds();
 const edgeLimit=.995;
 const outsideLeft=projected.minNdcX < -edgeLimit;
 const outsideRight=projected.maxNdcX > edgeLimit;
 const outside=outsideLeft||outsideRight;
 if(outside){
  const inwardDirection=outsideLeft?1:-1;
  const targetIsInward=(targetX-root.position.x)*inwardDirection>.12;
  if(!boundaryReturning||!targetIsInward){
   const inwardDistance=Math.max(1.25,halfWidth+.85);
   const inwardTarget=root.position.x+inwardDirection*inwardDistance;
   targetX=THREE.MathUtils.clamp(inwardTarget,movementMinX,movementMaxX);
  }
  boundaryReturning=true;
 }else{
  boundaryReturning=false;
 }
 return outside;
}
function setMovementTarget(x){
 if(!Number.isFinite(x))return;
 targetX=THREE.MathUtils.clamp(x,movementMinX,movementMaxX);
}
function refreshMovementBounds(){
 camera.updateMatrixWorld();
 const plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
 const edgeX=[];
 for(const nx of [-.86,.86]){
  let hit=null;
  for(const ny of [-.62,-.72,-.82,-.90]){
   const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(nx,ny),camera);
   const point=new THREE.Vector3();
   if(ray.ray.intersectPlane(plane,point)&&Number.isFinite(point.x)){hit=point;break;}
  }
  if(hit)edgeX.push(hit.x);
 }
 if(edgeX.length===2){
  const left=Math.min(...edgeX),right=Math.max(...edgeX);
  if(Number.isFinite(left)&&Number.isFinite(right)&&right-left>.8){viewMinX=left;viewMaxX=right;}
 }
 applyCharacterSafeBounds();
}
let pointerNX=0,pointerNY=0,pointerSeen=false,pointerMovedAt=performance.now(),curiosityNearSince=0,curiosityUntil=0,nextCuriosity=performance.now()+12000+Math.random()*10000,yawnUntil=0,yawnRecoveryUntil=0,nextYawn=performance.now()+30000+Math.random()*20000,idleLookUntil=0,idleLookX=0,idleLookY=0,nextIdleLook=0;let pauseUntil=0,nextPause=performance.now()+5000+Math.random()*5000,nextHop=performance.now()+7000+Math.random()*7000,hopStart=0,hopDuration=520;let sitUntil=0,nextSit=performance.now()+11000+Math.random()*9000,sitOffset=0,sitLegAngle=0;let waveUntil=0,nextWave=performance.now()+14000+Math.random()*12000,waveArm=0,waveRestoreYaw=0,wasWaving=false;let spinStart=0,spinUntil=0,spinBaseYaw=0,nextSpin=performance.now()+55000+Math.random()*25000;let sleepUntil=0,nextSleep=performance.now()+55000+Math.random()*30000;let wasSleeping=false,sleepFlopStart=0,sleepFlopSide=1;let rushStart=0,rushBaseX=0,rushBaseZ=0,rushBaseYaw=0,rushVisualY=0,rushCooldownUntil=0,nextRush=performance.now()+70000+Math.random()*30000;const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2();refreshMovementBounds();function screenToX(e){const r=renderer.domElement.getBoundingClientRect();pointer.x=(e.clientX-r.left)/r.width*2-1;pointer.y=-(e.clientY-r.top)/r.height*2+1;raycaster.setFromCamera(pointer,camera);const p=new THREE.Vector3();raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),p);return THREE.MathUtils.clamp(p.x,movementMinX,movementMaxX)}
let clickReactionUntil=0,clickHopStart=0,headPatUntil=0,suppressHeadClick=false;
// Lock all character actions while rushing toward the camera to prevent animation resets from leaving the character at an incorrect height.
let rushControlsLocked=false;
function setRushControlsLocked(locked){
 rushControlsLocked=locked;
 ['#actionSit','#actionYawn','#actionSpin','#actionRush'].forEach(sel=>{const el=document.querySelector(sel);if(el)el.disabled=locked;});
}
function setPointerRay(e){const r=renderer.domElement.getBoundingClientRect();pointer.x=(e.clientX-r.left)/r.width*2-1;pointer.y=-(e.clientY-r.top)/r.height*2+1;raycaster.setFromCamera(pointer,camera)}function hitCharacter(e){setPointerRay(e);return raycaster.intersectObjects(modelParts,true).length>0}function hitHead(e){setPointerRay(e);return raycaster.intersectObject(actor.headPivot,true).length>0}renderer.domElement.addEventListener('pointerdown',e=>{if(rushStart)return;if(hitHead(e)){const now=performance.now();sleepUntil=0;wasSleeping=false;sleepFlopStart=0;headPatUntil=now+1700;suppressHeadClick=true;clickReactionUntil=0;clickHopStart=0;waveUntil=0;wasWaving=false;pauseUntil=0;root.rotation.y=0}});renderer.domElement.addEventListener('pointermove',e=>{pointerNX=(e.clientX/innerWidth)*2-1;pointerNY=1-(e.clientY/innerHeight)*2;pointerSeen=true;pointerMovedAt=performance.now();if(follow&&!rushStart)setMovementTarget(screenToX(e))});renderer.domElement.addEventListener('click',e=>{if(rushStart)return;sleepUntil=0;wasSleeping=false;sleepFlopStart=0;if(suppressHeadClick){suppressHeadClick=false;return}if(hitCharacter(e)){const now=performance.now(),wasSitting=!!sitUntil;clickReactionUntil=now+2300;clickHopStart=wasSitting?0:now;waveUntil=0;wasWaving=false;if(wasSitting)sitUntil=Math.max(sitUntil,clickReactionUntil+350);else sitUntil=0;pauseUntil=0;root.rotation.y=0}else setMovementTarget(screenToX(e))});

function prepareManualAction(){const now=performance.now();sleepUntil=0;wasSleeping=false;sleepFlopStart=0;pauseUntil=0;sitUntil=0;yawnUntil=0;yawnRecoveryUntil=0;spinStart=0;spinUntil=0;rushStart=0;clickReactionUntil=0;clickHopStart=0;hopStart=0;waveUntil=0;wasWaving=false;headPatUntil=0;root.rotation.z=0;root.scale.setScalar(1);actor.headPivot.scale.setScalar(1);actor.headPivot.rotation.z=0;actor.body.rotation.x=0;actor.body.rotation.z=0;root.position.y=0;return now}
document.querySelector('#actionSit').addEventListener('click',()=>{if(rushStart)return;const now=prepareManualAction();setMovementTarget(root.position.x);sitUntil=now+5600;status.textContent=translations[getCurrentLanguage()].actionSit});
document.querySelector('#actionYawn').addEventListener('click',()=>{if(rushStart)return;const now=prepareManualAction();setMovementTarget(root.position.x);yawnUntil=now+2600;yawnRecoveryUntil=now+4300;status.textContent=translations[getCurrentLanguage()].actionYawn});
document.querySelector('#actionSpin').addEventListener('click',()=>{if(rushStart)return;const now=prepareManualAction();setMovementTarget(root.position.x);spinStart=now;spinUntil=now+2200;spinBaseYaw=root.rotation.y;status.textContent=translations[getCurrentLanguage()].actionSpin});
document.querySelector('#actionRush').addEventListener('click',()=>{if(rushStart)return;const now=prepareManualAction();rushStart=now;setRushControlsLocked(true);rushBaseX=root.position.x;rushBaseZ=root.position.z;rushBaseYaw=root.rotation.y;setMovementTarget(root.position.x);status.textContent=translations[getCurrentLanguage()].actionRush});
function updateArmSwitch(){const isSlim=armModel==='slim';const control=document.querySelector('#armModelToggle');control.setAttribute('aria-checked',String(isSlim));control.setAttribute('aria-label',isSlim?'SLIM (3px)':'NORMAL (4px)');document.querySelector('#normalArmLabel').classList.toggle('active',!isSlim);document.querySelector('#slimArmLabel').classList.toggle('active',isSlim)}document.querySelector('#armModelToggle').addEventListener('click',()=>{if(rushStart)return;armModel=armModel==='normal'?'slim':'normal';actor=buildCharacter();updateArmSwitch();status.textContent='手臂模式：'+(armModel==='slim'?'SLIM（3px）':'NORMAL（4px）')+' · Skin 保留'});
function applySkin(img){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.drawImage(img,0,0,64,64);skinCanvas=c;const old= [...modelParts];actor=buildCharacter();status.textContent='Skin 已套用 · 64×64 UV 貼圖';}
document.querySelector('#skin').addEventListener('change',e=>{if(rushStart){e.target.value='';return}const f=e.target.files?.[0];if(!f)return;const url=URL.createObjectURL(f),img=new Image();img.onload=()=>{if(img.width!==64||img.height!==64){status.textContent='Please select a 64×64 PNG skin.';URL.revokeObjectURL(url);return}applySkin(img);URL.revokeObjectURL(url)};img.onerror=()=>{status.textContent='Failed to load image.';URL.revokeObjectURL(url)};img.src=url});

function update(dt,now,phase){
if(rushStart&&!rushControlsLocked)setRushControlsLocked(true);const rushProtected=(!!rushStart&&(now-rushStart)/1000<5.5)||now<rushCooldownUntil;
let boundaryOutside=!rushProtected&&applyCharacterSafeBounds();
if(boundaryOutside){
 // Never let an autonomous pose begin or continue outside the visible stage.
 pauseUntil=0;sitUntil=0;sleepUntil=0;sleepFlopStart=0;wasSleeping=false;
 yawnUntil=0;yawnRecoveryUntil=0;spinStart=0;spinUntil=0;waveUntil=0;wasWaving=false;
 hopStart=0;clickHopStart=0;clickReactionUntil=0;headPatUntil=0;curiosityUntil=0;curiosityNearSince=0;
}
const canIdleAct=idleActions&&!rushProtected&&!boundaryOutside;if(wander&&!rushProtected&&!boundaryOutside&&now>=spinUntil&&now-lastWander>3200&&Math.abs(targetX-root.position.x)<.4&&!sitUntil&&now>=sleepUntil&&now>=yawnRecoveryUntil&&now>=yawnUntil){setMovementTarget(THREE.MathUtils.lerp(movementMinX,movementMaxX,Math.random()));lastWander=now}if(canIdleAct&&!pauseUntil&&!sitUntil&&now>=sleepUntil&&now>=spinUntil&&now>=yawnRecoveryUntil&&now>nextPause&&Math.abs(targetX-root.position.x)<.45){pauseUntil=now+900+Math.random()*1300;nextPause=now+6500+Math.random()*6500}if(pauseUntil&&now>=pauseUntil)pauseUntil=0;if(canIdleAct&&!sitUntil&&now>=sleepUntil&&!pauseUntil&&now>=spinUntil&&now>=yawnRecoveryUntil&&now>=yawnUntil&&now>nextSit&&Math.abs(targetX-root.position.x)<.45){sitUntil=now+5500+Math.random()*3500;nextSit=now+15000+Math.random()*14000}if(sitUntil&&now>=sitUntil)sitUntil=0;if(canIdleAct&&now>=sleepUntil&&now>nextSleep&&now>=spinUntil&&now>=yawnUntil&&now>=yawnRecoveryUntil&&now>=clickReactionUntil&&now>=headPatUntil&&now>=waveUntil&&(!hopStart||now-hopStart>=hopDuration)&&Math.abs(targetX-root.position.x)<.1){sleepUntil=now+10000;nextSleep=now+120000+Math.random()*60000;sitUntil=0;hopStart=0;clickHopStart=0;}const sleeping=now<sleepUntil;if(wasSleeping&&!sleeping&&canIdleAct&&Math.random()<.55){sleepFlopStart=now;sleepFlopSide=Math.random()<.5?-1:1;pauseUntil=now+5200;sitUntil=0;hopStart=0;clickHopStart=0;waveUntil=0}wasSleeping=sleeping;const flopElapsed=sleepFlopStart?(now-sleepFlopStart)/1000:99;const sleepFlopActive=flopElapsed<5.0; if(!sleepFlopActive)sleepFlopStart=0;const flopLying=sleepFlopActive&&flopElapsed<3.0;const flopRising=sleepFlopActive&&flopElapsed>=3.0&&flopElapsed<3.55;const flopWaking=sleepFlopActive&&flopElapsed>=3.55;const sitting=!!sitUntil||sleeping||flopLying||flopRising;const yawning=now<yawnUntil;const yawnRecovering=!yawning&&now<yawnRecoveryUntil;const dx=targetX-root.position.x;let spinning=now<spinUntil;if(canIdleAct&&!spinning&&!rushStart&&!sitting&&!pauseUntil&&!yawning&&!yawnRecovering&&now>=clickReactionUntil&&now>=headPatUntil&&now>nextSpin&&Math.abs(dx)<.1&&(!hopStart||now-hopStart>=hopDuration)&&now>=waveUntil){spinStart=now;spinUntil=now+2200;spinBaseYaw=root.rotation.y;nextSpin=now+65000+Math.random()*30000;spinning=true}if(canIdleAct&&!rushStart&&!sitting&&!pauseUntil&&!yawning&&!yawnRecovering&&!spinning&&now>=clickReactionUntil&&now>=headPatUntil&&now>=waveUntil&&now>nextRush&&Math.abs(dx)<.12&&(!hopStart||now-hopStart>=hopDuration)){rushStart=now;rushBaseX=root.position.x;rushBaseZ=root.position.z;rushBaseYaw=root.rotation.y;nextRush=now+85000+Math.random()*45000;hopStart=0;clickHopStart=0;waveUntil=0}const rushElapsed=rushStart?(now-rushStart)/1000:99;const rushing=!!rushStart&&rushElapsed<5.50;if(rushStart&&!rushing){root.position.x=rushBaseX;root.position.y=0;root.position.z=rushBaseZ;root.scale.setScalar(1);root.rotation.y=rushBaseYaw;actor.headPivot.scale.setScalar(1);actor.headPivot.rotation.z=0;rushCooldownUntil=now+12000;rushStart=0;setRushControlsLocked(false)}if(rushing){const smooth=t=>t*t*(3-2*t);const approach=THREE.MathUtils.clamp(rushElapsed/1.55,0,1);const retreat=THREE.MathUtils.clamp((rushElapsed-4.00)/1.10,0,1);const travel=smooth(approach)*(1-smooth(retreat));camera.updateMatrixWorld();const closePoint=new THREE.Vector3(0,-3.05,-5.2).applyMatrix4(camera.matrixWorld);root.position.x=THREE.MathUtils.lerp(rushBaseX,closePoint.x,travel);rushVisualY=THREE.MathUtils.lerp(0,closePoint.y,travel);root.position.y=rushVisualY;root.position.z=THREE.MathUtils.lerp(rushBaseZ,closePoint.z,travel);const closeScale=THREE.MathUtils.lerp(1,2.15,travel);root.scale.setScalar(closeScale);if(rushElapsed<1.55){root.rotation.y=THREE.MathUtils.lerp(root.rotation.y,0,Math.min(1,dt*5));}else if(rushElapsed>=4.00){const turnTarget=Math.PI;const yawDelta=THREE.MathUtils.euclideanModulo(turnTarget-root.rotation.y+Math.PI,Math.PI*2)-Math.PI;root.rotation.y+=yawDelta*Math.min(1,dt*7);}else{root.rotation.y=0;}actor.headPivot.scale.setScalar(1);}const moving=Math.abs(dx)>.1&&!pauseUntil&&!sleeping&&!sleepFlopActive&&!sitting&&!yawning&&!yawnRecovering&&!spinning&&!rushing;if(moving){const step=Math.min(Math.abs(dx),dt*1.65);const proposedX=root.position.x+Math.sign(dx)*step;root.position.x=THREE.MathUtils.clamp(proposedX,movementMinX,movementMaxX);if(Math.abs(root.position.x-targetX)<.015)root.position.x=targetX;const moveYaw=dx>0?Math.PI/2:-Math.PI/2;const yawDelta=THREE.MathUtils.euclideanModulo(moveYaw-root.rotation.y+Math.PI,Math.PI*2)-Math.PI;root.rotation.y+=yawDelta*Math.min(1,dt*8)}if(sitting)root.rotation.y=0;if(canIdleAct&&!moving&&!spinning&&!rushing&&!sitting&&now>=yawnRecoveryUntil&&now>=yawnUntil&&now>nextHop){hopStart=now;nextHop=now+9000+Math.random()*9000}const hopProgress=hopStart?((now-hopStart)/hopDuration):-1;const hopping=hopProgress>=0&&hopProgress<1;const clickHopProgress=clickHopStart?((now-clickHopStart)/720):-1;const clickHopping=clickHopProgress>=0&&clickHopProgress<1;const spinHop=spinning?Math.abs(Math.sin(((now-spinStart)/2200)*Math.PI*2))*.24:0;const flopRiseY=flopRising?Math.sin(((flopElapsed-3.0)/.55)*Math.PI)*.24:0;const hopY=(clickHopping?Math.sin(clickHopProgress*Math.PI)*.34:(hopping?Math.sin(hopProgress*Math.PI)*.16:0))+spinHop+flopRiseY;if(hopProgress>=1)hopStart=0;if(canIdleAct&&!moving&&!spinning&&!rushing&&!sitting&&!pauseUntil&&!hopping&&!yawning&&!yawnRecovering&&now>=clickReactionUntil&&now>nextWave){waveArm=Math.random()<.5?0:1;waveRestoreYaw=root.rotation.y;waveUntil=now+1900;nextWave=now+22000+Math.random()*22000}const clickReacting=now<clickReactionUntil;const headPatting=now<headPatUntil ;const waving=now<waveUntil;
if(canIdleAct&&!moving&&!spinning&&!rushing&&!sitting&&!sleeping&&!pauseUntil&&!clickReacting&&!headPatting&&!waving&&!hopping&&!clickHopping&&now>nextYawn&&now>=yawnUntil){yawnUntil=now+2600;yawnRecoveryUntil=yawnUntil+2000;nextYawn=now+45000+Math.random()*25000}
if(clickReacting){root.rotation.y=0;wasWaving=false}else if(waving){root.rotation.y=0;wasWaving=true}else if(wasWaving){root.rotation.y=waveRestoreYaw;wasWaving=false;}if(yawning||yawnRecovering)root.rotation.y=0;if(spinning){const spinProgress=Math.min(1,(now-spinStart)/2200);root.rotation.y=spinBaseYaw+spinProgress*Math.PI*4;if(spinProgress>=1){root.rotation.y=spinBaseYaw;spinUntil=0;spinning=false}}const rushRunning=rushing&&(rushElapsed<1.55||rushElapsed>=4.00);const swing=(moving||rushRunning)?Math.sin(phase*13)*.82:0;const sitSwing=(sitting&&!sleeping&&!sleepFlopActive)?Math.sin(phase*2.2)*.10:0;sitLegAngle=THREE.MathUtils.lerp(sitLegAngle,sitting?-1.28:0,Math.min(1,dt*7));actor.legs[0].rotation.x=sitLegAngle+swing+sitSwing;actor.legs[1].rotation.x=sitLegAngle-swing-sitSwing;actor.legs[0].rotation.z=THREE.MathUtils.lerp(actor.legs[0].rotation.z,(yawning&&!sleepFlopActive)?-.087:0,.18);actor.legs[1].rotation.z=THREE.MathUtils.lerp(actor.legs[1].rotation.z,(yawning&&!sleepFlopActive)?.087:0,.18);actor.arms[0].rotation.x=sitting?-.12:-swing*.72;actor.arms[1].rotation.x=sitting?-.12:swing*.72;for(let i=0;i<2;i++){const activeWave=waving&&i===waveArm;const raise=flopWaking?Math.PI+Math.sin(phase*24+(i===0?0:Math.PI))*.78:(clickReacting?Math.PI+Math.sin(phase*17+(i===0?0:Math.PI))*.42:(yawning?(i===0?Math.PI+.28:Math.PI-.28)+Math.sin(phase*4)*.025:(spinning?Math.PI+(i===0?.16:-.16):(activeWave?Math.PI+Math.sin(phase*12)*.24:0))));actor.arms[i].rotation.z=THREE.MathUtils.lerp(actor.arms[i].rotation.z,raise,clickReacting?.32:.22);if(rushRunning){actor.arms[i].rotation.x=Math.sin(phase*13+(i===0?0:Math.PI))*.72;actor.arms[i].rotation.z=THREE.MathUtils.lerp(actor.arms[i].rotation.z,0,.28)}else if(clickReacting||activeWave||yawning||spinning||flopWaking){actor.arms[i].rotation.x=flopWaking?Math.sin(phase*20+(i===0?0:Math.PI))*.55:0}}sitOffset=-0.47*(1-Math.cos(sitLegAngle))/(1-Math.cos(1.28));const fallIn=THREE.MathUtils.clamp(flopElapsed/.85,0,1);const fallOut=THREE.MathUtils.clamp((flopElapsed-3.0)/.8,0,1);const smoothFall=t=>t*t*(3-2*t);const flopAngle=sleepFlopActive?sleepFlopSide*(Math.PI/2)*(flopElapsed<3.0?smoothFall(fallIn):1-smoothFall(fallOut)):0;root.rotation.z=flopAngle;root.position.y=rushing?rushVisualY:(hopY+sitOffset);if(!rushing)boundaryOutside=applyCharacterSafeBounds();for(const part of modelParts)part.castShadow=true; // 腿部角度與身體高度同步過渡，起身時腳底維持貼地。
// Project the character into screen space so the head can look toward the actual pointer.
projectedActor.set(root.position.x,1.5,0).project(camera);const pointerNear=Math.hypot(pointerNX-projectedActor.x,pointerNY-projectedActor.y)<.22;const curiosityEligible=!boundaryOutside&&pointerSeen&&pointerNear&&now-pointerMovedAt>650&&!sitting&&!pauseUntil&&!clickReacting&&!headPatting&&!waving;if(curiosityEligible){if(!curiosityNearSince)curiosityNearSince=now;if(now-curiosityNearSince>650&&now>nextCuriosity){curiosityUntil=now+1700;nextCuriosity=now+22000+Math.random()*12000;curiosityNearSince=0}}else curiosityNearSince=0;const curious=now<curiosityUntil&&!sitting&&!clickReacting&&!headPatting;let lookYaw=0,lookPitch=0;if(sleeping||sitting||waving||spinning||rushing){lookYaw=0;lookPitch=sleeping?(-.62+Math.sin(phase*1.35)*.012):0}else if(gaze&&pointerSeen){const dxScreen=pointerNX-projectedActor.x,dyScreen=pointerNY-projectedActor.y;const facingSign=root.rotation.y>1?-1:1;lookYaw=THREE.MathUtils.clamp(dxScreen*.62*facingSign,-.48,.48);lookPitch=THREE.MathUtils.clamp(dyScreen*.30,-.28,.28)}else{if(!boundaryOutside&&now>nextIdleLook){idleLookX=(Math.random()-.5)*.24;idleLookY=(Math.random()-.5)*.12;idleLookUntil=now+650+Math.random()*900;nextIdleLook=now+2600+Math.random()*2600}if(!boundaryOutside&&now<idleLookUntil){lookYaw=idleLookX;lookPitch=idleLookY}else{lookYaw=Math.sin(phase*.55)*.035;lookPitch=Math.sin(phase*.8)*.025}}
if(boundaryOutside){lookYaw=0;lookPitch=0;}if(rushing){lookYaw=0;lookPitch=0;const tiltIn=THREE.MathUtils.clamp((rushElapsed-1.55)/.65,0,1);const tiltOut=THREE.MathUtils.clamp((rushElapsed-3.05)/.65,0,1);const smoothTilt=t=>t*t*(3-2*t);actor.headPivot.rotation.z=.30*smoothTilt(tiltIn)*(1-smoothTilt(tiltOut))}else if(flopWaking){lookYaw=Math.sin(phase*23)*.62;lookPitch=Math.sin(phase*17)*.18}else if(yawning){lookYaw=0;lookPitch=.18}else if(headPatting){const patPhase=(1700-(headPatUntil-now))/1700;const patWave=Math.sin(patPhase*Math.PI*5);lookYaw=patWave*.12;lookPitch=.1745}actor.body.rotation.z=rushing?0:THREE.MathUtils.lerp(actor.body.rotation.z,0,.18);actor.body.rotation.x=rushing?0:THREE.MathUtils.lerp(actor.body.rotation.x,yawning?.14:(sleeping?.045:(curious?.12:0)),.10);if(!rushing)actor.headPivot.rotation.z=THREE.MathUtils.lerp(actor.headPivot.rotation.z,curious?.12:0,.10);actor.headPivot.rotation.y=THREE.MathUtils.lerp(actor.headPivot.rotation.y,lookYaw,(flopWaking||rushing)?.42:.12);actor.headPivot.rotation.x=rushing?0:THREE.MathUtils.lerp(actor.headPivot.rotation.x,headPatting?lookPitch:-lookPitch,.12);status.textContent=rushing?'Mine mate 衝到你面前了！♥':(sleeping?'Mine mate 睡著了… Zzz':(flopLying?'Mine mate 睡到側邊去了…':(flopWaking?'Mine mate 驚醒！搖搖頭清醒中！':(spinning?'Mine mate 開心地邊跳邊轉了兩圈！♥':(yawning?'Mine mate 打了一個哈欠… ♥':(headPatting?'Mine mate 享受摸摸頭 ♥':(curious?'Mine mate 好奇地探頭看看…':(clickReacting?'Mine mate 好開心！♥':(moving?'走動中 · 頭部可追蹤游標':(hopping?'開心小跳！':(sitting?'坐下發呆中 ☁':(pauseUntil?'停下來休息中':(gaze&&pointerSeen?'待機中 · 正在觀察游標':'待機中 · 偶爾張望')))))))))))));status.textContent=translations[getCurrentLanguage()].status[status.textContent]||status.textContent;
}
return { update, updateArmSwitch, resize:refreshMovementBounds, getRoot:()=>root, getState:()=>({follow,wander,gaze,idleActions,bounds:{minX:movementMinX,maxX:movementMaxX}}) };
}
