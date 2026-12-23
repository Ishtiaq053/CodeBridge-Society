import { countWords, limitWords } from '/js/word-limit.mjs';
(function(){
  var motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
  var revealObserver=!motionPreference.matches&&'IntersectionObserver' in window?new IntersectionObserver(function(entries){
    entries.forEach(function(entry){if(entry.isIntersecting){entry.target.classList.add('is-visible');revealObserver.unobserve(entry.target)}});
  },{rootMargin:'0px 0px -6% 0px',threshold:.08}):null;
  window.observeCodeBridgeMotion=function(root){
    if(!revealObserver||motionPreference.matches||!root||!root.querySelectorAll)return;
    root.querySelectorAll('.area,.prog article,.aud article,.team article,.proj-grid article,.announcement-grid article,.achievement-grid article,.event-grid article').forEach(function(element,index){
      if(element.classList.contains('motion-reveal'))return;
      element.classList.add('motion-reveal');element.style.setProperty('--reveal-delay',Math.min(index%3,2)*70+'ms');revealObserver.observe(element);
    });
  };
  window.observeCodeBridgeMotion(document);

  /* Theme & Mobile Nav */
  var root=document.documentElement;
  function setTheme(t){ if(t){root.setAttribute('data-theme',t)} else {root.removeAttribute('data-theme')} }
  try{ var s=localStorage.getItem('cb-theme'); if(s==='dark'||s==='light') setTheme(s); }catch(e){}
  document.getElementById('theme').addEventListener('click',function(){
    var dark = root.getAttribute('data-theme')==='dark' || (!root.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
    var n = dark?'light':'dark'; setTheme(n); try{localStorage.setItem('cb-theme',n)}catch(e){}
  });
  var burger=document.getElementById('burger'), mp=document.getElementById('mpanel');
  function closeMenu(){mp.classList.remove('open');burger.setAttribute('aria-expanded','false');burger.setAttribute('aria-label','Open menu')}
  burger.addEventListener('click',function(){var o=mp.classList.toggle('open');burger.setAttribute('aria-expanded',o);burger.setAttribute('aria-label',o?'Close menu':'Open menu')});
  mp.addEventListener('click',function(e){if(e.target.closest('a'))closeMenu()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&mp.classList.contains('open')){closeMenu();burger.focus()}});

  /* Pipeline */
  function grade(m){ if(m>=80) return 'A'; if(m>=65) return 'B'; if(m>=50) return 'C'; return 'F'; }
  var flow=
   '<div class="flow">'+
   '<div class="fn-node oval">Start</div><div class="arrow"></div>'+
   '<div class="fn-node io"><span>Input marks</span></div><div class="arrow"></div>'+
   '<div class="dec"><div class="d">marks ≥ 80 ?</div><div class="yes"><em>A</em></div></div><div class="arrow"></div>'+
   '<div class="dec"><div class="d">marks ≥ 65 ?</div><div class="yes"><em>B</em></div></div><div class="arrow"></div>'+
   '<div class="dec"><div class="d">marks ≥ 50 ?</div><div class="yes"><em>C</em></div></div><div class="nolab">No → F</div><div class="arrow"></div>'+
   '<div class="fn-node io"><span>Output grade</span></div><div class="arrow"></div>'+
   '<div class="fn-node oval">End</div></div>';
  var stages=[
   {k:'Problem',t:'Understand the problem',d:'A school wants to automatically calculate student grades. Design a system that receives marks and determines grades.',
    body:'<ol class="list"><li>Understand the problem.</li><li>Break it into smaller parts.</li><li>Design the logic.</li><li>Create an algorithm.</li><li>Write pseudocode.</li><li>Implement the solution.</li></ol>',
    right:'<div class="quote" style="margin-top:0;font-size:1.25rem;font-weight:700;letter-spacing:-.01em">“A school wants to automatically calculate student grades. Design a system that receives marks and determines grades.”</div><p style="margin-top:1rem">Nothing here mentions a programming language. That is deliberate. The thinking comes first.</p>'},
   {k:'Logic',t:'Break it into smaller parts',d:'Split the big problem into questions you can answer one at a time.',
    body:'<ol class="list"><li>How do we receive the marks?</li><li>Are the marks valid, between 0 and 100?</li><li>Where are the grade boundaries?</li><li>How do we decide which boundary a mark passes?</li><li>How do we show the result?</li></ol>',
    right:'<div class="chips" style="margin-top:0"><span class="chip">input</span><span class="chip">validation</span><span class="chip">comparison</span><span class="chip">selection</span><span class="chip">output</span></div><p style="margin-top:1rem">Example boundaries used here: A from 80, B from 65, C from 50, otherwise F.</p>'},
   {k:'Algorithm',t:'Create an algorithm',d:'A numbered list of exact steps. Anyone could follow it, even without a computer.',
    body:'<ol class="list"><li>Receive the marks.</li><li>If the marks are 80 or more, the grade is A. Stop.</li><li>Otherwise, if 65 or more, the grade is B. Stop.</li><li>Otherwise, if 50 or more, the grade is C. Stop.</li><li>Otherwise, the grade is F.</li><li>Show the grade.</li></ol>',
    right:'<p style="margin-top:0">Order matters. The checks run from the highest boundary down, so a mark of 91 is caught by the first test and never reaches the others.</p>'},
   {k:'Flowchart',t:'Draw the flowchart',d:'The same algorithm as a picture.',
    body:'',right:flow},
   {k:'Pseudocode',t:'Write pseudocode',d:'Close to code, but not tied to any language.',
    body:'',right:'<pre class="code"><span class="kw">INPUT</span> marks\n<span class="kw">IF</span> marks &gt;= 80 <span class="kw">THEN</span>\n    grade ← <span class="st">"A"</span>\n<span class="kw">ELSE IF</span> marks &gt;= 65 <span class="kw">THEN</span>\n    grade ← <span class="st">"B"</span>\n<span class="kw">ELSE IF</span> marks &gt;= 50 <span class="kw">THEN</span>\n    grade ← <span class="st">"C"</span>\n<span class="kw">ELSE</span>\n    grade ← <span class="st">"F"</span>\n<span class="kw">ENDIF</span>\n<span class="kw">OUTPUT</span> grade</pre>'},
   {k:'Code',t:'Implement the solution',d:'Only now do we write Python. Every line already has a reason.',
    body:'<div class="try"><label for="m">Try it. Marks (0 to 100):</label><input id="m" type="number" min="0" max="100" value="72" inputmode="numeric"><span class="out" id="mo" aria-live="polite"></span></div>',
    right:'<pre class="code"><span class="kw">def</span> <span class="fn">grade</span>(marks):\n    <span class="kw">if</span> marks &gt;= 80:\n        <span class="kw">return</span> <span class="st">"A"</span>\n    <span class="kw">elif</span> marks &gt;= 65:\n        <span class="kw">return</span> <span class="st">"B"</span>\n    <span class="kw">elif</span> marks &gt;= 50:\n        <span class="kw">return</span> <span class="st">"C"</span>\n    <span class="kw">else</span>:\n        <span class="kw">return</span> <span class="st">"F"</span>\n\nmarks = <span class="fn">int</span>(<span class="fn">input</span>(<span class="st">"Marks: "</span>))\n<span class="fn">print</span>(<span class="fn">grade</span>(marks))</pre>'}
  ];
  var tabs=document.getElementById('tabs'), panes=document.getElementById('panes'), cur=0;
  stages.forEach(function(s,i){
    var b=document.createElement('button'); b.type='button'; b.setAttribute('role','tab'); b.id='tab'+i; b.setAttribute('aria-controls','pane'+i);
    b.textContent=s.k; b.addEventListener('click',function(){go(i)}); tabs.appendChild(b);
    var p=document.createElement('div'); p.className='pane'; p.id='pane'+i; p.setAttribute('role','tabpanel'); p.setAttribute('aria-labelledby','tab'+i); p.hidden=true;
    p.innerHTML='<div><span class="step">Stage '+(i+1)+' of '+stages.length+'</span><h3>'+s.t+'</h3><p>'+s.d+'</p>'+s.body+'</div><div>'+s.right+'</div>';
    panes.appendChild(p);
  });
  function go(i){
    cur=i;
    stages.forEach(function(_,j){
      document.getElementById('tab'+j).setAttribute('aria-selected',j===i);
      document.getElementById('tab'+j).tabIndex=j===i?0:-1;
      document.getElementById('pane'+j).hidden=j!==i;
    });
    document.getElementById('prev').disabled=i===0; document.getElementById('next').disabled=i===stages.length-1;
  }
  document.getElementById('prev').addEventListener('click',function(){if(cur>0)go(cur-1)});
  document.getElementById('next').addEventListener('click',function(){if(cur<stages.length-1)go(cur+1)});
  go(0);
  var mi=document.getElementById('m'), mo=document.getElementById('mo');
  function run(){ var v=mi.value; if(v===''){mo.textContent='';return}
    var n=Number(v); if(!isFinite(n)||n<0||n>100){mo.textContent='Enter a number from 0 to 100';mo.style.color='var(--bad)';return}
    mo.style.color='var(--teal-text)'; mo.textContent='grade(' + n + ') → "' + grade(n) + '"'; }
  mi.addEventListener('input',run); run();

  /* Economic Simulation */
  var X0=48,X1=400,Y0=256,Y1=16,QMAX=240,PMAX=110;
  function sx(q){return X0+q/QMAX*(X1-X0)} function sy(p){return Y0-p/PMAX*(Y0-Y1)}
  var g=document.getElementById('grid'), gh='';
  [0,60,120,180,240].forEach(function(q){gh+='<line class="ax" x1="'+sx(q)+'" x2="'+sx(q)+'" y1="'+Y1+'" y2="'+Y0+'"/><text class="tx" x="'+sx(q)+'" y="270" text-anchor="middle">'+q+'</text>'});
  [0,25,50,75,100].forEach(function(p){gh+='<line class="ax" x1="'+X0+'" x2="'+X1+'" y1="'+sy(p)+'" y2="'+sy(p)+'"/><text class="tx" x="42" y="'+(sy(p)+3)+'" text-anchor="end">'+p+'</text>'});
  g.innerHTML=gh;
  var dem=document.getElementById('dem'), sup=document.getElementById('sup');
  var base={p:(160-20)/4,q:160-2*((160-20)/4)};
  function sim(){
    var a=+dem.value,c=+sup.value, p=(a-c)/4, q=a-2*p;
    var dl=document.getElementById('dl'), sl=document.getElementById('sl');
    dl.setAttribute('x1',sx(a));dl.setAttribute('y1',sy(0));dl.setAttribute('x2',sx(a-2*PMAX));dl.setAttribute('y2',sy(PMAX));
    sl.setAttribute('x1',sx(c));sl.setAttribute('y1',sy(0));sl.setAttribute('x2',sx(c+2*PMAX));sl.setAttribute('y2',sy(PMAX));
    var e=document.getElementById('eq'); e.setAttribute('cx',sx(q)); e.setAttribute('cy',sy(p));
    var gx=document.getElementById('gx'); gx.setAttribute('x1',sx(q));gx.setAttribute('x2',sx(q));gx.setAttribute('y1',sy(p));gx.setAttribute('y2',sy(0));
    var gy=document.getElementById('gy'); gy.setAttribute('x1',sx(0));gy.setAttribute('x2',sx(q));gy.setAttribute('y1',sy(p));gy.setAttribute('y2',sy(p));
    var dt=document.getElementById('dtxt'); dt.setAttribute('x',sx(a-2*14)+8); dt.setAttribute('y',sy(14)-4);
    var st=document.getElementById('stxt'); st.setAttribute('x',sx(c+2*70)-6); st.setAttribute('y',sy(70)-8);
    document.getElementById('rp').textContent='Rs '+Math.round(p*10)/10;
    document.getElementById('rq').textContent=Math.round(q*10)/10;
    document.getElementById('demv').textContent=(a>160?'higher':a<160?'lower':'starting level');
    document.getElementById('supv').textContent=(c>20?'higher':c<20?'lower':'starting level');
    var dp=Math.round((p-base.p)*10)/10, dq=Math.round((q-base.q)*10)/10, msg;
    if(dp===0&&dq===0) msg='This is the starting market. Move a slider to shift demand or supply.';
    else msg='Compared with the start, price is '+(dp>0?'up Rs '+dp:dp<0?'down Rs '+Math.abs(dp):'unchanged')+' and quantity is '+(dq>0?'up '+dq:dq<0?'down '+Math.abs(dq):'unchanged')+' notebooks.';
    document.getElementById('say').textContent=msg;
  }
  dem.addEventListener('input',sim); sup.addEventListener('input',sim); sim();

  /* Debugging Challenge */
  var code=[
   ['def grade(marks):',0],
   ['    if marks >= 50:',1],
   ['        return "C"',0],
   ['    elif marks >= 65:',0],
   ['        return "B"',0],
   ['    elif marks >= 80:',0],
   ['        return "A"',0],
   ['    return "F"',0]];
  var fixed=['def grade(marks):','    if marks >= 80:','        return "A"','    elif marks >= 65:','        return "B"','    elif marks >= 50:','        return "C"','    return "F"'];
  var L=document.getElementById('lines'), msg=document.getElementById('dmsg'), steps=document.querySelectorAll('#dsteps li'), state=0;
  function setStep(i){steps.forEach(function(s,k){s.classList.toggle('on',k===i)})}
  function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
  function draw(){
    L.innerHTML='';
    (state>=2?fixed:code.map(function(c){return c[0]})).forEach(function(t,i){
      var b=document.createElement('button'); b.type='button'; b.className='ln'; b.dataset.i=i;
      if(state===1&&i===1) b.classList.add('bad'); if(state>=2&&(i===1||i===2||i===5||i===6)) b.classList.add('fixed');
      b.innerHTML='<em>'+(i+1)+'</em><span>'+esc(t)+'</span>';
      L.appendChild(b);
    });
  }
  L.addEventListener('click',function(e){
    var b=e.target.closest('.ln'); if(!b||state>=1) return; var i=+b.dataset.i;
    if(i===1||i===3||i===5){
      state=1;setStep(1);draw();msg.innerHTML='<b class="yes2">Found it.</b> The check <span class="mono">marks &gt;= 50</span> comes first. Fix it by testing the highest boundary first.<br><button class="tbtn" id="fix" type="button">Correct the code</button>';
      document.getElementById('fix').addEventListener('click',function(){state=2;setStep(2);draw();
        msg.innerHTML='<b class="yes2">Corrected.</b> The checks now run from 80 down to 50.<br><button class="tbtn" id="tst" type="button">Test with sample marks</button>';
        document.getElementById('tst').addEventListener('click',test)});
    } else {
      b.classList.remove('miss'); void b.offsetWidth; b.classList.add('miss');
      msg.innerHTML='<b class="no">Not this line.</b> Trace the mark 91 through the function and see where it exits.';
    }
  });
  function bug(m){ if(m>=50) return 'C'; return 'F' }
  function test(){
    setStep(3); var ms=[35,52,70,91];
    var rows='<tr><th>marks</th>'+ms.map(function(m){return '<th>'+m+'</th>'}).join('')+'</tr>'+
      '<tr><th>before</th>'+ms.map(function(m){var ok=bug(m)===grade(m);return '<td class="'+(ok?'yes2':'no')+'">'+bug(m)+'</td>'}).join('')+'</tr>'+
      '<tr><th>after</th>'+ms.map(function(m){return '<td class="yes2">'+grade(m)+'</td>'}).join('')+'</tr>';
    msg.innerHTML='<b class="yes2">Tested.</b> Every sample mark now gets the right grade.<table>'+rows+'</table>';
  }
  draw(); msg.innerHTML='Click a line to start.';

  /* Application Form with Word Limiters */
  function bindWordLimit(textareaId, counterId){
    var ta = document.getElementById(textareaId);
    var wc = document.getElementById(counterId);
    var notice = wc.querySelector('.word-limit-notice');
    function updateCounter(){
      var words = countWords(ta.value);
      wc.lastElementChild.textContent = words + ' / 300 words';
      wc.classList.toggle('warning', words >= 270 && words < 300);
      wc.classList.toggle('over', words >= 300);
      notice.textContent = words >= 300 ? 'Word limit reached. Edit existing text to add more.' : words >= 270 ? 'Almost at the 300-word limit.' : 'Maximum 300 words';
    }
    ta.addEventListener('input', function(){
      var original = ta.value;
      var limited = limitWords(original, 300);
      if (limited !== original) {
        var caret = Math.min(ta.selectionStart || limited.length, limited.length);
        ta.value = limited;
        ta.setSelectionRange(caret, caret);
      }
      updateCounter();
    });
    updateCounter();
  }
  bindWordLimit('q5', 'wc5');
  bindWordLimit('q6', 'wc6');

  document.getElementById('appForm').addEventListener('submit', async function(e){
    e.preventDefault();
    if (!this.reportValidity()) return;
    var form=this, button=document.getElementById('submitApplication'), st=document.getElementById('appStatus');
    button.disabled=true; button.textContent='Submitting...'; st.className='app-status show pending'; st.textContent='Submitting your application securely...';
    try {
      var response=await fetch('/api/applications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(form)))});
      var result=await response.json();
      if(!response.ok) throw new Error(result.message||'We could not submit your application. Please try again.');
      st.className='app-status show'; st.textContent='Thank you, '+String(result.name||'applicant')+'! Your application has been submitted and is available to CodeBridge administrators.';
      form.reset(); document.getElementById('wc5').lastElementChild.textContent='0 / 300 words'; document.getElementById('wc6').lastElementChild.textContent='0 / 300 words';
    } catch(error) { st.className='app-status show error'; st.textContent=error.message||'Submission failed. Please try again later.'; }
    finally { button.disabled=false; button.textContent='Submit Application'; }
  });
})();
