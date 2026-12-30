// Front contours measured in the 304 x 240 homepage portrait.
// Each horizontal slice wraps around a closed skull with a raised muzzle.
function foxDriver({driver,group,ball,form,rand,texture,team}){
  const T=THREE,head=group(driver,0,.88,0),tau=Math.PI*2;
  const portrait=new T.TextureLoader().load('../assets/fox-face.jpg');
  portrait.colorSpace=T.SRGBColorSpace;
  const face=new T.MeshBasicMaterial({map:portrait,side:T.DoubleSide});
  const fleece=texture(256,256,c=>{
    c.fillStyle='#d8510b';c.fillRect(0,0,256,256);
    for(let i=0;i<14000;i++){
      c.fillStyle=i%2?'#87331148':'#ffb04560';
      c.fillRect(rand()*256,rand()*256,.85,rand()*8);
    }
  });
  const fur=new T.MeshStandardMaterial({map:fleece,side:T.DoubleSide});
  const cream='#fff2de',ink='#211e21',cap=team||'#f7ead8';
  function surface(rows,back=false){
    const vertices=[],uv=[],idx=[];
    rows.forEach(([y,l,r,depth,offset=0],j)=>{
      for(let i=0;i<=48;i++){
        const a=(i/48-.5)*Math.PI, u=Math.sin(a),x=(l+r)/2+u*(r-l)/2;
        const snout=back?0:.16*Math.exp(-(((x-162)/25)**2+((y-177)/21)**2));
        vertices.push(((x-157)/155)*(back?1:-1),(146-y)/155,offset+(back?1:-1)*Math.cos(a)*(depth+snout));
        uv.push(x/304,1-y/240);
        const k=j*49+i;
        if(i&&j)idx.push(k-50,k-49,k,k-50,k,k-1);
      }
    });
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    form(head,geo,back?fur:face,0,0,0);
    if(!back)return;
    // Fur follows the underlying surface with tapered, directional guard hairs.
    const fibers=[],colors=[];
    for(let i=0;i<(rows===skull?7500:1600);i++){
      const a=Math.floor(rand()*idx.length/3)*3;
      const v=k=>new T.Vector3().fromArray(vertices,3*idx[a+k]);
      const t=rand(),p=v(0).lerp(v(1).lerp(v(2),rand()),Math.sqrt(t));
      const h=.016+rand()*.031,sign=Math.sign(p.x);
      const shade=new T.Color(['#cc540e','#dd6716','#c64a0c','#dc6416'][i%4]);
      if(p.y<-.31)shade.set('#fff0d9');
      fibers.push(p.x-.005,p.y,p.z,p.x+.005,p.y,p.z,p.x+h*sign*.66,p.y+(rows===skull?-h:h),p.z+h*.44);
      for(let j=0;j<3;j++)colors.push(shade.r,shade.g,shade.b);
    }
    const coat=new T.BufferGeometry();
    coat.setAttribute('position',new T.Float32BufferAttribute(fibers,3));
    coat.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    form(head,coat,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0);
  }
  const skull=[[61,142,172,.15],[86,94,216,.46],[108,74,234,.54],[120,63,245,.56],
    [140,42,269,.58],[152,29,282,.59],[157,47,264,.59],[166,44,270,.6],[176,38,278,.59],
    [181,45,269,.56],[191,74,245,.49],[201,96,223,.4],[210,117,202,.29],[214,142,179,.12],[215,159,160,0]];
  const ears=[[[31,29,34,.01],[40,30,58,.06],[58,33,92,.104],[83,39,97,.135],[112,56,103,.13],[128,78,100,.08]],
    [[37,277,283,.01],[48,249,282,.06],[66,221,278,.12],[92,213,270,.14],[118,215,257,.12],[127,220,242,.07]]];
  for(const rows of [skull,...ears]){surface(rows);surface(rows,true)}
  // Cap crown, bound edge, centre seam, rear strap and curved peak.
  ball(head,cap,0,.36,0,.44,.398,.49);
  const tube=(p,pts,r,color)=>form(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),24,r,8),color,0,0,0);
  tube(head,[[0,.38,.494],[0,.64,.35],[0,.757,0],[0,.64,-.35]],.007,'#cbbfac');
  for(let panel=0;panel<6;panel++){
    const a=panel*tau/6,points=[];
    for(let j=0;j<=12;j++){
      const b=j*Math.PI/24;
      points.push([.445*Math.cos(a)*Math.sin(b),.36+.4*Math.cos(b),.495*Math.sin(a)*Math.sin(b)]);
    }
    tube(head,points,.005,'#ad947c');
    ball(head,'#74584a',.314*Math.cos(a+.5),.643,.35*Math.sin(a+.5),.013,.012,.013);
  }
  ball(head,cap,0,.76,0,.038,.022,.038);
  ball(head,'#463533',0,.39,.47,.145,.09,.03);
  ball(head,cap,0,.34,.5,.165,.03,.021);
  ball(head,cap,0,.315,-.49,.427,.035,.235).rotation.x=-.17;
  const knit=new T.MeshStandardMaterial({color:'#28262a',roughness:.94});
  ball(driver,knit,0,.01,0,.44,.47,.33);
  for(let j=0;j<5;j++)ball(driver,ink,0,.32+j*.031,0,.367,.065,.328);
  const wheel=form(driver,new T.TorusGeometry(.31,.036,10,40),ink,0,.06,-.59);
  wheel.rotation.x=-.5;
  for(const side of [-1,1]){
    tube(driver,[[side*.32,.22,0],[side*.51,-.01,-.2],[side*.32,.064,-.55]],.135,knit);
    ball(driver,fur,side*.31,.07,-.59,.11,.14,.125);
    ball(driver,fur,side*.235,.105,-.53,.055,.075,.062);
    tube(driver,[[side*.18,-.32,0],[side*.23,-.24,-.46],[side*.24,-.6,-.71]],.173,cream);
    ball(driver,ink,side*.24,-.64,-.8,.17,.12,.26);
    ball(driver,cream,side*.24,-.71,-.82,.18,.06,.27);
  }
  return head;
}

