// The illustrative budgets live only in the browser. Film links always use recorded timestamps.
const Control = (() => {
  const root = document.getElementById('control');
  const find = selector => root.querySelector(selector);
  const tabs = {plan:'全片分场', drift:'超时调整', split:'分段生成', models:'模型与限制'};
  const bubu = Studio.filmByKey('c'), sand = Studio.filmByKey('b');
  const scenes = [
    ['修水壶', 35, 9, '先让观众看清，补壶的泥是从补补自己身上取下来的。'],
    ['换车轮', 45, 31, '方轮滚不动。给苹果滚动和补补观察的反应留出时间，观众才能跟上他的办法。'],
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
    ? `全片复核参考为 ${round(state.seconds*.9)}–${round(state.seconds*1.1)} 秒。偏离时需说明取舍。`
    : state.mode==='以内' ? '全片不能超过上限，即使只多 1 秒也要处理。' : '全片不能短于下限。先检查有无遗漏，再决定哪里需要多留时间。';
  const modes = () => `<div class="tc-modes" role="group" aria-label="片长要求">${modeNames.map(m=>`<button data-mode="${m}" aria-pressed="${m===state.mode}">${m}</button>`).join('')}</div>`;
  function init(){
    root.innerHTML=`<div class="wrap tc-wrap">
      <header class="tc-head">
        <h1>一次最多 30 秒，怎么拍一部短剧？</h1>
        <p>GLM-5.3 负责写剧本、分场和设计镜头。程序核对总时长，再把镜头分批交给 Seedance 2.5 Flash。</p>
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
    const explain=multi?'用五场固定比例演示。实际由总导演按情节分配，建议每场 30–60 秒。分场后，程序再按模型容量分段。':'只取修壶这一场演示。规划时长不超过 60 秒时，一位短片导演负责全片。';
    let decision;
    if(!gap) decision=state.mode==='约' ? (soft?'导演说明偏离原因后，可以保留有必要的拍法。':'导演可以保留当前节奏，无需逐场凑秒。'):'满足全片约束，可以保留当前排法。后续还要核对配音编排和成片实测时长。';
    else{
      let owners=scenes.slice(0,plan.length).filter((s,i)=>state.deltas[i]*gap>0).map(s=>s.name);
      decision=(multi?'先请「'+owners.join('」「')+'」的原场导演':'请短片导演')+
        (gap>0?'检查能否收短已看懂的停留、让动作与对白并行。':'检查必要的交代、辨认和反应是否留足时间。')+'程序按改后的镜头重新合计。';
    }
    const rem=state.seconds-times[0]-sum(times.slice(2));
    const forward=!multi?'<p>这次只拍一场，由短片导演通读全片，直接调整镜头。</p>':(k===0?rem:balance)<=0?'<p>其他场次已经占满目标时长。需要调剂各场用时，才能保留本场的必要动作。</p>':k===0?`<p>后面三场预留 ${sum(times.slice(2))} 秒。若先保留这三场，第二场可用 <strong>${state.seconds} − ${times[0]} − ${sum(times.slice(2))} = ${rem} 秒</strong>。这个数字供场导演试排，不会强制裁掉镜头。</p>`:
      `<p>前面已排 ${before} 秒，后面预留 ${after} 秒。按目标倒推，本场可用 <strong>${balance} 秒</strong>。</p>`;
    // Give the original scene one illustrative edit, then let the visitor compare the new sum.
    const step=Math.sign(gap)*Math.min(3,Math.abs(gap),Math.abs(delta));
    const tryEdit=gap*delta>0 ? `<button class="go tc-adjust" data-adjust="${step}">试把「${active.name}」${step>0?'收短':'延长'} ${Math.abs(step)} 秒</button>`:'';
    find('#tc-result').innerHTML=drift?
      `<h3>${gap>0?'需要收回 '+gap+' 秒':gap<0?'需要补足 '+(-gap)+' 秒':result}</h3><p>${decision}</p>${forward}<p class="tc-muted">${reference()}</p>${tryEdit}${next('split','看一场戏怎么拆成几次生成')}`:
      `<h3>${active.name} · ${times[k]} 秒</h3><p>${active.note}</p><p class="tc-muted">${explain}</p>${next('drift','试给「'+active.name+'」多留 7 秒')}`;
    find('#tc-side-copy').innerHTML=drift?
      `<h3>调整到哪一步要问用户？</h3>${rows([
        ['原导演','先调整拍法。程序每次合并全片，检查偏差有没有缩小。'],
        ...(multi?[['总导演','原场调不回来，且没有锁定或其他未解冲突时，可跨场调剂一次。仍由原场导演改镜头。']]:[]),
        ['编剧','只有可自主改写的原创内容，才可退回编剧调整。'],
        ['用户','涉及定稿或指定情节，由用户决定是否改稿或调整片长。两者都保留时暂停。']
      ])}<p class="tc-muted">展示本地新版的处理规则。跨场调剂仍待完整制片验证。</p>`:
      `<h3>谁来决定每一秒？</h3>${rows([
        ['编剧','根据用户填写或口述的片长控制故事规模。对白按每秒约 3.3 字估时，旁白、心声和字幕另算。'],
        ...(multi?[['总导演','按情节分场，给出建议秒数。初次分配允许有偏差，等各场试排后合计。']]:[]),
        [multi?'场导演':'短片导演',multi?'带着全片目标、前场已用时间和后场预留时间，安排表演、机位和切点。':'通读全片，把表演、对白和摄影机放到同一条时间线上。'],
        ['程序','合计镜头时长，核对用户要求。'+reference()]
      ])}`;
    find('#tc-proof').innerHTML=`<h3>回看《补补》原片</h3>
      <p>以上秒数为推演。原片共 3 分 22 秒，含 10 个视频段。</p>
      <div class="tc-links">${link('第 '+active.num+' 镜','c',active.shot.t)}${link('对应剧本','c',active.shot.t,'script')}${link('实发提示词','c',active.shot.t,'prompt')}</div>`;
  }


  function split(){
    const first=sand.parts[0], bracelet=sand.parts[2].refs.find(r=>r[0]==='银镯子');
    const refs=[...first.refs,bracelet];
    find('#tc-body').innerHTML=`<div class="tc-body">
      <section class="tc-main">
        <div class="tc-title"><h2>只有 25 秒，为什么还要分两段？</h2><button class="go" data-reset-split>重置示例</button></div>
        <p>《沙地有墒》第一段实发 6 张人物图、3 张道具图和 1 张场景图。试着让后文的银镯子提前入画。</p>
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
        <h3>切在哪儿，才能把戏接上？</h3>
        ${rows([
          ['容量','同段用到的图去重计数。每次最多 30 秒、10 张图，Promo 还把音色样本总长限制在 15 秒。'],
          ['切点','同段切镜可以接着说话。拆成两次生成后，下段可能接不上半句话。优先沿已有切点分批。'],
          ['导演','单镜本身超限，需重选取景、开口时机或切点。必要参照不能删，台词不能截断。']
        ])}
        <div id="tc-proof"><h3>第一段的制作记录</h3>
          <p>原片这一段约 26.3 秒，共 7 镜。本页以三镜推演分段，银镯子取自第三段。</p>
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
    find('#tc-split-note').innerHTML=`<h3>${two?causes.join('，'):'三个镜头可以一起拍'}</h3>
      <p>${two?'对白从第 10 秒说到第 15 秒。若在第 12 秒拆段，会切断这句话。选第 17 秒，等说完再切。':'片长、去重后的图片和音色样本都放得下。对白从第 10 秒持续到第 15 秒，可以跨过第 12 秒的切镜。'}</p>
      <p class="tc-muted">推演假设煤油灯只在前两镜入画，若加银镯子则只在第三镜入画。两组各用一份独立音色，共用其余 9 张图。</p>
      ${next('models','查看模型分工与上限')}`;
  }

  function models(){
    const person=sand.parts[0].refs[0], place=sand.parts[0].refs.at(-1);
    find('#tc-body').innerHTML=`<div class="tc-body tc-models">
      <section class="tc-main">
        <h2>哪些交给模型，哪些由程序核对？</h2>
        <div class="tc-model"><h3>GLM-5.3 Highspeed</h3><div><strong>创作、审核与返修</strong>
          <p>同一个文本模型分角色工作。编剧决定故事怎么写，总导演分场，场导演逐镜安排表演和切点。程序负责算秒、核对引用和检查容量。</p></div></div>
        <div class="tc-model"><h3>Seedance 2.5 Flash</h3><div><strong>生成画面、角色对白和环境音</strong>
          <p>每次请求 4–30 秒，按整数秒提交，可选 480p 或 720p。最多参考 10 张图、5 段音频、5 个视频。参考音频合计最多 30 秒。</p>
          <p>Promo 主要传图片和音色样本。同一段最多安排 10 个事件、3 个地点，音色样本合计不超过 15 秒。</p>
          ${next('split','试加第 11 张参照图')}</div></div>
        <div class="tc-model"><h3>Seedream 5.0 Flash</h3><div><strong>生成人物、场景和道具参照图</strong>
          <p>同一个人的脸部特写和正、侧、背面全身像放在一张图里，传给视频模型只占一个图片名额。地点和可移动道具分别出图。Seedream 5.0 Flash 生图时，官方接口最多接收 10 张参考图。</p>
          <div class="tc-pics"><figure><img src="./film/${person[1]}" alt="周满仓的人物四视图"><figcaption>周满仓 · 一张人物设定图</figcaption></figure>
          <figure><img src="./film/${place[1]}" alt="周家老屋堂屋的参照图"><figcaption>周家老屋 · 独立场景图</figcaption></figure></div>
          ${link('查看完整参照图','b',0,'refs')}</div></div>
        <div class="tc-model"><h3>Qwen3-TTS</h3><div><strong>内网部署 · 12Hz 1.7B</strong>
          <p>VoiceDesign 根据描述设计声音，Base 用于克隆与合成。将角色音色样本和对白脚本交给 Seedance，让角色开口说话。旁白和心声可以单独录制，后期混入。</p></div></div>
        <div class="tc-model"><h3>Whisper Small</h3><div><strong>本地识别对白，对齐字幕</strong>
          <p>从生成的视频中识别开口时间，将字幕对准实际发声。用户上传音频的转写另走文件识别服务。</p></div></div>
        <div class="tc-model"><h3>GLM-4.6V / GLM-5V-Turbo</h3><div><strong>理解图片与视觉复核</strong>
          <p>读取用户提交的图片，识别素材内容。多图审核时核对画面中的具体信息。</p></div></div>
      </section>
      <aside class="tc-side">
        <h3>为什么合成后还要量一次？</h3>
        <p>导演排了 12.3 秒，程序需要申请 13 秒。视频里的角色可能开口更晚，按计划剪掉尾部可能吃掉最后几个字。</p>
        <p>合成时保留有对白片段的完整声音，再量成片时长。越过明确上限或下限就暂停交付，等待调整。</p>
        <h3>修改也要留出容量</h3>
        <p>局部重拍若要从原画面接起，这一帧也占一个图片名额。已有 10 张必要参照时，需要重新考虑重拍范围。</p>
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
