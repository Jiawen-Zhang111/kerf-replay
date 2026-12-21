'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const R=require('./trace.js');
const files=key=>['summary.json','sequence.csv','placement.csv'].map(f=>fs.readFileSync('examples/'+key+'/'+f,'utf8'));
let n=0,checked=0;
const sum=a=>a.reduce((v,r)=>v+R.area(r),0n);
function validate(record) {
  for(const b of record.sheets){
    let last=0;
    for(let i=0;i<=b.ops.length;i++){
      const st=R.at(b,i);
      const surfaces=[...st.ready,...st.open,...st.cuts];
      assert.equal(sum(surfaces)+b.trim,R.area(b));
      for(const [j,q] of surfaces.entries()){
        assert(q.x>=0&&q.y>=0&&q.x+q.w<=b.w&&q.y+q.h<=b.h);
        for(const r of surfaces.slice(0,j)){
          if(!q.w||!q.h||!r.w||!r.h)continue;
          assert(q.x+q.w<=r.x||r.x+r.w<=q.x||r.y+r.h<=q.y||q.y+q.h<=r.y);
        }
      }
      assert(st.ready.length>=last);last=st.ready.length;
      assert.equal(st.cuts.length,i);n++
    }
    const end=R.at(b,b.ops.length);
    assert.equal(sum(end.ready),b.finished);assert.equal(sum(end.cuts),b.dust);
    assert.equal(sum(end.open),b.residue);assert.equal(last,b.pieces.length);
    assert.throws(()=>R.at(b,-1));assert.throws(()=>R.at(b,b.ops.length+1));
  }
}
for(const [name,units,yieldPct] of [['stock',2,44.303],['offcut',1,83.888]]){
 const a=R.load(...files(name));
 assert.equal(a.parts,15);assert.equal(a.units,units);assert.equal(a.steps,27);
 assert.equal(+a.yield.toFixed(3),yieldPct);validate(a)
}
const [s,c,p]=files('offcut');
for(const [index,before,after] of [
  [1,'block_left','x'],[1,',2,mm',',9,mm'],[1,',2,mm',',1,mm'],
  [1,'398,3,809','398,4,809'],[1,'5,5,2430,398','4,5,2430,398'],
  [1,'398,3,809','0,3,1207'],[1,',height,',',depth,'],[1,'S02,2,','S03,2,'],
  [1,'398,3,809','398,-3,815'],[1,'398,3,809','398,3,0'],[1,'mm','in'],
  [2,'& base,2','& base,1'],[2,'1180,398','1177,398'],[2,'& base,2,1188','& base,2,5'],
  [2,'1180,398,no','1180,398,yes_'],[2,'1180,398','0,398'],[2,'Top & base','"Top & base'],
  [0,'"cuts": 27','"cuts": 28'],[0,'"width": "540"','"width": "539"'],[0,'"S02"','"S01"'],
  [0,'"unit": "mm"','"unit": "cm"'],[0,'"parts": 15','"parts": -1']
]){
  const args=[s,c,p];
  const changed=args[index].replace(before,after);assert.notEqual(changed,args[index]);
  args[index]=changed;assert.throws(()=>R.load(...args));checked++
}
const names=R.load(s,c,p.replaceAll('Top & base','"A ""quoted"", name"'));
assert.equal(names.sheets[0].pieces[0].name,'A "quoted", name');
const single={unit:'in',name:'No split',parts:1,cuts:0,unitsToBuy:1,remnantsUsed:0,sheets:[{id:'A',width:'12 1/2',height:'6',source:'test',stock:'sheet',parts:1,cuts:0}]};
const args=[JSON.stringify(single),c.split('\n')[0],p.split('\n')[0]+'\nA,fresh,in,S,test,1,1/4,1/4,12,5 1/2,no'];
validate(R.load(...args));
assert.throws(()=>R.load(args[0],args[1],args[2].replace('1/4','1/0')));
assert.equal(R.format('in',15875),'1/64');
const z={...single,parts:2,cuts:1,sheets:[{...single.sheets[0],parts:2,cuts:1}]};
validate(R.load(JSON.stringify(z),args[1]+'\nA,1,in,1/4,1/4,12,5 1/2,width,6,0,6,S',args[2].replace('12,5','6,5')+'\nA,fresh,in,S,test,2,6 1/4,1/4,6,5 1/2,no'));
console.log(n+' frames balanced, '+checked+' invalid records rejected, quoted fields and fractional inches passed.');
