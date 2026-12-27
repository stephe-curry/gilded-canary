'use strict'
const $=selector=>document.querySelector(selector)
const game=$('#game'), music=$('#music')
const prefix='gilded.canary.v1.'
function read(key,fallback=null){
  try {return JSON.parse(localStorage.getItem(prefix+key))??fallback} catch{return fallback}
}
function write(key,value){
  try {localStorage.setItem(prefix+key,JSON.stringify(value));return true}
  catch {toast('无法保存，请检查浏览器存储空间');return false}
}
let s=read('auto'), people=read('profiles',defaults)
let settings=read('settings',{sound:false,large:false,reduce:false})
let gallery=read('gallery',{events:[],ends:[]})
let page='title', stack=[], replay=null, ui=[], clockTimer, toastTimer, started=0
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const cast=()=>page==='title'?people:s.people
const say=text=>esc(text.replace(/\{(他|我)\}/g,(_,k)=>cast()[+(k==='他')].name))
const img=name=>window.canaryAssets?.[name]??'assets/'+name+'.webp'
const looks=['素颜','杏桃微醺','冷月烟熏','复古红唇']
function face(i){
  const makeup=i===0&&page!=='title'?looks.indexOf(s.look):0
  return `<img class="face" alt="" src="${img(makeup>0?'look'+makeup:cast()[i].photo)}">`
}
function product(index){
  const tile=index>=7?index-1:index
  return `<i class="product product${index}" style="background-position:${(tile%3)*50}% ${Math.floor(tile/3)*50}%"></i>`
}
function toast(msg){
  const el=$('#toast')
  el.textContent=msg
  el.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>el.classList.remove('show'),2300)
}
const save=()=>{if(s){s.saved=Date.now();write('auto',s)}}
const btn=(html,fn,cls='',label='')=>`<button type="button" class="${cls}" ${label?'aria-label="'+esc(label)+'" title="'+esc(label)+'"':''} data-act="${ui.push(fn)-1}">${html}</button>`
const circle=(symbol,label,fn)=>btn(icon(symbol,20),fn,'circle',label)
const row=(sym,title,info,fn,tail=icon('next',16))=>btn(`${typeof sym==='number'?product(sym):sym?icon(sym,24):''}<span><b>${title}</b>${info?'<small>'+info+'</small>':''}</span>${tail}`,fn,'row')
const primary=(title,fn)=>btn(title,fn,'primary')
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>'
const action=(text,fn)=>btn(text,fn,'action')
const section=name=>'<h3>'+name+'</h3>'
const stars=()=>'<div class="dust" aria-hidden="true">'+Array.from({length:32},(_,i)=>`<i style="left:${(i*43+2)%100}%;top:${i*67%100}%;animation-delay:-${i*1.19}s;animation-duration:${6+i%8}s"></i>`).join('')+'</div>'
const subtitle=txt=>'<div class="eyebrow">'+txt+'</div>'
const divider='<span class="rule"><i></i></span>'
const when=(d)=>dateLabel(d)+' · '+weekday(d)
function openPanel(view){stack.push(view);render()}
function back(){stack.pop();render()}
function go(p){page=p;stack=[];replay=null;render()}
function panel(title,body,extra=''){
  return `<section class="sheet ${extra}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header>${circle(stack.length>1?'back':'close',stack.length>1?'返回':'关闭',back)}<h2>${title}</h2></header><div class="sheet-body">${body}</div></section>`
}
function ask(title,desc,yes,label='确认'){
  openPanel(()=>panel(title,`<p class="intro">${desc}</p>${pair(action('取消',back),primary(label,()=>{stack.pop();yes()}))}`,'compact'))
}
function deltaText(delta){
  return Object.entries(delta).map(([k,v])=>labels[k]+' '+(v>0?'+':'−')+Math.abs(v).toLocaleString('zh-CN')).join('　')
}
function spend(n){
  if(s.ap<n){ask('行动力不足','睡到明天可以恢复全部行动力。',()=>advanceTo(s.day+1),'休息');return false}
  s.ap-=n
  return true
}
function act(delta,text,cost=1,once=''){
  if(once&&s.flags[once]){toast('今天已经做过了');return false}
  if(!spend(cost))return false
  if(once)s.flags[once]=true
  const out=change(s,delta)
  save();render();toast([text,deltaText(out)].filter(Boolean).join(' · '))
  return true
}
function toggleMusic(){
  settings.sound=!settings.sound
  write('settings',settings)
  if(settings.sound)playMusic()
  else music.pause()
  render()
}
function playMusic(){
  if(!settings.sound||!music.paused)return
  music.volume=.5
  music.play().catch(()=>{})
}
function titlePage(){
  const active=s&&(!s.ending||s.scene)
  const navigate=active?()=>go('home'):startNew
  return `<section class="cover">
    <picture><source media="(min-aspect-ratio: 11/10)" srcset="assets/wide.webp"><img src="assets/couple.webp" alt=""></picture>
    ${stars()}
    <div class="top-tools">${circle(settings.sound?'notes':'muted',settings.sound?'关闭音乐':'开启音乐',toggleMusic)}${circle('gear','设置',settingsView)}</div>
    <div class="wordmark"><h1><img src="assets/title.webp" alt="金丝雀模拟器"></h1>
      <div class="english">${divider}<span>THE GILDED CANARY</span>${divider}</div>
    </div>
    <div class="cover-menu">
      ${btn('<span class="gilt">'+divider+'<b>'+(active?'继续故事':'开启故事')+'</b>'+divider+'</span>',navigate,'start')}
      <div class="shortcuts">
        ${[['user','角色设定',profilesView],['save','存档管理',slotsView],['book','剧情图鉴',albumView]].map(([k,label,fn])=>btn(icon(k,23)+label,fn)).join('')}
      </div>
    </div>
  </section>`
}
function startNew(){
  s=newGame(people)
  startScene(0)
}
function settingsView(){
  const toggle=(field,name,ic)=>row(ic,name,'',()=>{
    if(field==='sound')return toggleMusic()
    settings[field]=!settings[field];write('settings',settings);render()
  },'<i class="switch '+(settings[field]?'on':'')+'"></i>')
  openPanel(()=>panel('设置',toggle('sound','背景音乐','notes')+toggle('large','放大剧情文字','book')+toggle('reduce','减少动态效果','feather')+
    row('star','玩法说明','',helpView)+
    (page!=='title'?row('save','存档管理','',slotsView)+action('返回标题',()=>go('title')):'')+
    '<p class="hint">进度自动保存在此浏览器。清除网站数据会删除存档。</p>'))
}
function helpView(){
  openPanel(()=>panel('怎样度过这一年',`<article>
  ${section('住进公馆')}<p>你接受了一年的摄影资助。每天有 10 点行动力，夜里休息恢复。点日期可快进，遇到主线、生日或跨年会自动停下。</p>
  ${section('相爱，也有分寸')}<p>选择会改变爱意、控制欲、偏执和你的独立程度。每跨一个月，爱意消退 3 点，到账 2 万津贴。聊天每天前四条影响关系。结局由最后的决定与这一年的积累共同决定。在「我的」可看具体数值。</p>
  ${section('出门与消费')}<p>先联系周师傅再出门。替你保密的几率随信任提高，控制欲和偏执会增加暴露风险。黑卡消费会通知他，私人账户独立结算。网购次日到货，到管家处拆箱。</p>
  ${section('日常和回忆')}<p>通过日常、工作、约会和电话触发支线。聊天使用本地关键词与关系状态回复，电话以文字呈现。所有交易均为虚构。解锁的剧情可以在图鉴回看。</p></article>`))
}
function profilesView(){
  const draft=structuredCopy(cast())
  openPanel(()=>panel('角色设定',`<form id="profiles">${draft.map((p,i)=>`
    <div class="identity">${btn('<img class="face" src="'+img(p.photo)+'" alt=""><u>'+icon('edit',13)+'</u>',()=>{
      const options=i?['man','rain']:['woman','sea']
      p.photo=options.find(x=>x!==p.photo)
      document.querySelectorAll('.identity img')[i].src=img(p.photo)
    },'portrait','切换头像')}<div>${subtitle(i?'HIM':'YOU')}<strong>${i?'集团掌权人':'独立摄影师'}</strong></div></div>
    <div class="fields"><label>姓名<input name="n${i}" required maxlength="8" value="${esc(p.name)}"></label>
    <label>年龄<input name="a${i}" required type="number" min="18" max="80" value="${p.age}"></label></div>
    <label>人物小传<textarea name="b${i}" rows="2" maxlength="100">${esc(p.bio)}</textarea></label>`).join('')}
    <button class="primary" type="submit">保存设定</button>
    <p class="hint">${page==='title'?'设定用于新故事，已有存档保留原设定。':'设定用于本次故事。'}点击头像切换肖像。</p></form>`))
  function submit(ev){
    ev.preventDefault()
    const form=new FormData(ev.target)
    for(const [i,p] of draft.entries()){
      p.name=form.get('n'+i).trim()
      p.age=Number(form.get('a'+i))
      p.bio=form.get('b'+i).trim()
      if(!p.name)return toast('请输入姓名')
    }
    if(page==='title'){people=draft;write('profiles',people)}
    else {s.people=draft;save()}
    back();toast('角色设定已保存')
  }
  // The editor remains mounted until confirmed or closed.
  $('#profiles').onsubmit=submit
}
function slotsView(){
  openPanel(()=>panel('存档管理',[0,1,2,3].map(i=>{
    const key=i?'slot'+i:'auto', data=i?read(key):s
    const detail=data?'第 '+data.day+' 天 · '+esc(data.people[0].name)+' × '+esc(data.people[1].name):'暂无存档'
    const loadButton=data?btn('读取',()=>ask('读取存档','当前自动存档将切换到所选进度。',()=>{s=structuredCopy(data);save();go('home')},'读取'),'text-btn'):''
    const onSave=()=>{write(key,s);render()}
    const saveButton=i&&s?btn(data?'覆盖':'保存',()=>data?ask('覆盖存档','将用当前故事替换这个位置的存档。',onSave):onSave(),'text-btn'):''
    return `<div class="slot"><div><b>${i?'存档 0'+i:'自动存档'}</b><small>${detail}</small>${data?'<small>'+new Date(data.saved).toLocaleString('zh-CN')+'</small>':''}</div><div>${saveButton}${loadButton}</div></div>`
  }).join('')+primary('开启新故事',()=>s?ask('重新开始','会替换自动存档。手动存档和图鉴会保留。',startNew,'开启故事'):startNew())+
  '<p class="hint">同一浏览器内自动保存，可另存三个进度。</p>'))
}
function albumView(){
  let tab=0
  openPanel(()=>panel('剧情图鉴',tabs(['主线','支线','结局'],tab,i=>{tab=i;render()})+(()=>{
    if(tab===2)return Object.entries(endings).map(([id,[name,text]])=>gallery.ends.includes(id)?row('feather',name,'已解锁',()=>openPanel(()=>panel(name,'<p class="intro">'+text+'</p>'))):'<div class="locked">'+icon('lock',16)+'尚未解锁的结局</div>').join('')
    const list=tab?episodes:chapters
    const unlocked=(e,i)=>gallery.events.includes(tab?e.id:i)
    return '<p class="hint">已收集 '+list.filter(unlocked).length+' / '+list.length+'</p>'+list.map((e,i)=>{
      const label=tab?['日常','出行','约会','工作','来电','秘密','纪念日'][['home','out','date','work','call','secret','special'].indexOf(e.trigger)]:'第 '+(i+1)+' 章'
      return unlocked(e,i)?row('book',e.title,label+' · 回看',()=>{replay={id:tab?e.id:i,step:0,replay:true};render()}):'<div class="locked">'+icon('lock',16)+label+'　'+(tab?'未遇见':e.title+' · 第 '+e.day+' 天')+'</div>'
    }).join('')
  })()))
}
const tabs=(arr,selected,fn)=>'<div class="tabs">'+arr.map((t,i)=>btn(t,()=>fn(i),selected===i?'active':'')).join('')+'</div>'

