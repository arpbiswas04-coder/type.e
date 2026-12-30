const byId = id => document.getElementById(id);
const engine = window.TypeETyping;
const label = (id,value) => { if(byId(id).textContent!==String(value)) byId(id).textContent=value; };

// Rescore the current prefix so deleting and retyping a bonus cannot farm points.
function drive(value, target) {
  let clean=true,sentences=0,word=true,combo=0,combos=0;
  let chain=0, shield=false, boosts=0, correct=0, saves=0;
  for(let i=0;i<value.length;i++){
    const hit=value[i]===target[i];
    if(!hit){clean=false;word=false}
    const end=i===target.length-1;
    if((/[.!?]/.test(target[i]) && (end || /\s/.test(target[i+1]))) || end){
      if(clean)sentences++;
      clean=true;
    }
    if((end || /\s/.test(target[i+1])) && !/\s/.test(target[i])){
      combo=word?combo+1:0;
      if(combo===5){combos++;combo=0}
      word=true;
    }
    if(hit){
      correct++;
      if(++chain===12) shield=true;
      if(chain===24){ chain=0; boosts++; shield=false; }
    } else if(shield){ shield=false; saves++; }
    else chain=0;
  }
  return {meters:correct*4+boosts*30+sentences*50+combos*15,chain,shield,boosts:boosts+sentences+combos,saves,sentences,combos};
}

