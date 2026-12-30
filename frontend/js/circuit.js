// One arc-length coordinate system shared by the route, HUD and every driver.
function foxCircuit(T){
  const knots=[[96,0],[96,-54],[70,-92],[16,-102],[-14,-74],[-48,-86],[-96,-72],[-107,-22],[-57,7],[-55,39],[-86,77],[-53,111],[0,90],[43,109],[81,79],[64,40]];
  const curve=new T.CatmullRomCurve3(knots.map(([x,z])=>new T.Vector3(x,0,z)),true);
  curve.arcLengthDivisions=3200;
  const lap=curve.getLength(),wrap=s=>((s%lap)+lap)%lap;
  const path=curve.getSpacedPoints(2400);
  function frame(s){
    const f=wrap(s)*2400/lap,i=Math.floor(f),a=path[i],b=path[i+1];
    const p=a.clone().lerp(b,f-i),yaw=Math.atan2(a.x-b.x,a.z-b.z);
    return {p,yaw};
  }
  function pose(s,x=0,y=0){
    const {p,yaw}=frame(s);
    p.x+=x*Math.cos(yaw);p.z-=x*Math.sin(yaw);p.y=y;
    return p;
  }
  function strip(left,right,segments,across,height){
    const mesh=new T.PlaneGeometry(1,1,across,segments);
    const {position,uv}=mesh.attributes;
    for(let i=0;i<=segments;i++)for(let j=0;j<=across;j++){
      const s=i*lap/segments,x=left+(right-left)*j/across,k=i*(across+1)+j;
      const p=pose(s,x,height(s,x));
      position.setXYZ(k,p.x,p.y,p.z);uv.setXY(k,j/across,i/segments);
    }
    const index=mesh.index.array;
    for(let k=0;k<index.length;k+=3)[index[k],index[k+2]]=[index[k+2],index[k]];
    mesh.computeVertexNormals();return mesh;
  }
  const ramps=[52,.39*lap,.71*lap],hazards=[102,.29*lap,.54*lap,.86*lap];
  function elevation(s){
    for(const start of ramps){
      const d=wrap(s-start);
      if(d<=10)return d*.19;
      if(d<26){const t=(d-10)/16;return 1.9+3.04*t-4.94*t*t}
    }
    return 0;
  }
  function lane(s,x){
    for(const [i,gate] of hazards.entries()){
      const d=Math.abs(wrap(s)-gate);
      if(d<16)return x*.79+(i%2?-1:1)*2.88*Math.cos(d*Math.PI/32)**2;
    }
    return x;
  }
  const map=document.getElementById('circuit'),ctx=map.getContext('2d');
  const xy=p=>[154+p.x*1.13,142+p.z*1.07];
  const line=new Path2D();
  for(const p of path)line.lineTo(...xy(p));
  line.closePath();
  function drawMap(distance,rivals){
    ctx.clearRect(0,0,300,300);
    ctx.lineJoin='round';
    for(const [width,color] of [[19,'#b4cadc'],[11,'#52627a']]){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(line);
    }
    ctx.fillStyle='white';ctx.fillRect(...xy(path[0]),17,6);
    ctx.font='bold 22px Arial';ctx.textAlign='center';
    ctx.fillText('LAP '+(1+Math.floor(distance/lap)),161,151);
    for(const [i,r] of [...rivals,{meters:distance,you:true}].entries()){
      const p=pose(r.meters,r.you?-4:r.lane<0?6:0);
      ctx.beginPath();ctx.arc(...xy(p),r.you?12:10,0,Math.PI*2);
      ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke();
      ctx.fillStyle=r.you?'#ff621c':r.ghost?'#57ffc8':i?'#cb79ff':'#09baff';ctx.fill();
      if(r.name==='Friend'){
        ctx.fillStyle='#78ddff';ctx.font='bold 20px Arial';
        ctx.fillText('Friend '+(1+Math.floor(r.meters/lap)),158,178);
      }
    }
  }
  return {lap,pose,frame,strip,elevation,lane,ramps,hazards,drawMap};
}
