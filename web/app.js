import presets from "./presets.js";
import {drawCourse, drawCar} from "./draw.js";
import {mountBench, settings, Comparison} from "./bench.js";

const $ = id => document.getElementById(id);
const map = $("map"), base = document.createElement("canvas");
const icons = {
  download:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  external:"M6 18 18 6M7 6h11v11",
  course:"M7 17h10a4 4 0 0 0 0-8H7a3 3 0 0 1 0-6h8M3 17a2 2 0 1 1 4 0 2 2 0 1 1-4 0M16 3h4m-2-2v4",
  cube:"M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10",
  map:"M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16",
  car:"M3 18v-6l2-2 2-5h10l2 5 2 2v6H3zm2-8h14M6 14h2m8 0h2M5 18v2m14-2v2",
  wheel:"M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0M2 11q10-4 20 0M3 13q7 0 8 9m10-9q-7 0-8 9M11 12h2",
  chart:"M3 3v17h18M6 14l4-5 4 3 6-8",
  play:"M6 4v16l13-8z",
  pause:"M6 4h3v16H6zM15 4h3v16h-3z",
  step:"M4 5v14l11-7zM19 5v14",
  pen:"M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4",
  erase:"M3 14L14 3l8 8-9 9H9zM9 8l8 8M13 20h8",
  pin:"M12 21S5 14 5 9a7 7 0 1 1 14 0c0 5-7 12-7 12zM14 9a2 2 0 1 1-4 0a2 2 0 1 1 4 0",
  flag:"M5 22V3h14l-3 5 3 5H5",
  undo:"M9 4l-6 6 6 6M3 10h11a6 6 0 0 1 6 6v3",
  reset:"M3 4v6h6M3 10a9 9 0 1 1 1 7",
  stop:"M5 5h14v14H5z"
};
for(const i of document.querySelectorAll("[data-icon]")) {
  i.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[i.dataset.icon]+'"/></svg>';
}
const messages = {
  boot:["准备中","正在加载仿真程序，可以先编辑地图。","Getting ready","Loading the simulator. You can already edit the map."],
  slow:["加载较慢","可以继续等待或重试。网络较慢时可下载离线版，解压后双击打开。","Still loading","Wait or retry. For offline use, download and unzip the simulator."],
  planning:["规划中","正在寻找通往终点的路线。","Planning","Looking for a route to the goal."],
  incomplete:["待填写","请填写六项有效参数，或切回通用示例。","Missing settings","Complete the six required fields or switch to Example."],
  drawing:["编辑中","松手后自动更新路线。","Editing","Release to update the route."],
  ready:["准备出发","沿规划路线行驶，或切换到「2D 编辑」自定义场地。","Ready","Follow the planned route or edit the course in 2D."],
  overshoot:["停车超出范围","停车点距目标超过 12 厘米。请降低速度或缩短延迟。","Missed goal","Stopped beyond the 12 cm tolerance. Reduce speed or delay."],
  moving:["行驶中","切换视角可观察车辆过弯和避障。","Driving","Switch views to inspect turns and obstacle clearance."],
  paused:["已暂停","点击「单步」前进 0.05 秒，查看转向与测距变化。","Paused","Advance 0.05 s per step to inspect steering and range."],
  done:["到达终点","已在距终点 12 厘米内停稳。可将本次结果设为基准。","Arrived","Stopped within 12 cm of the goal. Save this run as a reference."],
  same:["起终点重合","移动起点或终点，让它们分开。","Same position","Move the start or the goal."],
  clearance:["空间不足","把起点或终点移出斜纹区，或擦掉附近的墙。","Too close","Move both pins outside the hatched area or erase a wall."],
  unreachable:["路线不通","用橡皮擦开一条至少 5 格宽的通道。","No route","Erase a gap at least five cells wide."],
  obstacle:["保护停车","靠障碍太近。请降低车速或拓宽弯道。","Protective stop","Too close to an obstacle. Slow down or widen the turn."],
  target_behind:["转弯受阻","下一个目标已经在车后。试试放宽急弯。","Turn blocked","The next target is behind the car. Widen the bend."],
  contact:["发生碰撞","车身触及障碍，模拟停在接触前一刻。","Collision","Simulation frozen just before body contact."],
  off_course:["驶出通道","后轴中心离开黄色通道，练习结束。","Off course","The rear axle centre left the yellow lane."],
  timeout:["用时过长","已模拟 5 分钟，请缩短路线。","Time limit","Five simulated minutes elapsed. Try a shorter course."],
  estop:["已急停","立即结束模拟。该操作不测量制动距离。","Stopped","Simulation interrupted. Reset to restart."],
  error:["加载或运行失败","请重试，或用新版 Chrome、Edge 打开解压后的离线版。","Simulator error","Retry or open the unzipped offline file in a recent Chrome or Edge browser."]
};
const clinicMessages={
  ready:["准备出发","从 P 点出发，领取任务、绕行一圈后返回。","Ready","Start at P, collect the task, complete one lap and park at P."],
  moving:["行驶中","按所选方向模拟任务，限时 180 秒。","Driving","Follow the selected direction within 180 s."],
  done:["已回到 P 点","三段行驶练习完成。可将本次结果设为基准。","Parked at P","All three driving stages complete. Save this run as a reference."],
  timeout:["练习超时","已到 180 秒，练习结束。","Time limit","The 180 s exercise has ended."]
};
let en = location.hash === "#en";
function language(){
  document.documentElement.lang=en?"en":"zh-CN";
  $("lang").textContent=en?"中文":"EN";
  for(const el of document.querySelectorAll("[data-en]")){
    el.dataset.zh ??= el.textContent;
    el.textContent=en?el.dataset.en:el.dataset.zh;
  }
}
let scene, chosen, tool, stroke, view, trail;
let state="boot", ready=false, broken=false, worker, slow=false, loadTimer;
let mode="flat", world, model, route;
const comparison=new Comparison(paint);
mountBench(()=>{
  scene.speed=Number($("speed").value);
  plan();
});
language();
$("lang").onclick=()=>{en=!en;language();controls();paint()};
let id=0, waiting=false, timer, nextDue, queued=false;
const history=[];
const available=["ready","moving","paused","done","estop"];
function controls(){
  const key=broken?"error":!ready?(slow?"slow":"boot"):state;
  const pair=(scene.clinic && clinicMessages[key]) || messages[key] || messages.error;
  const [title,hint]=pair.slice(en?2:0);
  if($("status").textContent!==title) $("status").textContent=title;
  if($("hint").textContent!==hint) $("hint").textContent=hint;
  $("status").classList.toggle("warn",!["ready","moving","paused","done","planning","drawing","boot"].includes(key));
  $("go").disabled=!available.includes(key) && !broken && !slow;
  $("step").disabled=waiting || !["ready","paused"].includes(key);
  const [symbol,zh,english]=({
    error:["reset","重新加载","Retry"],slow:["reset","重新加载","Retry"],
    moving:["pause","暂停","Pause"],paused:["play","继续行驶","Resume"],
    done:["reset","再次行驶","Run again"],estop:["reset","回到起点","Reset"]
  }[key]||["play","开始行驶","Run"]);
  $("go").querySelector("span").textContent=en?english:zh;
  $("go").querySelector("path").setAttribute("d",icons[symbol]);
  $("go").querySelector("i").dataset.icon=symbol;
  $("stop").disabled=!["moving","paused"].includes(key);
  $("undo").disabled=!history.length || !!stroke;
  $("reset").disabled=!!stroke;
  $("speed").disabled=!!stroke;
  for(const input of document.querySelectorAll(".settings input, .profiles button, #clear-values, #defaults, #views button")) {
    input.disabled=!!stroke || (input.dataset.view && input.dataset.view!=="flat" && !world);
  }
  const first=$("measurements").querySelector("input:invalid");
  $("validation").textContent=first ? first.labels[0].querySelector("span span").textContent+" · "+
    (first.validity.valueMissing ? (en?"Required":"请填写") :
    first.validity.stepMismatch ? (en?"Use multiples of 50 ms":"请填写 50 的倍数") :
    (en?"Check the range":"请检查数值范围")) : "";
  [...$("presets").children].forEach((b,i)=>{
    b.setAttribute("aria-pressed",chosen===i);
    b.disabled=!!stroke;
  });
  const selected = $("presets").children[chosen];
  $("size").textContent=scene.clinic?"5 × 5 m":"12 × 8 m";
  $("mission").hidden=$("exercise").hidden=!scene.clinic;
  $("clearance").hidden=!!scene.clinic;
  document.querySelector(".board").classList.toggle("clinic",!!scene.clinic);
  $("flat-label").textContent=scene.clinic?(en?"2D map":"2D 俯视"):(en?"2D edit":"2D 编辑");
  if(scene.clinic) $("direction").value=scene.clockwise?"cw":"ccw";
  $("course-name").textContent = selected?.textContent.trim() || (en ? "Custom course" : "自定义场地");
  comparison.update(view,key,messages,en);
}
function paint(){
  const leg=view.leg||0;
  $("gap-label").textContent=!scene.clinic?(en?"To goal":"距终点"):leg?(en?"To P":"距 P 点"):(en?"To task":"距任务点");
  if(scene.clinic) {
    const phase=leg===3?2:leg?1:0;
    [...$("phases").children].forEach((item,i)=>{
      item.classList.toggle("active",phase===i && view.status!=="done");
      item.classList.toggle("passed",phase>i || view.status==="done");
    });
  }
  drawCar(map,base,view,trail,$("scan").checked,mode,comparison.path(),scene.clinic);
  if(mode!=="flat") world.draw(view,scene,mode,model?.physics?.wheelbase??.16,route.path);
  $("steer").textContent=view.steer==null?"—":view.steer.toFixed(1);
  $("error").textContent=view.error==null?"—":(view.error*100).toFixed(1);
  comparison.update(view,state,messages,en);
  $("velocity").textContent=(view.speed||0).toFixed(2);
  $("time").textContent=(view.time||0).toFixed(2);
  $("turn").textContent=view.yaw_rate==null?"—":(view.yaw_rate*180/Math.PI).toFixed(1);
  const heading = view.pose ? view.pose[2] * 180 / Math.PI : null;
  $("heading").textContent = heading == null ? "—" : Math.round(heading) + "°";
  $("needle").style.visibility = heading == null ? "hidden" : "visible";
  $("needle").style.transform = "rotate(" + (-heading || 0) + "deg)";
  $("speed-bar").style.width = Math.min(100, Math.abs(view.speed || 0) / 0.60 * 100) + "%";
  const turnFraction = Math.max(-1, Math.min(1, (view.yaw_rate || 0) / 1.5));
  $("turn-bar").style.width = Math.abs(turnFraction) * 50 + "%";
  $("turn-bar").style.left = (50 - Math.max(0, turnFraction) * 50) + "%";
  $("front").textContent=view.front==null?"—":(view.front>=3?"≥3.00":view.front.toFixed(2));
  $("distance").textContent=(view.distance||0).toFixed(2);
  $("gap").textContent=view.gap?.toFixed(2)??"—";
}
function preview(result){
  view=result;
  trail=result.pose?[result.pose]:[];
  route={path:result.path||[],margin:result.margin};
  drawCourse(base,scene,route,false,mode);
  paint();
}
function send(action,payload=null){worker.postMessage({id,action,payload})}
function invalidate(){
  id++;
  waiting=queued=false;
  clearTimeout(timer);
}
function plan(run=false){
  invalidate();
  state="planning";
  queued=run;
  model=settings();
  comparison.reset(scene,model);
  $("speed").defaultValue=presets[chosen]?.scene.speed??.45;
  $("speed").value=scene.speed;
  $("setSpeed").value=scene.speed.toFixed(2)+" m/s";
  if(!model) state="incomplete";
  preview(model && (!scene.clinic || scene.clockwise) ? presets[chosen]?.preview??{} : {});
  controls();
  if(ready && model) send("plan",{...scene,...model});
}
function remember(){
  history.push({scene:structuredClone(scene),chosen});
  if(history.length>40)history.shift();
}
function preset(index){
  if(scene)remember();
  chosen=index;
  scene=structuredClone(presets[index].scene);
  plan();
}
[...$("presets").children].forEach((b,i)=>{
  drawCourse(b.querySelector("canvas"),presets[i].scene,presets[i].preview,true);
  b.onclick=()=>preset(i);
});
$("speed").oninput=()=>{$("setSpeed").value=Number($("speed").value).toFixed(2)+" m/s"};
$("speed").onchange=()=>{remember();scene.speed=Number($("speed").value);plan()};
$("direction").onchange=()=>{
  scene.clockwise=$("direction").value==="cw";
  plan();
};
$("undo").onclick=()=>{({scene,chosen}=history.pop());plan()};
$("reset").onclick=()=>plan();