// Seamless octave noise. Pack occlusion, roughness and relief in linear space.
function beachMaps(){
  const T=THREE,n=512,h=new Float32Array(n*n);
  const index=(x,y)=>(x&511)+((y&511)<<9);
  const fade=x=>x*x*(3-2*x);
  for(let size=4;size<=512;size*=2){
    const grid=Float32Array.from({length:size*size},()=>Math.random()-.5);
    const at=(x,y)=>grid[x%size+y%size*size];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const s=x*size/n,t=y*size/n,i=s|0,j=t|0,a=fade(s-i),b=fade(t-j);
      h[index(x,y)]+=Math.pow(4/size,.52)*((1-b)*((1-a)*at(i,j)+a*at(i+1,j))+b*((1-a)*at(i,j+1)+a*at(i+1,j+1)));
    }
  }
  const normal=new Uint8ClampedArray(n*n*4),orm=normal.slice();
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=index(x,y),dx=4*(h[index(x-1,y)]-h[index(x+1,y)]),dy=4*(h[index(x,y-1)]-h[index(x,y+1)]);
    const k=127/Math.hypot(dx,dy,1);
    normal.set([128+k*dx,128+k*dy,128+k,255],4*i);
    orm.set([220+85*h[i],190+76*h[i],0,255],4*i);
  }
  function map(bytes){
    const t=new T.DataTexture(new Uint8Array(bytes.buffer),n,n);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.y=42;
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter;
    t.generateMipmaps=true;t.needsUpdate=true;return t;
  }
  const packed=map(orm);
  return {normalMap:map(normal),roughnessMap:packed,aoMap:packed};
}
// Render light scattered through sunlit air up to the first visible surface.
// Reuse the directional shadow map for occlusion during the ray march.
function bayEffects(renderer,scene,camera,sun){
  const T=THREE;
  if(!renderer.capabilities.isWebGL2)return ()=>renderer.render(scene,camera);
  const target=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)});
  const size=new T.Vector2(),screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={
    frame:{value:target.texture},depthMap:{value:target.depthTexture},shadowTex:{value:null},
    sunMatrix:{value:sun.shadow.matrix},viewWorld:{value:camera.matrixWorld},
    inverseP:{value:camera.projectionMatrixInverse},speed:{value:0}
  };
  const material=new T.ShaderMaterial({uniforms,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
    #include <packing>
    uniform sampler2D frame,depthMap,shadowTex;
    uniform mat4 sunMatrix,viewWorld,inverseP;
    uniform float speed;
    varying vec2 v;
    void main(){
      vec4 p=inverseP*vec4(v*2.-1.,texture2D(depthMap,v).r*2.-1.,1.);
      vec3 ray=p.xyz/p.w;
      float dist=min(32.,length(ray));
      vec3 lightStart=(sunMatrix*viewWorld[3]).xyz;
      vec3 stepDir=(sunMatrix*viewWorld*vec4(normalize(ray)*dist/8.,0.)).xyz;
      float lit=0.;
      float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      for(int i=0;i<8;i++){
        vec3 q=lightStart+stepDir*(float(i)+noise);
        lit+=step(q.z,unpackRGBAToDepth(texture2D(shadowTex,clamp(q.xy,0.,1.))));
      }
      vec2 delta=v-vec2(.5,.56);
      vec2 blur=delta*speed*smoothstep(.19,.56,length(delta))*.008;
      vec3 col=texture2D(frame,v).rgb;
      if(speed>.01) {
        for(int i=1;i<6;i++)col+=texture2D(frame,v-blur*float(i)).rgb;
        col/=6.;
      }
      col=mix(col,vec3(1.,.82,.54),lit*dist*.00026);
      col*=.77;
      col=col*(2.51*col+.03)/(col*(2.43*col+.59)+.14);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`});
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  return speed=>{
    renderer.getDrawingBufferSize(size);target.setSize(size.x,size.y);
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    uniforms.shadowTex.value=sun.shadow.map.texture;
    uniforms.speed.value=reduced.matches?0:Math.min(1,speed/44);
    renderer.setRenderTarget(null);renderer.render(screen,ortho);
  };
}


