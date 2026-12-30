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
      if(e.key==='Escape'){byId('gear').hidden=true;focus()}
    });
    const frame=now=>{
      requestAnimationFrame(frame);
      if(!this.car || engine.status==='FINISHED' || document.hidden || now-this.lastFrame<16) return;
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
  updateLiveRace(progress,wpm,time){
    const next=drive(engine.inputEl.value,engine.passageText);
    if(next.boosts>this.car.boosts){
      const sentence=next.sentences>this.car.sentences,combo=next.combos>this.car.combos;
      const bonus=30*(next.boosts-this.car.boosts)+(sentence?20:0)-(combo?15:0);
      this.reward=(sentence?'Perfect sentence':combo?'5 words':'Nitro')+' +'+bonus+' m';
      this.boostEnd=performance.now()+1600;
    }
    this.car=next;
    if(this.trace.at(-1)[1]!==next.meters) this.trace.push([time,next.meters]);
  }
  rivals(t){
    if(this.friend) return [{name:'Friend',meters:this.other?.score||0,lane:-3}];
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
      if(this.friend)label('signal',this.other?.offline?'Friend disconnected':'');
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
  lobby(id){
    const panel=byId('lobby'), btn=byId('room-action'), invite=byId('invite');
    panel.hidden=false;
    engine.inputEl.disabled=true;
    byId('btn-restart').hidden=byId('friends').hidden=true;
    const note=text=>label('room-note',text);
    note(this.guest?'Join to start a shared countdown.':'Both drivers get the same text. Anyone with your link can see the passage, including custom text.');
    btn.textContent=this.guest?'Join race':'Create link';
    btn.onclick=async()=>{
      btn.disabled=true;
      try{
        const data=await this.request(this.guest?{action:'join',id}:{action:'create',text:engine.passageText,duration:engine.totalDuration});
        this.failures=0; this.id=id||data.id;
        this.token=data.token;
        if(this.guest){
          engine.setupTest(data.text);
          engine.inputEl.disabled=true;
          engine.totalDuration=engine.timeRemaining=data.duration;
          engine.updateTelemetryUI();
          btn.hidden=true;
        }else{
          const url=new URL('race.html',location.href);
          if(data.lan && ['localhost','127.0.0.1'].includes(url.hostname)) url.hostname=data.lan;
          url.searchParams.set('room',this.id);
          invite.value=url.href;
          invite.hidden=false;
          note('Waiting for a friend. Share this link on the same network. The countdown starts when they join.');
          btn.textContent='Copy link';
          btn.onclick=async()=>{
            invite.select();
            try{await navigator.clipboard.writeText(invite.value);btn.textContent='Copied'}catch{btn.textContent='Select and copy'}
          };
        }
        this.sync();
      }catch(e){note(e.message)}
      finally{btn.disabled=false}
    };
  }
  async sync(){
    try{
      const sent=Date.now();
      const finished=engine.status==='FINISHED';
      const data=await this.request({action:'sync',id:this.id,token:this.token,score:this.car.meters,wpm:engine.liveWPM,done:finished,elapsed:this.finishTime});
      this.other=data.rival;
      if(data.start && !this.start){
        this.start=data.start-data.now+Math.round((sent+Date.now())/2);
        byId('lobby').hidden=true;
        this.countdown(this.start);
      }
      if(finished && (this.other.done||this.other.offline||Date.now()>this.start+engine.totalDuration*1000+1800)){
        const diff=this.car.meters-this.other.score || (this.other.done?this.other.elapsed-this.finishTime:0);
        label('race-winner-banner',this.other.offline&&!this.other.done?'Friend disconnected':diff===0?'Dead heat':diff>0?'You won!':'Your friend won');
        label('friend-distance',this.other.score+' m');
        label('friend-speed',this.other.wpm);
        byId('friend-report').hidden=false;
        const record=this.record;
        record.wonRace=diff>0;
        record.outcome=byId('race-winner-banner').textContent;
        TypeEStorage.save();
        return;
      }
      this.failures=0;
    }catch(e){
      label('room-note',e.message);
      label('signal','Connection lost');
      if(engine.status==='FINISHED' || (this.start && Date.now()>this.start+engine.totalDuration*1000+6000)){
        label('race-winner-banner','Connection lost · Local result');
        return;
      }
      if(!this.start && ++this.failures>=3){label('room-note','Room unavailable. Reload to try again.');return}
    }
    setTimeout(()=>this.sync(),this.start?180:550);
  }
  onRaceComplete(timeline,finalWPM,accuracy,correctChars,incorrectChars){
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
    let message=this.friend?'Waiting for friend to finish…':'Place '+rank+' of '+(rivals.length+1);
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
    const saveRecord=()=>{
      this.record=(isProgramming?state.programmingHistory:state.testHistory)[0];
    };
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
      const lang = (state.programmingLanguage || "javascript").toUpperCase();
      const diff = (state.programmingDifficulty || "intermediate").toUpperCase();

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
        difficulty: this.guest ? "custom" : state.difficulty,
        correctChars: correctChars,
        incorrectChars: incorrectChars,
        wonRace: playerWon
      });
      if (state.testHistory.length > 60) state.testHistory.pop();
    }

    saveRecord(); window.TypeEStorage.save();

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
      if (langBadge) langBadge.textContent = (state.programmingLanguage || "javascript").toUpperCase();
      if (diffBadge) diffBadge.textContent = (state.programmingDifficulty || "intermediate").toUpperCase();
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






