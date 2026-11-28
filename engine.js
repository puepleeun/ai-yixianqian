(function(root){
'use strict';
function randomInt(max,cryptoObj=globalThis.crypto){if(!Number.isSafeInteger(max)||max<1)throw Error('抽签池为空');const limit=Math.floor(4294967296/max)*max;let a=new Uint32Array(1);do{cryptoObj.getRandomValues(a)}while(a[0]>=limit);return a[0]%max;}
function pool(tables,records){const used=new Set(records.map(x=>x.table+':'+x.seat));let out=[];for(let t of tables)for(let s=1;s<=t.capacity;s++)if(!used.has(t.id+':'+s))out.push({table:t.id,seat:s});return out;}
function draw(tables,records,guestId,cryptoObj,options={}){
if(records.some(x=>x.guestId===guestId))throw Error('这位嘉宾已经抽过，请查询原结果');
let p=pool(tables,records);if(!p.length)throw Error('全部席位已分配');
const gs=options.guests||[],g=gs.find(x=>x.id===guestId);if(gs.length&&!g)throw Error('请先输入名单中的嘉宾姓名');
const front=new Set(options.frontTables||[]);if(front.size){const fp=p.filter(x=>front.has(x.table));const remaining=gs.filter(x=>x.priority&&!records.some(r=>r.guestId===x.id)).length;
if(g?.priority){p=fp;if(!p.length)throw Error('前排席位已满，请工作人员调整配置');}
else if(fp.length<=remaining){p=p.filter(x=>!front.has(x.table));if(!p.length)throw Error('剩余席位已为前排嘉宾预留，请工作人员核对到场名单或调整优先设置');}}
return p[randomInt(p.length,cryptoObj)];}
function parseCSV(text){text=text.replace(/^\uFEFF/,'');const delim=text.includes('\t')?'\t':',';let rows=[],row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){let c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===delim&&!quoted){row.push(cell.trim());cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell='';}else cell+=c;}if(quoted)throw Error('CSV引号未闭合');row.push(cell.trim());if(row.some(Boolean))rows.push(row);return rows;}
const api={randomInt,pool,draw,parseCSV};if(typeof module!=='undefined')module.exports=api;root.SeatEngine=api;
})(typeof window!=='undefined'?window:globalThis);
