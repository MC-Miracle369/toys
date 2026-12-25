// MINE MATE ambience module. Three.js and the scene are injected by index.html.
export function createAmbienceSystem({ THREE, scene, ambienceSelect, isFrameVisible }) {
const ambienceGroup=new THREE.Group();ambienceGroup.position.set(0,3.2,-2.2);scene.add(ambienceGroup);let ambienceMode='default';const ambienceParticles=[];
function resetAmbienceParticles(){for(const p of ambienceParticles){const u=p.userData;p.position.set((Math.random()-.5)*13,Math.random()*8-2,(Math.random()-.5)*1.2);p.rotation.z=0;p.visible=false;}}

// Fireflies: slow, independent drifting with a soft breathing glow.
const fireflyGroup=new THREE.Group();ambienceGroup.add(fireflyGroup);const fireflyTextureCanvas=document.createElement('canvas');fireflyTextureCanvas.width=64;fireflyTextureCanvas.height=64;const fireflyCtx=fireflyTextureCanvas.getContext('2d');const fireflyGradient=fireflyCtx.createRadialGradient(32,32,1,32,32,31);fireflyGradient.addColorStop(0,'rgba(255,255,190,1)');fireflyGradient.addColorStop(.12,'rgba(220,255,105,.78)');fireflyGradient.addColorStop(.38,'rgba(155,255,75,.24)');fireflyGradient.addColorStop(1,'rgba(120,255,70,0)');fireflyCtx.fillStyle=fireflyGradient;fireflyCtx.fillRect(0,0,64,64);const fireflyTexture=new THREE.CanvasTexture(fireflyTextureCanvas);const fireflies=[];for(let i=0;i<34;i++){const coreMaterial=new THREE.MeshBasicMaterial({color:0xeaff9a,transparent:true,opacity:0,depthWrite:false});const core=new THREE.Mesh(new THREE.SphereGeometry(.022+Math.random()*.012,8,6),coreMaterial);const glowMaterial=new THREE.SpriteMaterial({map:fireflyTexture,color:0xdfff83,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});const glow=new THREE.Sprite(glowMaterial);const glowSize=.18+Math.random()*.16;glow.scale.set(glowSize,glowSize,1);const item=new THREE.Group();item.add(glow,core);item.position.set((Math.random()-.5)*13,-2.35+Math.random()*1.45,(Math.random()-.5)*1.0);item.userData={phase:Math.random()*Math.PI*2,rate:.22+Math.random()*.22,seed:Math.random()*100,drift:.42+Math.random()*.58,baseX:item.position.x,baseY:item.position.y,glowSize};fireflyGroup.add(item);fireflies.push(item)}
const petalShape=new THREE.Shape();petalShape.moveTo(-.055,-.43);petalShape.bezierCurveTo(-.22,-.34,-.48,-.08,-.45,.19);petalShape.bezierCurveTo(-.43,.40,-.20,.50,-.035,.43);petalShape.bezierCurveTo(-.012,.42,.012,.42,.035,.43);petalShape.bezierCurveTo(.20,.50,.43,.40,.45,.19);petalShape.bezierCurveTo(.48,-.08,.22,-.34,.055,-.43);petalShape.bezierCurveTo(.025,-.47,-.025,-.47,-.055,-.43);const sakuraPetalGeometry=new THREE.ShapeGeometry(petalShape,16);for(let i=0;i<150;i++){const g=new THREE.PlaneGeometry(1,1);const m=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false});const item=new THREE.Mesh(g,m);item.userData={squareGeometry:g,speed:.6+Math.random()*1.5,drift:(Math.random()-.5)*.7,spin:(Math.random()-.5)*2,size:.035+Math.random()*.055,petalWidth:.88+Math.random()*.48,petalLength:1.35+Math.random()*.75};ambienceGroup.add(item);ambienceParticles.push(item)}resetAmbienceParticles();
// Aurora: three staggered rows of irregular vertical curtains.
const auroraBands=[];
const auroraRows=[
 {y:.62,z:-1.08,items:[[-5.35,2.45,2.55],[-3.55,3.65,2.85],[-1.35,2.75,2.35],[1.05,3.85,2.95],[4.15,2.55,2.5]]},
 {y:0,z:-1.22,items:[[-5.05,3.15,2.9],[-2.75,2.8,2.45],[-.15,4.1,3.05],[2.65,3.25,2.7],[5.05,2.45,2.35]]},
 {y:-.58,z:-1.36,items:[[-5.45,2.7,2.35],[-3.15,3.5,2.7],[-.75,2.65,2.4],[1.65,3.55,2.75],[4.55,2.9,2.45]]}
];
let auroraIndex=0;
for(let row=0;row<auroraRows.length;row++){
 const rowData=auroraRows[row];
 for(let i=0;i<rowData.items.length;i++){
  const [rawX,rawWidth,height]=rowData.items[i],x=rawX*1.38+.28,width=rawWidth*1.38,phase=auroraIndex*1.37+row*.83,drift=.18+((auroraIndex*3)%5)*.045;
  const geo=new THREE.PlaneGeometry(width,height,88,42),pos=geo.attributes.position,base=[],colors=[];
  const rayFeatures=Array.from({length:9+(auroraIndex%4)},(_,r)=>{
   const seed=Math.abs(Math.sin((auroraIndex+1)*91.7+(r+3)*47.3)*43758.5453)%1;
   const seed2=Math.abs(Math.sin((auroraIndex+5)*37.1+(r+1)*83.9)*24634.6345)%1;
   return {center:.035+seed*.93,width:.007+seed2*.034,strength:.22+seed*.78};
  });
  for(let j=0;j<pos.count;j++){
   const px=pos.getX(j),y=pos.getY(j),u=px/width+.5,v=y/height+.5;
   base.push([px,y,pos.getZ(j)]);
   const stops=[{t:0,c:new THREE.Color(0x00f58a)},{t:.30,c:new THREE.Color(0x00e9a2)},{t:.68,c:new THREE.Color(0x20c9c8)},{t:1,c:new THREE.Color(0x579fc0)}];
   let c=stops[0].c.clone();
   for(let k=1;k<stops.length;k++){if(v<=stops[k].t){const f=(v-stops[k-1].t)/(stops[k].t-stops[k-1].t);c=stops[k-1].c.clone().lerp(stops[k].c,f);break;}c=stops[k].c.clone();}
   let ray=0;
   for(const filament of rayFeatures){const d=(u-filament.center)/filament.width;ray=Math.max(ray,Math.exp(-d*d)*filament.strength);}
   const wisp=.10*Math.pow(Math.max(0,Math.sin(u*7.3+auroraIndex*1.91)),5);
   ray=Math.min(1,ray+wisp);
   const softFold=.70+.30*Math.pow(Math.max(0,Math.sin((u*5.1+auroraIndex*.29)*Math.PI)),2);
   const edgeFade=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.48);
   const rayLight=ray*(.28+.72*Math.sin(v*Math.PI*.92));
   c.lerp(new THREE.Color(0xbaffed),rayLight*.44);
   c.multiplyScalar(softFold+.68*rayLight);
   // Keep the lower body at 50% opacity, then softly fade the final 5% at its bottom edge to zero.
   const lowerEdgeFade=THREE.MathUtils.smoothstep(v,0,.05);
   const alpha=THREE.MathUtils.lerp(.50,0,Math.pow(v,.88))*lowerEdgeFade*edgeFade*(.58+.30*softFold+.52*rayLight);
   colors.push(c.r,c.g,c.b,alpha);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:1,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending});
  const band=new THREE.Mesh(geo,mat);
  band.position.set(x,2.0+rowData.y+(i%2===0?.07:-.06),rowData.z-i*.018);
  band.userData={baseX:x,baseY:band.position.y,phase,width,height,drift,base};
  ambienceGroup.add(band);auroraBands.push(band);auroraIndex++;
 }
}

