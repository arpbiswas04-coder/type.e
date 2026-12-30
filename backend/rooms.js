// Ephemeral, two-to-four driver races. Only the selected passage and race counters travel.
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

    const {action,id,token,text,duration,score,done,wpm,elapsed,name,language,level,summary}=JSON.parse(body);
    const now=Date.now();
    const joining=action==='create'||action==='join';
    if(joining && (typeof name!=='string'||!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _-]{0,11}$/u.test(name)))
      return reply({error:'Use a driver name of 1–12 letters or numbers.'},400);
    const driver=()=>({name,token:key(),score:0,wpm:0,seen:now});
    if(action==='create'){
      if(typeof text!=='string'||!text.trim()||text.length>20000||![30,60,120].includes(duration))
        return reply({error:'Choose a passage up to 20,000 characters.'},400);
      if(rooms.size>=500)return reply({error:'Rooms full. Try later.'},503);
      let code;
      do {code=randomBytes(3).toString('hex').toUpperCase()} while(rooms.has(code));
      const host=driver();
      const lang=['javascript','python','c','cpp','html','css','sql'].includes(language)?language:null;
      const difficulty=['easy','medium','hard','custom','advanced','beginner','intermediate'].includes(level)?level:'custom';
      rooms.set(code,{text,duration,language:lang,level:difficulty,players:[host],start:0,expiry:now+600000});
      return reply({id:code,token:host.token,lan:['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)?lan:null});
    }
    const room=rooms.get(id);
    if(!room||room.expiry<now)return reply({error:'Room not found or expired.'},404);
    if(!room.start){
      if(now-room.players[0].seen>20000){rooms.delete(id);return reply({error:'Host left the room.'},410)}
      room.players=room.players.filter(p=>now-p.seen<20000);
    }
    if(action==='join'){
      if(room.start)return reply({error:'This race has started.'},409);
      if(room.players.length>=4)return reply({error:'Room full. Four drivers already joined.'},409);
      if(room.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))return reply({error:'Name taken. Choose another driver name.'},409);
      const guest=driver();
      room.players.push(guest);
      return reply({id,token:guest.token,text:room.text,duration:room.duration,language:room.language,level:room.level});
    }
    const me=room.players.find(p=>p.token===token);
    if(!me)return reply({error:'Rejoin the room.'},403);
    me.seen=now;
    if(action==='leave'){
      if(!room.start && me===room.players[0])rooms.delete(id);
      else if(!room.start)room.players.splice(room.players.indexOf(me),1);
      else if(!me.done)me.left=true;
      return reply({ok:true});
    }
    if(action==='start'){
      if(me!==room.players[0])return reply({error:'Only the host can start.'},403);
      if(room.players.length<2)return reply({error:'Wait for another driver.'},409);
      if(!room.start){
        room.start=now+3500;
        room.expiry=room.start+room.duration*1000+60000;
      }
    }
    if(room.start && now>=room.start && !me.done && !me.left && now<room.start+room.duration*1000+3000){
      if(Number.isFinite(score))me.score=Math.min(1e6,Math.max(0,score));
      if(Number.isFinite(wpm))me.wpm=Math.max(0,Math.min(9999,wpm));
      if(done===true){
        me.done=true;
        me.elapsed=Number.isFinite(elapsed)?Math.max(0,Math.min(room.duration,elapsed)):room.duration;
        // Share only the numeric race totals, never individual keystrokes.
        const fields=['attempts','errors','boosts','sentences','combos','saves'];
        if(summary && fields.every(k=>Number.isSafeInteger(summary[k]) && summary[k]>=0 && summary[k]<=1e6)
           && summary.errors<=summary.attempts){
          me.summary=Object.fromEntries(fields.map(k=>[k,summary[k]]));
        }
      }
    }
    const players=room.players.map(p=>({name:p.name,you:p===me,score:p.score,wpm:p.wpm,done:!!p.done,elapsed:p.elapsed,summary:me.done?p.summary:undefined,offline:!p.done&&(!!p.left||now-p.seen>20000)}));
    return reply({now,start:room.start,players});
  } catch {reply({error:'Invalid room request'},400)}
}
