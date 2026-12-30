// Coastal circuit. Coordinates are metres, +Z is the rear of the kart.
function createCoast(canvas,track) {
  const T=window.THREE;
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false}) || canvas.getContext('webgl',{antialias:true,alpha:false});
  if(!gl) return scenicFallback(canvas);
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(57,1,.08,550);
  const tau=Math.PI*2, sin=Math.sin, cos=Math.cos, lap=track.lap,radius=lap/tau;
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  let seed=337;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
  }
  function place(o,s,x=0,y=0){
    o.position.copy(track.pose(s,x,y));
    o.rotation.y=track.frame(s).yaw;return o;
  }
  const colors=new Map();
  function paint(c){
    if(typeof c!=='string')return c;
    if(!colors.has(c))colors.set(c,new T.MeshStandardMaterial({color:c,roughness:.72}));
    return colors.get(c);
  }
  const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,36,24),pole=new T.CylinderGeometry(.87,1,1,20);
  function form(parent,geo,c,x,y,z,w=1,h=1,d=1){
    const o=new T.Mesh(geo,paint(c));parent.add(o);o.position.set(x,y,z);o.scale.set(w,h,d);return o;
  }
  const box=(p,...a)=>form(p,cube,...a), ball=(p,...a)=>form(p,sphere,...a);
  function texture(w,h,draw){
    const el=document.createElement('canvas');el.width=w;el.height=h;draw(el.getContext('2d'));
    const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;return tex;
  }
  scene.fog=new T.FogExp2('#e9e2cf',.0068);
  const {sky,clock}=lagoon(T,scene,track,texture,rand);
  scene.add(new T.HemisphereLight(0xfffaff,0xffc49b,1.75));
  const sun=new T.DirectionalLight('#fff0d9',2.15);sun.position.set(-25,50,-20);scene.add(sun);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  sun.castShadow=true;scene.add(sun.target);
  Object.assign(sun.shadow.camera,{left:-17,right:17,bottom:-17,top:17,near:1,far:85});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(innerWidth<720?1024:2048);
  sun.shadow.normalBias=.028;sun.shadow.bias=-.00018;
  const render=bayEffects(renderer,scene,camera,sun);
  const terrain=group(scene);
  const grain=texture(512,512,c=>{
    c.fillStyle='#dfdaca';c.fillRect(0,0,512,512);
    for(let n=64;n>=1;n/=2)for(let i=0;i<260000/n/n;i++){
      c.fillStyle=rand()>.45?'#61382226':'#fffdeb30';
      c.fillRect(rand()*512,rand()*512,n,n*.6);
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(3,4);
  const {cliff,peaks}=limestone(T,grain);
  const sand=texture(512,512,c=>{
    c.fillStyle='#e8b271';c.fillRect(0,0,512,512);
    for(let i=0;i<17000;i++){
      c.fillStyle=i%2?'#98582720':'#fff9d62b';c.fillRect(rand()*512,rand()*512,1+rand()*4,1+rand()*2);
    }
    for(const x of [104,160,349,405]){
      c.fillStyle='#b4753940';c.fillRect(x,0,15,512);
      for(let i=0;i<512;i+=8){c.fillStyle='#88472e22';c.fillRect(x,i,15,3)}
    }
  });
  sand.wrapT=T.RepeatWrapping;sand.repeat.y=42;sand.anisotropy=4;
  const maps=beachMaps();
  const beach=track.strip(-13,-6.65,900,16,(_,x)=>-.055-.116*Math.max(0,-x-8.6));
  const wet=[];
  for(let i=0;i<beach.attributes.uv.count;i++){
    const dry=T.MathUtils.smoothstep(beach.attributes.uv.getX(i),.28,.66);
    wet.push(.48+.52*dry,.49+.51*dry,.52+.48*dry);
  }
  beach.setAttribute('color',new T.Float32BufferAttribute(wet,3));
  form(scene,beach,new T.MeshStandardMaterial({map:sand,vertexColors:true,...maps}),0,0,0).receiveShadow=true;
  const bank=track.strip(7,23,900,10,(s,x)=>-.12+Math.min(1,(x-7)*.2)*(.68+.53*sin(s*.54)+.21*cos(s*1.7)));
  form(scene,bank,new T.MeshStandardMaterial({map:grain,color:'#8bb94b',normalMap:maps.normalMap}),0,0,0).receiveShadow=true;
  function heightAt(s,x){
    const a=s/radius;
    const bumps=.083*sin(34*a+x*.36)+.046*cos(74*a-x*.67)+.019*sin(183*a+x*2);
    const groove=Math.exp(-(((Math.abs(x)-1.05)/.26)**2));
    return (bumps-.044*groove)*Math.min(1,7-Math.abs(x));
  }
  const bed=track.strip(-7,7,1440,56,heightAt);
  const road=form(scene,bed,new T.MeshStandardMaterial({map:sand,...maps}),0,0,0);
  road.receiveShadow=true;
  const clear=(obj,min)=>{
    for(let j=0;j<lap;j+=3)if(track.pose(j).distanceTo(obj.position)<min)return false;
    return true;
  };
  for(let i=0;i<54;i++){
    const island=place(group(terrain),i*lap/54,19+rand()*23);
    if(!clear(island,19))continue;
    const h=10+rand()*29;
    form(island,peaks[i%3],cliff,0,0,0,11,h,12);
    form(island,peaks[(i+1)%3],cliff,-4,0,6,7,h*.56,6);
    const sea=place(group(terrain),i*lap/54,-26-rand()*47);
    if(!clear(sea,22)||i%4!==0)continue;
    form(sea,peaks[i%3],cliff,0,0,0,10,h*.7,9);
    form(sea,peaks[(i+2)%3],cliff,8,0,-2,5,h*.33,5);
  }
  const shade=new T.MeshBasicMaterial({map:texture(96,96,c=>{
    const g=c.createRadialGradient(48,48,0,48,48,48);g.addColorStop(0,'#261816f3');g.addColorStop(.65,'#291914ae');g.addColorStop(1,'#51260e00');c.fillStyle=g;c.fillRect(0,0,96,96)
  }),transparent:true,depthWrite:false});
  const plane=new T.PlaneGeometry();

  const leaf=new T.BufferGeometry();
  const verts=[],indices=[];
  for(let j=0;j<=10;j++){
    const t=j/10,y=4*t-5*t*t,w=.61*sin(t*Math.PI);
    verts.push(-w,y,4*t,0,y+.22,4*t,w,y,4*t);
    const n=j*3;
    if(j)indices.push(n-3,n,n+1,n-3,n+1,n-2,n-2,n+1,n+2,n-2,n+2,n-1);
  }
  leaf.setAttribute('position',new T.Float32BufferAttribute(verts,3));leaf.setIndex(indices);leaf.computeVertexNormals();
  const fronds=texture(256,512,c=>{
    c.fillStyle='white';c.fillRect(122,0,12,512);
    for(let i=-3;i<32;i++)for(const side of [-1,1]){
      const y=i*17;
      c.beginPath();c.moveTo(128,y);c.lineTo(128+side*132,y+35+rand()*33);
      c.lineTo(128+side*89,y+41);c.lineTo(128,y+19);c.fill();
    }
  });
  const leafUV=[];
  for(let j=0;j<=10;j++)leafUV.push(0,j/10,.5,j/10,1,j/10);
  leaf.setAttribute('uv',new T.Float32BufferAttribute(leafUV,2));
  const greens=['#27a459','#71b637','#23895b'].map(c=>new T.MeshStandardMaterial({color:c,map:grain,alphaMap:fronds,alphaTest:.45,side:T.DoubleSide}));
  const bark=texture(256,256,c=>{
    c.fillStyle='#97613d';c.fillRect(0,0,256,256);
    for(let i=0;i<4500;i++){
      c.fillStyle=i%2?'#421e1355':'#ffcc9344';
      c.fillRect(rand()*256,rand()*256,rand()*12,rand()*3);
    }
    for(let j=0;j<4;j++){
      c.fillStyle='#4a2c2199';c.fillRect(0,j*64,256,5);
      c.fillStyle='#ffdfac88';c.fillRect(0,j*64+6,256,2);
    }
  });
  const trunk=new T.MeshStandardMaterial({map:bark,bumpMap:bark,bumpScale:.05});
  function palm(s,x){
    const p=place(group(terrain),s,x);
    p.scale.setScalar(.65+rand()*.65);
    const bend=Math.sign(x)*(.05+rand()*.18);
    for(let j=0;j<8;j++){
      const r=.37-j*.017;
      form(p,pole,trunk,-bend*j,j*.8+.35,0,r,.92,r).rotation.z=bend;
    }
    const top=group(p,-bend*8,6.5);
    for(let i=0;i<10;i++){
      const branch=group(top);branch.rotation.y=i*2.4;
      form(branch,leaf,greens[i%3],0,0,0).rotation.x=(i%3-1)*.31;
    }
    for(let j=0;j<3;j++)ball(top,'#874524',cos(j*2)*.38,-.28,sin(j*2)*.38,.29,.39,.29);

  }
  const fern=new T.BufferGeometry(),blades=[];
  for(let i=0;i<36;i++){
    const a=rand()*tau,h=.48+rand()*.92,r=.33+rand()*.88;
    for(let j=0;j<=5;j++){
      const t=j/5,w=.105*(1-t*t),x=cos(a)*t*r,z=sin(a)*t*r,y=h*Math.sin(t*2.2);
      blades.push(x+w*sin(a),y,z-w*cos(a),x-w*sin(a),y,z+w*cos(a));
    }
  }
  const faces=[];
  for(let k=0;k<blades.length/3;k+=2)if(k%12)faces.push(k-2,k,k+1,k-2,k+1,k-1);
  fern.setAttribute('position',new T.Float32BufferAttribute(blades,3));fern.setIndex(faces);fern.computeVertexNormals();
  const shrubs=['#277341','#78a52d','#4c962e'].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide,map:grain}));
  for(let i=0;i<70;i++){
    const s=i*lap/70;
    palm(s+rand()*3,9+rand()*4);
    if(i%3===1)palm(s,-8.6);
    for(let j=0;j<6;j++)place(form(terrain,fern,shrubs[j%3],0,0,0),s+j*1.6,8.5+rand()*2,-.12);
    if(i%4===0){
      const parasol=place(group(terrain),s+3,-8.4);
      form(parasol,pole,'#fffcdd',0,1.5,0,.07,3,.07);
      form(parasol,new T.ConeGeometry(1.8,.86,10),i%8?'#ff6759':'#26b5db',0,2.9,0);
      form(parasol,new T.ConeGeometry(1,.5,10),'#fff3da',0,3.13,0);
    }
  }
  // Small wind-filled sails offshore, kept clear of the road and nearby headlands.
  const fleet=[];
  const sail=new T.BufferGeometry();
  sail.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 0,5,0, 1.7,0,0, .87,1.44,.48],3));
  sail.setIndex([0,1,3,1,2,3,2,0,3]);sail.computeVertexNormals();
  const cloth=['#fff8d7','#ff5426','#ffb81b'].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide}));
  for(let i=0;i<10;i++){
    const boat=place(group(scene),i*lap/10+56,-24-4*(i%3));
    if(!clear(boat,21))continue;
    fleet.push(boat);
    ball(boat,'#17344c',0,0,0,2.45,.5,.83);
    ball(boat,'#fff6cf',0,.24,0,2.49,.24,.86);
    box(boat,'#643729',0,3,0,.07,5.6,.07);
    form(boat,sail,cloth[0],.08,.58,0,1.2,1,1);
    form(boat,sail,cloth[1+i%2],-.08,.58,0,-1,.83,1);
  }
  const pebble=new T.IcosahedronGeometry(1,1);
  const stone=new T.MeshStandardMaterial({map:grain,color:"#b3967c",roughness:.95});
  for(let i=0;i<450;i++){
    const size=.12+rand()*.5;
    place(form(terrain,pebble,stone,0,0,0,size,size*.86,size*1.35),rand()*lap,7.8+rand()*2,.02);
  }
  for(let i=0;i<300;i++){
    for(const x of [-6.96,6.96]){
      const tile=place(box(terrain,i%2?'#fff7e6':'#ff6034',0,0,0,.48,.11,track.pose(i*lap/300,x).distanceTo(track.pose((i+1)*lap/300,x))+.1),i*lap/300,x);
      if(i%6===0){
        const post=group(tile.parent);place(post,i*lap/300,x*1.065);
        box(post,'#f8f1da',0,.52,0,.18,1,.18);box(post,'#fe6029',0,.8,0,.2,.25,.2);
      }
    }
  }
  const check=texture(512,96,c=>{
    for(let i=0;i<32;i++)for(let j=0;j<6;j++){c.fillStyle=(i+j)%2?'#292333':'#fff';c.fillRect(i*16,j*16,16,16)}
    c.fillStyle='#ef571d';c.fillRect(123,0,266,96);c.fillStyle='#fff';c.font='900 italic 42px Arial';c.textAlign='center';c.fillText('FOX BAY',256,63)
  });
  const banner=new T.MeshBasicMaterial({map:check,side:T.DoubleSide});
  for(let j=0;j<4;j++){
    const gate=place(group(terrain),24+j*lap/4);
    for(const x of [-7,7]){box(gate,'#32313c',x,3,0,.26,6,.3);box(gate,'#ff8030',x,1,0,.6,2,.6)}
    form(gate,plane,banner,0,5.6,0,14.4,1.95,1);
    for(let k=0;k<28;k++)for(let l=0;l<2;l++)box(gate,(k+l)%2?'#393039':'#fffaf0',k*.5-6.75,heightAt(24+j*lap/4-l*.5,k*.5-6.75)+.025,l*.5,.5,.02,.5);
  }
  const arrow=texture(256,128,c=>{
    c.fillStyle='#272833';c.fillRect(0,0,256,128);
    c.fillStyle='#ffad1f';
    for(let x=0;x<240;x+=84)c.fill(new Path2D('M'+x+' 6h38l42 58-42 58h-38l42-58Z'));
  });
  const sign=new T.MeshBasicMaterial({map:arrow,side:T.DoubleSide});
  for(let s=8;s<lap;s+=12){
    const turn=Math.sin(track.frame(s+7).yaw-track.frame(s-7).yaw);
    if(Math.abs(turn)<.35)continue;
    const side=Math.sign(turn),post=place(group(terrain),s,side*7.55);
    post.rotation.y-=side*.91;
    box(post,'#382f29',0,1,0,.14,2,.14);
    form(post,plane,sign,0,1.7,.1,2.5,1.2,1).rotation.z=side>0?Math.PI:0;
  }
  const decks=[];
  for(const start of track.ramps){
    const deck=group(scene);decks.push(deck);
    for(let j=0;j<20;j++){
      const d=.25+j*.5;
      const plank=place(group(deck),start+d,0,d*.19-.08);
      plank.rotation.x=.188;
      box(plank,j%2?'#a9552a':'#d58b4d',0,0,0,13.5,.16,.76);
      for(const side of [-1,1]){
        box(plank,'#fff3b8',side*6.32,.1,0,.42,.05,.7);
        if(j%6<3)box(plank,'#ffd336',side*(j%6)*.95,.12,0,1.7,.04,.67);
      }
    }
  }
  const drum=new T.CylinderGeometry(.58,.58,1.44,32),band=new T.TorusGeometry(.58,.042,8,32);
  for(const [i,s] of track.hazards.entries()){
    for(let j=0;j<4;j++){
      const barrel=place(group(terrain),s,(i%2?1:-1)*(2.16+j*1.28),.71);
      form(barrel,drum,'#e24617',0,0,0);
      for(const y of [-.65,-.31,.31,.65])form(barrel,band,'#352b29',0,y,0).rotation.x=Math.PI/2;
      form(barrel,drum,'#ffe9ba',0,0,0,1.02,.28,1.02);
    }
  }
  // Batch repeated scenery into one draw call per material and shape.
  function batchStatic(terrain){
  terrain.updateMatrixWorld(true);
  const batches=new Map();
  terrain.traverse(m=>{
    if(!m.isMesh)return;
    const id=m.geometry.uuid+m.material.uuid;
    if(!batches.has(id))batches.set(id,[]);
    batches.get(id).push(m);
  });
  for(const list of batches.values()){
    const batch=new T.InstancedMesh(list[0].geometry,list[0].material,list.length);
    batch.castShadow=!list[0].material.isMeshBasicMaterial;
    batch.receiveShadow=true;
    list.forEach((m,i)=>batch.setMatrixAt(i,m.matrixWorld));
    batch.userData.staticBatch=true;terrain.add(batch);
  }
  for(const obj of [...terrain.children])if(!obj.userData.staticBatch)terrain.remove(obj);
  }
  batchStatic(terrain);
  decks.forEach(batchStatic);
  const kit=rallyKit(T);
  function kart(color,number){
    const base=group(scene),p=group(base), wheels=[];
    const contact=form(base,plane,shade,0,.02,0,4.35,4.8,1);
    contact.rotation.x=-Math.PI/2;
    const dark='#191923',metal=new T.MeshStandardMaterial({color:'#c2c5cc',metalness:.84,roughness:.26});
    color=new T.MeshPhysicalMaterial({color,metalness:.32,roughness:.26,clearcoat:1,clearcoatRoughness:.12});
    // Lofts for the flared rear fenders and wraparound engine cover.
    for(const side of [-1,1]){
      const arch=form(p,new T.TorusGeometry(.59,.081,10,32,Math.PI*.61,Math.PI*.195),color,1.035*side,.5,.94);
      arch.rotation.y=Math.PI/2;arch.scale.z=3.6;
      ball(p,color,side*.79,.8,.47,.345,.39,.96);
      ball(p,color,side*.86,.78,-.97,.46,.4,.71);
      for(let j=0;j<5;j++)box(p,dark,side*.77,1.085,.46+j*.09,.33,.034,.04);
      for(let j=0;j<8;j++){
        const spring=form(p,new T.TorusGeometry(.076,.015,6,14),metal,side*.87,.34+j*.064,1.39);
        spring.rotation.x=Math.PI/2;
      }
      for(let j=0;j<3;j++)box(p,dark,side*(.16+j*.1),.36,1.29,.04,.23,.45).rotation.x=-.2;
    }
    box(p,dark,0,.46,0,1.68,.38,2.56);
    kit.trim(p,form,color,metal,dark);
    for(const side of [-1,1]){
      for(const z of [-.92,.94]){
        const hub=group(base,side*1.04,.5,z);
        const footprint=form(hub,plane,shade,0,-.475,0,1.12,1.6,1);
        footprint.rotation.x=-Math.PI/2;
        const wheel=group(hub);wheels.push(wheel);
        kit.wheel(wheel,side,metal,form);
        form(hub,new T.CylinderGeometry(.29,.29,.57,12),metal,0,0,0).rotation.z=Math.PI/2;
        ball(hub,color,.3*side,0,0,.055,.19,.19);
      }
      box(p,dark,side*.63,1.15,.96,.09,.38,.13);
      box(p,color,side*1.14,1.34,1,.08,.25,.58);
      form(p,new T.CylinderGeometry(.135,.135,.46,12),metal,side*.54,.4,1.4).rotation.x=Math.PI/2;
      ball(p,dark,side*.54,.4,1.64,.1,.1,.035);
    }
    box(p,'#171920',0,1.378,1.25,2.31,.045,.055);
    const plate=texture(160,64,c=>{
      c.fillStyle='#fffbeb';c.fillRect(0,0,160,64);c.fillStyle='#222033';c.font='900 45px Arial';c.textAlign='center';c.fillText(number,80,48,150)
    });
    form(p,plane,new T.MeshBasicMaterial({map:plate}),0,.88,1.37,.94,.29,1);
    const driver=group(p,0,1.16,-.13);
    const fur='#e46119';
    const head=foxDriver({driver,group,ball,form,rand,texture,team:number==='FOX'?null:color});
    const tail=group(p,.65,1.05,.48);tail.rotation.z=-.65;
    ball(tail,fur,0,.26,0,.21,.48,.2);ball(tail,'#fff4da',0,.66,0,.15,.22,.15);
    base.traverse(m=>{if(m.isMesh && !m.material.isMeshBasicMaterial){m.castShadow=number!=='PB';m.receiveShadow=true}});
    return {base,p,contact,wheels,head,tail,velocity:0,setPlate(name){
      if(number===name)return;
      number=name;
      const ctx=plate.image.getContext('2d');
      ctx.fillStyle='#fffbeb';ctx.fillRect(0,0,160,64);
      ctx.fillStyle='#222033';ctx.fillText(name,80,48,150);
      plate.needsUpdate=true;
    }};
  }
  const player=kart('#ff5014','FOX'), bots=[kart('#00a8e6','01'),kart('#c44fea','02'),kart('#43f7db','PB')];
  const params=new URLSearchParams(location.search);
  if(!params.has("friends")&&!params.has("room"))bots[2].base.traverse(m=>{if(m.isMesh){m.material=m.material.clone();m.material.transparent=true;m.material.opacity=.4}});
  const bubble=ball(player.base,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying float rim;void main(){vec4 p=modelViewMatrix*vec4(position,1.);rim=1.-max(0.,dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
    fragmentShader:'varying float rim;void main(){gl_FragColor=vec4(.09,.85,1.,.025+.82*pow(rim,2.));}'
  }),0,1.25,0,1.8,1.8,2.15);
  const jets=[-1,1].map(s=>ball(player.p,new T.MeshBasicMaterial({color:'#40eeff'}),s*.54,.4,2,.12,.12,.55));
  // Airborne sand and short speed trails from the rear wheels.
  const dustGeometry=new T.BufferGeometry();
  const grains=new Float32Array(90*3);
  dustGeometry.setAttribute('position',new T.BufferAttribute(grains,3));
  const dust=new T.Points(dustGeometry,new T.PointsMaterial({size:.075,color:'#fff1bf',transparent:true,opacity:.68,depthWrite:false}));
  dust.frustumCulled=false;
  player.base.add(dust);
  // The next award sits at the distance required by the current clean streak.
  function pickup(symbol,tint){
    const sprite=texture(128,128,c=>{
      c.fillStyle=tint;c.beginPath();c.arc(64,64,58,0,tau);c.fill();
      c.strokeStyle='#fff';c.lineWidth=6;c.stroke();
      c.fillStyle='white';c.fill(new Path2D(symbol));
    });
    const item=group(scene);
    form(item,plane,new T.MeshBasicMaterial({map:sprite,transparent:true}),0,0,0,1.65,1.65,1);
    form(item,new T.TorusGeometry(.86,.043,8,40),tint,0,0,0);
    return item;
  }
  const awards=[pickup('M64 24 L96 37 Q98 85 64 104 Q30 85 32 37 Z','#068cdd'),
    pickup('M71 18 L33 71 H58 L49 111 L97 54 H72 L85 18 Z','#ff721a')];
  const particles=Array.from({length:90},()=>({life:0}));
  function positionCar(car,s,x,dt){
    // At low typing speeds the airtime expires before the full landing distance.
    const ramp=track.ramps.find(r=>s%lap>=r+10 && s%lap<r+26);
    car.airTime=ramp===undefined?0:(car.airTime||0)+dt;
    const fall=Math.max(0,car.airTime-.35);
    const lift=car.lift=Math.max(0,track.elevation(s)-5*fall*fall);
    place(car.base,s,track.lane(s,x),lift);
    car.base.rotation.order='YXZ';
    car.base.rotation.x=lift>0?Math.atan((track.elevation(s+1)-track.elevation(s-1))/2)-Math.min(.22,fall*.4):0;
    car.base.rotation.y-=Math.atan((track.lane(s+1,x)-track.lane(s-1,x))/2);
    car.contact.visible=lift<.2;
    for(const tire of car.wheels)tire.parent.children[0].visible=lift<.2;
  }
  function suspend(car,s,x,dt){
    let ground=0,pitch=0,roll=0;
    for(const tire of car.wheels){
      const hub=tire.parent.position;
      const y=heightAt(s-hub.z,x+hub.x);
      hub.y=.5+y;tire.rotation.x=-2*s;
      ground+=y*.25;pitch-=y*Math.sign(hub.z)*.27;roll+=y*Math.sign(hub.x)*.24;
    }
    const body=car.p;
    for(let i=0;i<4;i++){
      car.velocity+=((ground-body.position.y)*155-car.velocity*15)*dt/4;
      body.position.y+=car.velocity*dt/4;
    }
    body.rotation.x+=(pitch-body.rotation.x)*(1-Math.exp(-dt*7));
    body.rotation.z+=(roll-body.rotation.z)*(1-Math.exp(-dt*7));
    car.contact.position.y=ground+.075;
    car.contact.rotation.set(-Math.PI/2+pitch, -roll,0,"XYZ");
  }
  let slowFrames=0,distance=0,last=0,width=0,height=0,speed=0;
  function reset(){
    distance=speed=0;
    for(const car of [player,...bots])car.distance=car.velocity=car.airTime=0;
    particles.forEach(p=>p.life=0);
  }
  reset();
  return {reset,draw(meters,rivals,now,shield,boost,chain=0){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!h||!w)return;
    if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false)}
    const dt=Math.min(.08,(now-last)/1000);last=now;
    // Reduce fill cost only after sustained slow frames, ignoring initial shader compilation.
    if(dt>.036)slowFrames++;else slowFrames=Math.max(0,slowFrames-2);
    if(slowFrames>=45 && renderer.getPixelRatio()>.8){
      renderer.setPixelRatio(Math.max(.8,renderer.getPixelRatio()*.8));
      slowFrames=0;
    }
    const ease=1-Math.exp(-dt*4.5);
    const travel=T.MathUtils.clamp((meters-distance)*ease,-65*dt,(boost?72:48)*dt);
    distance+=travel;
    speed+=(Math.abs(travel)/Math.max(dt,.001)-speed)*(1-Math.exp(-dt*6));
    dust.visible=speed>1 && track.elevation(distance)<.15;
    if(dust.visible){
      particles.forEach((p,i)=>{
        if(p.life<=0){
          Object.assign(p,{x:i%2?-1.07:1.07,y:.06,z:1.22,vx:rand()*2-1,vy:1+rand()*3,life:.18+rand()*.48});
        }
        p.life-=dt;p.vy-=9.81*dt;
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=travel*.48+dt*2;
        if(p.y<0)p.life=0;
        grains.set([p.x,p.y,p.z],3*i);
      });
      dustGeometry.attributes.position.needsUpdate=true;
    }
    // Cull the lip only once it is behind a landed kart inside the camera boom.
    decks.forEach((deck,i)=>{
      const d=distance%lap-track.ramps[i];
      deck.visible=!(d>10 && d<19);
    });
    positionCar(player,distance,0,dt);
    const lane=track.lane(distance,0),lift=player.lift;
    const point=(x,y,z)=>track.pose(distance-z,x+lane,y+lift);
    camera.aspect=w/h;
    // Pull back in portrait so both outside lanes stay in view.
    const portrait=T.MathUtils.clamp((1.25-camera.aspect)*2,0,1);
    camera.fov=52+portrait*14+(boost?7:0);
    camera.position.copy(point(0,3.43+portrait,7.35+portrait*3.8));
    camera.lookAt(point(-.55*(1-portrait),1.05,-3.1));camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    suspend(player,distance,lane,dt);
    sun.target.position.copy(point(0,0,-6));
    sun.position.copy(sun.target.position).add(V(-20,40,-17));
    const ready=Math.max(0,1-distance/8);
    player.head.rotation.order='YXZ';
    player.head.rotation.y=(.065+.14*ready)*sin(now*.002);
    player.head.rotation.x=.08*ready*sin(now*.006)+.035*sin(now*.003);
    player.head.rotation.z=.045*ready*sin(now*.004);
    player.head.rotation.z+=.23*sin(track.frame(distance+6).yaw-track.frame(distance).yaw);
    player.p.rotation.y=.065*Math.min(1,speed/25);

    clock.value=now*.001;
    fleet.forEach((boat,i)=>{
      boat.position.y=-.31+.09*sin(now*.0015+i);
      boat.rotation.z=.065*sin(now*.0018+i);
    });
    player.tail.rotation.z=-.66+(.14+.24*ready)*sin(now*.005);
    awards.forEach((award,i)=>{
      award.visible=i===Number(chain>=12);
      if(award.visible)place(award,meters+4*(12-chain%12),0,3.48+.1*sin(now*.004));
    });
    bubble.visible=shield;
    jets.forEach(j=>{j.visible=boost;j.scale.z=.6+.22*sin(now*.04)});
    player.setPlate(TypeERace.name);
    bots.forEach((b,i)=>{
      const r=rivals[i];
      if(r?.online)b.setPlate(r.name);
      b.base.visible=!!r;
      if(!r)return;
      b.distance+=T.MathUtils.clamp((r.meters-b.distance)*ease,-72*dt,72*dt);
      const gap=b.distance-distance;
      b.base.visible=gap>-5 && gap<110;
      positionCar(b,b.distance,r.lane,dt);
      suspend(b,b.distance,track.lane(b.distance,r.lane),dt);
    });
    render(speed);
  }};
}