function tick(){
  if(state!=="moving" || waiting)return;
  waiting=true;
  nextDue=performance.now()+50;
  send("tick",Number($("rate").value));
}
function run(){
  if(state==="done")return plan(true);
  if(state==="estop")return plan();
  clearTimeout(timer);
  state=state==="moving"?"paused":"moving";
  controls();
  tick();
}
$("go").onclick=()=>broken || slow ? startWorker() : run();
$("scan").onchange=paint;
$("step").onclick=()=>{
  state="paused";
  waiting=true;
  controls();
  send("tick",1);
};
$("stop").onclick=()=>{
  clearTimeout(timer);
  state="estop";
  send("stop");
  controls();
};
document.addEventListener("visibilitychange",()=>{
  if(document.hidden && state==="moving")run();
});
function receive({data}){
  if(data.error)return fail(data.error);
  if(data.action==="boot"){
    clearTimeout(loadTimer);
    slow=false;
    ready=true;
    if(!stroke)plan();
    else controls();
    return;
  }
  if(data.id!==id)return;
  const r=data.result;
  if(data.action==="plan"){
    preview(r);
    state=r.status;
    if(queued && state==="ready")return run();
  }else{
    waiting=false;
    view=r;
    if(r.trace)trail.push(...r.trace);
    if(r.rows)comparison.rows.push(...r.rows);
    if(state!=="estop" && r.status!=="moving")state=r.status;
    paint();
    if(state==="moving"){
      timer=setTimeout(tick,Math.max(0,nextDue-performance.now()));
      return;
    }
  }
  controls();
}
function fail(error){
  console.error(error);
  clearTimeout(loadTimer);
  worker?.terminate();
  ready=slow=false;
  broken=true;
  invalidate();
  controls();
}
for(const b of $("tools").children)b.onclick=()=>{
  tool=b.dataset.tool;
  for(const item of $("tools").children)item.setAttribute("aria-pressed",item===b);
};
$("tools").firstElementChild.click();

