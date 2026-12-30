// The practice keyboard already maps the physical columns to fingers for each layout.
const foxCoach = {
  name(key){return key===' '?'Space':key.toUpperCase()},
  get warmup(){
    const row=document.querySelectorAll('#practice-virtual-keyboard .kb-row')[2];
    return [4,7,3,8,2,9].map(col=>row.children[col].dataset.key);
  },
  locate(char){
    const shifted='~!@#$%^&*()_+{}|:"<>?';
    const plain="`1234567890-=[]\\;',./";
    const index=shifted.indexOf(char);
    const code=index>=0?plain[index]:char===' '?'space':char.toLowerCase();
    const kb=document.getElementById('practice-virtual-keyboard');
    const key=kb.querySelector('[data-key="'+CSS.escape(code)+'"]');
    const row=key?[...kb.children].indexOf(key.parentElement):-1;
    return {key,code,finger:key?.dataset.finger||'',row:['number row','top row','home row','bottom row','spacebar'][row],shift:index>=0||char!==char.toLowerCase()};
  },
  choose(drill,key){
    drill.activeKey=key;
    drill.focusMode='weak';
    drill.generateNewDrill();
  },
  targets(drill){
    const box=document.getElementById('practice-drill-keys');
    const keys=drill.targetKeys.map(s=>s.key);
    const focus=drill.activeKey;
    if(focus && !keys.includes(focus))keys.unshift(focus);
    if(!drill.targetKeys.length){
      for(const k of this.warmup)if(!keys.includes(k))keys.push(k);
    }
    document.getElementById('key-plan-title').textContent=drill.targetKeys.length?'Keys to practice':'Warmup keys';
    box.replaceChildren();
    for(const key of keys.slice(0,6)){
      const btn=document.createElement('button');
      const stats=drill.targetKeys.find(k=>k.key===key);
      btn.textContent=this.name(key);
      btn.setAttribute('aria-pressed',key===focus);
      btn.title='Practice '+this.name(key);
      if(stats){
        const rate=document.createElement('small');
        rate.textContent=stats.rate+'% missed';
        btn.append(rate);
      }
      btn.onclick=()=>this.choose(drill,key);
      box.append(btn);
    }
  },
  begin(drill){
    drill.mistakes=new Map();
    drill.streak=0;
    this.targets(drill);
    drill.updateActiveFocusUI(drill.focusMode);
    const key=drill.activeKey;
    const stat=drill.targetKeys.find(item=>item.key===key);
    this.intro=key ? 'Let’s try '+this.name(key)+'!' : 'Let’s warm up!';
    this.advice=stat?'You missed '+stat.errors+' of '+stat.attempts+' attempts. Watch for the underlined key.'
      : key?'Find the underlined key in the passage. Follow the orange key as you type.'
      : {general:'Follow the orange key and keep a steady beat.',combos:'Type common letter groups in one smooth motion.',difficult:'Break tricky words into small groups.'}[drill.focusMode];
    if(key){
      const {finger,row}=this.locate(key);
      if(finger)this.advice=(stat?'Missed '+stat.errors+' of '+stat.attempts+'. ':'')+
        (key===' '?'Tap the spacebar with either thumb.':finger+' finger, '+row+'. Watch for the underline.');
    }
    for(const [i,span] of Array.from(drill.displayEl.children).entries()){
      if(drill.chars[i].toLowerCase()===key)span.dataset.target='true';
    }
    this.guide(drill);
  },
  guide(drill){
    const next=drill.chars[drill.currentIndex];
    const kb=document.getElementById('practice-virtual-keyboard');
    for(const item of kb.querySelectorAll('.up-next'))item.classList.remove('up-next');
    if(!next)return;
    const {key,shift,finger,code}=this.locate(next);
    key?.classList.add('up-next');
    if(shift)kb.querySelectorAll('[data-key="shift"]')[finger.startsWith('Left')?1:0]?.classList.add('up-next');
    const last=drill.currentIndex-1;
    const missed=last>=0 && drill.inputEl.value[last]!==drill.chars[last];
    const hot=drill.streak>=10;
    const writing=drill.currentIndex>0;
    document.querySelector('.coach').dataset.mood=missed?'help':hot?'win':'ready';
    document.getElementById('coach-key').textContent=(shift?'Shift + ':'')+this.name(next===' '?' ':code);
    document.getElementById('coach-finger').textContent=finger;
    document.getElementById('coach-title').textContent=missed?'You’ve got this!':hot?'Nice rhythm!':this.intro;
    document.getElementById('coach-note').textContent=missed
      ? 'That was '+(drill.chars[last]===' '?'Space':'“'+drill.chars[last]+'”')+'. Backspace to fix it or keep going.'
      :hot?drill.streak+' in a row. Stay relaxed and keep that pace.'
      :writing && drill.activeKey?'Watch for '+this.name(drill.activeKey)+' and return to the home row.':this.advice;
  },
  finish(drill){
    const sorted=[...drill.mistakes].sort((a,b)=>b[1]-a[1]);
    const [key,count]=sorted[0]||[];
    const placement=key && this.locate(key);
    const modal=document.querySelector('#modal-practice-results');
    modal.dataset.mood=key?'help':'win';
    modal.querySelector('#practice-result-banner').textContent=key?'One key to revisit':'Perfect drill!';
    modal.querySelector('#practice-feedback-text').textContent=key?
      'You missed '+this.name(key)+(count===1?' once. ':' '+count+' times. ')+(key===' '?'Use either thumb for spaces.':placement.finger?'Try it with your '+placement.finger.toLowerCase()+' finger on the '+placement.row+'.':'Try it slowly in the next drill.')
      :'Every key was right. Try the next drill or take it to the track.';
    const next=modal.querySelector('#btn-practice-again');
    next.textContent=key?'Practice '+this.name(key):'Next drill';
    next.onclick=()=>{
      modal.classList.remove('active');
      if(key)this.choose(drill,key);
      else drill.generateNewDrill();
    };
  }
};