function updateAmbience(dt,now){const active=!isFrameVisible()&&ambienceMode!=='default';ambienceGroup.visible=active;const fireflyMode=ambienceMode==='fireflies',aurora=ambienceMode==='aurora';fireflyGroup.visible=active&&fireflyMode;for(const b of auroraBands)b.visible=active&&aurora;if(!active)return;if(fireflyMode){for(const f of fireflies){const u=f.userData,t=now*.001*u.rate+u.phase;const pulse=(Math.sin(t)+1)*.5;const brightness=Math.pow(Math.max(0,pulse),1.7);f.position.x=u.baseX+Math.sin(now*.00024+u.seed)*u.drift+Math.sin(now*.00043+u.seed*1.7)*.16;f.position.y=u.baseY+Math.sin(now*.00030+u.seed*2.1)*.24+Math.cos(now*.00019+u.seed)*.10;f.position.z=Math.sin(now*.00018+u.seed)*.16;f.children[0].material.opacity=brightness*.72;f.children[1].material.opacity=brightness*.82;const scale=u.glowSize*(.82+brightness*.45);f.children[0].scale.set(scale,scale,1);}return;}for(let i=0;i<auroraBands.length;i++){const b=auroraBands[i],u=b.userData;if(aurora){const pos=b.geometry.attributes.position;for(let j=0;j<pos.count;j++){const x=u.base[j][0],y=u.base[j][1],v=y/u.height,nx=x/u.width;const fold=Math.sin(nx*9.0+u.phase+now*.00018),fine=Math.sin(nx*17.0-u.phase+now*.00012);pos.setX(j,x+Math.sin(v*5.2+u.phase+now*.00020)*(.055+.045*Math.sin(nx*4+u.phase)**2)+fold*.045);pos.setY(j,y+Math.sin(nx*5.2+u.phase+now*.00022)*.12+Math.sin(nx*11+u.phase)*.035);pos.setZ(j,Math.sin(nx*7+u.phase+now*.00016)*.16+Math.sin(v*3+now*.0002)*.055);}pos.needsUpdate=true;b.geometry.computeVertexNormals();b.material.opacity=1;b.position.x=u.baseX+Math.sin(now*.00016+u.phase)*u.drift+Math.sin(now*.00007+u.phase*1.7)*.10;b.position.y=u.baseY+Math.sin(now*.00017+u.phase)*.045;}}if(aurora)return;for(let i=0;i<ambienceParticles.length;i++){const p=ambienceParticles[i],u=p.userData;const show=(ambienceMode==='snow'&&i<100)||(ambienceMode==='rain'&&i<150)||(ambienceMode==='petals'&&i<75);p.visible=show;if(!show)continue;const rain=ambienceMode==='rain',petal=ambienceMode==='petals';p.geometry=petal?sakuraPetalGeometry:u.squareGeometry;p.position.y-=dt*u.speed*(rain?4.0:petal?.65:1.0);p.position.x+=dt*(petal?Math.sin(now*.001+i)*.55:rain?u.drift*.45:u.drift);p.rotation.z+=dt*(petal?u.spin*1.8:rain?0:u.spin*.25);const size=u.size*(rain?.8:petal?1.45:1);p.scale.set(rain?.012:petal?size*u.petalWidth:size,rain?.17:petal?size*u.petalLength:size,1);if(rain)p.rotation.z=-.22;p.material.color.set(rain?0xa8cce5:petal?0xffb8cf:0xf3f8ff);p.material.opacity=rain?.34:petal?.82:.78;if(p.position.y< -2.5){p.position.y=6.3+Math.random()*2;p.position.x=(Math.random()-.5)*13;}}}

  function setMode(mode) {
    ambienceMode = mode || 'default';
    resetAmbienceParticles();
  }

  function dispose() {
    scene.remove(ambienceGroup);
    ambienceGroup.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) {
          if (material.map) material.map.dispose();
          material.dispose();
        }
      }
    });
    fireflyTexture.dispose();
  }

  return { update: updateAmbience, setMode, reset: resetAmbienceParticles, dispose };
}
