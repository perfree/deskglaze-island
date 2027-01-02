// Provider surface. The host keeps the original activity canvas and panel.
// All text entering the canvas is a single, bounded command argument.
const en = desk.lang === 'en'
const tr = (zh, english) => en ? english : zh
const clean = value => String(value ?? '').replace(/[;\r\n\t]/g, ' ').slice(0, 160)
function clock(seconds) {
  const n = Math.max(0, Math.floor(seconds || 0))
  const pad = x => String(x).padStart(2, '0')
  return (n >= 3600 ? Math.floor(n / 3600) + ':' : '') + pad(Math.floor(n / 60) % 60) + ':' + pad(n % 60)
}

function localCalendar() {
  const date=new Date()
  return {year:date.getFullYear(),month:date.getMonth()+1,day:date.getDate(),weekday:date.getDay()}
}

// Public chrome v1. Coordinates are local to each slot.
const pageInfo = {
  home:['E80F','首页','Home'], timer:['E916','计时器','Timer'], watch:['EC92','秒表','Stopwatch'],
  media:['E8D6','正在播放','Now playing'], jobs:['E896','任务进度','Progress'],
  files:['E8B7','文件中转站','Files'], devices:['E720','设备','Devices'],
  audio:['E767','音量','Audio'], notifications:['EA8F','通知','Notifications'],
  weather:['E706','天气','Weather'],
  clipboard:['E77F','剪贴板','Clipboard'], activity:['EA86','活动','Activity']
}
const symbol = p => p.icon && p.icon!=='0' ? p.icon : pageInfo[p.kind]?.[0] || 'EA86'
const box = (x,y,w,h) => ({x,y,w,h})

// The canvas has no text measurement API. Leave some room for wide Latin glyphs
// and keep the two text boxes separate even when the font differs.
function lineWidth(text,size) {
  let em=0
  for (const c of text) {
    if (' ilI.,!\'|'.includes(c)) em+=.35
    else if (c.charCodeAt(0)>255 || 'MWmw@%'.includes(c)) em+=1
    else em+=.65
  }
  return Math.ceil(em*size)+2
}

function compact(p,idle,accent,dot,motion,root,tone,light) {
  const fg=light?'#141820':'fg', secondary=light?'#434954':'fg2'
  const {w,h,kind}=p
  const draw=[], slot={draw}
  if (!dot && p.canvas) return slot
  if (!dot && kind==='home') {
    // Reserve space proportionally so a short clock never crowds out the date.
    const items=idle?.length ? idle : [tr('打开概览','Overview')]
    const weights=items.map(str=>Array.from(str).reduce((sum,c)=>sum+(c.charCodeAt(0)>255?1.8:1),0))
    const unit=Math.max(1,w-20)/weights.reduce((n,v)=>n+v+2,0)
    let x=10
    items.forEach((label,i)=>{
      const width=(weights[i]+2)*unit
      if(i) draw.push(['rect',x-.5,h*.32,1,h*.36,.5,'track'].join(' '))
      draw.push([i===0?'bold':'text',x,0,width,h,12,'c',fg,clean(label)].join(' '))
      x+=width
    })
    return slot
  }
  let label=p.text, color=p.color||accent, progress=p.value==null ? null : p.value/100
  // The host measures the slot with the resolved opt_music setting, even during a provider reload.
  const display=p.musicDisplay || desk.settings.show
  const lyrics=display==='{lyric}'
  if (kind==='media') {
    if (display==='{title}') label=p.title || label
    else if (lyrics) label=p.lyric || p.title || label
  } else if (kind==='timer') {
    label=clock(p.left)
    color='#FFAC53'
    progress=p.left/Math.max(1,p.total)
  } else if (kind==='watch') {
    label=clock(p.elapsed)
    color='#FFAC53'
  } else if (kind==='files' && p.count!=null) {
    label=tr(p.count+' 个文件',p.count+' files')
  } else if (kind==='devices') {
    color=p.camera ? '#58DE98' : '#FFAC53'
  } else if (kind==='jobs') {
    color=p.state===4 ? '#FF726B' : p.state===8 ? '#FFCD54' : '#58DE98'
    progress=p.progress
  }
  const cy=h/2, cx=dot ? cy : cy+2
  const leading=dot || kind!=='activity' || (p.icon && p.icon!=='0') || progress!=null
  const radius=dot ? 8 : Math.min(10,cy-4)
  if (kind==='media' && p.cover) {
    const size=dot ? Math.min(w,h) : h-8
    const rect=box(cx-size/2,cy-size/2,size,size)
    if (motion) (root || slot).layers=[artwork(rect,dot ? size/2 : size/4)]
    else slot.cover=rect
  } else if (progress!=null && progress>=0) {
    draw.push('ring '+cx+' '+cy+' '+radius+' 2.3 1 #FFFFFF30',
              'ring '+cx+' '+cy+' '+radius+' 2.3 '+Math.min(1,progress)+' '+color)
  } else if (leading) {
    const size=dot ? 12 : 15
    const icon=p.camera ? 'E714' : symbol(p)
    draw.push(['icon',cx-size/2,cy-size/2,size,icon,color].join(' '))
  }
  if (dot) return slot
  const x=leading ? h+1 : 12
  let end=w-8
  if (kind==='media' && p.meter) {
    end=w-36
    const rect=box(w-30,h*.23,19,h*.54)
    if (motion) (slot.layers ||= []).push({...rect,source:'media.meter',color:playbackColor(p.tone || tone,accent)})
    else slot.meter=rect
  } else if (kind==='jobs' && progress>=0) {
    end-=42
    draw.push(['bold',end,0,42,h,12,'r',color,Math.round(progress*100)+'%'].join(' '))
  }
  if (kind==='media' && lyrics && label) {
    const width=Math.max(1,end-x), mid=Math.floor(h/2)
    const style=desk.settings.lyricstyle, text=clean(label), artist=clean(p.artist).trim()
    // The host highlights only the first bold, left-aligned lyric. Keep the
    // artist in a separate command so it stays fixed during playback.
    if (artist && style!=='1' && style!=='3' && h>=26) {
      draw.push(['bold',x,mid-14,width,15,12,'l',fg,text].join(' '),
                ['text',x,mid+1,width,12,10,'l',secondary,artist].join(' '))
    } else {
      let aw=0
      if (style==='3' && artist) {
        const reserve=Math.min(Math.floor(width*.4),lineWidth(artist,10))
        if (lineWidth(text,12.5)+6+reserve<=width) aw=reserve
      }
      draw.push(['bold',x,0,aw ? width-aw-6 : width,h,12.5,'l',fg,text].join(' '))
      if (aw) draw.push(['text',end-aw,0,aw,h,10,'r',secondary,artist].join(' '))
    }
    return slot
  }
  const timed=kind==='watch' || kind==='timer'
  if (timed) label=label.replace(/^0(?=\d:)/,'')
  if (label) draw.push([timed?'bold':'text',x,0,Math.max(end-x,1),h,timed?12:12.5,timed?'c':'l',timed?color:fg,clean(label)].join(' '))
  return slot
}