function startScene(id){
  s.scene={id,step:0}
  s.pending=null
  if(byId(id)?.trigger==='call')started=Date.now()
  save()
  go('home')
}
function trigger(type,cost=1){
  if(!spend(cost))return
  startScene(pickEpisode(s,type).id)
}
function moveStory(scene,step){
  scene.step=step
  if(!scene.replay)save()
  render()
}
function choose(scene,i){
  if(scene.replay)scene.choice=i
  else {
    decide(s,i)
    if(!gallery.events.includes(scene.id))gallery.events.push(scene.id)
    if(s.ending&&!gallery.ends.includes(s.ending))gallery.ends.push(s.ending)
    write('gallery',gallery)
    save()
  }
  render()
}
function closeScene(){
  if(replay){replay=null;render();return}
  s.scene=null;save();go('home')
}
function historyPanel(scene){
  const e=episodeOf(scene)
  openPanel(()=>panel('剧情回顾','<article>'+e.lines.slice(0,scene.step+1).map(([who,line])=>'<p><em>'+say(who||'旁白')+'</em><br>'+say(line)+'</p>').join('')+'</article>'))
}
function worldArt(name){
  return `<div class="art ${name}" style="--art:url('${img(name)}')"><div></div></div>`
}
function sceneView(scene){
  const e=episodeOf(scene),i=scene.step, n=e.lines.length
  const call=e.trigger==='call'&&!scene.replay
  const chapter=typeof scene.id==='number'
  const selected=scene.choice!=null
  const [who,line]=selected?['',e.options[scene.choice].result]:e.lines[Math.min(i,n-1)]
  const selecting=!selected&&i>=n
  const currentArt=!selecting&&!selected&&i>0&&who==='{他}'&&e.scene==='home'?'man':e.scene
  const forward=()=>selected?closeScene():moveStory(scene,i+1)
  const actions=selecting?'<div class="choices">'+e.options.map((o,k)=>btn('<i>◇</i>'+esc(o.text)+icon('next',16),()=>choose(scene,k),'choice')).join('')+'</div>':''
  const stepInfo=selected?scene.replay?'结束回看':s.ending?'查看结局':call?'挂断电话':'返回公馆':i===n-1?'作出选择':'轻触继续'
  return `<section class="story ${call?'calling':''}">${worldArt(call?'man':currentArt)}
    <div class="scene-top"><div>${subtitle(scene.replay?'REPLAY':chapter?'CHAPTER '+String(scene.id+1).padStart(2,'0'):call?'PHONE CALL':'MEMORY')}<h2>${e.title}</h2></div>
      <div class="top-tools">${scene.replay?circle('close','退出回看',closeScene):btn(icon('book',16)+'回顾',()=>historyPanel(scene),'mini')+(!selecting&&!selected?btn('跳过'+icon('skip',14),()=>moveStory(scene,n),'mini'):'')+circle('gear','设置',settingsView)}</div>
    </div>
    ${call?'<div class="call-time">'+icon('phone',16)+say('{他}')+'　通话中 <time></time></div>':''}
    <div class="scene-bottom">
      ${selecting?'<p class="question">'+say(line)+'</p>'+actions:btn(`
        <span class="speaker">${divider}${who?say(who):selected?'回响':'旁白'}</span>
        <span class="line">${say(line)}</span>
        ${selected&&scene.effect?'<span class="gain">'+deltaText(scene.effect)+'</span>':''}
        <span class="flow"><span>${!selected?(i+1)+' / '+n:''}</span>${stepInfo}${icon('down',16)}</span>`,forward,'dialogue')}
    </div></section>`
}
function endingView(){
  const [name,text,scene]=endings[s.ending]
  return `<section class="story end">${worldArt(scene)}<div class="scene-bottom">${subtitle('THE END　 /　 365 DAYS')}<h2>${name}</h2><p>${text}</p>
    ${pair(action('剧情图鉴',albumView),primary('返回标题',()=>go('title')))}</div></section>`
}
function advanceTo(target){
  if(advance(s,target)){
    save();go('home')
    if(s.pending&&byId(s.pending).trigger==='special')startScene(s.pending)
    else if(!s.pending && nextChapter(s)?.day===s.day)startScene(s.chapter)
    else if(!s.pending)toast(when(s.day)+' · 行动力已恢复')
  }
}
function calendarView(){
  let selected=s.day
  let month=dateOf(selected).getMonth()-6+(dateOf(selected).getFullYear()-2026)*12
  const flip=d=>{month=clamp(month+d,0,11);selected=new Date(2026,6+month,1,12);selected=Math.round((selected-dateOf(1))/86400000)+1;render()}
  openPanel(()=>{
    const first=new Date(2026,month+6,1,12)
    const base=Math.round((first-dateOf(1))/86400000)+1
    const length=new Date(2026,month+7,0).getDate()
    const calend='<div class="month">'+(month?circle('back','上个月',()=>flip(-1)):'<span></span>')+'<strong>'+first.getFullYear()+' 年 '+(first.getMonth()+1)+' 月</strong>'+(month<11?circle('next','下个月',()=>flip(1)):'<span></span>')+'</div>'
    const days='<div class="days">'+[...'日一二三四五六'].map(d=>'<small>'+d+'</small>').join('')+'<i></i>'.repeat(first.getDay())+
      Array.from({length},(_,i)=>{
        const day=base+i
        return btn(String(i+1),()=>{selected=day;render()},[day===s.day?'today':'',day===selected?'selected':'',chapters.some(e=>e.day===day)||specialDays.includes(day)?'event':''].join(' '))
      }).join('')+'</div>'
    const next=nextChapter(s)
    const special=episodes.filter(e=>e.trigger==='special')[specialDays.indexOf(selected)]
    const selectedEvent=chapters.find(e=>e.day===selected)||special
    return panel('日历',calend+days+section(when(selected)+' · 第 '+selected+' 天')+
      '<p>'+(selectedEvent?selectedEvent.title:'自由活动')+(s.orders.some(o=>o.delivery===selected)?' · 快递送抵':'')+'</p>'+
      (selected>s.day?action('跳至 '+dateLabel(selected),()=>advanceTo(selected)):'')+
      (next?primary('前往主线 · '+dateLabel(next.day),()=>advanceTo(next.day)):'')+
      '<p class="hint">金点标记重要日程。快进会在主线或纪念日停下。每跨月津贴 +¥20,000，爱意 −3。</p>')
  })
}
const packCount=()=>s.orders.filter(o=>!o.opened&&o.delivery<=s.day).length
const rooms=[['卧室','moon',bedroom],['衣帽间','dress',closet],['书房','book',study],['管家','bell',concierge]]
function hud(){
  return `<div class="hud">${btn(icon('calendar',18)+dateLabel(s.day)+' '+weekday(s.day),calendarView)}
  ${btn(icon('feather',19)+s.ap+'/10',bedroom)}${btn(icon('money',17)+s.cash.toLocaleString('zh-CN'),bank)}${circle('gear','设置',settingsView)}</div>`
}
function nav(){
  return '<nav>'+[['home','home','公馆'],['out','city','外出'],['phone','mobile','手机'],['me','user','我的']].map(([p,key,title])=>btn(icon(key,24)+title,()=>go(p),(page===p?'active ':'')+(p==='phone'&&s.unread||p==='home'&&packCount()?'badge':''))).join('')+'</nav>'
}
function homePage(){
  const next=nextChapter(s)
  return `${worldArt('home')}
    <div class="lobby">
      <div class="section-top">${subtitle('RIVERSIDE RESIDENCE')}<h2>江畔公馆</h2><small>入住第 ${s.day} 天</small></div>
      <div class="lobby-tools">${btn(icon('moon',21)+'休息',sleep)}${btn(icon('calendar',21)+'日历',calendarView)}</div>
      <div class="daily-bar">
        ${btn(face(1)+'<span><b>'+say('{他}')+'</b><small>'+statusText()+'</small></span>'+icon('heart',16)+s.love,relationship,'contact')}
        ${btn('<span><small>下一章　'+dateLabel(next.day)+'</small><b>'+next.title+'</b></span>'+icon('skip',19),()=>advanceTo(next.day),'next-chapter')}
      </div>
      ${btn('<span>'+icon('star',16)+'今日故事</span> 遇见一段日常　·　1 行动力'+icon('next',14),()=>trigger('home'),'today-story')}
      <div class="room-list">${rooms.map(([t,k,fn],i)=>btn('<span>'+t+'</span>',fn,'room room'+i+(i===3&&packCount()?' badge':''))).join('')}</div>
    </div>`
}
function statusText(){
  return s.flags.date?'赴约归来':s.control>72?'正在等你的消息':s.love>=65?'想见你':s.day%4===0?'临时出差':'在办公室'
}
function sleep(){
  ask('结束今天','休息至 '+dateLabel(s.day+1)+'，恢复 10 点行动力。',()=>advanceTo(s.day+1),'晚安')
}
function bedroom(){
  openPanel(()=>panel('卧室',roomArt(0)+row('moon','睡到明天','恢复全部行动力',sleep)+row('cup','小憩片刻','每日一次 · 恢复 3 点行动力',()=>s.ap===10?toast('行动力已满'):act({ap:3},'午后的梦',0,'nap'))+row('star','窗边小事','日常支线 · 1 行动力',()=>trigger('home'))))
}
const roomArt=i=>'<div class="room-art room'+i+'"></div>'
function study(){
  openPanel(()=>panel('书房',roomArt(2)+row('camera','摄影委托','接单赚取个人收入',workView)+row('book','整理底片','每日一次 · 2 行动力',()=>act({freedom:4},'又选出了一张照片',2,'film'))+row('feather','私人日记','记录你的每一次决定',diary)))
}
function diary(){
  openPanel(()=>panel('私人日记',s.history.slice().reverse().map(h=>{
    const e=episodeOf(h)
    return '<article><em>'+dateLabel(h.day)+'　'+e.title+'</em><p>'+esc(e.options[h.index].text)+'</p><small>'+say(e.options[h.index].result)+'</small></article>'
  }).join('')||'<p class="hint">还没有写下故事。</p>'))
}
function concierge(){
  openPanel(()=>panel('管家服务',roomArt(3)+row('box','签收与拆箱',packCount()+' 件待拆',parcels)+row('car','私人司机','周师傅 · 信任 '+s.trust,driver)+row('cup','私人晚餐','每日一次 · 约他一起吃晚餐',()=>dateAction())+row('mirror','预约造型师','挑选今日妆容',makeup)+row('calendar','日程安排','查看近期重要日期',calendarView)))
}
function dateAction(){
  if(s.flags.date)return toast('今天已经约会过了')
  if(!spend(2))return
  s.flags.date=true
  trigger('date',0)
}
function relationship(){
  openPanel(()=>panel('亲密关系','<div class="identity">'+face(1)+'<div><strong>'+say('{他}')+'</strong><small>'+statusText()+'</small></div></div>'+meters(['love','control','obsession'])+row('chat','给他发消息','打开对话',chat)+row('heart','邀他约会','每日一次 · 2 行动力',dateAction)+row('phone','拨打电话','文字通话 · 1 行动力',()=>trigger('call'))))
}
function meters(keys){
  return '<div class="meters">'+keys.map(key=>`<div>${labels[key]}<span><i style="width:${s[key]}%"></i></span>${s[key]}</div>`).join('')+'</div>'
}