// Retain the same race simulation on devices without hardware acceleration.
function scenicFallback(canvas){
  const ctx=canvas.getContext('2d');
  function box(color,x,y,w,h){
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  }
  return {reset(){},draw(meters,rivals,now,shield,boost){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    box('#8ddffc',0,0,w,h);
    box('#12bfc8',0,h*.34,w,h);
    for(let y=0;y<h*.66;y+=2){
      const depth=(y+1)/(h*.66), d=meters+10/depth;
      const x=w*(.5+.15*Math.sin(d*.023)*(1-depth));
      const width=w*(.03+depth*.65);
      box('#ffe3ac',x-width*1.2,y+h*.34,w*2,2);
      box(Math.floor(d/3)%2?'#fff':'#f55c34',x-width,y+h*.34,width*2,2);
      box(Math.floor(d/6)%2?'#656777':'#707282',x-width*.94,y+h*.34,width*1.88,2);
      if(Math.floor(d/3)%2)for(const side of [-1,1])box('#fff6d2',x+side*width*.32,y+h*.34,width*.02,2);
    }
    for(const r of [...rivals,{player:true,meters,lane:0}].sort((a,b)=>b.meters-a.meters)){
      const gap=r.meters-meters;
      if(gap < -5)continue;
      const z=16/(16+gap), s=Math.min(w*.17,h*.19)*z;
      ctx.save();
      ctx.translate(w*(.5+r.lane*.072*z),h*(.34+.51*z));
      ctx.scale(s,s);
      if(r.ghost)ctx.globalAlpha=.55;
      if(r.player&&shield){
        ctx.strokeStyle='#84ffff';ctx.lineWidth=.04;ctx.beginPath();ctx.arc(0,-.43,.75,0,Math.PI*2);ctx.stroke();
      }
      if(r.player&&boost)for(const x of [-.24,.14])box('#ffda47',x,-.1,.1,.45);
      for(const x of [-.5,.3])box('#272335',x,-.42,.2,.42);
      if(r.player){
        ctx.fillStyle='#dc5e1a';
        ctx.beginPath();ctx.moveTo(-.27,-.96);ctx.lineTo(0,-.77);ctx.lineTo(.27,-.96);
        ctx.lineTo(.23,-.55);ctx.lineTo(0,-.44);ctx.lineTo(-.23,-.55);ctx.fill();
        ctx.fillStyle='#fff4e5';ctx.beginPath();ctx.arc(0,-.72,.19,Math.PI,2*Math.PI);ctx.fill();
      }
      box(r.player?'#fa6227':r.ghost?'#91ffff':r.lane<0?'#795af6':'#ffcb31',-.42,-.5,.84,.36);
      for(const x of [-.36,.18])box('#ffedc8',x,-.41,.18,.08);
      if(r.player||r.online){
        box('#fff',-.2,-.36,.4,.16);
        ctx.fillStyle='#222';ctx.font='bold 12px Arial';ctx.textAlign='center';
        ctx.scale(.01,.01);ctx.fillText(r.player?TypeERace.name:r.name,0,-24,38);
      }
      ctx.restore();
    }
  }};
}