function shell(frame,s,accent,light) {
  const {surface:v,width:w}=s
  if (v.sensor) {
    const {w=120,h=6,stroke=3,opacity}=v.sensor
    const width=w-20, y=(h-stroke)/2
    const color=c=>opacity==null ? c : c.slice(0,7)+Math.round(opacity*255).toString(16).padStart(2,'0')
    const line=(length,c)=>['rect',10,y,length,stroke,stroke/2,color(c)].join(' ')
    frame.sensor=[]
    if (opacity==null) frame.sensor.push(['rect',9,y-.5,width+2,stroke+1,(stroke+1)/2,'#00000057'].join(' '))
    frame.sensor.push(line(width,'#BDC3CE'))
    const live=(v.parts||[]).filter(p=>p.kind!=='home' && !v.context?.passing)
    if (live.length && desk.settings.line_style!=='gray') {
      const item=live[0]
      const progress=item.kind==='timer' ? (item.left??0)/Math.max(item.total??1,1) : item.progress ?? (item.value??100)/100
      const done=Math.max(4,width*Math.min(1,progress))
      // A translucent fill over a translucent track would double the requested opacity.
      if (opacity!=null) {
        frame.sensor=[]
        if (width>done) frame.sensor.push(['rect',10+done,y,width-done,stroke,stroke/2,color('#BDC3CE')].join(' '))
      }
      frame.sensor.push(line(done,item.color||accent))
    }
  }
  frame.context=[
    {bind:'publisher',when:'publisher'}, {bind:'sep',when:'publisher'},
    {bind:'lead',text:tr('固定为主活动','Keep as main activity')},
    {bind:'leave',when:'publisher',text:tr('不在灵动岛显示','Hide from island')},
    {bind:'hush',when:'media',text:tr('隐藏此应用的播放','Hide playback from this app')},
    {bind:'hush',when:'jobs',text:tr('隐藏此应用的进度','Hide progress from this app')},
    {bind:'pages',text:tr('全部活动','All activities')},
    {bind:'sep',when:'system'}, {bind:'provider',when:'system'}
  ]
  if (v.alert) {
    // Keep notification content and actions in native slots.
    const {level,sub,tip,reserve=0,stack=0,headset}=v.alert
    const h=tip?v.alert.h:s.height-stack, width=(tip?w-24:w)-reserve
    const size=Math.min(h-6,30), draw=[]
    if (tip) draw.push(['rect',0,0,width,h,14,'#FFFFFF18'].join(' '))
    const alert=frame.alert={draw,icon:box(8,(h-size)/2,size,size),title:box(44,0,width-52,h)}
    if (headset!=null) {
      const r=Math.min(17,h/2-2), x=24
      alert.icon=box(x-r+3,h/2-r+3,2*r-6,2*r-6)
      draw.push('ring '+x+' '+(h/2)+' '+r+' 2 1 #FFFFFF30',
        'ring '+x+' '+(h/2)+' '+r+' 2 '+(headset/100)+' '+(headset<=20?'#FF887D':accent))
    }
    if (level!=null) {
      const bar=width-99
      draw.push(['rect',42,h/2-2.5,bar,5,2.5,'#FFFFFF32'].join(' '))
      if(level>0) draw.push(['rect',42,h/2-2.5,bar*level,5,2.5,accent].join(' '))
      alert.title=box(width-49,0,47,h)
    } else if (sub) {
      const split=Math.round(width*.45)
      alert.title=tip?box(42,0,split-50,h):box(46,h/2-18,width-56,18)
      alert.sub=tip?box(split,0,width-split-10,h):box(46,h/2,width-56,17)
    }
  }
  if (!s.expanded) {
    // Only one compact slot shares the island origin. Side slots and dots stay local.
    const motion=v.motion===1
    const root=v.parts?.length===1 && !v.alert && !v.sensor ? frame : null
    frame.parts=(v.parts||[]).map(p=>compact(p,v.idle,accent,false,motion,root,v.tone,light))
    frame.dots=(v.dots||[]).map(p=>compact(p,v.idle,accent,true,motion))
    return
  }
  const pages=v.pages||[], nav=frame.nav=[], hits=frame.navHits=[]
  frame.labels=pages.map(p=>p.name || pageInfo[p.kind]?.[en?2:1] || p.kind)
  const active=pages.find(p=>p.selected)
  const tab=(x,width,icon,bind,on=false,live=false,label='')=>{
    if(on) nav.push(['rect',x,6,width,28,14,accent+'24'].join(' '))
    nav.push(['icon',label?x+9:x+(width-14)/2,13,14,icon,on?accent:light?'#434954':'#C3C6CE'].join(' '))
    if(label) nav.push(['bold',x+29,6,width-35,28,12,'l',accent,clean(label)].join(' '))
    if(live && !on) nav.push(['circle',x+width-6,10,2,accent].join(' '))
    hits.push({x,y:5,w:width,h:30,bind})
  }
  let right=w-12
  tab(right-=30,30,'E713','prefs')
  tab(right-=30,30,v.kept?'E77A':'E718','keep',v.kept)
  if (active?.panel) tab(right-=30,30,'E8A7','panel')
  const extra=active && v.context ? (en?88:72) : 0
  const step=36, capacity=Math.max(2,Math.floor((right-18-extra)/step))
  const more=pages.length>capacity
  const visible=pages.slice(0,more?capacity-1:capacity)
  if (more && active && !visible.includes(active)) visible[visible.length-1]=active
  let x=12
  for(const page of visible) {
    const width=step+(page.selected?extra:0)
    tab(x,width-2,symbol(page),'page.'+page.index,page.selected,page.active,page.selected && extra ? frame.labels[page.index] : '')
    x+=width
  }
  if(more) tab(x,step-2,'E712','pages')
  else if (v.battery && right-x>=48)
    nav.push(['text',x,0,right-x-7,40,11.5,'r','#A6A8AE',v.battery.level+'%'].join(' '))
}

