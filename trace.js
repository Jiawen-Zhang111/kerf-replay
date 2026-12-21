// Kerf Replay. An independent verifier for recorded rectangular splits.
// Both inputs and calculated lengths use exact integer ticks after conversion.
'use strict';
const Replay=(()=>{
 const dimensions='block_left block_top block_width block_height'.split(' ');
 const headers={
   sequence:'stock_id,step,unit,block_left,block_top,block_width,block_height,axis,take,kerf,remainder,part_code',
   placement:'stock_id,source,unit,code,name,copy,left,top,placed_width,placed_height,turned_90'
 };
 function requireThat(ok,why){if(!ok)throw Error(why)}
 const label=v=>typeof v==='string'&&v.trim()&&v.length<=128&&!/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(v);
 function csv(text,kind){
   requireThat(typeof text==='string'&&text.length<1_048_576,'Invalid file size');
   const s=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trimEnd();
   const keys=headers[kind].split(',');
   const lines=s.split('\n');
   requireThat(lines.shift()===headers[kind],'Check the header in '+kind+'.csv');
   requireThat(lines.length<=1400,'Too many rows in '+kind+'.csv');
   return lines.map((line,i)=>{
     const bad=kind+'.csv, row '+(i+2);
     let fields=[],value='',quoted=false,end=false;
     requireThat(line.length<=1024,bad);
     for(let j=0;j<line.length;j++){
       let ch=line[j];
       if(quoted){
         if(ch!=='"')value+=ch;
         else if(line[j+1]==='"'){value+='"';j++}
         else{quoted=false;end=true}
       }else if(ch===','){fields.push(value);value='';end=false}
       else if(ch==='"'&&!value&&!end)quoted=true;
       else{requireThat(!end&&ch!=='"',bad);value+=ch}
     }
     fields.push(value);
     requireThat(!quoted&&fields.length===keys.length,bad);
     return Object.fromEntries(keys.map((k,n)=>[k,fields[n]]));
   })
 }
 function ticks(u,s){
   const unit=u==='mm'?40000:1016000;
   const f=String(s).match(/^(?:(\d{1,6}) )?(\d{1,6})\/([1-9]\d{0,6})$/);
   let t;
   if(f&&u==='in'){
     requireThat(+f[2]<+f[3]&&unit%+f[3]===0,'Unsupported inch fraction');
     t=Number(f[1]||0)*unit+unit/+f[3]*+f[2];
   }else{
     requireThat(/^\d{1,7}(?:\.\d{1,7})?$/.test(String(s)),'Invalid measurement');
     t=Math.round(+s*unit);
     requireThat(Math.abs(t- +s*unit)<.051,'Precision exceeds length grid');
   }
   requireThat(t>=0&&t<=800000000&&Number.isSafeInteger(t),'Length out of range');
   return t
 }
 function format(u,n){
   if(u==='in'&&n%15875===0&&n%1016000){
     let f=(n%1016000)/15875,d=64;
     while(!(f%2)){d/=2;f/=2}
     return (n>=1016000?Math.floor(n/1016000)+' ':'')+f+'/'+d;
   }
   return String(+(n/(u==='mm'?40000:1016000)).toFixed(7));
 }
 const rect=(x,y,w,h)=>({x,y,w,h,key:[x,y,w,h].join('/')});
 const area=r=>BigInt(r.w)*BigInt(r.h);
 function load(summary,sequence,placement){
   requireThat(typeof summary==='string'&&summary.length<=262144,'Check summary.json');
   const s=JSON.parse(summary.replace(/^\uFEFF/,''));
   requireThat(s&&label(s.name)&&['mm','in'].includes(s.unit)&&Array.isArray(s.sheets)&&s.sheets.length>0&&s.sheets.length<=300,'Check project name, unit and sheets');
   const dim=v=>ticks(s.unit,v), result={name:s.name,unit:s.unit,sheets:[],units:0,parts:0,steps:0};
   const blocks=new Map(),copies=new Set();
   for(const b of s.sheets){
     requireThat(b&&/^[a-zA-Z0-9_-]{1,18}$/.test(b.id)&&typeof b.id==='string'&&!blocks.has(b.id)&&['remnant','sheet'].includes(b.stock)&&label(b.source),'Invalid or duplicate sheet');
     blocks.set(b.id,{id:b.id,w:dim(b.width),h:dim(b.height),source:b.source,off:b.stock==='remnant',ops:[],pieces:[]});
   }
   for(const row of csv(sequence,'sequence')){
     const b=blocks.get(row.stock_id);
     requireThat(b&&row.unit===s.unit&&row.step===String(b.ops.length+1),'Check stock ID, unit or step number');
     const fail='Invalid split on '+b.id+' at step '+row.step;
     const parent=rect(...dimensions.map(k=>dim(row[k]))), {x,y,w,h}=parent;
     const wide=row.axis==='width',keep=dim(row.take),kerf=dim(row.kerf),rest=dim(row.remainder);
     requireThat((wide||row.axis==='height')&&keep>0&&keep+rest+kerf===(wide?w:h)&&/^[A-Za-z0-9_-]{1,14}$/.test(row.part_code),fail);
     const plus=keep+kerf;
     const a=wide?rect(x,y,keep,h):rect(x,y,w,keep);
     const cut=wide?rect(x+keep,y,kerf,h):rect(x,y+keep,w,kerf);
     const tail=wide?rect(x+plus,y,rest,h):rect(x,y+plus,w,rest);
     b.ops.push({parent,wide,keep,kerf,rest,cut,code:row.part_code,children:rest?[a,tail]:[a]});
   }
   for(const row of csv(placement,'placement')){
     const b=blocks.get(row.stock_id);
     requireThat(b&&row.unit===s.unit&&['yes','no'].includes(row.turned_90)&&label(row.name)&&/^[A-Za-z0-9_-]{1,14}$/.test(row.code)&&/^[1-9]\d{0,3}$/.test(row.copy),'Check placement row');
     const key=row.code+'·'+row.copy;
     requireThat(!copies.has(key),'Duplicate part '+key);copies.add(key);
     b.pieces.push({...rect(...['left','top','placed_width','placed_height'].map(k=>dim(row[k]))),tag:key,name:row.name,rotated:row.turned_90==='yes'});
   }
   let total=0n,used=0n;
   for(const sheet of s.sheets){
     const b=blocks.get(sheet.id),first=b.ops[0]?.parent||b.pieces[0];
     requireThat(first&&b.pieces.length&&first.w&&first.h&&first.x*2+first.w===b.w&&first.y*2+first.h===b.h&&first.x===first.y,'Expected uniform trim on '+b.id);
     const left=new Set([first.key]);let dust=0n,finished=0n;
     b.root=first;b.parts=new Map();
     for(const [i,op] of b.ops.entries()){
       requireThat(left.delete(op.parent.key),'Unavailable parent on '+b.id+' at step '+(i+1));
       for(const child of op.children)left.add(child.key);
       dust+=area(op.cut);
     }
     for(const piece of b.pieces){
       requireThat(left.delete(piece.key),'Missing or overlapping part '+piece.tag+' on '+b.id);
       b.parts.set(piece.key,piece);finished+=area(piece);
     }
     requireThat(sheet.cuts===b.ops.length&&sheet.parts===b.pieces.length,'Sheet totals disagree on '+b.id);
     b.dust=dust;b.finished=finished;b.residue=area(first)-dust-finished;
     b.trim=area(b)-area(first);
     if(!b.off)result.units++;
     result.parts+=b.pieces.length;result.steps+=b.ops.length;
     total+=area(b);used+=finished;
     result.sheets.push(b);
   }
   requireThat(s.cuts===result.steps&&s.parts===result.parts&&s.unitsToBuy===result.units&&s.remnantsUsed===result.sheets.length-result.units,'Project totals disagree');
   result.yield=100*Number(used)/Number(total);
   return result;
 }
 function at(board,n){
   requireThat(Number.isInteger(n)&&n>=0&&n<=board.ops.length,'Choose an existing step');
   const visible=new Map([[board.root.key,board.root]]),cuts=[];
   for(const op of board.ops.slice(0,n)){
     visible.delete(op.parent.key);cuts.push(op.cut);
     for(const r of op.children)visible.set(r.key,r);
   }
   const ready=[],open=[];
   for(const r of visible.values()){
     const finished=board.parts.get(r.key);
     if(finished)ready.push(finished);else open.push(r)
   }
   return {ready,open,cuts,op:board.ops[n-1],next:board.ops[n]}
 }
 return {at,load,format,area};
})();
if(typeof module==='object'&&module.exports)module.exports=Replay;