class RaceEngine {
  init(){
    // Tablet keyboards can shrink the visual viewport without resizing the page.
    const viewport = window.visualViewport;
    if (viewport) {
      const fitRace = () => {
        if (viewport.scale === 1) byId('arena').style.setProperty('--race-height', viewport.height+'px');
      };
      viewport.addEventListener('resize', fitRace);
      fitRace();
    }
    this.name=driverName();
    this.track=foxCircuit(THREE);
    this.scene = createCoast(byId('world'),this.track);
    const focus = () => engine.inputEl.focus({preventScroll:true});
    byId('view').onclick = e=>{
      if(!e.target.closest('button,a,input,#lobby')) { byId('gear').hidden=true; focus(); }
    };
    byId('tools').onclick=()=>{byId('gear').hidden=!byId('gear').hidden;focus()};
    byId('keys').onclick=()=>{byId('keytray').hidden=!byId('keytray').hidden;byId('gear').hidden=true;focus()};
    byId('expand').onclick=async()=>{
      try { if(document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
      catch { TypeESettings.showToast('Use browser fullscreen for this device'); }
      focus();
    };
    byId('friends').onclick=()=>location.assign('race.html?friends');
    for(const id of ['theme','btn-sound-toggle']) byId(id).addEventListener('click',focus);
    document.addEventListener('keydown',e=>{
      if(e.altKey && e.code==='KeyR' && !this.friend && engine.status!=='FINISHED'){e.preventDefault();this.retry()}
      if(e.key==='Escape'&&!document.querySelector('dialog[open]')){e.preventDefault();if(!byId('gear').hidden){byId('gear').hidden=true;focus()}else this.menu()}
    });
    const menu=byId('race-menu');
    byId('pause').onclick=()=>this.menu();
    byId('resume').onclick=()=>this.resume();
    menu.oncancel=e=>{e.preventDefault();this.resume()};
    const frame=now=>{
      requestAnimationFrame(frame);
      if(this.pausedAt || !this.car || engine.status==='FINISHED' || document.hidden || now-this.lastFrame<16) return;
      this.lastFrame=now;
      this.render(now);
      if(this.pendingStart){
        this.pendingStart=false;
        this.countdown(Date.now()+3000);
      }
    };
    requestAnimationFrame(frame);
  }
  enter(){
    const params = new URLSearchParams(location.search);
    this.guest=params.has('room');
    this.friend=this.guest||params.has('friends');
    engine.setupTest();
    engine.inputEl.addEventListener('beforeinput',e=>{
      const field=e.target;
      field.setSelectionRange(field.value.length,field.value.length);
      if(e.inputType==='insertLineBreak' && engine.chars[engine.currentIndex]!=='\n') e.preventDefault();
    });
    engine.inputEl.onpaste=e=>e.preventDefault();
    engine.inputEl.ondrop=e=>e.preventDefault();
    if(this.friend) this.lobby(params.get('room'));
  }
  retry(){
    this.pausedAt=0;byId("race-menu").close();
    if(this.friend) return location.assign('race.html?friends');
    byId('modal-results').classList.remove('active');
    byId('arena').inert=false;
    engine.setupTest();
  }
  resetRace(){
    this.car=drive('', '');
    this.boostEnd=0;
    this.finishTime=null;
    this.trace=[[0,0]];
    const s=TypeEStorage.get();
    this.code=!this.guest && s.difficulty==='programming';
    const records=this.code?s.programmingGhostRecords:s.ghostRecords;
    this.previous=records?.[engine.totalDuration];
    this.ghost=this.friend?null:this.previous?.track;
    this.pace=Math.max(12,Math.min(110,(this.code?s.programmingHistory:s.testHistory)?.[0]?.wpm||35));
    clearTimeout(this.countTask);
    label('signal','');
    byId('race-clock').style.transform='scaleX(1)';
    byId('gear').hidden=true;
    // Wait until the first 3D frame has compiled before timing the start.
    this.pendingStart=!this.friend;
    if(this.pendingStart){
      engine.inputEl.disabled=true;
      engine.status='COUNTDOWN';
      label('count','3');
    }
    byId('passage-display').scrollLeft=0;
    this.scene.reset();
  }
  countdown(start){
    this.countEnd=start;
    engine.status='COUNTDOWN';
    engine.inputEl.disabled=true;
    clearTimeout(this.countTask);
    const tick=()=>{
      const left=Math.ceil((start-Date.now())/1000);
      if(left>0){
        label('count',String(Math.min(3,left)));
        TypeESettings.synth.playCountdown(false);
        this.countTask=setTimeout(tick,Math.max(1,start-Date.now()-(left-1)*1000));
        return;
      }
      label('count','Go!');
      engine.inputEl.disabled=false;
      engine.inputEl.focus({preventScroll:true});
      engine.startTest(start);
      this.countTask=setTimeout(()=>label('count',''),480);
    };
    tick();
  }
  updateLiveRace(time){
    const next=drive(engine.inputEl.value,engine.passageText);
    if(next.boosts>this.car.boosts){
      this.boostEnd=performance.now()+1600;
    }
    this.car=next;
    if(this.trace.at(-1)[1]!==next.meters) this.trace.push([time,next.meters]);
  }
  rivals(t){
    if(this.friend)return (this.others||[]).map((p,i)=>({name:p.name,meters:p.score,lane:[-3,3,-5.65][i],online:true}));
    const drivers=[.78,1.12].map((factor,i)=>({
      name:i?'Pip':'Rio',lane:i?3.3:(this.ghost?-2.75:-3.3),
      meters:Math.floor(Math.max(0,t*this.pace*factor/12+Math.sin(t*.8+i)*.65))*4
    }));
    if(this.ghost){
      let point=0;
      if(engine.startTime) for(const [time,m] of this.ghost){if(time>t) break;point=m}
      drivers.push({name:'Last run',lane:-5.49,meters:point,ghost:true});
    }
    return drivers;
  }
  render(now){
    const t=this.finishTime??(engine.startTime?Math.max(0,(Date.now()-engine.startTime)/1000):0);
    const cars=this.rivals(t), c=this.car;
    if(engine.status==='RUNNING'){
      byId('race-clock').style.transform='scaleX('+Math.max(0,1-t/engine.totalDuration)+')';
      if(this.friend)label('signal',this.others?.some(p=>p.offline)?'Driver disconnected':'');
    }
    this.track.drawMap(c.meters,cars);
    this.scene.draw(c.meters,cars,now,c.shield,now<this.boostEnd,c.chain);
  }
  async request(payload){
    const res=await fetch('/api/race',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(5000)});
    if(res.status===404 && !res.headers.get('content-type')?.includes('json')) throw Error('Friend rooms need the Type.e Node server.');
    const data=await res.json();
    if(!res.ok) throw Error(data.error);
    return data;
  }
  menu(){
    const modal=byId('race-menu');
    if(modal.open||engine.status==='FINISHED')return;
    byId('gear').hidden=true;
    modal.querySelector('h2').textContent=this.friend?'Race menu':'Race paused';
    label('pause-note',this.friend?'Room races stay live. Restart leaves this room and opens a new lobby.':'Your time and progress are saved while paused.');
    byId('btn-restart').hidden=this.friend&&!this.start;
    if(!this.friend){
      this.pausedAt=Date.now();
      engine.stopTimer();
      engine.inputEl.disabled=true;
      clearTimeout(this.countTask);
    }
    modal.showModal();
  }
  resume(){
    byId('race-menu').close();
    if(this.pausedAt){
      const delay=Date.now()-this.pausedAt;
      this.pausedAt=0;
      if(engine.status==='RUNNING'){
        engine.inputEl.disabled=false;
        this.boostEnd+=delay;
        engine.startTest(engine.startTime+delay);
      }else if(!this.pendingStart)this.countdown(this.countEnd+delay);
    }
    if(!engine.inputEl.disabled)engine.inputEl.focus({preventScroll:true});
  }
  lobby(id){
    const panel=byId('lobby'), start=byId('room-action'), invite=byId('invite');
    panel.hidden=false;
    engine.inputEl.disabled=true;
    byId('friends').hidden=true;
    byId('room-id').value=(id||'').toUpperCase();
    const note=text=>label('room-note',text);
    note('2–4 drivers on the same server. Creating a room shares your passage, including custom text.');
    if(new URLSearchParams(location.search).has('join')){
      byId('create-room').hidden=true;
      note('Join with a room ID. To host, enter at least 15 characters on Home.');
    }
    const profile=byId('room-driver');
    const showName=()=>{this.name=driverName();profile.textContent=this.name+' · Edit name'};
    showName();
    profile.onclick=async()=>{await driverIntro(true);showName()};
    const enter=async guest=>{
      const entry=byId('room-entry');
      entry.inert=profile.disabled=true;
      try{
        const state=TypeEStorage.get();
        const payload=guest?{action:'join',id:byId('room-id').value.trim().toUpperCase()}:
          {action:'create',text:engine.passageText,duration:engine.totalDuration,
           language:engine.activeProgrammingLanguage,level:engine.activeProgrammingLanguage?engine.activeProgrammingDifficulty:state.promptChoice==='custom'?'custom':state.difficulty};
        const data=await this.request({...payload,name:this.name});
        this.failures=0;this.id=data.id;this.token=data.token;this.guest=guest;
        if(guest){
          engine.setupTest(data.text);
          engine.inputEl.disabled=true;
          engine.totalDuration=engine.timeRemaining=data.duration;
          this.code=!!data.language;
          this.roomLanguage=data.language;
          this.roomLevel=data.level;
        }
        const url=new URL('race.html',location.href);
        if(data.lan && ['localhost','127.0.0.1'].includes(url.hostname))url.hostname=data.lan;
        url.searchParams.set('room',this.id);
        invite.value=url.href;
        profile.hidden=entry.hidden=true;
        byId('waiting').hidden=false;
        label('room-code',this.id);
        start.hidden=guest;
        note(guest?'Waiting for the host to start.':'Share the ID with friends. Start with 2–4 drivers.');
        window.addEventListener('pagehide',()=>{
          fetch('/api/race',{method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},
            body:JSON.stringify({action:'leave',id:this.id,token:this.token})}).catch(()=>{});
        },{once:true});
        this.sync();
      }catch(e){note(e.message);entry.inert=profile.disabled=false}
    };
    byId('create-room').onclick=()=>enter(false);
    byId('join-room').onsubmit=e=>{e.preventDefault();enter(true)};
    byId('copy-room').onclick=async()=>{
      try{await navigator.clipboard.writeText(invite.value);label('copy-room','Link copied')}
      catch{invite.hidden=false;invite.select();label('copy-room','Select and copy')}
    };
    start.onclick=async()=>{
      start.disabled=true;
      try{await this.request({action:'start',id:this.id,token:this.token})}
      catch(e){note(e.message);start.disabled=false}
    };
  }
  async sync(){
    try{
      const sent=Date.now(), finished=engine.status==='FINISHED';
      const data=await this.request({action:'sync',id:this.id,token:this.token,score:this.car.meters,wpm:engine.liveWPM,done:finished,elapsed:this.finishTime});
      this.others=data.players.filter(p=>!p.you);
      if(!data.start){
        byId('room-action').disabled=!this.others.length;
        byId('drivers').replaceChildren(...data.players.map((p,i)=>{
          const row=document.createElement('li');
          row.textContent=p.name+(i===0?' · Host':'')+(p.you?' · You':'');
          return row;
        }));
      }else if(!this.start){
        this.start=data.start-data.now+Math.round((sent+Date.now())/2);
        byId('lobby').hidden=true;
        this.countdown(this.start);
        if(byId('race-menu').open)byId('btn-restart').hidden=false;
      }
      if(finished && (this.others.every(p=>p.done||p.offline)||Date.now()>this.start+engine.totalDuration*1000+3200)){
        const compare=(a,b)=>Number(a.offline)-Number(b.offline)||b.score-a.score||(a.elapsed??engine.totalDuration)-(b.elapsed??engine.totalDuration);
        const order=data.players.sort(compare),me=order.find(p=>p.you);
        const place=1+order.filter(p=>compare(p,me)<0).length;
        const tied=order.some(p=>!p.you && compare(p,me)===0);
        label('race-winner-banner',(tied?'Tied · ':'')+'Place '+place+' of '+order.length);
        const report=byId('friend-report');
        report.hidden=false;
        report.replaceChildren(...order.map(p=>{
          const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
          dt.textContent=p.name+(p.you?' · You':'');
          dd.textContent=p.offline?'Left':p.score+' m · '+p.wpm+' WPM';
          row.append(dt,dd);return row;
        }));
        this.record.wonRace=place===1&&!tied;
        this.record.outcome=byId('race-winner-banner').textContent;
        TypeEStorage.save();
        return;
      }
      this.failures=0;
    }catch(e){
      label('room-note',e.message);
      label('signal','Connection lost');
      if(++this.failures>=4){
        if(!this.start)label('room-note','Room unavailable. Return home to try again.');
        else label('race-winner-banner','Connection lost · Local result');
        if(!this.start||engine.status==='FINISHED')return;
      }
    }
    setTimeout(()=>this.sync(),this.start?200:450);
  }
  onRaceComplete(finalWPM,accuracy,correctChars,incorrectChars){
    byId('race-menu').close();
    clearTimeout(this.countTask);
    label('count','');
    byId('keytray').hidden=true;
    byId('gear').hidden=true;
    this.practiceKey=renderReview(engine);
    const state=TypeEStorage.get(), duration=engine.totalDuration, isProgramming=this.code;
    const previousBest=(isProgramming?state.programmingPersonalBests:state.personalBests)?.highestWPM||0;
    reactToRace(finalWPM,accuracy,previousBest,engine.totalAttempted);
    const elapsedSec=this.finishTime=Math.min(duration,(Date.now()-engine.startTime)/1000);
    const rivals=this.rivals(elapsedSec);
    const rank=1+rivals.filter(r=>r.meters>this.car.meters ||
      (r.ghost && r.meters===this.car.meters && elapsedSec-this.previous.elapsed>=.01)).length;
    const playerWon=rank===1;
    let message=this.friend?'Waiting for drivers…':'Place '+rank+' of '+(rivals.length+1);
    if(!this.friend){
      if(this.ghost){
        const delta=this.car.meters-this.ghost.at(-1)[1];
        const seconds=this.previous.elapsed-elapsedSec;
        message+=' · '+(delta ? (delta>0?'+':'')+delta+' m vs last run' :
          Math.abs(seconds)<.01?'Matched last run':Math.abs(seconds).toFixed(2)+'s '+(seconds>0?'faster':'slower')+' than last run');
      }else message+=' · Ghost saved';
      const save=isProgramming?TypeEStorage.saveProgrammingGhostForDuration:TypeEStorage.saveGhostForDuration;
      save(duration,{track:this.trace,elapsed:elapsedSec,wpm:finalWPM,duration,accuracy});
    }
    label('run-distance',this.car.meters+' m');
    label('run-boosts',this.car.boosts);
    label('run-keys',engine.totalAttempted);
    label('run-sentences',this.car.sentences);
    label('run-combos',this.car.combos);
    label('run-saves',this.car.saves);
    const outcomeClass=playerWon?'winner-player':'winner-ghost';
    if (isProgramming) {
      // Update Programming Personal Bests
      const ppb = state.programmingPersonalBests || { highestWPM: 0, bestAccuracy: 0, best30s: 0, best60s: 0, best120s: 0, totalTests: 0, totalCharsTyped: 0 };
      if (finalWPM > ppb.highestWPM) ppb.highestWPM = finalWPM;
      if (accuracy > ppb.bestAccuracy && finalWPM > 20) ppb.bestAccuracy = accuracy;
      if (duration === 30 && finalWPM > ppb.best30s) ppb.best30s = finalWPM;
      if (duration === 60 && finalWPM > ppb.best60s) ppb.best60s = finalWPM;
      if (duration === 120 && finalWPM > ppb.best120s) ppb.best120s = finalWPM;
      ppb.totalTests++;
      ppb.totalCharsTyped += (correctChars + incorrectChars);
      state.programmingPersonalBests = ppb;

      // Save Programming History Archive Record
      const lang = (this.roomLanguage || engine.activeProgrammingLanguage || state.programmingLanguage || "javascript").toUpperCase();
      const diff = (this.roomLevel || state.programmingDifficulty || "intermediate").toUpperCase();

      if (!Array.isArray(state.programmingHistory)) state.programmingHistory = [];
      state.programmingHistory.unshift({
        id: "PROG-" + Date.now().toString(36),
        timestamp: Date.now(),
        dateStr: new Date().toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
        language: lang,
        difficulty: diff,
        wpm: finalWPM,
        accuracy: accuracy,
        duration: duration,
        correctChars: correctChars,
        incorrectChars: incorrectChars,
        wonRace: playerWon,
        outcome: message
      });
      if (state.programmingHistory.length > 60) state.programmingHistory.pop();
    } else {
      // Update Normal Personal Bests
      const pb = state.personalBests;
      if (finalWPM > pb.highestWPM) pb.highestWPM = finalWPM;
      if (accuracy > pb.bestAccuracy && finalWPM > 20) pb.bestAccuracy = accuracy;
      if (duration === 30 && finalWPM > pb.best30s) pb.best30s = finalWPM;
      if (duration === 60 && finalWPM > pb.best60s) pb.best60s = finalWPM;
      if (duration === 120 && finalWPM > pb.best120s) pb.best120s = finalWPM;
      pb.totalTests++;
      pb.totalCharsTyped += (correctChars + incorrectChars);

      // Save Normal Sprint Archive Record
      state.testHistory.unshift({
        id: "TE-" + Date.now().toString(36),
        timestamp: Date.now(),
        dateStr: new Date().toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
        wpm: finalWPM,
        accuracy: accuracy,
        duration: duration,
        difficulty: this.roomLevel || state.difficulty,
        correctChars: correctChars,
        incorrectChars: incorrectChars,
        wonRace: playerWon
      });
      if (state.testHistory.length > 60) state.testHistory.pop();
    }

    this.record=(isProgramming?state.programmingHistory:state.testHistory)[0];
    window.TypeEStorage.save();

    if (window.TypeESettings) {
      window.TypeESettings.synth.playFinish(playerWon);
    }

    this.showResults(message, outcomeClass, finalWPM, accuracy, +elapsedSec.toFixed(1), correctChars, incorrectChars, isProgramming);
  }

