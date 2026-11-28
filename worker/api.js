export function createHandler(seed,E,valid){
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json;charset=utf-8','Cache-Control':'no-store'}});
return async function handle(request,env){
try{
 const u=new URL(request.url),path=u.pathname.slice(5),admin=!!env.SEAT_ADMIN_KEY&&request.headers.get('Authorization')==='Bearer '+env.SEAT_ADMIN_KEY;
 const db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB;
 if(!db)return json({error:'共享数据库尚未连接，请联系工作人员'},503);
 await db.prepare('INSERT OR IGNORE INTO forum_state (id,body,revision) VALUES (1,?,0)').bind(JSON.stringify(seed)).run();
 async function read(){const row=await db.prepare('SELECT body,revision FROM forum_state WHERE id=1').first();return {state:JSON.parse(row.body),revision:row.revision};}
 if(request.method==='GET'&&['state','admin'].includes(path)){if(path==='admin'&&!admin)return json({error:'管理码不正确'},401);return json(await read());}
 if(request.method!=='POST')return json({error:'不支持的请求'},405);
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'请求格式错误'},400);
 const txt=await request.text();if(txt.length>500000)return json({error:'数据过大'},413);const body=JSON.parse(txt);
 if(path==='draw'){
  for(let retry=0;retry<25;retry++){
   const current=await read(),s=current.state;
   const g=s.guests.find(g=>g.id===body.guestId);if(!g)return json({error:'请输入名单中的完整姓名'},400);
   const previous=s.records.find(r=>r.guestId===g.id);if(previous)return json({...current,record:previous});
   const record={guestId:g.id,...E.draw(s.tables,s.records,g.id,crypto,{guests:s.guests,frontTables:s.frontTables||[]}),time:new Date().toISOString()};s.records.push(record);
   const result=await db.prepare('UPDATE forum_state SET body=?,revision=revision+1 WHERE id=1 AND revision=?').bind(JSON.stringify(s),current.revision).run();
   if(result.meta.changes===1)return json({state:s,revision:current.revision+1,record});
  }return json({error:'当前抽签人数较多，请稍后再试'},409);
 }
 if(!admin)return json({error:'此操作仅限会务管理员'},401);
 if(['configure','reset'].includes(path)){
  const current=await read();if(body.revision!==current.revision)return json({error:'已有新抽签记录，请关闭窗口刷新后再修改'},409);
  const s=path==='reset'?{...current.state,records:[]}:body.state;
  if(!valid(s)||!Array.isArray(s.frontTables)||s.frontTables.some(id=>!s.tables.some(t=>t.id===id))||new Set(s.guests.map(g=>g.name)).size!==s.guests.length)return json({error:'名单或席位设置有误'},400);
  const remaining=s.guests.filter(g=>g.priority&&!s.records.some(r=>r.guestId===g.id)).length;
  if(E.pool(s.tables,s.records).filter(x=>s.frontTables.includes(x.table)).length<remaining)return json({error:'前排剩余席位不足以容纳尚未抽签的优先嘉宾'},400);
  const result=await db.prepare('UPDATE forum_state SET body=?,revision=revision+1 WHERE id=1 AND revision=?').bind(JSON.stringify(s),current.revision).run();if(result.meta.changes!==1)return json({error:'数据已更新，请刷新重试'},409);
  return json({state:s,revision:current.revision+1});
 }
 return json({error:'接口不存在'},404);
}catch(e){return json({error:/全部|预留|前排|已经抽过|名单/.test(e.message)?e.message:'服务暂不可用，请刷新重试'},400);}
};}