function tiles(list){
  return '<div class="tiles">'+list.map(([sym,title,fn,info,badge])=>btn(icon(sym,28)+'<b>'+title+'</b>'+(info?'<small>'+info+'</small>':''),fn,badge?'badge':'')).join('')+'</div>'
}
function outing(){
  return `${worldArt('street')}<div class="lobby out">
    <div class="section-top">${subtitle('BY THE RIVER')}<h2>滨江夜色</h2><small>第 ${s.day} 天 · ${s.flags.car?'专车已到':'等待用车'}</small></div>
    ${row('car','周师傅',s.flags.car?'今日行程已安排':'私人司机 · 信任 '+s.trust,driver)}
    ${tiles([['bag','商场',shop],['cup','约会',dateAction],['camera','街拍',()=>trigger('out',2)],['plane','旅行',trip],['mirror','造型',makeup],['bank','银行',bank]].map(([k,t,fn])=>[k,t,()=>s.flags.car?fn():driver(fn)]))}
  </div>`
}
function driver(after){
  const pass=()=>clamp(52+s.trust*.7-s.control*.55-s.obsession*.28,5,95)
  const dispatch=secret=>{
    if(!spend(1))return
    s.flags.car=true
    if(secret&&Math.random()*100>=pass()){
      message(s,'你忘了告诉我，你今天出门了。')
      startScene(pickEpisode(s,'secret').id)
      return
    }
    if(secret)change(s,{freedom:4})
    else change(s,{trust:2})
    save();go('out')
    toast(secret?'周师傅替你保密了 · 独立 +4':'专车已到 · 已告知行程')
    if(after)after()
  }
  openPanel(()=>panel('私人司机','<p class="intro">“'+(s.flags.car?'车就在楼下，您随时可以出发。':'您想去哪儿？先生叮嘱过，出门要告诉他一声。')+'”</p>'+meters(['trust'])+
    row('cup','和周师傅聊聊','每日一次 · 1 行动力',()=>act({trust:10},'他给你看了小孙女的照片',1,'driver'))+
    (s.flags.car?primary('前往街区',()=>go('out')):row('car','照常用车','告知行程 · 1 行动力',()=>dispatch(false))+
    row('lock','请他替你保密','成功率 '+Math.round(pass())+'% · 1 行动力',()=>dispatch(true)))))
}
function trip(){
  ask('去海边','当天往返 · 个人账户 ¥3,600 · 3 行动力',()=>{
    if(s.cash<3600)return toast('账户余额不足')
    if(!spend(3))return
    transaction(s,'cash',-3600,'海边短途旅行')
    change(s,{freedom:5})
    message(s,'在海边吗？帮我拍一张落日。')
    save();openPanel(()=>panel('海边一日','<img class="scene-img" src="'+img('sea')+'" alt="海边落日"><p>你在日落前抵达海岸。海风把胶片的包装吹得很远，直到最后一缕光沉入水下，你才搭上返程的车。</p><em>独立 +5</em>'+primary('回到公馆',()=>go('home'))))
  },'订票')
}
function phonePage(){
  return `<div class="inside phone"><div class="section-top">${subtitle('PRIVATE LINE')}<h2>手机</h2><small>${when(s.day)}</small></div>
    ${btn(face(1)+'<span><b>'+say('{他}')+'</b><small>'+say(s.inbox.at(-1).text)+'</small></span>'+icon('next',16),chat,'chat-preview '+(s.unread?'badge':''))}
    ${tiles([['chat','消息',chat],['phone','通话',()=>trigger('call'),'1 行动力'],['bank','银行',bank],['bag','购物',shop],['box','快递',parcels,'',packCount()],['camera','工作',workView],['calendar','日历',calendarView],['gift','红包',()=>transfer(true)],['card','转账',()=>transfer(false)]])}
  </div>`
}
function profilePage(){
  return `<div class="inside personal">${subtitle('MY JOURNAL')}
    ${btn(face(0)+'<span><strong>'+say('{我}')+'</strong><small>'+s.people[0].age+' 岁 · 独立摄影师</small></span>'+icon('edit',19),profilesView,'identity')}
    <p class="bio">${esc(s.people[0].bio)}</p>
    ${meters(['love','control','obsession','freedom','trust'])}
    ${row('heart','亲密关系',say('{他}')+' · '+statusText(),relationship)}
    ${row('dress','衣帽间',s.look+' · '+(Object.values(s.equipped).map(i=>goods[i][0]).join('、')||'日常穿搭'),closet)}
    ${row('book','剧情图鉴','主线 '+s.chapter+'/14 · 支线 '+s.seen.length+'/36',albumView)}
    ${row('feather','私人日记',s.history.length+' 个选择',diary)}
    ${row('save','存档管理','',slotsView)}
    ${row('gear','设置','',settingsView)}
  </div>`
}
function chat(){
  s.unread=false;save()
  openPanel(()=>panel(sayName(1),`
    <div class="messages">${s.inbox.map((m,i)=>`
      ${(!i||s.inbox[i-1].day!==m.day)?'<small>'+dateLabel(m.day)+'</small>':''}
      <div class="bubble ${m.who?'':'mine'}">${face(m.who)}<span>${m.who?say(m.text):esc(m.text)}</span></div>`).join('')}
    </div>
    <div class="chips">${[['想你了','想你了'],['想出门','我想出去走走'],['打电话',()=>trigger('call')],['发红包',()=>transfer(true)],['转账',()=>transfer(false)]].map(([t,fn])=>btn(t,typeof fn==='string'?()=>sendMessage(fn):fn)).join('')}</div>
    <form id="chat"><input name="message" autocomplete="off" aria-label="消息" placeholder="给他发消息…" maxlength="160"><button aria-label="发送">${icon('send',20)}</button></form>
  `,'chat'))
}
function sayName(i){return cast()[i].name}
function sendMessage(text){
  text=text.trim()
  if(!text)return
  const [reply,delta]=chatReply(s,text)
  message(s,text,0);message(s,reply)
  s.unread=false
  s.flags.chats=(s.flags.chats||0)+1
  const d=s.flags.chats<=4?change(s,delta):{}
  save();render()
  if(deltaText(d))toast(deltaText(d))
}
function transfer(gift){
  const noun=gift?'红包':'转账'
  openPanel(()=>panel(noun,`<div class="identity">${face(1)}<strong>${say('{他}')}</strong></div><label>金额（元）<input type="number" inputmode="numeric" id="amount" min="1" max="${s.cash}" value="${gift?520:1000}"></label>
    <small>个人账户可用　${money(s.cash)}</small>`+primary('确认'+noun,()=>{
      const amount=Number($('#amount').value)
      if(!Number.isInteger(amount)||amount<1||amount>s.cash)return toast('请输入余额内的正整数')
      transaction(s,'cash',-amount,noun+'给'+s.people[1].name)
      message(s,'['+noun+'] '+money(amount),0)
      message(s,gift?'收到了。原来被你惦记，是这种感觉。':'这笔钱收到了。记得给自己留够买胶卷的钱。')
      if(!s.flags.gift){change(s,{love:4});s.flags.gift=true}
      s.unread=false
      save();back()
      if(!$('#chat'))chat()
    }),'compact'))
}
function bank(){
  let filter=0
  openPanel(()=>{
    const records=s.ledger.filter(t=>!filter||t.key===(filter===1?'cash':'credit'))
    return panel('私人银行',`<div class="bank-card">${icon('card',28)}<small>个人账户</small><strong>${money(s.cash)}</strong><small>黑卡可用额度　${money(s.credit)}</small></div>
      ${tabs(['全部明细','个人账户','黑卡'],filter,i=>{filter=i;render()})}
      ${records.map(t=>'<div class="bill"><div>'+esc(t.note)+'<small>'+dateLabel(t.day)+' · '+(t.key==='cash'?'个人账户':'黑卡')+' · 余 '+money(t.balance)+'</small></div><em>'+(t.value<0?'−':'+')+money(t.value)+'</em></div>').join('')||'<p class="hint">本账户暂无交易</p>'}`)
  })
}
function shop(){
  openPanel(()=>panel('精品商店','<p class="hint">当日下单，次日送达。刷黑卡会通知持卡人。</p>'+goods.map(([name,type,price],i)=>{
    const ordered=s.orders.some(o=>o.index===i)
    return row(i,name,type+' · '+money(price),ordered?parcels:()=>checkout(i),ordered?'<small>已购</small>':icon('next',16))
  }).join('')))
}
function checkout(i){
  const [name,,price]=goods[i]
  function pay(key){
    const err=buy(s,i,key)
    if(err)return toast(err)
    save();back();toast('下单成功 · '+dateLabel(s.day+1)+' 送达')
  }
  openPanel(()=>panel('确认购买',product(i)+section(name+'　'+money(price))+row('card','黑卡',money(s.credit)+' · 控制欲 +2',()=>pay('credit'))+
  row('user','个人账户',money(s.cash),()=>pay('cash')),'compact'))
}
function parcels(){
  openPanel(()=>panel('我的快递',s.orders.map(o=>{
    const [name]=goods[o.index]
    const ready=s.day>=o.delivery
    return row(o.index,name,o.opened?'已收入衣帽间':ready?'管家已签收':'运输中 · '+dateLabel(o.delivery)+' 送达',()=>{
      if(o.opened)return closet()
      if(!ready)return ask('快递在路上','休息到明天再来拆箱。',()=>advanceTo(o.delivery),'休息')
      o.opened=true;save();render()
      openPanel(()=>panel('拆开礼盒','<div class="unbox">'+product(o.index)+section(name)+'<small>已收入衣帽间</small></div>'+primary('查看收藏',()=>{stack.pop();closet()}),'compact'))
    },'<em>'+(o.opened?'查看':ready?'拆箱':'等待')+'</em>')
  }).join('')||'<p class="hint">还没有快递。</p>'))
}
function closet(){
  openPanel(()=>panel('衣帽间',roomArt(1)+row('mirror','今日妆容',s.look,makeup)+section('穿搭与收藏')+
  (s.orders.filter(o=>o.opened).map(({index:i})=>{
    const [name,type]=goods[i], worn=s.equipped[type]===i
    return row(i,name,type,()=>{
      if(worn)delete s.equipped[type]
      else s.equipped[type]=i
      save();render();toast(worn?'已收起':name+' · 已选用')
    },'<em>'+(worn?'已选用':'选用')+'</em>')
  }).join('')||'<p class="hint">拆开快递后，物品会陈列在这里。</p>')+action('去购物',shop)))
}
function makeup(){
  openPanel(()=>panel('今日妆容','<div class="looks">'+looks.map((look,i)=>btn(
    '<img src="'+img('look'+i)+'" alt=""><span>'+look+(s.look===look?'　✓':'')+'</span>',()=>{
      s.look=look;save();render();toast('今日妆容 · '+look)
    },s.look===look?'active':'')).join('')+'</div><p class="hint">妆容会显示在消息和个人页头像上。素颜使用角色设定的头像。</p>'+primary('完成',back)))
}
function workView(){
  const bonus=s.equipped['摄影']!=null?1500:0
  openPanel(()=>panel('摄影委托','<p class="hint">每日可接一单，消耗 3 点行动力。选用相机可多赚 ¥1,500。</p>'+jobs.map(([name,desc,pay],i)=>row('camera',name,desc+' · '+money(pay+bonus),()=>{
    if(s.flags.work)return toast('今天已完成委托')
    if(i===2&&s.freedom<45)return toast('独立达到 45 后可接单')
    if(!spend(3))return
    s.flags.work=true
    transaction(s,'cash',pay+bonus,name)
    change(s,{freedom:4})
    trigger('work',0)
    toast('稿酬 +'+money(pay+bonus)+' · 独立 +4')
  },i===2&&s.freedom<45?icon('lock',16):icon('next',16))).join('')))
}
function callOverlay(){
  return `<div class="incoming">${face(1)}<strong>${say('{他}')}</strong><small>来电</small><div>
   ${btn(icon('phone',26)+'拒接',()=>{s.pending=null;change(s,{obsession:3});message(s,'怎么不接电话？');save();render()},'decline')}
   ${btn(icon('phone',26)+'接听',()=>startScene(s.pending),'accept')}</div></div>`
}
function render(){
  clearInterval(clockTimer);ui=[]
  document.body.classList.toggle('large',settings.large)
  document.body.classList.toggle('still',settings.reduce)
  const current=replay||(page!=='title'&&s?.scene)
  let view
  if(current)view=sceneView(current)
  else if(page==='title')view=titlePage()
  else if(s.ending)view=endingView()
  else if(s.pending)view=callOverlay()
  else view=hud()+({home:homePage,phone:phonePage,out:outing,me:profilePage})[page]()+nav()
  const modal=stack.length&&!replay
  game.className=page==='title'&&!replay?'full':''
  game.innerHTML='<div class="screen" '+(modal?'inert':'')+'>'+view+'</div>'+(modal?'<div class="shade">'+stack.at(-1)()+'</div>':'')
  if($('time')){
    if(!started)started=Date.now()
    const tick=()=>{
      const elapsed=Math.floor((Date.now()-started)/1000)
      $('time').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0')
    }
    tick();clockTimer=setInterval(tick,1000)
  }
  if($('#chat')){
    $('.messages').scrollTop=$('.messages').scrollHeight
    $('#chat').onsubmit=ev=>{ev.preventDefault();sendMessage(ev.target.message.value);$('#chat input')?.focus()}
  }
}
game.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]')
  if(el){playMusic();ui[el.dataset.act]?.()}
  else if(e.target.classList.contains('shade'))back()
  else if(e.target.closest('.story')&&(!stack.length||replay)) $('.dialogue')?.click()
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(replay)closeScene();else if(stack.length)back()}
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)music.pause()
  else playMusic()
})
render()