function edit(e){
  if(!stroke || e.pointerId!==stroke.pointer)return;
  const rect=map.getBoundingClientRect();
  const x=Math.max(0,Math.min(59,Math.floor((e.clientX-rect.left)*60/rect.width)));
  const y=Math.max(0,Math.min(39,39-Math.floor((e.clientY-rect.top)*40/rect.height)));
  const [a,b]=stroke.last??[x,y];
  if(stroke.last && a===x && b===y)return;
  stroke.last=[x,y];
  if(["start","goal"].includes(stroke.tool))scene[stroke.tool]=[x,y];
  else{
    const n=Math.max(1,Math.abs(x-a),Math.abs(y-b));
    for(let k=1;k<=n;k++){
      const u=Math.round(a+(x-a)*k/n),v=Math.round(b+(y-b)*k/n);
      if(stroke.tool==="wall")stroke.walls.set(u+","+v,[u,v]);
      else for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
        stroke.walls.delete((u+i)+","+(v+j));
    }
    scene.walls=[...stroke.walls.values()];
  }
  preview({});
}
map.onpointerdown=e=>{
  if(scene.clinic||stroke||e.button!==0)return;
  remember();
  invalidate();
  chosen=-1;
  state="drawing";
  map.setPointerCapture(e.pointerId);
  stroke={pointer:e.pointerId,tool,walls:new Map(scene.walls.map(c=>[String(c),c]))};
  controls();
  edit(e);
};
map.onpointermove=edit;
map.onpointerup=edit;
map.onlostpointercapture=e=>{
  if(stroke?.pointer!==e.pointerId)return;
  stroke=null;
  // Re-enable the form before reading validity after a map edit.
  controls();
  plan();
};
preset(3);
function chooseView(next) {
  mode=next;
  drawCourse(base,scene,route,false,mode);
  document.querySelector(".stage").classList.toggle("spatial",mode!=="flat");
  $("world").hidden=mode==="flat";
  document.querySelector(".camera-controls").hidden=mode!=="overview";
  for(const b of $("views").children) b.setAttribute("aria-pressed",b.dataset.view===mode);
  paint();
}
for(const b of $("views").children) b.onclick=()=>chooseView(b.dataset.view);
for(const [id,delta] of [["closer",.25],["farther",-.25],["home",0]]) {
  $(id).onclick=()=>world.zoom(delta);
}
function fallback() {
  world=null;
  $("fallback").hidden=false;
  chooseView("flat");
  controls();
}
chooseView("flat");
import("./world.js").then(({createWorld})=>{
  world=createWorld($("world"),map,fallback);
  if(!stroke && !history.length && !view.time) chooseView("overview");
  controls();
}).catch(fallback);
function startWorker(){
  clearTimeout(loadTimer);
  worker?.terminate();
  ready=slow=broken=false;
  plan();
  try{
    worker=new Worker(window.offlineWorker || "worker.js");
    worker.onmessage=receive;
    worker.onerror=fail;
    loadTimer=setTimeout(()=>{slow=true;controls()},12000);
  }catch(error){fail(error)}
}
startWorker();