  showResults(message, outcomeClass, wpm, acc, time, correct, errors, isProgramming = false) {
    const banner = document.querySelector("#race-winner-banner");
    if (banner) {
      banner.className = outcomeClass;
      banner.textContent = message;
    }

    const state = window.TypeEStorage.get();
    const titleEl = document.querySelector("#modal-title-text");
    const metaBox = document.querySelector("#prog-modal-meta");
    const langBadge = document.querySelector("#prog-modal-lang");
    const diffBadge = document.querySelector("#prog-modal-diff");
    const analyticsBtn = document.querySelector("#btn-results-analytics");

    if (isProgramming) {
      if (titleEl) titleEl.textContent = "Code results";
      if (metaBox) metaBox.style.display = "flex";
      if (langBadge) langBadge.textContent = (this.roomLanguage || engine.activeProgrammingLanguage || state.programmingLanguage || "javascript").toUpperCase();
      if (diffBadge) diffBadge.textContent = (this.roomLevel || state.programmingDifficulty || "intermediate").toUpperCase();
      if (analyticsBtn) {
        analyticsBtn.textContent = "Stats ↗";
        analyticsBtn.onclick = () => { window.location.href = "analytics.html#programming-section"; };
      }
    } else {
      if (titleEl) titleEl.textContent = "Race results";
      if (metaBox) metaBox.style.display = "none";
      if (analyticsBtn) {
        analyticsBtn.textContent = "Stats ↗";
        analyticsBtn.onclick = () => { window.location.href = "analytics.html"; };
      }
    }

    const setTxt = (id, val) => {
      const el = document.querySelector(id);
      if (el) el.textContent = val;
    };

    setTxt("#modal-result-wpm", wpm);
    setTxt("#modal-result-acc", engine.totalAttempted ? `${acc}%` : "—");
    setTxt("#modal-result-time", `${time}s`);
    setTxt("#modal-result-correct", engine.totalAttempted-engine.misses.length);
    setTxt("#modal-result-errors", engine.misses.length);

    const modal = document.querySelector("#modal-results");
    if (modal) {
      modal.classList.add("active");
      byId('arena').inert=true;
      modal.scrollTop=0;
      byId('btn-results-retry').focus({preventScroll:true});
    }
  }
}

window.TypeERace = new RaceEngine();
