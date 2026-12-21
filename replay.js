'use strict';
(()=>{
const $=k=>document.getElementById(k);
const dict={
 open:['Open files','打开文件'],stock:['New sheets only','只用新板'],offcut:['With an offcut','加入余料'],
 done:['Finished','已分离'],next:['Next split','下一刀'],spare:['Unallocated','未分配'],
 final:['Finish','看结果'],step:['Split','切分进度'],parts:['Finished parts','已分离的零件'],
 read:['Reading the drawing','怎么看这张图'],
 readDetail:['Read from the top left. Yellow marks the last part freed. The dashed orange line shows the next split. Each split runs across one current block. The line is thicker than the modeled kerf to make it visible.','从左上角读图。黄色是本次分离的零件。橙色虚线表示下一刀的位置，每次切分横贯当前矩形。为方便辨认，图中线条比实际计算的锯缝更粗。'],
 details:['Files, assumptions and checks','文件、假设与核验方法'],
 how:['Select summary.json, sequence.csv and placement.csv from one layout. The examples below use the same file format. Measurements are millimetres or inches. Edge trim must be uniform.','同时选中同一套方案里的 summary.json、sequence.csv 和 placement.csv。也可以参考下方的示例文件。支持毫米与英寸，板材四边的留边量须相同。'],
 checking:['The verifier starts from the trimmed rectangle. Every step must name an existing block. The size taken, kerf and remainder must add up. Each part must match one distinct final block. The yield is finished part area divided by the full area of all stock used, including existing offcuts.','核验从去掉留边的矩形开始。每刀的母块必须存在，切下尺寸、锯缝与剩余尺寸相加应与母块一致。每件零件都要匹配一个独立的最终矩形。利用率按零件面积除以所有投入板材的原面积计算，包括已有余料。'],
 caution:['This is a geometry check. It cannot certify machine clearance, handling, grain, original dimensions or safe operation. The drawings are illustrative. Never use them as machine instructions.','本工具只核对几何关系，无法检验设备间隙、工件夹持、纹理、原始尺寸或操作安全。图形仅用于说明，请勿用作机器指令。'],
 sample:['Get example files','获取示例文件'],offline:['Local files stay on this device.','本地文件仅在当前设备处理。'],privacy:['Processed locally in this tab. Nothing is uploaded.','仅在当前页面处理，不上传文件。'],
 pick:['Choose three files','选择三个文件'],play:['Play','播放'],pause:['Pause','暂停'],replay:['Replay','重播'],
 example:['Worked example','排版实例'],project:['Local layout','本机排版'],sheet:['Sheet','新板'],scrap:['Offcut','余料'],back:['Previous step','上一步'],fwd:['Next step','下一步'],close:['Close','关闭'],
 new:['New sheets','购入新板'],existing:['Offcuts used','使用余料'],partsN:['Pieces','零件数'],cuts:['Splits','切分数'],yield:['Area yield','面积利用率'],
 lesson:['One offcut, three cleats','一块余料，三根垫条'],
 proof:['Both layouts use the same 15 parts, a 5 mm trim and a 3 mm kerf. The 540 × 310 mm offcut takes three cleats. That leaves room on the first sheet for both shelves and brings new 2440 × 1220 mm sheets down from two to one in these examples. Switch to S02 to see what changed.','两套方案均使用 15 件零件、5 毫米留边和 3 毫米锯缝。540 × 310 毫米余料可以容纳三根垫条，让两块层板都能放在首张新板上，需要的 2440 × 1220 毫米新板就从两张减少到一张。切换到 S02 查看差异。'],
 verified:['Geometry checked','几何核验通过'],local:['The loaded sequence reproduces the recorded placements. All project counts below the title refer to the full layout. The timeline and part list refer to the selected sheet.','载入的步骤可复现所记录的排版。标题下方统计整套方案，进度条和零件清单只显示当前板材。'],
 kept:['Import failed. You are viewing the previous layout.','导入失败。图纸和统计仍是上一次的排版。'],
 failed:['Choose exactly the three named files, each under 1 MiB.','请选择上述三个文件，每个文件应小于 1 MiB。'],
 top:['Top & base','顶底板'],side:['Side','侧板'],divider:['Divider','隔板'],shelf:['Shelf','层板'],rail:['Rail','横档'],cleat:['Cleat','垫条']
};
const trans={'Top & base':'top','Side':'side','Divider':'divider','Shelf':'shelf','Rail':'rail','Cleat':'cleat'};
let zh=false,which='offcut',data=Replay.load(...examples.offcut),index=0,n=10,clock=null,urls=[];
let current=()=>data.sheets[index], t=k=>dict[k][zh?1:0],fmt=v=>Replay.format(data.unit,v);
function el(tag,text='',cl=''){
 const e=document.createElement(tag);e.textContent=text;if(cl)e.className=cl;return e
}
function stop(){clearTimeout(clock);clock=null}
function lng(){
 stop();document.documentElement.lang=zh?'zh-CN':'en';
 for(const a of document.querySelectorAll('[data-t]'))a.textContent=t(a.dataset.t);
 $('language').textContent=zh?'EN':'中文';$('language').lang=zh?'en':'zh';
 for(const [id,k] of Object.entries({prev:'back',forward:'fwd',close:'close',progress:'step',sheet:'sheet'}))$(id).setAttribute('aria-label',t(k));
 setup()
}
// Keep the warning tied to the displayed data across sheet, step and language changes.
let attempt=0;
function rejected(why){
 $('error').textContent=t('kept')+' '+why;
 $('kept').textContent=t('kept');$('kept').hidden=false;
 $('alert').textContent=''
}
function setup(){
 if(!$('kept').hidden)$('kept').textContent=t('kept');
 for(const b of document.querySelectorAll('[data-case]'))b.setAttribute('aria-pressed',which===b.dataset.case);
 $('type').textContent=t(which?'example':'project');
 $('name').textContent=zh&&which?'玄关柜':data.name;
 $('lesson').textContent=t(which?'lesson':'verified');
 $('lessonDetail').textContent=t(which?'proof':'local');
 $('stats').replaceChildren();
 for(const [k,v] of [['new',data.units],['existing',data.sheets.length-data.units],['partsN',data.parts],['cuts',data.steps],['yield',data.yield.toFixed(1)+'%']]){
   const d=el('div','','stat');d.append(el('div',t(k)),el('b',v));$('stats').append(d)
 }
 $('sheet').replaceChildren(...data.sheets.map((b,i)=>new Option(b.id+' · '+t(b.off?'scrap':'sheet'),i)));
 $('sheet').selectedIndex=index;
 for(const u of urls)URL.revokeObjectURL(u);
 urls=[];$('save').replaceChildren();$('sample').disabled=false;
 $('alert').textContent='';render()
}
const ns='http://www.w3.org/2000/svg';
function svg(root,name,attrs,text){
 const e=document.createElementNS(ns,name);
 for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
 if(text!==undefined)e.textContent=text;root.append(e);return e;
}
function draw(b,state){
 const small=$('drawing').clientWidth<520;
 const ratio=b.w/b.h;
 const width=920,height=Math.min(590,Math.max(370,824/ratio+92));
 const sc=Math.min(804/b.w,(height-89)/b.h);
 const w=b.w*sc,h=b.h*sc,l=(width-w)/2,u=(height-h)/2+10;
 const root=document.createElementNS(ns,'svg');
 root.setAttribute('viewBox',[0,0,width,height].join(' '));root.setAttribute('role','img');
 const acc=b.id+' · '+fmt(b.w)+' × '+fmt(b.h)+' '+data.unit+' · '+t('step')+' '+n+'/'+b.ops.length;
 root.setAttribute('aria-label',acc);
 svg(root,'title',{},acc);
 const group=svg(root,'g',{'font-family':'ui-monospace,monospace','font-size':small?24:16,'text-anchor':'middle',fill:'#d4e5df'});
 const defs=svg(root,'defs',{}),pat=svg(defs,'pattern',{id:'stripe',patternUnits:'userSpaceOnUse',width:10,height:10});
 svg(pat,'rect',{width:10,height:10,fill:'#244b51'});
 svg(pat,'path',{d:'M-1 1L1 -1M0 10L10 0M9 11L11 9',stroke:'#395e61','stroke-width':1.1});
 const dim=(x,y,to,v,rotate)=>{
   const d=svg(group,'g',{transform:'translate('+x+' '+y+') rotate('+rotate+')'});
   const gap=(small?8:5.4)*(v.length+1);
   if(to>gap*2+14)svg(d,'path',{d:'M0 -5V5M0 0H'+(to/2-gap)+'M'+(to/2+gap)+' 0H'+to+'M'+to+' -5V5',stroke:'#82a49f','stroke-width':1.25,fill:'none'});
   svg(d,'text',{x:to/2,y:small?8:5},v)
 };
 dim(l,u-29,w,fmt(b.w)+' '+data.unit,0);
 dim(l-29,u+h,h,fmt(b.h)+' '+data.unit,-90);
 svg(root,'rect',{x:l,y:u,width:w,height:h,fill:'#0b242b',stroke:'#9fbeb7','stroke-width':1.5});
 const rect=(r,attrs)=>svg(root,'rect',{x:l+r.x*sc,y:u+r.y*sc,width:r.w*sc,height:r.h*sc,...attrs});
 for(const r of state.open)rect(r,{fill:'url(#stripe)',stroke:'#0e3034','stroke-width':1.6});
 for(const r of state.ready){
   const fresh=state.op?.children.some(x=>x.key===r.key);
   const shape=rect(r,{fill:fresh?'#f8e3aa':'#ace6c8',stroke:'#163e3e','stroke-width':1.7,rx:Math.min(3,r.w*sc/4,r.h*sc/4)});
   svg(shape,'title',{},r.tag+'  '+r.name+'  '+fmt(r.w)+' × '+fmt(r.h));
   const ww=r.w*sc,hh=r.h*sc,turn=ww<hh*.56;
   const a=turn?hh:ww,c=turn?ww:hh;
   const x=l+r.x*sc+ww/2,y=u+r.y*sc+hh/2;
   const fs=Math.min(small?32:21,c*.72,(a-4)/(r.tag.length*.64));
   const both=c>(small?85:59)&&a>(small?212:167);
   if(fs>=12){
     const g=svg(root,'g',{transform:'translate('+x+' '+y+') rotate('+(turn?-90:0)+')','text-anchor':'middle','font-family':'ui-monospace,monospace',fill:'#0a3a37','pointer-events':'none'});
     svg(g,'text',{y:both?-2:.34*fs,'font-size':fs,'font-weight':650},r.tag);
     const label=fmt(r.w)+' × '+fmt(r.h);
     if(both&&label.length*(small?14:9.6)<a-5)svg(g,'text',{y:small?26:19,'font-size':small?23:15},label)
   }
 }
 if(state.next){
   const a=state.next,p=a.cut;
   rect(a.parent,{fill:'#faaf4412',stroke:'#e0bd81','stroke-width':1.6});
   const x=l+p.x*sc,y=u+p.y*sc;
   svg(root,'line',{x1:x,y1:y,x2:x+(a.wide?0:p.w*sc),y2:y+(a.wide?p.h*sc:0),stroke:'#ffae53','stroke-width':small?6:4,'stroke-dasharray':'10 5'});
   svg(root,'circle',{cx:x,cy:y,r:small?7:5,fill:'#ffae53'});
 }
 $('drawing').replaceChildren(root)
}

function explain(b,state){
 const op=state.next;
 const unit=' '+data.unit;
 $('step').textContent=n+' / '+b.ops.length;
 $('qty').textContent=state.ready.length+' / '+b.pieces.length;
 if(op){
   const dim=fmt(op.parent.w)+' × '+fmt(op.parent.h)+unit;
   const edge=op.wide?(zh?'左侧':'left'):(zh?'上侧':'top');
   $('instruction').textContent=zh?'下一刀从'+edge+'量 '+fmt(op.keep)+unit:'Next · '+fmt(op.keep)+unit+' from '+edge;
   $('detail').textContent=zh?'母块为 '+dim+'。锯缝 '+fmt(op.kerf)+unit+'，剩余 '+fmt(op.rest)+unit+'。':'Block '+dim+'. Kerf '+fmt(op.kerf)+unit+'. Remainder '+fmt(op.rest)+unit+'.';
 }else{
   $('instruction').textContent=zh?'本张已完成':'Sheet complete';
   const rate=(Number(b.finished)/Number(Replay.area(b))*100).toFixed(1)+'%';
   $('detail').textContent=zh?b.pieces.length+' 件零件均已匹配，面积利用率 '+rate+'。':b.pieces.length+' of '+b.pieces.length+' placements match the drawing. Area yield '+rate+'.';
 }
 const rows=new Map();
 for(const p of b.pieces){
   const k=p.tag.split('·')[0],row=rows.get(k)||{code:k,name:p.name,total:0,ready:0};
   row.total++;rows.set(k,row)
 }
 for(const r of state.ready)rows.get(r.tag.split('·')[0]).ready++;
 $('list').replaceChildren(...Array.from(rows.values(),r=>{
   const row=el('div','','row'+(r.ready?' active':''));
   row.append(el('b',r.code),el('span',zh&&which?t(trans[r.name]):r.name),el('span',r.ready+' / '+r.total));
   return row
 }))
}
function render(){
 const b=current(),state=Replay.at(b,n),end=n===b.ops.length;
 $('stock').textContent=which&&zh?(b.off?'余料架 A':'桦木胶合板 · 18 mm'):b.source;
 $('progress').max=b.ops.length;$('progress').value=n;$('progress').disabled=!b.ops.length;
 $('prev').disabled=!n;$('forward').disabled=end;$('end').disabled=end;
 $('play').disabled=!b.ops.length;$('play').replaceChildren();
 const icon=svg($('play'),'svg',{viewBox:'0 0 16 16','aria-hidden':'true'});
 svg(icon,'path',{d:clock?'M3 2h4v12H3zM9 2h4v12H9z':'M3 1L15 8 3 15Z'});
 $('play').append(t(clock?'pause':end?'replay':'play'));
 draw(b,state);explain(b,state)
}
function seek(x){stop();n=Math.min(Math.max(0,x),current().ops.length);render()}
function run(){
 if(n>=current().ops.length){stop();render();return}
 clock=setTimeout(()=>{n++;run()},1000);render()
}
$('prev').onclick=()=>seek(n-1);$('forward').onclick=()=>seek(n+1);
$('end').onclick=()=>seek(current().ops.length);$('progress').oninput=e=>seek(+e.target.value);
$('play').onclick=()=>{
 if(clock){stop();render();return}
 if(n===current().ops.length)n=0;
 run()
};
$('sheet').onchange=e=>{index=+e.target.value;seek(current().ops.length)};
$('language').onclick=()=>{zh=!zh;lng()};
for(const b of document.querySelectorAll('[data-case]'))b.onclick=()=>{
 stop();attempt++;$('kept').hidden=true;which=b.dataset.case;data=Replay.load(...examples[which]);index=Math.min(index,data.sheets.length-1);n=current().ops.length;setup()
};
$('import').onclick=()=>{stop();render();$('error').textContent='';$('modal').showModal()};
$('close').onclick=()=>$('modal').close();
$('modal').addEventListener('close',()=>{attempt++;$('browse').disabled=false});
$('browse').onclick=()=>{$('files').value='';$('files').click()};
const names=['summary.json','sequence.csv','placement.csv'];
$('files').onchange=async e=>{
 const files=[...e.target.files];
 if(!files.length||!$('modal').open)return;
 const id=++attempt;
 const rows=names.map(name=>files.find(f=>f.name===name));
 if(files.length!==3||!rows.every(x=>x&&x.size<1048576)){rejected(t('failed'));return}
 $('browse').disabled=true;
 try{
   const next=Replay.load(...await Promise.all(rows.map(f=>f.text())));
   if(id!==attempt||!$('modal').open)return;
   $('kept').hidden=true;
   data=next;index=0;n=current().ops.length;which='';setup();
   $('modal').close();$('alert').textContent=t('verified')
 }catch(err){
   if(id===attempt&&$('modal').open)rejected(String(err.message).slice(0,160))
 }finally{if(id===attempt)$('browse').disabled=false}
};
$('sample').onclick=()=>{
 const source=examples[which||'offcut'];
 $('save').replaceChildren(...source.map((v,i)=>{
   const a=el('a',names[i]);a.download=names[i];a.href=URL.createObjectURL(new Blob([v],{type:i?'text/csv':'application/json'}));urls.push(a.href);return a
 }));$('sample').disabled=true
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&clock){stop();render()}});
window.addEventListener('resize',()=>draw(current(),Replay.at(current(),n)));
lng();
})();
