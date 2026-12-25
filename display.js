// MINE MATE v0.5.149 — Stage Mode Separation
// Owns the LED clock, date, holiday greeting, and custom memo sprites.
// Three.js scene/camera are injected from index.html; this module never creates a renderer or animation loop.
export function createDisplaySystem({ THREE, scene, camera, messageForm, messageInput, clearMessageButton, getCurrentLanguage }) {
  const clockGroup = new THREE.Group();
  clockGroup.position.set(0, 4.25, -1.35);
  scene.add(clockGroup);
  // LED content is separated from the picture frame so the clock icon never hides the artwork.
  const ledGroup = new THREE.Group();
  clockGroup.add(ledGroup);

  const voxelGlyphs={
'0':['11111','10001','10011','10101','11001','10001','11111'],'1':['00100','01100','00100','00100','00100','00100','01110'],'2':['11110','00001','00001','01110','10000','10000','11111'],'3':['11110','00001','00001','01110','00001','00001','11110'],'4':['10010','10010','10010','11111','00010','00010','00010'],'5':['11111','10000','10000','11110','00001','00001','11110'],'6':['01111','10000','10000','11110','10001','10001','01110'],'7':['11111','00001','00010','00100','01000','01000','01000'],'8':['01110','10001','10001','01110','10001','10001','01110'],'9':['01110','10001','10001','01111','00001','00001','11110'],':':['00000','00100','00100','00000','00100','00100','00000'],
'A':['01110','10001','10001','11111','10001','10001','10001'],'B':['11110','10001','10001','11110','10001','10001','11110'],'C':['01111','10000','10000','10000','10000','10000','01111'],'D':['11110','10001','10001','10001','10001','10001','11110'],'E':['11111','10000','10000','11110','10000','10000','11111'],'H':['10001','10001','10001','11111','10001','10001','10001'],'I':['01110','00100','00100','00100','00100','00100','01110'],'L':['10000','10000','10000','10000','10000','10000','11111'],'M':['10001','11011','10101','10101','10001','10001','10001'],'N':['10001','11001','11001','10101','10011','10011','10001'],'O':['01110','10001','10001','10001','10001','10001','01110'],'P':['11110','10001','10001','11110','10000','10000','10000'],'R':['11110','10001','10001','11110','10100','10010','10001'],'W':['10001','10001','10001','10101','10101','10101','01010'],'Y':['10001','10001','01010','00100','00100','00100','00100'],'/':['00001','00010','00100','01000','10000','00000','00000'],'-':['00000','00000','00000','11111','00000','00000','00000'],'年':['10001','01010','11111','00100','11111','01010','10001'],'月':['11111','10001','10101','10101','10001','10001','11111'],'日':['11111','10001','10001','10001','10001','10001','11111'],'F':['11111','10000','10000','11110','10000','10000','10000'],'G':['01111','10000','10000','10111','10001','10001','01110'],'J':['00111','00010','00010','00010','10010','10010','01100'],'K':['10001','10010','10100','11000','10100','10010','10001'],'Q':['01110','10001','10001','10001','10101','10010','01101'],'S':['01111','10000','10000','01110','00001','00001','11110'],'T':['11111','00100','00100','00100','00100','00100','00100'],'U':['10001','10001','10001','10001','10001','10001','01110'],'V':['10001','10001','10001','10001','10001','01010','00100'],'X':['10001','10001','01010','00100','01010','10001','10001'],'Z':['11111','00001','00010','00100','01000','10000','11111'],' ':['00000','00000','00000','00000','00000','00000','00000']
};

  const clockPixelGeometry = new THREE.BoxGeometry(.105,.105,.16);
  const clockPixelMaterial = new THREE.MeshStandardMaterial({color:0xf4f0d8,roughness:.62,metalness:.08});
  let clockTextMesh=null, clockTextValue='', dateSprite=null, greetingSprite=null, greetingValue='', messageSprite=null;
  let lastClockSecond=-1, lastDateValue='', displayVisible=true;
  let holidayDatabase=null, currentMemo='';

  const holidayLabels={
    zh:{title:'顯示／隱藏時間、日期與節日賀詞',shown:'時間、日期與節日賀詞目前顯示中',hidden:'時間、日期與節日賀詞目前已隱藏'},
    en:{title:'Show / hide time, date and holiday greeting',shown:'Time, date and holiday greeting are visible',hidden:'Time, date and holiday greeting are hidden'},
    ja:{title:'時刻・日付・祝日メッセージの表示／非表示',shown:'時刻・日付・祝日メッセージを表示中',hidden:'時刻・日付・祝日メッセージを非表示中'}
  };

  function updateHolidayToggle() {
    const lang=getCurrentLanguage()||'zh';
    const labels=holidayLabels[lang]||holidayLabels.zh;
    // Public edition: clock, date and holiday greeting are always visible in Time mode.
  }

  function makeVoxelText(text,scale=1) {
    const chars=[...text.toUpperCase()],points=[]; let x=0;
    for(const ch of chars){const glyph=voxelGlyphs[ch]||voxelGlyphs[' '];for(let row=0;row<7;row++)for(let col=0;col<5;col++)if(glyph[row][col]==='1')points.push([x+col,6-row]);x+=ch===' '?3:6}
    const minX=points.length?Math.min(...points.map(p=>p[0])):0,maxX=points.length?Math.max(...points.map(p=>p[0])):0,centerX=(minX+maxX)/2;
    const mesh=new THREE.InstancedMesh(clockPixelGeometry,clockPixelMaterial,Math.max(1,points.length));
    const dummy=new THREE.Object3D(),unit=.125;
    for(let i=0;i<points.length;i++){dummy.position.set((points[i][0]-centerX)*unit,(points[i][1]-3)*unit,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)}
    mesh.instanceMatrix.needsUpdate=true;mesh.position.y=0;mesh.scale.setScalar(scale);mesh.castShadow=false;mesh.receiveShadow=true;return mesh;
  }
  function replaceVoxelText(oldMesh,text,y,scale) {
    if(oldMesh){ledGroup.remove(oldMesh);oldMesh.dispose?.()}
    const mesh=makeVoxelText(text,scale);mesh.position.set(0,y,.02);ledGroup.add(mesh);return mesh;
  }
  function setClockText(text) {
    if(clockTextValue===text)return;
    clockTextMesh=replaceVoxelText(clockTextMesh,text,0,Math.min(1,5.8/(Math.max(1,[...text].reduce((n,ch)=>n+(ch===' '?3:6),-1))*.125)));
    clockTextValue=text;
  }
  function makePixelText(text,worldHeight,glow=false) {
    const canvas=document.createElement('canvas');let ctx=canvas.getContext('2d');
    const fontSize=64,font='600 '+fontSize+'px system-ui, "Noto Sans TC", "Microsoft JhengHei", sans-serif';
    ctx.font=font;const measured=Math.ceil(ctx.measureText(text).width);canvas.width=Math.max(64,measured+32);canvas.height=96;
    ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.direction='ltr';ctx.fillStyle=glow?'#ffffff':'#f4f0d8';
    if(glow){ctx.shadowColor='rgba(255,255,255,0.95)';ctx.shadowBlur=22;ctx.fillText(text,canvas.width/2,canvas.height/2);ctx.shadowBlur=10;ctx.fillText(text,canvas.width/2,canvas.height/2)}else{ctx.fillText(text,canvas.width/2,canvas.height/2)}
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearFilter;
    const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false});const sprite=new THREE.Sprite(material);
    const aspect=canvas.width/canvas.height;sprite.scale.set(worldHeight*aspect,worldHeight,1);sprite.userData.pixelTexture=texture;return sprite;
  }
  function replacePixelText(oldSprite,text,y,height,maxWidth=5.8,glow=false,targetGroup=ledGroup) {
    if(oldSprite){targetGroup.remove(oldSprite);oldSprite.material.map?.dispose();oldSprite.material.dispose()}
    const sprite=makePixelText(text,height,glow);if(sprite.scale.x>maxWidth)sprite.scale.set(maxWidth,height*(maxWidth/sprite.scale.x),1);sprite.position.set(0,y,.04);targetGroup.add(sprite);return sprite;
  }
  function setDateText(text) { dateSprite=replacePixelText(dateSprite,text,-.66,.36,5.8); }
  function setHolidayGreeting(text) {
    const value=text||'';
    if(value===greetingValue)return;
    if(!value){if(greetingSprite){ledGroup.remove(greetingSprite);greetingSprite.material.map?.dispose();greetingSprite.material.dispose();greetingSprite=null}greetingValue='';return}
    greetingSprite=replacePixelText(greetingSprite,value,-0.93,.20,5.8,false,ledGroup);
    greetingValue=value;
  }
  function getMessageMaxWidth() {
    const depth=Math.abs(camera.position.z-(clockGroup.position.z+.04));
    const visibleHeight=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*depth;
    return visibleHeight*camera.aspect*.92;
  }
  function updateCustomMessage(text) {
    currentMemo=text||'';
    if(!currentMemo){if(messageSprite){clockGroup.remove(messageSprite);messageSprite.material.map?.dispose();messageSprite.material.dispose();messageSprite=null}return}
    messageSprite=replacePixelText(messageSprite,currentMemo,-1.64,1.75,getMessageMaxWidth(),true,clockGroup);messageSprite.position.z=-.15;
  }

  function nthWeekdayMatches(date,rule) {
    if(date.getMonth()+1!==rule.month||date.getDay()!==rule.weekday)return false;
    return Math.floor((date.getDate()-1)/7)+1===rule.nth;
  }
  function lunarParts(date) {
    try {
      const parts=new Intl.DateTimeFormat('en-u-ca-chinese',{month:'numeric',day:'numeric'}).formatToParts(date);
      const month=Number(parts.find(p=>p.type==='month')?.value);
      const day=Number(parts.find(p=>p.type==='day')?.value);
      return {month,day};
    } catch(e) { return null; }
  }
  function matchesRule(date,rule) {
    if(!rule)return false;
    if(rule.type==='fixed')return date.getMonth()+1===rule.month&&date.getDate()===rule.day;
    if(rule.type==='nthWeekday')return nthWeekdayMatches(date,rule);
    const lunar=lunarParts(date);
    if(rule.type==='lunar'&&lunar)return lunar.month===rule.month&&lunar.day===rule.day;
    if(rule.type==='lunarLastDayOfYear'&&lunar)return lunar.month===12&&(lunar.day===29||lunar.day===30);
    return false;
  }
  function getHolidayGreeting(date) {
    if(holidayDatabase?.events){
      const lang=getCurrentLanguage()||'zh';
      for(const event of holidayDatabase.events){
        if(event.region==='TW'&&lang!=='zh')continue;
        if(matchesRule(date,event.rule)){const message=event.messages?.[lang]||event.messages?.zh||event.messages?.en;if(message)return message}
      }
      return '';
    }
    // Graceful fallback if the JSON cannot be loaded.
    if(date.getMonth()===11&&date.getDate()===25)return 'HAPPY HOLIDAY';
    if(date.getMonth()===0&&date.getDate()===1)return 'HAPPY NEW YEAR';
    return '';
  }
  function updateLocalClock(force=false) {
    const now=new Date(),second=now.getSeconds();if(!force&&second===lastClockSecond)return;lastClockSecond=second;
    const locale=navigator.languages?.[0]||navigator.language||undefined;
    const time=new Intl.DateTimeFormat(locale,{hour:'2-digit',minute:'2-digit'}).format(now);
    const date=new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(now);
    const greeting=getHolidayGreeting(now);
    setClockText(time);
    if(date!==lastDateValue){setDateText(date);lastDateValue=date}
    setHolidayGreeting(greeting);
  }

  displayVisible=true;
  ledGroup.visible=true;
  messageForm.addEventListener('submit',e=>{e.preventDefault();updateCustomMessage(messageInput.value.trim())});
  clearMessageButton.addEventListener('click',()=>{messageInput.value='';updateCustomMessage('')});

  fetch('./holiday-database.json').then(response=>{if(!response.ok)throw new Error('HTTP '+response.status);return response.json()}).then(data=>{holidayDatabase=data;lastClockSecond=-1;updateLocalClock(true)}).catch(error=>{console.warn('MINE MATE holiday database unavailable; using fallback greetings.',error);updateLocalClock(true)});
  updateLocalClock(true);

  return {
    clockGroup,
    ledGroup,
    update:()=>updateLocalClock(),
    updateHolidayToggle,
    refresh:()=>updateLocalClock(true),
    resize:()=>{if(messageSprite)updateCustomMessage(currentMemo)}
  };
}
