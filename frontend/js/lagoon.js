// World-space noise stays continuous across the circuit seam.
function lagoon(T,scene,track,texture,rand){
  const clock={value:0};
  const noise=texture(256,256,c=>{
    const pixels=c.createImageData(256,256);
    for(let i=0;i<pixels.data.length;i+=4)pixels.data.set([rand()*255,rand()*255,rand()*255,255],i);
    c.putImageData(pixels,0,0);
  });
  noise.colorSpace=T.NoColorSpace;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  const common=`
    uniform float tick;
    uniform sampler2D grain;
    float n(vec2 p){return texture2D(grain,p/256.).r;}
    float field(vec2 p){
      return n(p)*.52+n(p*2.13)*.26+n(p*4.38)*.15+n(p*9.2)*.07;
    }
  `;
  const sky=new T.Mesh(new T.SphereGeometry(380,32,24),new T.ShaderMaterial({
    uniforms:{tick:clock,grain:{value:noise}},side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:common+`
    varying vec3 dir;
    void main(){
      vec3 d=normalize(dir);
      float h=smoothstep(-.05,.38,d.y);
      vec3 sky=mix(vec3(.86,.78,.62),vec3(.047,.36,.71),sqrt(h));
      vec2 uv=d.xz/(max(.025,d.y)+.058)*1.35+vec2(tick*.014,0.);
      float clouds=smoothstep(.45,.71,field(uv))*smoothstep(.0,.13,d.y);
      sky=mix(sky,vec3(1.,.94,.81),clouds*.85);
      gl_FragColor=vec4(sky,1.);
    }`
  }));
  scene.add(sky);
  // Encode distance to the road once so the breakers follow every turn.
  const shore=texture(2048,2048,c=>{
    c.fillStyle='black';c.fillRect(0,0,2048,2048);
    c.translate(1024,1024);c.scale(6.4,6.4);c.lineJoin='round';c.beginPath();
    for(let i=0;i<900;i++){const p=track.pose(i*track.lap/900);c.lineTo(p.x,p.z)}
    c.closePath();
    for(let d=32;d>=.25;d-=.25){
      const v=Math.round(255*(1-d/32));c.strokeStyle='rgb('+v+','+v+','+v+')';c.lineWidth=2*d;c.stroke();
    }
  });
  shore.colorSpace=T.NoColorSpace;
  const sea=new T.ShaderMaterial({
    uniforms:{tick:clock,grain:{value:noise},shore:{value:shore}},
    vertexShader:`
      uniform float tick;
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        world.y+=.055*sin(world.x*.8+tick*1.5)+.035*cos(world.z*1.6-tick);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:common+`
      varying vec3 world;
      uniform sampler2D shore;
      void main(){
        vec2 p=world.xz;
        float d=32.*(1.-texture2D(shore,vec2(.5)+p*vec2(1.,-1.)/320.).r);
        vec3 view=normalize(cameraPosition-world);
        vec2 a=p*vec2(1.6,3.2)+vec2(tick*.52,-tick*.65);
        vec2 b=p*vec2(3.7,1.9)-vec2(tick*.6,tick*.41);
        vec2 ripples=texture2D(grain,a/256.).rg+texture2D(grain,b/256.).gb-1.;
        vec3 normal=normalize(vec3(ripples.x*.32,1.,ripples.y*.32));
        float crest=field(p*.82+tick*.16);
        float edge=d-11.+(crest-.5)*2.2+.42*sin(tick*1.45+p.x*.5);
        vec3 water=mix(vec3(.033,.63,.49),vec3(.005,.155,.29),smoothstep(0.,17.,edge+crest*3.));
        float fresnel=pow(1.-clamp(dot(normal,view),0.,1.),4.);
        water=mix(water,vec3(.29,.65,.84),.48*fresnel);
        float glint=pow(max(0.,dot(reflect(-view,normal),normalize(vec3(-.5,.4,-.7)))),95.);
        water+=vec3(1.,.93,.7)*glint*1.8;
        float lace=field(p*4.+tick*.42);
        float foam=1.-smoothstep(.1,.95,edge+lace*.6);
        foam+=smoothstep(.78,.98,sin(edge*3.+tick*1.6))*smoothstep(.4,.73,lace)*(1.-smoothstep(1.,6.,edge));
        water=mix(water,vec3(.85,.97,.88),clamp(foam,0.,1.)*.92);
        float fog=1.-exp(-.000047*dot(cameraPosition-world,cameraPosition-world));
        gl_FragColor=vec4(mix(water,vec3(.82,.78,.67),fog),1.);
      }`
  });
  const ocean=new T.Mesh(new T.PlaneGeometry(440,440,256,256),sea);
  ocean.rotation.x=-Math.PI/2;ocean.position.y=-.36;scene.add(ocean);
  return {sky,clock};
}

// Ridged limestone peaks with weathered ledges and vegetation on the shoulders.
function limestone(T,grain){
  const cliff=new T.MeshStandardMaterial({map:grain,vertexColors:true,roughness:.94});
  const loader=new T.TextureLoader();
  for(const [name,slot] of [['diff','map'],['nor_gl','normalMap']]){
    loader.load('/coast/'+name+'.jpg',tex=>{
      if(slot==='map')tex.colorSpace=T.SRGBColorSpace;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(5,2);tex.anisotropy=4;
      cliff[slot]=tex;cliff.needsUpdate=true;
    });
  }
  const peaks=[0,2,4].map(phase=>{
    const g=new T.CylinderGeometry(1,1,1,64,36,true);
    const p=g.attributes.position,colors=[];
    for(let i=0;i<p.count;i++){
      const t=p.getY(i)+.5,a=Math.atan2(p.getX(i),p.getZ(i)),s=Math.sin;
      const ridge=.12*s(a*5+phase+t)+.065*s(a*11+t*3)+.04*s(22*a-t*4);
      const ledge=.034*s(t*54+3*s(a*3))+.025*s(t*22+phase);
      const r=(1+ridge+ledge)*Math.pow(1-t,.38);
      const y=t*(1+.09*s(a*3+phase)*(1-t)+.023*s(a*7)*(1-t))-.12;
      p.setXYZ(i,r*s(a)+.18*t*s(phase),y,r*Math.cos(a));
      const moss=T.MathUtils.smoothstep(t+.09*s(a*7)+ridge,.68,.94);
      const color=new T.Color('#e3cdb9').lerp(new T.Color('#649744'),moss);
      color.multiplyScalar(.94+ledge*3+ridge*.6);
      colors.push(color.r,color.g,color.b);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g;
  });
  return {peaks,cliff};
}
