// Ephemeral, two-driver races. Only the selected passage and race counters travel.
const {randomBytes} = require('crypto');
const lan=Object.values(require('os').networkInterfaces()).flat().find(a=>a.family==='IPv4'&&!a.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))?.address;
const rooms = new Map();
const key = () => randomBytes(12).toString('hex');
setInterval(() => {
  for (const [id,r] of rooms) if (Date.now() > r.expiry) rooms.delete(id);
},30000).unref();

module.exports = async function raceRoom(req,res) {
  const reply = (data,status=200) => {
    res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify(data));
  };
  if(req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json'))
    return reply({error:'Use JSON POST'},405);
  try {
    let body='';
    req.setEncoding('utf8');
    for await(const chunk of req) {
      body+=chunk;
      if(body.length>64000) return reply({error:'Passage too large'},413);
    }
    const {action,id,token,text,duration,score,done,wpm,elapsed} = JSON.parse(body);
    const now=Date.now();
    if(action==='create'){
      if(typeof text!=='string'||text.length<1||text.length>20000||![30,60,120].includes(duration))
        return reply({error:'Choose a passage up to 20,000 characters.'},400);
      if(rooms.size>=500) return reply({error:'Rooms full. Try later.'},503);
      const id=key(), token=key();
      rooms.set(id,{text,duration,players:[{token,score:0,wpm:0,seen:now}],start:0,expiry:now+600000});
      return reply({id,token,lan:['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)?lan:null});
    }
    const r=rooms.get(id);
    if(!r||r.expiry<now) return reply({error:'Room expired. Create another race.'},404);
    if(action==='join'){
      if(r.start||now-r.players[0].seen>10000) return reply({error:'Room is busy or the host left.'},409);
      const token=key();
      r.players.push({token,score:0,wpm:0,seen:now});
      r.start=now+3000;
      r.expiry=r.start+r.duration*1000+60000;
      return reply({token,text:r.text,duration:r.duration,start:r.start,now});
    }
    const me=r.players.find(p=>p.token===token);
    if(!me) return reply({error:'Rejoin the room.'},403);
    me.seen=now;
    if(r.start && now>=r.start && !me.done && now<r.start+r.duration*1000+1500){
      if(Number.isFinite(score)) me.score=Math.min(1e6,Math.max(0,score));
      if(Number.isFinite(wpm)) me.wpm=Math.max(0,Math.min(9999,wpm));
      if(done===true){me.done=now;me.elapsed=Number.isFinite(elapsed)?Math.max(0,Math.min(r.duration,elapsed)):r.duration;}
    }
    const other=r.players.find(p=>p!==me);
    const rival=other && {score:other.score,wpm:other.wpm,done:!!other.done,elapsed:other.elapsed,offline:now-other.seen>8000};
    return reply({now,start:r.start,rival});
  } catch {reply({error:'Invalid room request'},400)}
}
