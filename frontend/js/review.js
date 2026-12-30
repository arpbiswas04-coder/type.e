// The race report uses only this session. Keep actual mistypes out of persistent history.
function renderReview(engine){
  const names={' ':'Space','\n':'Enter','\t':'Tab'};
  const display=k=>names[k]||k;
  const shifted='~!@#$%^&*()_+{}|:"<>?';
  const plain="`1234567890-=[]\\;',./";
  const physical=new Map();
  for(const [letter,stats] of engine.sessionKeys){
    const idx=shifted.indexOf(letter);
    const key=idx<0?(names[letter]||letter).toLowerCase():plain[idx];
    const sum=physical.get(key)||{attempts:0,errors:0};
    sum.attempts+=stats.attempts;
    sum.errors+=stats.errors;
    physical.set(key,sum);
  }
  const keys=document.getElementById('session-keys');
  const copy=document.getElementById('virtual-keyboard').cloneNode(true);
  keys.replaceChildren(...copy.children);
  keys.querySelectorAll('.kb-key').forEach(el=>{
    const key=el.dataset.key, stats=physical.get(key);
    el.querySelector('.key-tooltip')?.remove();
    el.className='kb-key';
    if(stats){
      el.classList.add(stats.errors?'missed':'clean');
      el.title=el.textContent+' · '+stats.errors+' missed out of '+stats.attempts;
    }
  });
  const weak=[...engine.sessionKeys].filter(([,s])=>s.errors)
    .sort((a,b)=>b[1].errors-a[1].errors || a[1].attempts-b[1].attempts);
  const tip=document.getElementById('practice-tip');
  tip.textContent=weak.length?'Practice '+weak.slice(0,4).map(([k,s])=>display(k)+' × '+s.errors).join('  ·  ')+'. Counts include corrected mistakes.'
    :engine.totalAttempted?'No missed keys this race. Try a harder passage.':'No keys typed. Race again when you’re ready.';
  const details=document.getElementById('misses'),list=document.getElementById('miss-list');
  list.replaceChildren();
  details.hidden=!weak.length;
  details.open=!!weak.length;
  const pairs=new Map();
  for(const {expected,actual} of engine.misses){
    const id=JSON.stringify([expected,actual]);
    if(!pairs.has(id))pairs.set(id,{expected,actual,count:0});
    pairs.get(id).count++;
  }
  for(const pair of [...pairs.values()].sort((a,b)=>b.count-a.count)){
    const row=list.insertRow();
    for(const key of [pair.expected,pair.actual]){
      const cap=document.createElement('kbd');
      cap.textContent=display(key);
      row.insertCell().append(cap);
    }
    row.insertCell().textContent=pair.count;
  }
  details.querySelector('summary').textContent='Mistake breakdown ('+engine.misses.length+')';
  details.querySelector('.mistake-scroll').scrollTop=0;
  const target=weak.find(([k])=>/^[a-z]$/.test(k))?.[0];
  document.getElementById('btn-results-practice').textContent=target?'Practice '+target.toUpperCase():'Practice drill';
  return target;
}

function reactToRace(wpm,accuracy,previousBest,attempts){
  const record=previousBest>0 && wpm>previousBest;
  let pose='heart',headline='Keep going!',note='Slow down a little and focus on accuracy.';
  if(!attempts){
    headline='Ready to try?';
    note='Start typing after the countdown to set your first score.';
  }else if(record){
    pose='trophy';headline='New best!';
    note='You beat your best by '+(wpm-previousBest)+' WPM.';
  }else if(accuracy>=98){
    pose='trophy';headline=accuracy===100?'Flawless!':'So precise!';
    note=accuracy===100?'Every keystroke was right.':accuracy+'% accuracy. That’s sharp typing.';
  }else if(accuracy>=90){
    pose='wink';headline='Nice run!';
    note='You hit '+accuracy+'% accuracy. Aim for 98% next time.';
  }
  document.getElementById('modal-results').dataset.pose=pose;
  document.getElementById('finish-headline').textContent=headline;
  document.getElementById('finish-note').textContent=note;
}
