// The illustrative budgets live only in the browser. Film links always use recorded timestamps.
const Control = (() => {
  const root = document.getElementById('control');
  const find = selector => root.querySelector(selector);
  const tabs = {plan:'全片分场', drift:'超时调整', split:'分段生成', models:'模型与限制'};
  const bubu = Studio.filmByKey('c'), sand = Studio.filmByKey('b');
  const scenes = [
    ['修水壶', 35, 9, '先拍补补从身上取泥，再拍他堵住壶底的洞。'],
    ['换车轮', 45, 31, '方轮滚不动。让观众跟着补补看苹果滚过，明白他怎么想到了办法。'],
    ['补雨伞', 50, 49, '邻居准备离开，补补拉住伞尖。停一下，再让他举起刚从身上扯下的泥。'],
    ['够门把', 30, 64, '先看清门把和补补的距离，再看他跳起来、贴在门上，还是差一点。'],
    ['邻居回报', 35, 80, '保留邻居们伸手的反应，再让补补用新手臂开门，回应开场的动作。']
  ].map(([name,weight,num,note]) => ({name,weight,num,note,shot:bubu.all.find(s=>s.num===num)}));
  const modeNames = ['以内','约','至少'];
  const state = {step:'plan', seconds:195, mode:'以内', index:0, deltas:[7,0,0,0,0], extra:false, extend:false, audio:false};
  const wordTime = s => s>=60 ? Math.floor(s/60)+' 分'+(s%60?' '+(s%60)+' 秒':'钟') : s+' 秒';
  const sign = n => (n>0?'+':'')+n;
  const round = n => Math.round(n*10)/10;
  const link = (label,film,at,pane='shot') => `<button class="go" data-from="control" data-open="watch" data-film="${film}" data-at="${at}" data-pane="${pane}">${label} ↗</button>`;
  const swap = (label,film='n') => `<button class="go" data-open="swap" data-from="control" data-film="${film}">${label} ↗</button>`;
  const next = (step,label) => `<button class="go" data-step="${step}">${label} →</button>`;
  const rows = items => `<dl class="tc-roles">${items.map(([role,note])=>`<div><dt>${role}</dt><dd>${note}</dd></div>`).join('')}</dl>`;
  const budget = () => {
    if(state.seconds<=60) return [state.seconds];
    let weight=0, previous=0;
    return scenes.map(s=>{
      weight+=s.weight;
      const end=Math.round(state.seconds * weight/195), span=end-previous;
      previous=end;
      return span;
    });
  };
  const goal = () => state.mode==='以内' ? state.seconds+' 秒以内' : state.mode+' '+state.seconds+' 秒';
  const reference = () => state.mode==='约'
    ? `参考范围 ${round(state.seconds*.9)}–${round(state.seconds*1.1)} 秒。偏离时说明原因。`
    : state.mode==='以内' ? '超出上限就要调整。' : '低于下限就要调整。';
  const modes = () => `<div class="tc-modes" role="group" aria-label="片长要求">${modeNames.map(m=>`<button data-mode="${m}" aria-pressed="${m===state.mode}">${m}</button>`).join('')}</div>`;
  function init(){
    root.innerHTML=`<div class="wrap tc-wrap">
      <header class="tc-head">
        <h1>一次最多 30 秒，怎么拍一部短剧？</h1>
        <p>GLM-5.3 按剧情分场，程序按模型容量分段，Seedance 2.5 Flash 逐段生成。</p>
      </header>
      <nav class="tc-nav" aria-label="可控生成环节">${Object.entries(tabs).map(([key,name])=>`<button data-step="${key}">${name}</button>`).join('')}</nav>
      <div id="tc-body"></div>
      <footer class="bottom"><button class="go" data-open="arch" data-section="process">← 自主创作</button>
        ${swap('看八部短片的修改对照')}</footer>
    </div>`;
  }

  function timingFrame(){
    const drift=state.step==='drift';
    find('#tc-body').innerHTML=`<div class="tc-body">
      <section class="tc-main">
        <div class="tc-title"><h2>${drift?'一场戏超时了，谁来调整？':'先给每场戏分配时间'}</h2>
          <button class="go" data-reset-time>重置示例</button></div>
        <div class="tc-controls">
          <label class="tc-read" for="tc-range" id="tc-range-label"></label>
          <input type="range" id="tc-range" min="${drift?-10:30}" max="${drift?30:300}" step="1" value="${drift?state.deltas[state.index]:state.seconds}">
          ${modes()}
        </div>
        <div class="tc-line"><span id="tc-equation"></span><strong id="tc-tally" role="status"></strong></div>
        <div class="tc-strip" role="group" aria-label="选择一场查看分配和剧情"></div>
        <div class="tc-line tc-caption"><span id="tc-legend"></span>
          ${drift?'<button class="go" data-step="plan">修改全片目标 ↗</button>':'<div class="tc-quick"><button data-sec="30">30 秒</button><button data-sec="195">195 秒</button><button data-sec="240">240 秒</button></div>'}
        </div>
        <div id="tc-result"></div>
      </section>
      <aside class="tc-side" aria-label="时长决策"><div id="tc-side-copy"></div>
        <div id="tc-proof"></div></aside>
    </div>`;
    paintTime();
  }

  function paintTime(){
    const drift=state.step==='drift', plan=budget(), multi=plan.length>1;
    if(!multi)state.index=0;
    const k=state.index, active=scenes[k], delta=state.deltas[k], range=find('#tc-range');
    const times=plan.map((n,i)=>n+(drift?state.deltas[i]:0));
    const sum=nums=>nums.reduce((a,b)=>a+b,0);
    const total=sum(times), diff=total-state.seconds;
    const gap=state.mode==='以内'? Math.max(0,diff) : state.mode==='至少'? Math.min(0,diff) : 0;
    const soft=state.mode==='约' && Math.abs(diff)>state.seconds*.1;
    range.value=drift?delta:state.seconds;
    const read=drift?active.name:'目标时长';
    find('#tc-range-label').innerHTML=`${read} <b>${drift?sign(delta):state.seconds}</b> 秒`;
    range.setAttribute('aria-valuetext',read+' '+(drift?sign(delta):state.seconds)+' 秒');
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===state.mode));
    root.querySelectorAll('[data-sec]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.sec===state.seconds));
    find('#tc-equation').textContent=drift?`要求 ${goal()}　·　试排 ${total} 秒`:`用户要求 ${goal()}　·　${multi?'总导演分场':'短片导演通读全片'}`;
    const result=gap>0?`超出 ${gap} 秒`:gap<0?`还差 ${-gap} 秒`:soft?'偏离参考范围':state.mode==='约'?'在参考范围内':'满足片长要求';
    find('#tc-tally').textContent=drift?result:wordTime(total);
    const strip=find('.tc-strip');
    strip.classList.toggle('tc-short',!multi);
    if(strip.children.length!==plan.length){
      strip.innerHTML=plan.map((_,i)=>`<button data-scene="${i}">
        <img src="./film/${scenes[i].shot.thumb}" alt="">
        <span>${scenes[i].name} <b></b></span><small></small></button>`).join('');
    }
    for(let i=0;i<plan.length;i++){
      const button=strip.children[i], start=sum(times.slice(0,i));
      button.setAttribute('aria-pressed',i===k);
      button.querySelector('b').textContent=times[i]+' 秒';
      button.querySelector('small').textContent=drift?'原定 '+plan[i]+' 秒':start+'–'+(start+times[i])+' 秒';
    }
    find('#tc-legend').textContent=drift?'时长推演 · 选场次，拖动滑杆试排':'《补补》片段 · '+(multi?'五场时长推演':'单场时长推演');
    const before=sum(times.slice(0,k)), after=sum(times.slice(k+1));
    const balance=state.seconds-before-after;
    const explain=multi?'示例按比例分配。实际按剧情分场，每场建议 30–60 秒。':'规划时长不超过 60 秒，由短片导演通读全片。';
    let decision;
    if(!gap) decision=state.mode==='约' ? (soft?'导演可说明原因，保留当前拍法。':'可保留当前节奏。'):'可保留当前排法，配音和合成后再核对。';
    else{
      let owners=scenes.slice(0,plan.length).filter((s,i)=>state.deltas[i]*gap>0).map(s=>s.name);
      decision=(multi?'「'+owners.join('」「')+'」的场导演':'短片导演')+
        (gap>0?'可收短停顿，或让动作与对白同时发生。':'先检查是否漏了必要的交代或反应。');
    }
    const rem=state.seconds-times[0]-sum(times.slice(2));
    const forward=!multi?'':(k===0?rem:balance)<=0?'<p>其他场次已占满全片，需要重新分配时间。</p>':k===0?`<p>后面三场预留 ${sum(times.slice(2))} 秒，第二场可用 <strong>${state.seconds} − ${times[0]} − ${sum(times.slice(2))} = ${rem} 秒</strong>。</p>`:
      `<p>前场已用 ${before} 秒，后场预留 ${after} 秒，本场可用 <strong>${balance} 秒</strong>。</p>`;
    // Give the original scene one illustrative edit, then let the visitor compare the new sum.
    const step=Math.sign(gap)*Math.min(3,Math.abs(gap),Math.abs(delta));
    const tryEdit=gap*delta>0 ? `<button class="go tc-adjust" data-adjust="${step}">试把「${active.name}」${step>0?'收短':'延长'} ${Math.abs(step)} 秒</button>`:'';
    find('#tc-result').innerHTML=drift?
      `<p>${decision}</p>${forward}${state.mode==='约'?`<p class="tc-muted">${reference()}</p>`:''}${tryEdit}${next('split','看如何分段生成')}`:
      `<p><strong>${active.name}</strong>　${active.note}</p><p class="tc-muted">${explain}</p>${next('drift','试给「'+active.name+'」多留 7 秒')}`;
    find('#tc-side-copy').innerHTML=drift?
      `<h3>什么时候需要用户确认？</h3>${rows([
        ['原导演','先改拍法，程序重算全片用时。'],
        ...(multi?[['总导演','仍有偏差且无其他限制时，可跨场调剂一次。']]:[]),
        ['编剧','只改授权范围内的原创内容。'],
        ['用户','涉及定稿，由用户决定是否改剧情或片长。']
      ])}${multi?'<p class="tc-muted">新版跨场调剂仍待完整制片验证。</p>':''}`:
      `<h3>片长怎样传到每一镜？</h3>${rows([
        ['编剧','按目标时长写剧本，对白按每秒约 3.3 字估时。'],
        ...(multi?[['总导演','按剧情转折分场，给出各场建议时长。']]:[]),
        [multi?'场导演':'短片导演',multi?'扣除前场用时和后场预留，再排表演和切点。':'把动作和对白排在同一条时间线上。'],
        ['程序','合计镜头时长。'+reference()]
      ])}`;
    find('#tc-proof').innerHTML=`<h3>回看《补补》原片</h3>
      <p>成片 3 分 22 秒 · 10 个视频段</p>
      <div class="tc-links">${link('第 '+active.num+' 镜','c',active.shot.t)}${link('对应剧本','c',active.shot.t,'script')}${link('实发提示词','c',active.shot.t,'prompt')}</div>`;
  }


  function split(){
    const first=sand.parts[0], bracelet=sand.parts[2].refs.find(r=>r[0]==='银镯子');
    const refs=[...first.refs,bracelet];
    find('#tc-body').innerHTML=`<div class="tc-body">
      <section class="tc-main">
        <div class="tc-title"><h2>25 秒的戏，一次能拍完吗？</h2><button class="go" data-reset-split>重置示例</button></div>
        <p>6 张人物图、3 张道具图、1 张场景图。试着再加一只银镯子。</p>
        <div class="tc-refs">${refs.map(([name,file],i)=>i===10?
          `<button aria-pressed="false" data-try="extra"><img src="./film/${file}" alt=""><span>＋ 银镯子</span></button>`:
          `<figure><img loading="lazy" src="./film/${file}" alt=""><figcaption>${name}</figcaption></figure>`).join('')}</div>
        <div class="tc-options" role="group" aria-label="更改分段条件">
          <label><input type="checkbox" data-option="extra">增加银镯子</label>
          <label><input type="checkbox" data-option="extend">末镜延长 10 秒</label>
          <label><input type="checkbox" data-option="audio">音色样本增至 16 秒</label>
        </div>
        <div class="tc-line"><span id="tc-cap"></span><strong id="tc-count" role="status"></strong></div>
        <div class="tc-cut" aria-label="三个镜头的试排时间轴"></div>
        <div id="tc-batches"></div>
        <div id="tc-split-note"></div>
      </section>
      <aside class="tc-side">
        <h3>怎么选切点？</h3>
        ${rows([
          ['容量','每次最多 30 秒、10 张图。Promo 限制音色样本合计 15 秒。'],
          ['切点','沿已有切点分段，避开没说完的对白。'],
          ['导演','单镜超限就调整取景或切点，保留必要参照。']
        ])}
        <div id="tc-proof"><h3>《沙地有墒》制作记录</h3>
          <p>第一段约 26.3 秒，共 7 镜。银镯子来自第三段。</p>
          <div class="tc-links">${link('原始 10 张图','b',0,'refs')}${link('实发提示词','b',0,'prompt')}${link('银镯子来源','b',sand.parts[2].start+.05,'refs')}</div></div>
      </aside></div>`;
    paintSplit();
  }

  function paintSplit(){
    const {extra,extend,audio}=state, end=extend?35:25, images=extra?11:10;
    const causes=[extend?'总时长超出 5 秒':'',extra?'多出 1 张图':'',audio?'音色样本超出项目上限 1 秒':''].filter(Boolean);
    const two=causes.length>0;
    root.querySelectorAll('[data-option]').forEach(b=>b.checked=state[b.dataset.option]);
    const last=find('[data-try]');
    last.setAttribute('aria-pressed',String(extra));
    last.querySelector('span').textContent=(extra?'−':'＋')+' 银镯子';
    find('#tc-cap').textContent=`三镜推演　·　${end} 秒　/　${images} 张图　/　${audio?16:8} 秒音色`;
    find('#tc-count').textContent=two?'拆成 2 次生成':'可一次生成';
    const cut=find('.tc-cut');
    cut.classList.toggle('tc-divided',two);
    cut.style.gridTemplateColumns=`12fr 5fr ${end-17}fr`;
    cut.innerHTML=`<div>镜一 <b>12 秒</b></div><div>镜二 <b>5 秒</b></div><div>镜三 <b>${end-17} 秒</b></div>
      <span style="left:${10/end*100}%;width:${5/end*100}%">对白</span>`;
    const batches=find('#tc-batches');
    batches.style.gridTemplateColumns=two?`17fr ${end-17}fr`:'1fr';
    batches.innerHTML=two?
      `<div>第一段 · 17 秒<small>10 张图 · ${audio?8:4} 秒音色</small></div><div>第二段 · ${end-17} 秒<small>${extra?10:9} 张图 · ${audio?8:4} 秒音色</small></div>`:
      '<div>同一段 · 25 秒<small>10 张图 · 8 秒音色</small></div>';
    find('#tc-split-note').innerHTML=`<h3>${two?causes.join('，'):'对白可以跨镜'}</h3>
      <p>${two?'第 12 秒还在说话，选第 17 秒切开，保留整句对白。':'第 10–15 秒的对白可以跨过第 12 秒的切镜。'}</p>
      ${two?'<p class="tc-muted">前两镜用煤油灯，第三镜可加银镯子。两组共用 9 张图，各用一份音色。</p>':''}
      ${next('models','查看模型分工与上限')}`;
  }

  function models(){
    const person=sand.parts[0].refs[0], place=sand.parts[0].refs.at(-1);
    find('#tc-body').innerHTML=`<div class="tc-body tc-models">
      <section class="tc-main">
        <h2>模型分工与生成上限</h2>
        <div class="tc-model"><h3>GLM-5.3 Highspeed</h3><div><strong>创作、审核与返修</strong>
          <p>同一模型分角色写剧本、分场、设计镜头。程序核对时长、引用和容量。</p></div></div>
        <div class="tc-model"><h3>Seedance 2.5 Flash</h3><div><strong>生成画面、角色对白和环境音</strong>
          <p>单次 4–30 秒，480p 或 720p。最多 10 张图、5 段音频、5 个视频。音频合计不超过 30 秒。</p>
          <p>Promo 每段另限 10 个事件、3 个地点、15 秒音色样本。</p>
          ${next('split','试加第 11 张参照图')}</div></div>
        <div class="tc-model"><h3>Seedream 5.0 Flash</h3><div><strong>生成人物、场景和道具参照图</strong>
          <p>人物四视图只占一个图片名额。场景和道具各自出图。生图时最多输入 10 张参考图。</p>
          <div class="tc-pics"><figure><img src="./film/${person[1]}" alt="周满仓的人物四视图"><figcaption>周满仓 · 一张人物设定图</figcaption></figure>
          <figure><img src="./film/${place[1]}" alt="周家老屋堂屋的参照图"><figcaption>周家老屋 · 独立场景图</figcaption></figure></div>
          ${link('查看完整参照图','b',0,'refs')}</div></div>
        <div class="tc-model"><h3>Qwen3-TTS</h3><div><strong>内网部署 · 12Hz 1.7B</strong>
          <p>VoiceDesign 设计音色，Base 克隆与合成。Seedance 参考音色说对白，旁白和心声后期混入。</p></div></div>
        <div class="tc-model"><h3>Whisper Small</h3><div><strong>本地识别对白，对齐字幕</strong>
          <p>按成片实际开口时间放置字幕。</p></div></div>
        <div class="tc-model"><h3>GLM-4.6V / GLM-5V-Turbo</h3><div><strong>理解图片与视觉复核</strong>
          <p>识别用户素材，核对多张画面的细节。</p></div></div>
      </section>
      <aside class="tc-side">
        <h3>为什么还要测成片？</h3>
        <p>试排 12.3 秒，按整秒申请 13 秒。为保留完整对白，成片可能更长。</p>
        <p>未满足时长上下限，暂停交付。</p>
        <h3>重拍能带几张图？</h3>
        <p>用原片画面接戏要占 1 张图，还能带 9 张参照图。</p>
        ${swap('看第 18 镜的修改对照')}
        <h3>模型接口说明</h3>
        <div class="tc-links"><a target="_blank" rel="noopener noreferrer" href="https://docs.volcengine.com/docs/ark/create-video-generation-task-api?lang=zh">Seedance 视频生成 ↗</a>
        <a target="_blank" rel="noopener noreferrer" href="https://docs.volcengine.com/docs/ark/image-generation-api?lang=zh">Seedream 图片生成 ↗</a></div>
      </aside>
    </div>`;
  }

  function open(key){
    if(!find('#tc-body'))init();
    if(Object.hasOwn(tabs,key))state.step=key;
    root.querySelectorAll('.tc-nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.step===state.step)));
    if(state.step==='models')models();
    else if(state.step==='split')split();
    else timingFrame();
    root.scrollTo({top:0,behavior:'instant'});
  }
  function setSeconds(value){
    state.seconds=Number(value);
    if(state.seconds<=60) state.index=0;
    paintTime();
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b || b.dataset.open)return;
    const d=b.dataset;
    if('step' in d){
      if(d.step==='drift'&&state.step==='plan'&&!b.closest('.tc-nav')){
        state.deltas=scenes.map((_,i)=>i===state.index?7:0);
      }
      open(d.step);
      if(!b.isConnected)find('.tc-nav [aria-pressed=true]').focus({preventScroll:true});
    }
    if('adjust' in d){
      state.deltas[state.index]-=Number(d.adjust);
      paintTime();
      (find('[data-adjust]')||find('#tc-range')).focus({preventScroll:true});
    }
    if('sec' in d)setSeconds(d.sec);
    if('mode' in d){state.mode=d.mode;paintTime()}
    if('scene' in d){state.index=Number(d.scene);paintTime()}
    if('resetTime' in d){
      Object.assign(state,{seconds:195,mode:'以内',index:0,deltas:[7,0,0,0,0]});paintTime();
    }
    if('try' in d){state.extra=!state.extra;paintSplit()}
    if('resetSplit' in d){state.extra=state.extend=state.audio=false;paintSplit()}
  });
  root.addEventListener('input',({target})=>{
    if(target.id==='tc-range'){
      if(state.step==='plan')setSeconds(target.value);
      else{state.deltas[state.index]=Number(target.value);paintTime()}
    }
    if(target.dataset.option){state[target.dataset.option]=target.checked;paintSplit()}
  });
  return {open};
})();