// Lift dark cover colors enough to keep the playback controls legible.
function playbackColor(tone,accent) {
  if (!/^#[0-9a-f]{6}$/i.test(tone)) return accent
  const rgb=tone.slice(1).match(/../g).map(c=>parseInt(c,16))
  const light=rgb[0]*.213+rgb[1]*.715+rgb[2]*.072
  const lift=light<150 ? (150-light)/(255-light) : 0
  return '#'+rgb.map(n=>Math.round(n+(255-n)*lift).toString(16).padStart(2,'0')).join('')
}
// Both snapshots describe their own endpoint. No per-frame JS or media paths.
function artwork(rect,radius) {
  return {...rect,id:'album',source:'media.art',radius,follow:true,
    draw:['rect 0 0 24 24 5 #353945','icon 6 6 12 E8D6 #F1F3FA']}
}
function presentation(frame,s) {
  const v=s.surface
  if (v?.motion!==1) return
  const slow=desk.settings.motion==='220,40,450,19'
  const spring=desk.settings.bounce!=='0'
  frame.transition={
    open:{ms:slow?380:270,curve:spring?'spring':'out'},
    close:{ms:slow?320:215,curve:'out'},
    resize:{ms:slow?280:180,curve:'out'},
    page:{ms:slow?210:150,curve:'out'},
    split:0.42,lift:8,blend:0.34
  }
  frame.bg='#000000'
  frame.opacity=1
  frame.blend=true
  if (v.context) {
    frame.transition.resize.ms=slow?285:205
    frame.transition.page.ms=slow?220:165
    frame.transition.lift=6
  }
  if (desk.settings.look==='1') {
    frame.bg='#16161A'
    frame.opacity=0.74
  } else if (desk.settings.look==='2' && v.tone) {
    const tint=hex=>Math.round(5+0.3*parseInt(hex,16)).toString(16).padStart(2,'0')
    frame.bg='#'+v.tone.slice(1).match(/../g).map(tint).join('')
  } else if (desk.settings.look==='3') {
    frame.bg='#16161A'
    frame.opacity=0.62
    frame.blend=false
  }
  const custom=String(desk.settings.bg_color ?? '').trim()
  const alpha=String(desk.settings.bg_alpha ?? '').trim().replace(/%$/,'').trim()
  if (/^#?[0-9a-f]{6}$/i.test(custom)) {
    frame.bg='#'+custom.slice(-6)
    frame.blend=false
  }
  if (/^\d+(\.\d+)?$/.test(alpha)) {
    frame.opacity=Math.min(100,Number(alpha))/100
    frame.blend=false
  }
}

function paint(s) {
  const surface = s.surface || {}
  const frame = {rev: s.rev, body: [], controls: []}
  const w = s.width, h = s.height, data = surface.data
  presentation(frame,s)
  const rgb=frame.bg?.slice(1).match(/../g)?.map(c=>parseInt(c,16))
  const light=rgb && rgb[0]*.213+rgb[1]*.715+rgb[2]*.072>=150
  const ink=light?'#141820':'#F9FAFC', dim=light?'#434954':'#A6A8AE'
  const accent=light?'#17548F':surface.accent || '#94CFFF'
  const text = (x,y,width,height,size,align,color,label,bold=false) =>
    frame.body.push([bold && surface.typography ? 'bold' : 'text',x,y,width,height,size,align,color,clean(label)].join(' '))
  const rect = (x,y,width,height,radius,color) =>
    frame.body.push(['rect',x,y,width,height,radius,color].join(' '))
  const icon = (x,y,size,code,color=ink) =>
    frame.body.push(['icon',x,y,size,code,color].join(' '))
  const hit = (x,y,w,h,bind) => frame.controls.push({x,y,w,h,bind})
  function button(x,y,bw,bh,label,bind,on=false) {
    rect(x,y,bw,bh,Math.min(bh/2,12),on ? accent : light ? '#00000014' : '#FFFFFF1D')
    text(x,y,bw,bh,12,'c',on ? (light?'#FFFFFF':'#0C1017') : ink,label,on)
    hit(x,y,bw,bh,bind)
  }
  function group(x,y,width,items,height=30) {
    const bw = (width - 5*(items.length-1))/items.length
    items.forEach(([label,bind,on],i) => button(x+(bw+5)*i,y,bw,height,label,bind,on))
  }
  function track(x,y,width,value,color=accent) {
    rect(x,y,width,4,2,light?'#00000032':'#FFFFFF32')
    if (value > 0) rect(x,y,width*Math.min(value,1),4,2,color)
  }
  function pager(y) {
    if (!(data.total > 1)) return
    if (data.at > 0) button(16,y,30,26,'‹','leaf.0')
    text(46,y,56,26,11,'c',dim,(data.at+1)+' / '+data.total)
    if (data.at+1 < data.total) button(102,y,30,26,'›','leaf.1')
  }
  function empty(label) {
    text(16,8,w-32,32,13,'c',dim,label)
  }
  const current = s.activities.find(a => a.id === s.focus)
  // Each provider chooses its own visual layout.
  if (surface.chrome===1) shell(frame,s,accent,light)
  if (!surface.page) return frame
  if (s.expanded && surface.battery) frame.status = surface.battery.level+'%'
  if (!s.expanded) {
    if (!current && surface.page === 'home' && surface.idle?.length) {
      frame.compact = ['text 8 0 '+(w-16)+' '+h+' 12 c '+ink+' '+clean(surface.idle.join('    '))]
    }
    return frame
  }
  if (!data) return frame
  const top=surface.top+(frame.header?.length ? surface.header : 0)
  const d = data
  // Layout belongs to the provider. Keep page heights stable while paging.
  const rows = d.items?.length || 0
  // DeskGlaze 0.2.8 only sends index, text, pinned and transform. Keep its original rows and hit areas.
  const legacyClips = surface.page==='clipboard' && d.winv===undefined &&
    !d.items?.some(c=>c.image || c.lines || c.color)
  const clipRows = d.total>1 ? 3 : Math.ceil(rows/2)
  const heights = {
    home:130, media:Math.max(74,(d.lyrics?.length || 0)*24)+34,
    timer:62, watch:62, jobs:d.total>1 ? 252 : 8+42*rows,
    audio:44+32*rows+(d.headset?68:0), devices:84, drop:112,
    files:rows ? 46+(d.total>1 ? 2 : Math.ceil(rows/6))*78 : 92,
    clipboard:rows ? (legacyClips ? 44+clipRows*30 : 42+clipRows*50) : 64,
    notifications:surface.page==='notifications' && rows ?
      d.items.reduce((h,n)=>h+30+17*Math.max(1,n.lines.length),8)+(d.canDismiss && rows>1 ? 34 : 0) : 64
  }
  frame.bodyHeight = heights[surface.page]
  switch (surface.page) {
    case 'home': {
      const stats=surface.overview
      const offset=stats?82:0
      frame.bodyHeight+=offset
      const dayWidth = Math.min(36,(w-176)/7)
      // Keep longer dates on their own row when the calendar leaves too little space.
      if (Array.isArray(surface.homeSlots)) {
        const slots=surface.homeSlots.slice(0,4)
        const free=w-48-7*dayWidth
        const columns=slots.length>2 && slots.every(v=>lineWidth(v,11)<=(free-6)/2) ? 2 : 1
        const width=(free-6*(columns-1))/columns
        const row=54/Math.max(1,Math.ceil(slots.length/columns))
        slots.forEach((value,i)=>{
          const max=slots.length>2 ? 14 : i ? 13 : 30
          const size=Math.min(max,Math.floor(row*.85),Math.floor(width*10/lineWidth(value,10)))
          text(18+(i%columns)*(width+6),Math.floor(i/columns)*row,width,row,Math.max(11,size),'l',i?dim:ink,value,!i)
        })
      } else {
        text(18,0,136,36,31,'l',ink,d.clock,true)
        text(19,34,138,18,12,'l',dim,d.date)
      }
      // Centre the week on the user's calendar, including month/year boundaries.
      const today = d.calendar || localCalendar()
      const start = today.sundayFirst ? 0 : 1
      const col = (today.weekday-start+7)%7
      const days = en ? ['Su','Mo','Tu','We','Th','Fr','Sa'] : [...'日一二三四五六']
      for (let i=0;i<7;i++) {
        const day = (i+start)%7, x=w-18-(7-i)*dayWidth
        const date = new Date(Date.UTC(today.year,today.month-1,today.day+i-col)).getUTCDate()
        text(x,0,dayWidth,17,10.5,'c',day===0 || day===6 ? '#81838C':dim,days[day])
        if(i===col) frame.body.push('circle '+(x+dayWidth/2)+' 32.5 13.5 '+accent)
        text(x,19,dayWidth,27,12.5,'c',i===col?(light?'#FFFFFF':'#0B1018'):ink,date,i===col)
      }

      if (stats) {
        const cards=(surface.pages||[]).flatMap(p=>{
          const plugin=p.id && s.activities.find(a=>a.id===p.id)
          let value=stats[p.kind]
          if (p.kind==='activity') value=plugin?.text || (plugin?.value!=null?plugin.value+'%':null)
          if (p.kind==='audio' && stats.volume!=null) value=Math.round(stats.volume*100)+'%'
          if (value==null || value==='') return []
          if (p.kind==='timer' || p.kind==='watch') value=clock(value)
          return [{p,value,priority:plugin?.level==='urgent'?3:p.active?2:value && p.kind!=='audio'?1:0}]
        }).sort((a,b)=>b.priority-a.priority)
        const left=Math.round((w-40)*.43)
        rect(16,60,left,72,16,'#FFFFFF10')
        ;[[stats.cpu,'CPU','#67DDC5'],[stats.memory,tr('内存','RAM'),'#B9A5FF']].forEach(([value,label,color],i)=>{
          const cx=16+left*(.25+.5*i), cy=87
          frame.body.push('ring '+cx+' '+cy+' 19 3 1 #FFFFFF1C',
                          'ring '+cx+' '+cy+' 19 3 '+Math.min(1,value/100)+' '+color)
          text(cx-21,cy-11,42,22,11,'c',ink,value+'%',true)
          text(cx-36,109,72,18,11,'c',dim,label)
        })
        hit(16,60,left,72,'quick.5')
        const x=24+left, width=w-x-16
        cards.slice(0,2).forEach(({p,value},i)=>{
          const y=60+i*38
          rect(x,y,width,34,12,'#FFFFFF10')
          icon(x+10,y+10,14,symbol(p),p.active?accent:dim)
          const name=p.name || pageInfo[p.kind]?.[en?2:1]
          const labelWidth=en?84:68
          text(x+32,y,labelWidth,34,12,'l',ink,name,true)
          text(x+34+labelWidth,y,width-labelWidth-60,34,12,'r',dim,value)
          icon(x+width-18,y+12,10,'E76C',dim)
          hit(x,y,width,34,'page.'+p.index)
        })
        if (cards.length<2 && d.timers && stats.watch==null) {
          const y=60+38*cards.length
          rect(x,y,width,34,12,accent+'1F')
          text(x,y,width,34,12,'c',accent,tr('启动秒表','Start stopwatch'),true)
          hit(x,y,width,34,'watch')
        }
      }
      const step = d.timers ? Math.min(46,(w-184)/6) : (w-36)/6
      const actions = [
        ['E7ED',tr('勿扰','DND'),d.dnd], [d.muted?'E74F':'E767',tr('静音','Mute'),d.muted],
        ['E708',tr('深色','Dark'),d.dark], ['E7C5',tr('截图','Snip')],
        ['E72E',tr('锁屏','Lock')], ['E9D9',tr('监控','Stats')]
      ]
      actions.forEach(([code,label,on],i)=>{
        const x=16+step*(i+0.5)
        frame.body.push('circle '+x+' '+(79+offset)+' 18 '+(on ? accent : '#FFFFFF17'))
        icon(x-8,71+offset,16,code,on ? '#0B1018' : ink)
        text(x-step/2,100+offset,step,16,10.5,'c',dim,label)
        hit(x-18,61+offset,36,36,'quick.'+i)
      })
      if (d.timers) {
        const x=16+step*6+12, width=w-x-18, mid=x+width/2
        const presets=(width>=190 ? [5,10,25,45] : [5,25]).map(m=>[m+'m','timer.'+(m*60)])
        presets.push([tr('秒表','Watch'),'watch'])
        group(x,60+offset,width,presets,25)
        button(mid-64,91+offset,26,26,'−','minutes.0')
        button(mid-32,91+offset,64,26,d.minutes+tr(' 分钟',' min'),'timer.'+(d.minutes*60),true)
        button(mid+38,91+offset,26,26,'+','minutes.1')
      }
      break
    }
    case 'media': {
      const height = frame.bodyHeight-34
      const y = (height-74)/2
      if (surface.motion===1) {
        const tint=surface.tone || accent
        for (const pad of [7,5,3,1]) rect(18-pad,y,74+2*pad,74+pad/2,11+pad,tint+'17')
        frame.layers=[artwork(box(18,top+y,74,74),12)]
      }
      if (d.sourceIcon && frame.layers) frame.layers.push({...box(73,top+y+55,18,18),source:'media.source'})
      hit(18,y,74,74,'player')
      const hint = d.lyricsPending == null || d.lyrics.length ? '' : d.lyricsPending
        ? tr('正在查找歌词…','Looking for lyrics…') : tr('暂无同步歌词','No synced lyrics')
      const right = d.lyrics.length || hint ? Math.min(310,w*0.57) : w-16
      if (hint) text(right+4,y+25,w-right-20,24,12,'c',dim,hint)
      text(108,y,right-108,21,15,'l',ink,d.title,true)
      text(108,y+21,right-108,18,12,'l',dim,d.artist)
      const tint=light ? accent : playbackColor(surface.tone,accent)
      // Reserve the same space while paused so the buttons stay under the pointer.
      const meter=d.meter && frame.layers
      const step=meter ? Math.min(36,(right-129)/4) : 36
      if (meter && d.playing) frame.layers.push({...box(103+step*4,top+y+46,19,20),source:'media.meter',color:tint})
      ;['E892',d.playing?'E769':'E768','E893',d.muted?'E74F':'E767'].forEach((code,i)=>{
        const enabled = i===3 || d.transport?.[i]!==false
        icon(100+i*step+(step-18)/2,y+47,18,code,!enabled ? '#686B73' : i===1 ? tint : ink)
        if (enabled) hit(100+i*step,y+40,step-2,33,i===3 ? 'mute' : 'media.'+i)
      })
      if (d.lyrics.length && d.line!=null && d.line<d.lyrics.length)
        rect(right+3,(height-24*d.lyrics.length)/2+d.line*24,w-right-17,24,10,tint+'16')
      d.lyrics.forEach((l,i)=>{
        const rowY=(height-24*d.lyrics.length)/2+i*24
        if (i===d.line && d.wordLine && surface.motion===1) {
          frame.layers.push({...box(right+4,top+rowY,w-right-20,24),source:'media.words',color:tint})
        } else {
          text(right+4,rowY,w-right-20,24,i===d.line ? 14 : 12,'c',i===d.line ? tint : dim,l,i===d.line)
        }
      })
      text(16,height+2,60,22,11,'l',dim,clock(d.position))
      if (d.duration>0) {
        text(w-76,height+2,60,22,11,'r',dim,clock(d.duration))
        track(78,height+11,w-(d.seek ? 156 : 178),d.position/d.duration,tint)
        if (d.seek) hit(78,height,w-156,25,'seek')
        else icon(w-96,height+7,12,'E72E',dim)
      } else {
        text(78,height+2,w-94,22,11,'r',dim,tr('播放器未提供时长','Duration unavailable'))
      }
      break
    }
    case 'timer':
    case 'watch': {
      const timer = surface.page === 'timer'
      const shown = timer ? d.left : d.elapsed
      text(18,0,132,32,24,'l',ink,clock(shown),true)
      text(18,31,132,18,11,'l',dim,timer ? clock(d.total) : tr('秒表','Stopwatch'))
      if (timer) track(18,51,118,shown/Math.max(1,d.total))
      const toggle = [d.running ? tr('暂停','Pause') : tr('继续','Resume'),timer ? 'pause':'watch',true]
      const stop = [tr('停止','Stop'),'stop']
      group(154,10,w-172,d.pending && timer ?
        [['+'+Math.ceil(d.pending/60)+'m','add.'+d.pending], [tr('替换','Replace'),'swap'], [tr('保留','Keep'),'keep']] :
        timer ? [toggle,['+1m','add.60'],['+5m','add.300'],stop] : [toggle,stop])
      break
    }
    case 'jobs':
      d.items.forEach((j,i) => {
        const y = i*42
        text(18,y,w-115,26,13,'l',ink,j.name)
        const status = j.completed ? (j.failed ? tr('失败','Failed') : tr('完成','Done')) :
          j.value < 0 ? '…' : Math.round(j.value*100)+'%'
        text(w-96,y,78,26,12,'r',j.failed || j.state===4 ? '#FF6961':accent,status)
        if (!j.completed) track(18,y+29,w-36,j.value)
        hit(16,y,w-32,39,(j.completed ? 'past.' : 'job.')+j.index)
      })
      pager(210)
      break
    case 'audio': {
      button(16,0,78,30,d.muted ? tr('取消静音','Unmute') : tr('静音','Mute'),'mute',d.muted)
      if (d.liveVolume) {
        frame.layers=[
          {...box(112,top+14,w-192,4),source:'audio.volume'},
          {...box(w-74,top,55,30),source:'audio.percent'}
        ]
      } else {
        track(112,14,w-192,d.muted ? 0 : d.volume)
        text(w-74,0,55,30,12,'r',ink,Math.round(100*(d.volume||0))+'%')
      }
      hit(112,2,w-192,28,'volume')
      if (d.headset) {
        const {name,battery:b} = d.headset
        const cells = [[tr('左耳','Left'),b.left],[tr('右耳','Right'),b.right],
          [tr('充电盒','Case'),b.case],[tr('耳机','Headset'),b.single]].filter(([,cell])=>cell)
        rect(16,36,w-32,60,15,'#FFFFFF0F')
        icon(27,55,21,'E7F6',accent)
        const cellWidth=Math.min(82,Math.floor((w-172)/Math.max(cells.length,1)))
        const start=w-22-cellWidth*cells.length
        text(57,43,start-62,24,12,'l',ink,name,true)
        text(57,67,start-62,19,11,'l',dim,tr('已连接','Connected'))
        if (!cells.length) text(w-170,43,141,45,11,'r',dim,tr('未报告电量','No battery level'))
        cells.forEach(([label,cell],i)=>{
          const x=start+i*cellWidth, cy=66, color=cell.level<=20 && !cell.charging ? '#FF887D' : accent
          frame.body.push('ring '+(x+13)+' '+cy+' 10 2.5 1 #FFFFFF24',
            'ring '+(x+13)+' '+cy+' 10 2.5 '+(cell.level/100)+' '+color)
          if (cell.charging) icon(x+7,60,12,'E945',accent)
          text(x+27,46,cellWidth-28,18,10.5,'l',dim,label)
          text(x+27,64,cellWidth-28,21,12,'l',ink,cell.level+'%',true)
        })
      }
      const offset=d.headset?68:0
      d.items.forEach((item,i) => button(16,38+offset+i*32,w-32,28,(item.on ? '✓  ' : '')+item.name,'output.'+i,item.on))
      break
    }
    case 'files': {
      if (!d.items.length) {
        empty(tr('把文件拖到这里暂存','Drop files here to keep them handy'))
        if (d.undo) button(w/2-60,44,120,30,tr('撤销清空','Undo clear'),'undo')
        break
      }
      const size = (w-32)/6
      d.items.forEach((f,i) => {
        const x = 16+(i%6)*size, y = Math.floor(i/6)*78
        rect(x,y,size-4,72,10,f.selected ? accent+'38' : '#FFFFFF0D')
        const ext=String(f.name).split('.').pop().toLowerCase()
        const image=['jpg','jpeg','png','gif','webp','bmp'].includes(ext)
        const document=['doc','docx','txt','md','pdf'].includes(ext)
        icon(x+size/2-14,y+15,24,image?'EB9F':document?'E8A5':'E7C3',f.missing?'#FF6961':image?'#67DDC5':document?accent:'#B9A5FF')
        text(x+3,y+45,size-10,21,11,'c',dim,f.name)
        hit(x,y,size-4,72,'file.'+f.index)
        text(x,y,22,22,13,'c',accent,f.selected ? '✓' : '○')
        hit(x,y,22,22,'mark.'+f.index)
        text(x+size-27,y,22,22,14,'c',dim,'×')
        hit(x+size-27,y,22,22,'remove.'+f.index)
      })
      const y = (d.total>1 ? 2 : Math.ceil(d.items.length/6))*78
      pager(y)
      group(142,y,w-158,[[tr('复制','Copy')+' ('+d.count+')','copy',true],[tr('清空','Clear'),'clear']])
      break
    }
    case 'drop':
      group(18,10,w-36,[[tr('暂存文件','Keep files'),'drop.0',true],[tr('复制路径','Copy paths'),'drop.1']],80)
      break
    case 'weather': {
      const days=(d.days||[]).slice(0,4)
      const today=days.find(day=>day.today)
      const next=days.filter(day=>!day.today).slice(0,3)
      const ready=Number.isFinite(d.temp)
      frame.bodyHeight=ready && next.length ? 196 : 104
      rect(14,4,w-28,84,16,'#FFFFFF12')
      text(28,11,w-132,20,13,'l',ink,d.city||tr('天气','Weather'),true)
      icon(w-47,16,13,'E70F',dim)
      hit(w-58,6,36,32,'prefs')
      if (!ready) {
        text(28,34,w-168,42,13,'l',dim,d.message||tr('天气…','Weather…'))
        button(w-128,43,98,28,tr('设置城市','Set city'),'prefs')
        break
      }
      function sky(x,y,k,code,day=true) {
        const dot=(dx,dy,r,tint)=>frame.body.push(['circle',x+dx*k,y+dy*k,r*k,tint].join(' '))
        const glow=day?'#FFD06C':'#BEC8FF'
        if (!code) {
          dot(0,0,7,glow)
          if (day) for(let i=0;i<8;i++) dot(11*Math.cos(i*Math.PI/4),11*Math.sin(i*Math.PI/4),1.3,glow)
          else dot(2,-2,2,'#99A6DF')
          return
        }
        if (code<3) dot(6,-5,6,glow)
        const base=code<=3?3:0
        dot(-7,base,5,ink)
        dot(0,base-3,8,ink)
        dot(7,base,5,ink)
        rect(x-7*k,y+base*k,14*k,5*k,k,ink)
        if (code===45 || code===48) {
          for (const dy of [8,11]) rect(x-9*k,y+dy*k,18*k,1.4*k,k,dim)
        } else if (code>3) {
          const snow=code>=71 && code<=77 || code===85 || code===86
          for (const dx of [-6,0,6]) {
            if (snow) dot(dx,9,1.6,'#C1E7FF')
            else rect(x+dx*k,y+7*k,1.8*k,4*k,k,code>=95 && dx===0 ? glow : '#71C8FF')
          }
        }
      }
      text(26,30,111,48,31,'l',ink,d.temp+'°C',true)
      const feels=d.feels==null?'':tr('体感 ','Feels like ')+d.feels+'°'
      text(142,32,w-240,22,14,'l',ink,d.name+'   '+feels,true)
      if(today) text(142,56,w-240,17,12,'l',dim,tr('今天  ','Today  ')+today.low+'° / '+today.high+'°')
      sky(w-85,48,1.85,d.code,d.day)
      const cw=(w-28)/Math.max(1,next.length)
      next.forEach((day,i)=>{
        const x=14+i*cw
        if(i) rect(x-.5,102,1,66,.5,'#FFFFFF26')
        text(x,96,cw,18,12,'c',dim,day.weekday+'  '+day.date.slice(5))
        sky(x+cw/2-33,133,.86,day.code)
        text(x+cw/2-14,120,cw/2+12,26,11.5,'l',ink,day.name)
        text(x,148,cw,22,13,'c',ink,day.low+'° / '+day.high+'°',true)
      })
      if(next.length) text(16,172,w-32,16,10,'r',dim,'Open-Meteo')
      break
    }
    case 'clipboard': {
      // The host owns text input and matching. Only the current page reaches the provider.
      const filters = Number.isInteger(d.filter)
      const offset = filters ? 36 : 0
      if (filters) {
        frame.bodyHeight += offset
        const findW = Math.round(w*.34)
        rect(16,0,findW,27,10,light?'#00000012':'#FFFFFF16')
        icon(23,8,11,'E721',dim)
        if (!d.editing && !d.hasQuery) text(39,0,findW-28,27,12,'l',dim,tr('搜索记录','Search history'))
        hit(16,0,findW,27,'find')
        if (d.hasQuery) {
          text(16+findW-22,0,22,27,14,'c',dim,'×')
          hit(16+findW-22,0,22,27,'reset')
        }
        const labels = en ? ['All','Text','Images','Files','Pinned'] : ['全部','文字','图片','文件','固定']
        const tabs = labels.map((label,i)=>[label,'filter.'+i,d.filter===i])
        if (!d.filesEnabled) tabs.splice(3,1)
        group(23+findW,0,w-39-findW,tabs,27)
      }
      if (!d.items.length) {
        const filtered = d.hasQuery || d.filter
        text(16,offset+8,w-32,32,13,'c',dim,filtered ? tr('没有匹配记录','No matches') : tr('还没有复制记录','No clipboard history'))
        break
      }
      d.items.forEach((c,i) => {
        const row = Math.floor(i/2), y = offset + (legacyClips ? 30 : 50)*row
        const width = (w-32)/2, x = 16+(i%2)*width, cw = width-4
        const tools = [['×','remove'],[c.pinned ? '◆':'◇','pin']]
        if (c.transform) tools.push(['↗','transform'])
        if (legacyClips) {
          rect(x,y,cw,27,9,c.pinned?accent+'1E':'#FFFFFF0E')
          text(x+8,y,width-84,27,12,'l',ink,c.text)
          hit(x,y,width-74,27,'copy.'+c.index)
          tools.forEach(([label,k],n)=>{
            const tx = x+width-24*(n+1)-3
            text(tx,y,22,27,13,'c',k==='pin' && c.pinned?accent:dim,label)
            hit(tx,y,22,27,k+'.'+c.index)
          })
          return
        }
        rect(x,y,cw,46,11,c.pinned?accent+'22':'#FFFFFF0F')
        hit(x,y,cw,46,'copy.'+c.index)
        const badge = d.winv ? 23 : 0
        if (badge) {
          rect(x+6,y+14,17,17,5,'#FFFFFF1A')
          text(x+6,y+14,17,17,10.5,'c',dim,String(i+1),true)
        }
        const toolW = 22*tools.length + 6
        tools.forEach(([label,k],n)=>{
          const tx = x+cw-22*(n+1)-4
          text(tx,y,22,46,13,'c',k==='pin' && c.pinned?accent:dim,label)
          hit(tx,y,22,46,k+'.'+c.index)
        })
        if (c.files) {
          const left=x+badge+8
          icon(left,y+15,16,'E8B7',accent)
          const tw=cw-toolW-badge-34
          text(left+23,y+6,tw,18,12,'l',ink,c.text,true)
          text(left+23,y+24,tw,16,11,'l',dim,en ? c.files+(c.files===1?' file':' files') : c.files+' 个文件')
        } else if (c.image) {
          const thumbW = Math.min(68, Math.max(38, cw-toolW-badge-88)), thumbH = 38, thumbX = x+5+badge, thumbY = y+4
          if (surface.motion===1) {
            ;(frame.layers ||= []).push({
              ...box(thumbX,top+thumbY,thumbW,thumbH),
              radius:7, source:'clipboard.'+i,
              draw:['rect 0 0 24 24 5 #2A2D36','icon 6 6 12 EB9F #A6A8AE']
            })
          } else {
            rect(thumbX,thumbY,thumbW,thumbH,7,'#2A2D36')
            icon(thumbX+Math.round((thumbW-16)/2),thumbY+11,16,'EB9F','#A6A8AE')
          }
          const mx = thumbX+thumbW+8, mw = Math.max(24, cw-toolW-thumbW-badge-16)
          const title = c.label || tr('图片','Image')
          text(mx,y+6,mw,18,12,'l',ink,title,true)
          text(mx,y+24,mw,16,11,'l',dim,c.dim || c.text)
        } else {
          let tx = x+10+badge
          if (c.color) {
            rect(tx,y+16,14,14,4,c.color)
            tx += 20
          }
          const tw = Math.max(24, x+cw-toolW-tx-2)
          const lines = Array.isArray(c.lines) && c.lines.length ? c.lines : [c.text]
          if (lines.length > 1) {
            text(tx,y+6,tw,18,12,'l',ink,lines[0])
            text(tx,y+24,tw,16,11,'l',dim,lines[1])
          } else {
            text(tx,y,tw,46,12.5,'l',ink,lines[0])
          }
        }
      })
      const bottom = offset + (legacyClips ? 30*clipRows : 50*clipRows+4)
      pager(bottom)
      if (!filters) button(w-102,bottom,86,27,tr('清空','Clear'),'clear')
      else if (d.canClear) {
        const filtered = d.filter || d.hasQuery
        const label = filtered ? tr('清除匹配的未固定项','Clear unpinned matches') : tr('清除未固定项','Clear unpinned')
        const bw = d.confirmClear ? (filtered ? 164 : 114) : 96
        const x = w-16-bw
        if (d.confirmClear) {
          rect(x,bottom,bw,27,12,'#C62537')
          text(x,bottom,bw,27,12,'c','#FFFFFF',label,true)
          hit(x,bottom,bw,27,'confirmclear')
        } else button(x,bottom,bw,27,filtered ? tr('清除匹配项','Clear matches') : tr('清空','Clear'),'askclear')
      }
      break
    }
    case 'notifications': {
      if (!d.items.length) {
        if (d.allowed) empty(tr('暂无通知','No recent notifications'))
        else button(32,5,w-64,32,tr('允许读取通知','Allow notification access'),'ask')
      }
      let y=0
      if (d.canDismiss && rows>1) {
        text(18,0,w-140,26,12,'l',dim,tr('最近通知','Recent notifications')+'  ·  '+rows)
        button(w-108,0,94,26,tr('清空本页','Clear page'),'clear')
        y=34
      }
      d.items.forEach((note,i)=>{
        const height=30+17*Math.max(1,note.lines.length)
        rect(12,y,w-24,height-4,12,'#FFFFFF0E')
        const left=surface.chrome===1 ? 62 : 18
        if (surface.motion===1) {
          ;(frame.layers ||= []).push({...box(18,top+y+5,34,34),source:'notification.'+i})
        } else if (surface.chrome===1) (frame.logos ||= []).push({index:i,x:18,y:y+5,w:34,h:34})
        const right=d.canDismiss ? 50 : 18
        text(left,y,w-left-right,24,13,'l',ink,note.app+'  ·  '+note.title,true)
        note.lines.forEach((l,k)=>text(left,y+23+k*17,w-left-right,17,12,'l',dim,l))
        hit(16,y,w-32-(d.canDismiss ? 32 : 0),height-2,'note.'+i)
        if (d.canDismiss) {
          const cy=y+(height-4)/2
          icon(w-36,cy-5,10,'E711',dim)
          hit(w-45,cy-14,28,28,'remove.'+i)
        }
        y+=height
      })
      break
    }
    case 'devices': {
      let y=0
      if (d.camera) {
        button(16,y,w-32,32,tr('摄像头','Camera')+'  ·  '+d.camera,'who.1')
        y+=36
      }
      if (d.mic) {
        button(16,y,w-159,32,tr('麦克风','Mic')+'  ·  '+d.mic,'who.0')
        if (d.muted!=null) button(w-135,y,119,32,d.muted ? tr('取消静音','Unmute') : tr('静音','Mute'),'mic',d.muted)
      }
    }
  }
  return frame
}

let last
function render(s) {
  if (!s || s.version !== 1) return
  last=s
  desk.islandHost.render(paint(s))
}
desk.islandHost.onChange(render)
desk.on('set',()=>render(last))
