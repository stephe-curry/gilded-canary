'use strict'
const defaults = [
  {name:'许知夏',age:24,photo:'woman',bio:'独立摄影师，习惯用左眼取景。想办一场只属于自己的摄影展。'},
  {name:'陆沉舟',age:29,photo:'man',bio:'霁川集团掌权人，寡言，惯于掌控。书房里藏着一本旧相册。'}
]
const labels = {love:'爱意',control:'控制欲',obsession:'偏执',freedom:'独立',trust:'司机信任',cash:'存款',credit:'黑卡',ap:'行动力'}
const goods = [
  ['月光缎面长裙','礼服',39800,'dress'],['黑天鹅晚装','礼服',62800,'dress'],
  ['松石绿手袋','手袋',26800,'bag'],['酒红小羊皮包','手袋',51600,'bag'],
  ['珍珠耳坠','珠宝',18800,'gem'],['流光钻石项链','珠宝',168000,'gem'],
  ['胶片旁轴相机','摄影',24000,'camera'],['中画幅相机','摄影',96000,'camera'],
  ['曜黑双门轿跑','座驾',868000,'car'],['临江小公寓','房产',2680000,'home']
]
const jobs = [['杂志内页','拍摄一组夜景人像',3800],['独立画廊','为新展开幕跟拍',5200],['品牌委托','为珠宝拍一组静物',7600]]
const endings = {
  vows:['潮汐同频','婚礼在新港的第一班渡轮上。你请他站远一点，好把江岸也收进取景框。他笑着退后两步，等你按下快门，才伸出手来。你们各有一串钥匙，通向不同的工作室，和同一个家。','couple'],
  ring:['指间的笼','他包下整座公馆，宾客都走后，才亲手替你摘下头纱。你说下周要去远方拍海，他低头把两张机票放在你手心。戒指刚好合适。你慢慢转着它，想起那扇一直为你开着、却总有人守候的门。','man'],
  wing:['远方来信','第二年春天，你的巡展抵达海滨小城。最后一张照片卖出去后，你在登记簿上看见了熟悉的签名。落款旁留着一行小字，“这一次，我只做你的观众。”你提着相机，赶上了去下一座城的车。','sea'],
  dawn:['一个人的清晨','你租下阁楼里一间带窗的房间。次日清晨，窗外是菜市场开张的声音。第一笔稿费刚好够付房租。你把公馆那把钥匙寄了回去，走下楼，给自己买了束还没开的花。','woman'],
  guest:['请先敲门','搬家的第三十天，他按响了门铃，手里抱着从公馆带来的那盆薄荷。他这次没带钥匙，也没带司机。你推开门，问他有没有空帮你晾照片。你们从那天下午开始，重新约会。','rain'],
  pause:['一卷未冲洗的底片','他送你到楼下，没有再问什么时候回去。后来你们偶尔在深夜通电话，有时只听对方窗外的雨声。相机里还剩两格胶片，你没有急着拍完。','street']
}
const specialDays=[56,138,184] // 8 月 25 日、11 月 15 日、12 月 31 日
const money = n => '¥'+Math.abs(n).toLocaleString('zh-CN')
const dateOf = d => new Date(2026,6,d,12)
const dateLabel = d => (dateOf(d).getMonth()+1)+'月'+dateOf(d).getDate()+'日'
const weekday = d => '周'+'日一二三四五六'[dateOf(d).getDay()]
const clamp = (x,a,b)=>Math.max(a,Math.min(x,b))
const byId = id=>episodes.find(e=>e.id===id)
function newGame(people=defaults){
  return {people:structuredCopy(people),day:1,ap:10,cash:200000,credit:3000000,love:45,control:40,obsession:25,freedom:30,trust:30,
    chapter:0, seen:[], history:[], ledger:[], orders:[], equipped:{}, flags:{}, look:'素颜',
    inbox:[{who:1,text:'{我}，进门记得试一下钥匙。',day:1}], unread:true, pending:null, scene:null, ending:null}
}
function structuredCopy(obj){return JSON.parse(JSON.stringify(obj))}
function change(s,delta){
  const applied={}
  for(const [k,v] of Object.entries(delta)){
    const prev=s[k]
    if(!(k in labels)||!Number.isFinite(v))continue
    s[k]=clamp(prev+v,0,k==='ap'?10:['cash','credit'].includes(k)?Infinity:100)
    if(s[k]!==prev)applied[k]=s[k]-prev
  }
  return applied
}
function transaction(s,key,value,note){
  if(!Number.isSafeInteger(value)||!['cash','credit'].includes(key)||s[key]+value<0)return false
  s[key]+=value
  s.ledger.unshift({day:s.day,key,value,note,balance:s[key]})
  return true
}
function message(s,text,who=1){
  s.inbox.push({day:s.day,text,who})
  if(who===1)s.unread=true
}
function buy(s,index,key){
  const item=goods[index]
  if(!item || s.orders.some(o=>o.index===index))return '这件商品已经订购过了'
  if(!transaction(s,key,-item[2],item[0]))return '余额不足，请更换账户'
  s.orders.unshift({index,delivery:s.day+1,opened:false})
  if(key==='credit'){
    change(s,{control:2})
    message(s,'收到了「'+item[0]+'」的扣款提醒。喜欢就好。')
  }
  return ''
}
function nextChapter(s){return chapters[s.chapter]}
function advance(s,target){
  const next=nextChapter(s)
  if(!next||next.day<=s.day||s.scene||target<=s.day)return false
  const previous=s.day
  const date=Math.min(365,target,next.day,...specialDays.filter(x=>x>s.day))
  const months=dateOf(date).getMonth()-dateOf(previous).getMonth()+12*(dateOf(date).getFullYear()-dateOf(previous).getFullYear())
  s.day=date
  s.flags={}
  s.ap=10
  if(months>0){
    change(s,{love:-3*months})
    transaction(s,'cash',months*20000,'驻留津贴 · '+months+' 个月')
    message(s,'津贴已经到账了。这笔钱随你支配。')
  }
  const special=specialDays.indexOf(s.day)
  if(special>=0)s.pending=episodes.filter(e=>e.trigger==='special')[special].id
  else if(date<next.day && Math.random()<.22)s.pending=pickEpisode(s,'call').id
  return true
}
function pickEpisode(s,trigger){
  const set=episodes.filter(e=>e.trigger===trigger)
  const fresh=set.filter(e=>!s.seen.includes(e.id))
  const pool=fresh.length?fresh:set
  return pool[Math.floor(Math.random()*pool.length)]
}
function episodeOf(scene){return typeof scene.id==='number'?chapters[scene.id]:byId(scene.id)}
function endingFor(s,choice){
  if(choice==='marry')return s.love>=75 && s.control<40 && s.obsession<65?'vows':'ring'
  if(choice==='leave')return s.freedom>=90 || s.cash>=500000 || s.equipped['房产']!=null?'wing':'dawn'
  return s.love>=80 && s.freedom>=85 && s.control<36?'guest':'pause'
}
function decide(s,index){
  const scene=s.scene
  if(!scene||scene.choice!=null)return
  const event=episodeOf(scene)
  const opt=event.options[index]
  if(!opt)return
  scene.choice=index
  if(scene.replay)return
  const {cash,...delta}=opt.delta
  const effect=change(s,delta)
  if(cash && transaction(s,'cash',cash,event.title))effect.cash=cash
  scene.effect=effect
  s.history.push({day:s.day,id:scene.id,index})
  if(typeof scene.id==='number')s.chapter++
  else if(!s.seen.includes(event.id))s.seen.push(event.id)
  if(opt.end)s.ending=endingFor(s,opt.end)
}
function chatReply(s,text){
  const rules=[
    [/晚安|睡|困/,'晚安，{我}。把窗帘留条缝，明早能看见江上的雾。',{love:2}],
    [/讨厌|生气|分手|不爱|走开|烦你/,'我会等你消气。你说的那些话，等见面我想再听一遍。',{love:-3,obsession:4}],
    [/自由|隐私|控制|别管|空间/,'好，我让周师傅先回去。下次我会先问你。',{freedom:3,control:-3}],
    [/出门|出去|机场|旅行|去哪/,'要去哪里？车在楼下。要是想自己走，回来告诉我一声。',{control:2}],
    [/钱|红包|转账|黑卡|礼物/,'给你挑的那张卡还在。要是想送我什么，一张你拍的照片就好。',{control:1}],
    [/拍|相机|码头|工作|渡轮/,'傍晚五点，码头尽头那排灯会亮。我给你留一个靠窗的位置。',{freedom:2,love:1}],
    [/饿|吃|喝|饭/,'别又拿咖啡当晚餐。给你留了热汤，在厨房。',{love:2}],
    [/想你|爱你|喜欢|抱|亲|宝贝|撒娇|想见/,'{我}，再说一遍。刚才会议室太吵，我想留着回家听。',{love:4,obsession:1}],
    [/在哪|回来|在吗|在干|忙吗/,'刚下会。想让我早点回去，就直说。',{love:1}],
    [/你好|早|嗨|哈喽|hello/i,'早，摄影师。今天的第一张照片，想拍什么？',{love:1}],
    [/伤心|哭|难过|不开心|累|怕/,'我在听。你慢慢说，今晚的时间都留给你。',{love:3}]
  ]
  const found=rules.find(r=>r[0].test(text))
  if(found)return found.slice(1)
  const fallback=s.control>=70?'我想当面听你说。今晚我来接你。':s.love>=65?'你这么说的时候，我总想看看你的表情。':'嗯，我在。然后呢？'
  return [[fallback,'上次在江边，你也是说到这里就停住了。','这件事，想听我的意见，还是只想让我听你说？'][s.inbox.filter(m=>!m.who).length%3],{love:1}]
}
