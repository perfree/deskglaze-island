import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const manifest = readFileSync('plugin.ini','utf8')
const code = readFileSync('main.js','utf8')
function provider(lang,settings={}) {
  const events = {}
  let frame, focused
  const desk = {lang,settings,on:(k,f)=>events[k]=f,islandHost:{
    onChange:f=>events.state=f,render:f=>frame=f,focus:async id=>focused=id
  }}
  vm.runInNewContext(code,{desk})
  return {
    paint(s) {frame=undefined; events.state({version:1,rev:42,expanded:true,width:440,height:160,activities:[],...s}); return frame},
    click(act) {events.act?.({act}); return focused}
  }
}
test('fresh install defaults in both locales',()=>{
  const defaults={layout:'4',avoid:'1',press:'0',idle:'0',shape:'0',show:'{music}',online:'1'}
  for(const prefix of ['set','set.en']) for(const [key,value] of Object.entries(defaults)){
    const field=manifest.split(/\r?\n/).find(line=>line.startsWith(prefix+'='+key+' ')).split('|').at(-1).trim()
    const first=field.startsWith('choice ') ? field.split(';')[0].split(':').at(-1) : field.split(' ')[1]
    assert.equal(first,value,prefix+' '+key)
  }
  assert.match(manifest,/^text=\{@show\}$/m)
  assert.match(manifest,/^lyrics=\{@online\}$/m)
  assert.match(manifest,/^flash_idle=\{@idle\}$/m)
})
test('music follows mute and the audio slider uses live host layers when available',()=>{
  const p=provider('zh')
  for(const muted of [false,true,false]){
    const f=p.paint({surface:{page:'media',top:40,data:{...pages.media,muted}}})
    assert.ok(f.body.some(op=>op.startsWith('icon ') && op.includes(muted?' E74F ':' E767 ')))
    assert.ok(f.controls.some(c=>c.bind==='mute'))
  }
  const audio=liveVolume=>p.paint({surface:{page:'audio',top:40,data:{...pages.audio,liveVolume}}})
  const live=audio(true), track=live.layers.find(l=>l.source==='audio.volume')
  const hit=live.controls.find(c=>c.bind==='volume')
  assert.equal(track.x,hit.x)
  assert.equal(track.w,hit.w)
  assert.ok(track.y>=40+hit.y && track.y+track.h<=40+hit.y+hit.h)
  assert.ok(live.layers.some(l=>l.source==='audio.percent'))
  assert.doesNotMatch(live.body.join(' '),/45%/)
  assert.match(audio(false).body.join(' '),/45%/)
})
test('indicator dimensions, opacity and bilingual settings survive a legacy field limit',()=>{
  const p=provider('en')
  for(const key of ['set','set.en']) {
    const fields=manifest.split(/\r?\n/).filter(l=>l.startsWith(key+'='))
    assert.ok(fields.length<=64)
    for(const name of ['style','width','height','alpha']) {
      assert.ok(fields.slice(32,48).some(l=>l.startsWith(key+'=line_'+name+' ')))
      assert.ok(manifest.includes('opt_line_'+name+'={@line_'+name+'}'))
    }
  }
  const surface={chrome:1,sensor:{w:220,h:11,stroke:8,opacity:.5},parts:[],page:'home'}
  const f=p.paint({expanded:false,surface})
  assert.match(f.sensor[0],/^rect 10 1.5 200 8 4 #[0-9A-Fa-f]{6}80$/)
})
test('gray indicator stays neutral during playback, automatic still shows activity',()=>{
  assert.equal(manifest.match(/:gray;/g)?.length,2)
  const surface={chrome:1,sensor:{w:160,opacity:.5},page:'media',accent:'#FF7766',parts:[{kind:'media',w:150,h:32}]}
  const draw=line_style=>provider('en',{line_style}).paint({expanded:false,surface}).sensor
  assert.match(draw('gray').join(' '),/#BDC3CE80$/)
  assert.match(draw('auto').join(' '),/#FF776680$/)
})
test('artwork fills the activity dot and all playback colors follow the same legible tint',()=>{
  const p=provider('zh')
  const media={kind:'media',w:180,h:32,cover:true,meter:true}
  const surface={chrome:1,motion:1,page:'media',accent:'#999999',tone:'#140902',parts:[media],dots:[{...media,w:24,h:24}]}
  const compact=p.paint({expanded:false,surface})
  const dot=compact.dots[0].layers[0]
  assert.deepEqual([dot.x,dot.y,dot.w,dot.h,dot.radius],[0,0,24,24,12])
  const tint=compact.parts[0].layers[0].color
  assert.notEqual(tint,surface.accent)
  const draw=wordLine=>p.paint({surface:{...surface,top:40,data:{...pages.media,wordLine,playing:true,meter:true,
    position:10,duration:20,line:0,lyrics:['singing']}}})
  const f=draw(false)
  assert.ok(f.body.some(op=>op.endsWith(tint+' singing')))
  assert.ok(f.body.some(op=>op.startsWith('rect 78 ') && op.endsWith(tint)))
  assert.equal(f.layers.find(l=>l.source==='media.meter').color,tint)
  assert.equal(draw(true).layers.find(l=>l.source==='media.words').color,tint)
})
test('compact lyrics use a bold title fallback and a separate artist row',()=>{
  const p=provider('zh',{show:'{lyric}'})
  const part={kind:'media',w:230,h:32,cover:true,meter:true,title:'Title',artist:'Singer',text:'Title - Singer'}
  for(const lyric of [null,'Now singing','Short']) {
    const f=p.paint({expanded:false,surface:{chrome:1,motion:1,parts:[{...part,lyric}],page:'media'}})
    const [top,artist]=f.parts[0].draw
    assert.ok(top.startsWith('bold ') && top.endsWith(' '+(lyric||'Title')))
    assert.ok(artist.startsWith('text ') && artist.endsWith(' Singer'))
    assert.equal(f.layers[0].source,'media.art')
  }
})
test('lyric styles use the host lyric mode and preserve the original settings on 0.2.8',()=>{
  assert.match(manifest,/^opt_music=\{@show\}$/m)
  assert.match(manifest,/^when=lyricstyle:show=\{lyric\}$/m)
  for (const prefix of ['set','set.en']) {
    const fields=manifest.split(/\r?\n/).filter(l=>l.startsWith(prefix+'='))
    const field=key=>fields.find(l=>l.startsWith(prefix+'='+key+' '))
    const options=key=>field(key).split('|').at(-1).split(';').map(o=>o.split(':').at(-1))
    assert.deepEqual(options('show'),['{music}','{lyric}','{title}'])
    assert.deepEqual(options('lyricstyle'),['2','1','3'])
    assert.ok(fields.indexOf(field('lyricstyle'))>=48)
  }
})
test('one-line lyrics keep the first bold command and use all available space when necessary',()=>{
  const part={kind:'media',w:220,h:32,cover:true,meter:true,title:'Track',lyric:'短句',artist:'Singer',musicDisplay:'{lyric}'}
  const render=(lyricstyle,options={})=>{
    const p=provider('zh',{show:'{music}',lyricstyle})
    return p.paint({expanded:false,surface:{chrome:1,motion:1,page:'media',parts:[{...part,...options}]}}).parts[0]
  }
  const single=render('1')
  assert.deepEqual([...single.draw],['bold 33 0 151 32 12.5 l fg 短句'])
  assert.equal(single.layers[0].source,'media.meter')
  assert.deepEqual([...render('3',{artist:''}).draw],[...single.draw])
  assert.deepEqual([...render('1',{lyric:null}).draw],['bold 33 0 151 32 12.5 l fg Track'])
  for (const lyric of ['很长的一句歌词'.repeat(3),'W'.repeat(12),'🎵'.repeat(13)]) {
    assert.deepEqual([...render('3',{lyric}).draw],['bold 33 0 151 32 12.5 l fg '+lyric])
  }
  for (const h of [24,28,32]) {
    const [line,artist]=render('3',{h,artist:'歌手;Name'}).draw
    assert.ok(line.endsWith(' '+h+' 12.5 l fg 短句'))
    assert.ok(artist.endsWith(' '+h+' 10 r fg2 歌手 Name'))
    const [left,y,lw]=line.split(' ').slice(1,4).map(Number)
    const [right,ay,aw]=artist.split(' ').slice(1,4).map(Number)
    assert.equal(y,0)
    assert.equal(ay,0)
    assert.equal(left+lw+6,right)
    assert.equal(right+aw,part.w-36)
  }
  assert.deepEqual([...render('2').draw],[...render(undefined).draw])
  assert.deepEqual([...render('2',{h:24}).draw],[...render('1',{h:24}).draw])
  assert.deepEqual([...render('3',{musicDisplay:'{title}'}).draw],['text 33 0 151 32 12.5 l fg Track'])
})
test('expanded playback shows source and a cover-tinted live meter clear of all buttons',()=>{
  const p=provider('en')
  for(const width of [440,520,720]){
    const draw=options=>p.paint({width,surface:{top:40,motion:1,page:'media',tone:'#301003',
      data:{...pages.media,sourceIcon:true,meter:true,playing:true,...options}}})
    const f=draw({}), layer=source=>f.layers.find(l=>l.source===source)
    const meter=layer('media.meter'), source=layer('media.source')
    const cover=f.controls.find(c=>c.bind==='player'), mute=f.controls.find(c=>c.bind==='mute')
    assert.ok(source.x>=cover.x && source.x+source.w<=cover.x+cover.w)
    assert.ok(meter.x>=mute.x+mute.w && meter.x+meter.w<=Math.min(310,width*.57))
    assert.match(meter.color,/^#[0-9a-f]{6}$/i)
    assert.notEqual(meter.color,'#301003')
    assert.ok(f.body.some(op=>op.endsWith(' E769 '+meter.color)))
    assert.ok(!draw({meter:false}).layers.some(l=>l.source==='media.meter'))
    const paused=draw({playing:false,sourceIcon:false})
    assert.ok(paused.body.some(op=>op.endsWith(' E768 '+meter.color)))
    assert.deepEqual(paused.controls,f.controls)
    assert.ok(!paused.layers.some(l=>['media.meter','media.source'].includes(l.source)))
  }
})
test('only the matching protocol and granted page get controls',()=>{
  const p=provider('zh')
  assert.equal(p.paint({version:2}),undefined)
  for (const surface of [undefined,{page:'activity'},{page:'clipboard',data:null}]) {
    const f=p.paint({surface})
    assert.equal(f.controls.length+f.body.length,0)
  }
  assert.equal(p.paint({expanded:false,surface:{page:'home',idle:[]}}).compact,undefined)
  assert.match(p.paint({expanded:false,surface:{page:'home',idle:['09:03']}}).compact[0],/09:03/)
})
test('the provider leaves publisher canvases intact and routes shortcuts by id',()=>{
  const p=provider('en')
  const activities=[{id:'weather',text:'sunny'},{id:'clock',text:'12:00',canvas:true}]
  const s={activities,focus:'clock',surface:{page:'activity'}}
  assert.equal(p.paint({...s,expanded:false}).compact,undefined)
  const f=p.paint(s)
  assert.equal(f.body.length,0)
  if (f.buttons) assert.equal(p.click(f.buttons[1].act),'clock')
})
test('weather tab is discoverable and renders the city, local days and settings',()=>{
  assert.match(manifest,/^opt_forecast=1$/m)
  const fields=manifest.split(/\r?\n/).filter(line=>/^set(?:\.en)?=(left|right|third|fourth) /.test(line))
  assert.equal(fields.length,8)
  for(const f of fields) {
    const ids=f.split('|').at(-1).split(';').map(o=>o.split(':').at(-1).trim()).sort()
    assert.deepEqual(ids,['0','1','2','3','4','5','6','7','8'])
  }
  for(const lang of ['zh','en']) for(const width of [440,520,720]) {
    const p=provider(lang)
    const days=Array.from({length:4},(_,i)=>({today:i===0,date:'2027-01-0'+(i+1),weekday:'Fri',name:'Snow',code:[1,71,63,45][i],low:-6,high:0}))
    const data={city:'Yixing',temp:0,feels:-2,code:1,day:true,name:'Cloudy',days}
    const paint=data=>p.paint({width,surface:{top:40,chrome:1,page:'weather',pages:[{kind:'weather',index:0,selected:true}],data}})
    const f=paint(data)
    assert.equal(f.labels[0],lang==='zh'?'天气':'Weather')
    assert.equal(f.bodyHeight,196)
    assert.ok(f.body.length<=128 && f.body.some(o=>o.endsWith('0°C')))
    assert.ok(f.body.some(o=>o.includes('01-04')))
    assert.doesNotMatch(f.body.join(' '),/NaN|undefined|Infinity/)
    for(const frame of [f,paint({message:'offline'}),paint({...data,days:[],feels:null})])
      assert.ok(frame.controls.some(c=>c.bind==='prefs' && c.x+c.w<=width && c.y+c.h<=frame.bodyHeight))
  }
})

const pages={
  home:{clock:'11:02',date:'12/29',timers:true,minutes:15},
  timer:{left:12,total:60,pending:60},watch:{elapsed:120},
  media:{title:'a;\nb',lyrics:['1','2'],position:10,duration:30,seek:true},
  jobs:{items:[{index:0,name:'task',value:0.5}]},
  audio:{volume:0.45,items:[{name:'out'}]},devices:{mic:'Mic',camera:'Camera',muted:false},
  files:{items:Array.from({length:12},(_,index)=>({index,name:'file'})),total:2,at:0,count:0},
  clipboard:{items:[{text:'a;\nb',index:2,transform:true}]},drop:{},
  notifications:{items:[{app:'a',title:'b',lines:['c']}]}
}
for(const lang of ['en','zh']) test(lang+' native page layouts',()=>{
  const p=provider(lang)
  for(const [page,data] of Object.entries(pages)){
    const f=p.paint({surface:{top:40,page,data}})
    assert.equal(f.rev,42)
    assert.ok(f.bodyHeight>=36 && f.bodyHeight<=420,page)
    assert.ok(f.body.length && f.body.length<=128,page)
    assert.ok(f.controls.length && f.controls.length<=64,page)
    assert.doesNotMatch(f.body.join(' '),/NaN|undefined|Infinity|[;\r\n]/)
    for(const {x,y,w,h,bind} of f.controls) assert.ok(bind && x>=0 && y>=0 && w>0 && h>0 && x+w<=440.01 && y+h<=f.bodyHeight,page+' '+bind)
  }
})

test('week, labeled quick actions and timers fit every width',()=>{
  for (const lang of ['zh','en']) for(const width of [440,480,520,600,720]) {
    const p=provider(lang)
    const calendar={year:2026,month:1,day:1,weekday:4}
    const data={...pages.home,calendar}
    const f=p.paint({width,surface:{page:'home',typography:true,data}})
    const dates=f.body.filter(o=>/ 19 [\d.]+ 27 12.5 c /.test(o)).map(o=>Number(o.split(' ').at(-1)))
    assert.deepEqual([...dates],[29,30,31,1,2,3,4])
    assert.equal(f.controls.filter(b=>b.bind.startsWith('quick.')).length,6)
    assert.ok(f.body.some(o=>o.endsWith(lang==='zh'?'勿扰':'DND')))
    assert.ok(f.body.some(o=>o.startsWith('bold ')))
    assert.ok(f.controls.every(c=>c.x>=0 && c.x+c.w<=width+.01 && c.y+c.h<=f.bodyHeight))
    assert.ok(!p.paint({width,surface:{page:'home',data:{...data,timers:false}}}).controls.some(c=>c.bind.startsWith('timer.')))
  }
})

test('older API 10 hosts and optional style fields',()=>{
  const p=provider('en')
  const surface={page:'home',data:pages.home}
  assert.ok(!p.paint({surface}).body.some(line=>line.startsWith('bold ')))
  const f=p.paint({surface:{...surface,accent:'#123456',battery:{level:49},typography:true}})
  assert.equal(f.status,'49%')
  assert.ok(f.body.some(line=>line.endsWith('#123456')))
})

for (const lang of ['zh','en']) test(lang+' chrome, overflow and notification icons',()=>{
  const p=provider(lang)
  const list=Array.from({length:24},(_,index)=>({index,kind:'activity',name:'App '+index,selected:index===23,panel:true}))
  const f=p.paint({surface:{chrome:1,page:'activity',pages:list}})
  assert.ok(f.navHits.some(h=>h.bind==='pages'))
  assert.ok(f.navHits.some(h=>h.bind==='page.23'))
  assert.ok(f.navHits.some(h=>h.bind==='panel'))
  assert.ok(f.navHits.every(h=>h.x>=0 && h.x+h.w<=440 && h.y+h.h<=40))
  assert.ok(f.context.some(e=>e.bind==='publisher'))
  const n=p.paint({surface:{chrome:1,page:'notifications',data:pages.notifications}})
  assert.equal(n.logos[0].index,0)
  assert.ok(n.body.some(cmd=>cmd.includes(' 62 0 ')))
  assert.equal(n.controls[0].bind,'note.0')
  const slot={w:144,h:32}
  const c=p.paint({expanded:false,surface:{chrome:1,page:'timer',parts:[
    {...slot,kind:'timer',left:23,total:90},{...slot,kind:'activity',canvas:true},
    {...slot,kind:'media',cover:true,meter:true,text:'one;two'}],dots:[{kind:'watch',w:24,h:24}],
    alert:{kind:'message',sub:true}}})
  assert.match(c.parts[0].draw.join(' '),/0:23/)
  assert.equal(c.parts[1].draw.length,0)
  assert.ok(c.parts[2].cover && c.parts[2].meter)
  assert.ok(c.dots[0].draw.length)
  assert.ok(c.alert.icon && c.alert.sub)
  assert.ok(c.parts.every(slot=>slot.draw.every(cmd=>!cmd.includes(';'))))
})


test('shared layers use provider coordinates, not hit bounds',()=>{
  const p=provider('en',{look:'2'})
  const slot={kind:'media',w:180,h:32,cover:true,meter:true,text:'Playing'}
  const surface={motion:1,chrome:1,top:40,header:36,page:'media',tone:'#AACCEE',parts:[slot]}
  const small=p.paint({expanded:false,surface})
  const big=p.paint({activities:[{id:'workbench',text:'RAM'}],surface:{...surface,data:pages.media}})
  assert.equal(small.layers[0].id,big.layers[0].id)
  assert.equal(small.layers[0].source,'media.art')
  assert.equal(small.parts[0].layers[0].source,'media.meter')
  assert.equal(big.layers[0].y,40+(big.header?.length?36:0))
  assert.equal(big.controls[0].bind,'player')
  assert.equal(big.controls[0].y,0)
  assert.equal(small.bg,big.bg)
  assert.equal(small.transition.open.curve,'spring')
  const slow=provider('en',{motion:'220,40,450,19',bounce:'0'}).paint({expanded:false,surface})
  assert.ok(slow.transition.close.ms>small.transition.close.ms)
  assert.notEqual(slow.transition.open.curve,'spring')
  const side=p.paint({expanded:false,surface:{...surface,parts:[slot,{kind:'activity',canvas:true}]}})
  assert.equal(side.layers,undefined)
  assert.equal(side.parts[0].layers[0].source,'media.art')
  assert.equal(side.parts[1].draw.length,0)
  for(const state of [{...surface,parts:[{...slot,cover:false}]},{...surface,sensor:{}},{...surface,alert:{kind:'message'}}]) {
    assert.equal(p.paint({expanded:false,surface:state}).layers,undefined)
  }
  const notes=p.paint({surface:{...surface,page:'notifications',data:pages.notifications}})
  assert.equal(notes.layers[0].source,'notification.0')
  assert.equal(notes.controls[0].bind,'note.0')
})

test('existing controls remain accessible with a legacy 32-field host',()=>{
  const keys=manifest.split(/\r?\n/).filter(l=>l.startsWith('set=')).map(l=>l.slice(4).split('|')[0].trim())
  assert.ok(keys.length<=64)
  assert.equal(keys.length,new Set(keys).size)
  for(const k of ['hist','note','mic','clip','online','idle','press']) assert.ok(keys.slice(0,32).includes(k))
  assert.ok(keys.indexOf('hist_img')>=48)
})

test('overview uses page indices, even with hidden tabs and urgent third-party cards',()=>{
  const list=['home','timer','audio','files','clipboard','activity'].map((kind,index)=>({
    index,kind,selected:!index,id:kind==='activity'?'ci':undefined,active:kind==='timer'
  }))
  const activities=[{id:'ci',level:'urgent',text:'review;\nnow'}]
  const overview={cpu:17,memory:60,files:0,clipboard:2,timer:98,volume:0}
  for(const lang of ['zh','en']) for(const width of [440,520,600,720]){
    const p=provider(lang)
    const surface={chrome:1,context:{},pages:list,overview,page:'home',data:pages.home}
    const f=p.paint({width,activities,surface})
    assert.equal(f.bodyHeight,212)
    assert.ok(f.body.length<=128 && f.controls.length<=64)
    assert.deepEqual([...f.controls.filter(c=>c.bind.startsWith('page.')).map(c=>c.bind)],['page.5','page.1'])
    assert.ok(f.controls.every(c=>c.x>=0 && c.y>=0 && c.x+c.w<=width+.01 && c.y+c.h<=f.bodyHeight))
    assert.ok(f.navHits.every(c=>c.x>=0 && c.x+c.w<=width))
    assert.doesNotMatch(f.body.join(' '),/NaN|undefined|Infinity|[;\r\n]/)
    assert.equal(p.paint({width,surface:{...surface,overview:undefined}}).bodyHeight,130)
  }
})
test('black stays opaque through repeated indicator transitions, translucent stays optional',()=>{
  for(const [look,opacity] of [['0',1],['1',0.74],['2',1]]){
    const p=provider('zh',{look})
    for(let i=0;i<20;i++) for(const expanded of [false,true]){
      const f=p.paint({expanded,surface:{motion:1,chrome:1,parts:[],top:40,page:'media',
        sensor:expanded?undefined:{w:120,h:6},data:pages.media}})
      assert.equal(f.opacity,opacity)
    }
  }
})
test('compact lyrics follow the mode used for host measurement after reload',()=>{
  const p=provider('zh',{show:'{music}'})
  const part={kind:'media',w:180,h:32,title:'Song',artist:'Artist',text:'Song',lyric:'Line',musicDisplay:'{lyric}'}
  const f=p.paint({expanded:false,surface:{chrome:1,motion:1,parts:[part],page:'media'}})
  assert.ok(f.parts[0].draw.some(line=>line.endsWith(' Line')))
})
test('media only binds available transport commands and real timelines',()=>{
  const p=provider('en')
  const controls=data=>p.paint({surface:{top:40,page:'media',data:{...pages.media,...data}}}).controls.map(c=>c.bind)
  const live=controls({transport:[false,true,false],duration:0})
  assert.ok(live.includes('media.1') && live.includes('mute'))
  assert.ok(!live.includes('media.0') && !live.includes('media.2') && !live.includes('seek'))
  assert.ok(!controls({seek:false,duration:210}).includes('seek'))
  const locked=p.paint({surface:{top:40,page:'media',data:{...pages.media,seek:false}}})
  const lock=locked.body.find(op=>op.includes(' E72E ')).split(' ')
  const track=locked.body.find(op=>op.startsWith('rect 78 ')).split(' ')
  assert.ok(Number(track[1])+Number(track[3]) < Number(lock[1]))
  const unavailable=p.paint({surface:{top:40,page:'media',data:{...pages.media,duration:0}}})
  assert.match(unavailable.body.join(' '),/Duration unavailable/)
  const legacy=controls({})
  assert.ok(['media.0','media.1','media.2','seek'].every(k=>legacy.includes(k)))
})
test('timed words replace only the active row on a capable host',()=>{
  const p=provider('zh')
  const draw=(motion,wordLine,line=1)=>p.paint({surface:{top:40,page:'media',motion,data:{
    ...pages.media,wordLine,line,lyrics:['before-row','active-row','after-row']}}})
  const f=draw(1,true)
  const layer=f.layers.find(l=>l.source==='media.words')
  assert.equal(layer.color,'#94CFFF')
  assert.ok(layer && layer.x>=0 && layer.x+layer.w<=440 && layer.y>=40 && layer.y+layer.h<=40+f.bodyHeight)
  assert.match(f.body.join(' '),/before-row.*after-row/)
  assert.doesNotMatch(f.body.join(' '),/active-row/)
  for(const old of [draw(0,true),draw(1,false),draw(1,true,null)]){
    assert.match(old.body.join(' '),/active-row/)
    assert.ok(!old.layers?.some(l=>l.source==='media.words'))
  }
})
test('lyrics loading, missing, hidden and synced are distinct',()=>{
  const p=provider('zh')
  const draw=(lyricsPending,lyrics=[])=>p.paint({surface:{top:40,page:'media',data:{...pages.media,lyricsPending,lyrics}}}).body.join(' ')
  assert.match(draw(true),/正在查找歌词/)
  assert.match(draw(false),/暂无同步歌词/)
  assert.doesNotMatch(draw(null),/歌词/)
  assert.doesNotMatch(draw(false,['one','two']),/暂无同步歌词/)
  assert.match(draw(false,['one','two']),/two/)
})
test('compact music defaults to title and artist and respects saved choices',()=>{
  const part={kind:'media',w:240,h:32,text:'Track - Artist',title:'Track',lyric:'Line'}
  const state={expanded:false,surface:{chrome:1,page:'media',parts:[part]}}
  for(const [show,label] of [[undefined,'Track - Artist'],['{music}','Track - Artist'],['{title}','Track'],['{lyric}','Line']]){
    const draw=provider('zh',{show}).paint(state).parts[0].draw
    assert.ok(draw.some(line=>line.endsWith(' '+label)),draw.join(' '))
  }
})
test('preview handles four slots, empty slots and sensor progress',()=>{
  const p=provider('zh')
  const s={chrome:1,context:{preview:true},page:'home',parts:[{kind:'home',w:300,h:32}]}
  const small=p.paint({expanded:false,surface:{...s,idle:['08:30','周四','CPU 6%','内存 20%']}})
  assert.equal(small.parts[0].draw.filter(l=>l.startsWith('text') || l.startsWith('bold')).length,4)
  assert.doesNotMatch(p.paint({expanded:false,surface:s}).parts[0].draw.join(' '),/NaN|undefined/)
  const sensor=p.paint({expanded:false,surface:{...s,sensor:{w:120},parts:[{kind:'timer',w:110,h:30,left:50,total:100}]}})
  assert.ok(sensor.sensor.at(-1).startsWith('rect 10 1.5 50 '))
})

test('Home and idle layouts use the same visible slots, with no fallback date',()=>{
  assert.match(manifest,/^opt_home_slots=1$/m)
  assert.match(manifest,/^when=left:layout=1,2,4$/m)
  assert.match(manifest,/^when=right:layout=2,4$/m)
  assert.match(manifest,/^when=third,fourth:layout=4$/m)
  const providerHome=provider('zh')
  for(const count of [0,1,2,4]){
    const slots=['周一','CPU 3%','内存 72%','85%'].slice(0,count)
    const home=providerHome.paint({surface:{page:'home',homeSlots:slots,data:pages.home,typography:true}})
    const pill=providerHome.paint({expanded:false,surface:{chrome:1,page:'home',idle:slots,parts:[{kind:'home',w:300,h:32}]}})
    for(const label of slots){
      assert.ok(home.body.some(o=>o.endsWith(' '+label)))
      assert.ok(pill.parts[0].draw.some(o=>o.endsWith(' '+label)))
    }
    assert.ok(!home.body.some(o=>o.endsWith(' '+pages.home.date) || o.endsWith(' '+pages.home.clock)))
  }
})
test('custom backgrounds apply to both sizes without losing zero or changing legacy defaults',()=>{
  for(const expanded of [true,false]) {
    const paint=settings=>provider('en',settings).paint({expanded,surface:{motion:1,page:'home',data:pages.home}})
    const custom=paint({look:'3',bg_alpha:'45%',bg_color:' #123abc '})
    assert.equal(custom.opacity,.45)
    assert.equal(custom.bg,'#123abc')
    assert.equal(custom.blend,false)
    assert.equal(paint({bg_alpha:'0'}).opacity,0)
    assert.equal(paint({look:'1',bg_alpha:' '}).opacity,.74)
    assert.equal(paint({look:'3',bg_alpha:'bad'}).opacity,.62)
    assert.equal(paint({bg_color:'not-a-color'}).bg,'#000000')
    assert.equal(paint({bg_alpha:'125'}).opacity,1)
  }
})
test('notification removal is separate from opening, and clear only appears for multiple rows',()=>{
  assert.match(manifest,/^opt_note_actions=1$/m)
  for(const lang of ['zh','en']){
    const island=provider(lang)
    const paint=(count,canDismiss)=>island.paint({surface:{chrome:1,motion:1,page:'notifications',top:40,
      data:{allowed:true,canDismiss,items:Array.from({length:count},()=>pages.notifications.items[0])}}})
    for(const n of [0,1,5]){
      const f=paint(n,true)
      assert.equal(f.controls.filter(c=>c.bind==='clear').length,n>1 ? 1 : 0)
      assert.equal(f.controls.filter(c=>c.bind.startsWith('remove.')).length,n)
      for(let i=0;i<n;i++){
        const row=f.controls.find(c=>c.bind==='note.'+i)
        const del=f.controls.find(c=>c.bind==='remove.'+i)
        assert.ok(row.x+row.w<=del.x && del.y>=row.y && del.y+del.h<=row.y+row.h)
        assert.ok(del.y+del.h<=f.bodyHeight)
      }
      const legacy=paint(n,false)
      assert.ok(legacy.controls.every(c=>c.bind.startsWith('note.')))
    }
  }
})
test('light backgrounds use dark text in the pill and on the home page',()=>{
  const island=provider('zh',{bg_color:'#FFFFFF'})
  const surface={motion:1,chrome:1,page:'home',data:pages.home,homeSlots:['08:05'],idle:['08:05'],parts:[{kind:'home',w:160,h:32}]}
  assert.ok(island.paint({surface}).body.some(o=>o.endsWith('#141820 08:05')))
  assert.ok(island.paint({expanded:false,surface}).parts[0].draw.some(o=>o.endsWith('#141820 08:05')))
})
test('stopwatch and countdown labels stay centred as the digits change',()=>{
  const p=provider('zh')
  for(const kind of ['timer','watch']){
    const labels=[610,611,612].map(t=>{
      const slot={kind,w:90,h:32,elapsed:t,left:t,total:900}
      const f=p.paint({expanded:false,surface:{chrome:1,page:kind,parts:[slot]}})
      return f.parts[0].draw.at(-1)
    })
    assert.ok(labels.every(o=>o.includes(' 12 c ')))
    assert.equal(new Set(labels.map(o=>o.split(' ').slice(0,-1).join(' '))).size,1)
  }
})
test('modules are enabled by default and options fit the provider setting budget',()=>{
  const fields=manifest.split(/\r?\n/).filter(l=>l.startsWith('set='))
  assert.ok(fields.length<=64)
  for(const key of ['show_music','show_timer','show_watch','show_files','show_audio','show_notes','forecast']) {
    assert.ok(fields.some(l=>l.startsWith('set='+key+' ') && l.endsWith('switch 1')))
    assert.ok(manifest.includes('opt_'+(key==='forecast'?'show_weather':key)+'={@'+key+'}'))
    assert.ok(manifest.includes('set.en='+key+' '))
  }
  assert.match(manifest,/^opt_offset=\{@offset\}$/m)
  assert.match(manifest,/^opt_lyric_width=\{@lyric_width\}$/m)
})
test('API 11 notification settings and native controls fit both alert layouts',()=>{
  assert.match(manifest,/^api=11$/m)
  for (const k of ['note_mode','note_time','note_hover','note_count','note_glow','headset']) {
    assert.ok(manifest.includes('={@'+k+'}'))
    for (const prefix of ['set','set.en']) assert.ok(manifest.includes(prefix+'='+k+' |'))
  }
  for (const tip of [true,false]) {
    const f=provider('zh').paint({expanded:tip,width:tip?440:272,height:56,
      surface:{chrome:1,page:'home',alert:{kind:'message',tip,h:32,sub:true,reserve:68,stack:tip?0:10}}})
    for (const r of [f.alert.title,f.alert.sub,f.alert.icon]) {
      assert.ok(r.w>0 && r.h>0 && r.x+r.w<=(tip?348:204) && r.y+r.h<=(tip?32:46))
    }
  }
})
test('headset cells retain zero and omit unknown values without moving output bindings',()=>{
  for(const lang of ['zh','en']) for(const width of [380,440,720]) {
    const paint=battery=>provider(lang).paint({width,surface:{chrome:1,page:'audio',top:40,
      data:{volume:.3,items:[{name:'out',on:true}],headset:{name:'My AirPods',battery}}}})
    const f=paint({left:{level:0},right:{level:100},case:{level:30,charging:true}})
    assert.equal(f.bodyHeight,144)
    assert.equal(f.controls.find(c=>c.bind==='output.0').y,106)
    assert.equal(f.body.filter(op=>op.startsWith('ring ')).length,6)
    assert.ok(f.body.some(op=>op.endsWith(' 0%')) && f.body.some(op=>op.includes(' E945 ')))
    assert.ok(!paint({}).body.some(op=>op.startsWith('ring ')))
    assert.equal(paint({single:{level:80}}).body.filter(op=>op.startsWith('ring ')).length,2)
    const alert=provider(lang).paint({expanded:false,width:260,height:46,surface:{chrome:1,page:'home',
      alert:{kind:'message',sub:true,headset:0}}}).alert
    assert.ok(alert.draw.some(op=>op.startsWith('ring ')))
  }
})
test('DeskGlaze 0.2.8 keeps all 48 settings, compact text history and original control positions',()=>{
  const fields=[...manifest.matchAll(/^set=(\w+)\s*\|/gm)].map(m=>m[1])
  assert.equal(fields.indexOf('hist_img'),48)
  assert.ok(fields.slice(0,48).includes('hist'))
  const items=Array.from({length:6},(_,i)=>({index:6+i,text:'legacy '+i,pinned:i===0,transform:i===2}))
  for(const width of [440,520]){
    const f=provider('zh').paint({width,surface:{chrome:1,motion:1,page:'clipboard',top:40,
      data:{items,at:1,total:2}}})
    assert.equal(f.bodyHeight,134)
    assert.ok(!f.layers?.length)
    assert.ok(!f.body.some(op=>op.endsWith(' 17 17 5 #FFFFFF1A')))
    for(const [i,c] of items.entries()){
      const card=f.controls.find(h=>h.bind==='copy.'+c.index)
      const column=(width-32)/2
      assert.deepEqual([card.x,card.y,card.w,card.h],[16+(i%2)*column,30*Math.floor(i/2),column-74,27])
      assert.ok(f.body.some(op=>op.endsWith(' '+c.text)))
      for(const [n,action] of ['remove','pin',...(c.transform?['transform']:[])].entries()){
        const tool=f.controls.find(h=>h.bind===action+'.'+c.index)
        assert.deepEqual([tool.x,tool.y,tool.w,tool.h],[card.x+column-24*(n+1)-3,card.y,22,27])
      }
    }
    assert.equal(f.controls.find(h=>h.bind==='clear').y,90)
  }
})

test('clipboard page renders image layers, dim subtitles, color swatches, two-line text and legacy items',()=>{
  assert.match(manifest,/^flash_hist_img=\{@hist_img\}$/m)
  assert.match(manifest,/^set=hist \| 记录复制过的文字（只在内存里） \| switch 1$/m)
  assert.match(manifest,/^set\.en=hist \| Remember copied text \(memory only\) \| switch 1$/m)
  assert.match(manifest,/^set=hist_img \| .*图片.* \| switch 0$/m)
  assert.match(manifest,/^set\.en=hist_img \| .*images.* \| switch 0$/m)
  assert.match(manifest,/^when=hist_img:hist=1$/m)
  const items=[
    {index:0,image:true,w:1920,h:1080,label:'图片',dim:'1920 × 1080',text:'图片 · 1920 × 1080',pinned:true,transform:false},
    {index:1,text:'#0A84FF',color:'#0A84FF',lines:['#0A84FF'],pinned:false,transform:true},
    {index:2,text:'第一行 第二行',lines:['第一行','第二行'],pinned:false,transform:false},
    {index:3,text:'legacy item',pinned:false,transform:false}
  ]
  const f=provider('zh').paint({width:520,surface:{chrome:1,motion:1,page:'clipboard',top:40,
    data:{items,at:0,total:2}}})
  assert.equal(f.bodyHeight,192)
  assert.equal(f.layers.length,1)
  assert.equal(f.layers[0].source,'clipboard.0')
  assert.equal(f.layers[0].radius,7)
  assert.ok(f.body.some(op=>op.endsWith(' 图片')))
  assert.ok(f.body.some(op=>op.endsWith(' 1920 × 1080')))
  assert.ok(!f.body.some(op=>op.includes('图片 · 1920')))
  assert.ok(f.body.some(op=>op.startsWith('rect ') && op.endsWith(' 14 14 4 #0A84FF')))
  assert.ok(f.body.some(op=>op.endsWith(' 第一行')) && f.body.some(op=>op.endsWith(' 第二行')))
  assert.ok(f.body.some(op=>op.endsWith(' legacy item')))
  assert.doesNotMatch(f.body.join('\n'),/NaN|undefined/)
  const fallback=provider('en').paint({width:440,surface:{chrome:1,motion:0,page:'clipboard',top:40,
    data:{items:[items[0],items[3]],at:0,total:1}}})
  assert.ok(!fallback.layers?.length)
  assert.ok(fallback.body.some(op=>op.includes(' EB9F ')))
  assert.doesNotMatch(fallback.body.join('\n'),/NaN|undefined/)
})

test('clipboard page renders 1-6 quick-pick keycap badges only in Win+V mode',()=>{
  const items=[
    {index:0,text:'first entry',pinned:true,transform:false},
    {index:1,text:'second entry',pinned:false,transform:true},
    {index:2,text:'third entry',pinned:false,transform:false}
  ]
  const winv=provider('zh').paint({width:520,surface:{chrome:1,motion:1,page:'clipboard',top:40,
    data:{items,at:0,total:1,winv:true}}})
  for (const n of ['1','2','3']) {
    assert.ok(winv.body.some(op=>op.endsWith(' '+n)))
  }
  assert.equal(winv.body.filter(op=>op.endsWith(' 17 17 5 #FFFFFF1A')).length,3)
  assert.doesNotMatch(winv.body.join('\n'),/NaN|undefined/)
  const normal=provider('en').paint({width:440,surface:{chrome:1,motion:1,page:'clipboard',top:40,
    data:{items,at:0,total:1,winv:false}}})
  assert.equal(normal.body.filter(op=>op.endsWith(' 17 17 5 #FFFFFF1A')).length,0)
  assert.ok(normal.body.some(op=>op.endsWith(' first entry')))
  assert.doesNotMatch(normal.body.join('\n'),/NaN|undefined/)
})

test('Win+V numbers and thumbnails use page slots while copy actions keep full history indices',()=>{
  const items=Array.from({length:6},(_,i)=>i%2
    ? {index:6+i,text:'entry '+i}
    : {index:6+i,image:true,label:'Image',dim:'1920 × 1080'})
  for(const width of [440,520]){
    const f=provider('en').paint({width,surface:{chrome:1,motion:1,page:'clipboard',top:40,
      data:{items,at:1,total:2,winv:true}}})
    assert.deepEqual([...f.layers.map(l=>l.source)],['clipboard.0','clipboard.2','clipboard.4'])
    const cards=f.controls.filter(c=>c.bind.startsWith('copy.'))
    assert.deepEqual([...cards.map(c=>c.bind)],items.map(c=>'copy.'+c.index))
    cards.forEach((card,i)=>{
      assert.ok(f.body.some(op=>op.includes(' 17 17 ') && op.endsWith(' '+(i+1))))
      if(!items[i].image) return
      const layer=f.layers.find(l=>l.source==='clipboard.'+i)
      assert.ok(layer.x>=card.x+23 && layer.x+layer.w<card.x+card.w-50)
    })
  }
})

test('legacy hosts keep their original settings and store update notes fit both locales',()=>{
  assert.doesNotMatch(manifest,/^set(?:\.en)?=hist_files\b/m)
  for(const prefix of ['news=', 'news.en=']){
    const lines=manifest.split(/\r?\n/).filter(line=>line.startsWith(prefix))
    assert.ok(lines.length>0 && lines.length<=6)
  }
})

test('search and filters stay usable with zero results, file history requires opting in',()=>{
  assert.match(manifest,/^clip_files_set=hist_files \| .*文件.* \| switch 0$/m)
  assert.match(manifest,/^clip_files_set\.en=hist_files \| .*files.* \| switch 0$/m)
  assert.match(manifest,/^flash_hist_files=\{@hist_files\}$/m)
  assert.match(manifest,/^when=hist_files:hist=1$/m)
  for(const lang of ['zh','en']){
    const p=provider(lang)
    const data={filter:1,hasQuery:true,editing:true,filesEnabled:false,winv:false,items:[],total:1,at:0}
    const f=p.paint({surface:{page:'clipboard',top:40,data}})
    assert.deepEqual([...f.controls.map(c=>c.bind)],['find','reset','filter.0','filter.1','filter.2','filter.4'])
    assert.ok(f.body.some(op=>op.endsWith(lang==='zh'?'没有匹配记录':'No matches')))
    assert.ok(!f.controls.some(c=>c.bind.includes('clear')))
  }
})

test('file groups, filtered history indices, image slots and confirmation fit the panel',()=>{
  for(const lang of ['zh','en']) for(const width of [440,520,720]){
    const p=provider(lang)
    const items=[{index:1,files:3,text:'Report.pdf'},{index:4,image:true,label:'Photo',dim:'400 × 300'},
      ...[8,11,12,16].map(index=>({index,text:'Text',transform:true}))]
    const data={filter:0,filesEnabled:true,winv:true,items,total:2,at:1,canClear:true}
    const paint=extra=>p.paint({width,surface:{page:'clipboard',top:40,chrome:1,motion:1,data:{...data,...extra}}})
    const f=paint({})
    assert.ok(f.controls.some(c=>c.bind==='filter.3'))
    assert.ok(f.controls.some(c=>c.bind==='askclear'))
    assert.ok(!f.controls.some(c=>c.bind==='clear'||c.bind==='confirmclear'))
    assert.ok(f.body.some(op=>op.endsWith('Report.pdf')))
    assert.ok(f.body.some(op=>op.endsWith(lang==='zh'?'3 个文件':'3 files')))
    assert.equal(f.layers[0].source,'clipboard.1')
    assert.equal(f.layers[0].y,f.controls.find(c=>c.bind==='copy.4').y+44)
    for(const item of items) assert.ok(f.controls.some(c=>c.bind==='copy.'+item.index))
    const armed=paint({confirmClear:true})
    assert.ok(armed.controls.some(c=>c.bind==='confirmclear'))
    assert.ok(!armed.controls.some(c=>c.bind==='askclear'))
    assert.ok(armed.body.some(op=>op.endsWith('#C62537')))
    assert.ok(armed.body.some(op=>op.endsWith(lang==='zh'?'清除未固定项':'Clear unpinned')))
    const scoped=paint({confirmClear:true,hasQuery:true})
    assert.ok(scoped.body.some(op=>op.endsWith(lang==='zh'?'清除匹配的未固定项':'Clear unpinned matches')))
    for(const frame of [f,armed,scoped]){
      assert.ok(frame.controls.length<=64 && frame.body.length<=128)
      for(const r of frame.controls) assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=width+.01&&r.y+r.h<=frame.bodyHeight)
    }
    assert.ok(!paint({filter:4,canClear:false}).controls.some(c=>c.bind.includes('clear')))
  }
})
