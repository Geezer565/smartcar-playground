const $ = id => document.getElementById(id);
const parameters = [
  ["lookahead", "前视距离", "Lookahead", .2, 1.2, .01, .42, "m"],
  ["delay", "指令延迟", "Command delay", 0, 400, 50, 50, "ms"],
  ["wheelbase", "轴距", "Wheelbase", .1, .3, .001, .16, "m"],
  ["limit", "最大转角", "Steering lock", 10, 45, 1, 30, "°"],
  ["rate", "转向速度上限", "Steering rate", 30, 360, 10, 180, "°/s"],
  ["acceleration", "加速度上限", "Acceleration", .1, 1.5, .05, .65, "m/s²"],
  ["braking", "制动减速度", "Braking", .1, 2, .05, .85, "m/s²"],
  ["grip", "路面附着系数", "Tire grip", .03, 1, .01, .8, ""]
];
const precision = step => (String(step).split(".")[1] || "").length;

export function mountBench(restart) {
  for (const [key,zh,en,min,max,step,value,unit] of parameters) {
    const label = document.createElement("label");
    label.className="parameter";
    label.innerHTML = `<span data-en="${en}">${zh}</span><output></output>
      <input id="tune-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`;
    const control = label.querySelector("input");
    control.oninput = () => {
      label.querySelector("output").value=Number(control.value).toFixed(precision(step))+" "+unit;
    };
    control.oninput();
    control.onchange=restart;
    $(key==="lookahead" ? "tracking" : key==="delay" ? "params" : "extra").append(label);
    if(key==="lookahead") continue;
    const row=document.createElement("label");
    row.className="measurement";
    row.innerHTML=`<span><span data-en="${en}">${zh}</span><small>${min} – ${max} ${unit}</small></span>
      <input id="measure-${key}" type="number" autocomplete="off" placeholder="—"
        min="${min}" max="${max}" step="${key==="delay"?50:"any"}" ${key==="grip"?"":"required"}>`;
    $("measurements").append(row);
  }
  $("measurements").oninput=restart;
  $("clear-values").onclick=()=>{
    for(const input of $("measurements").querySelectorAll("input")) input.value="";
    restart();
  };
  for (const id of ["demo","custom"]) $(id).onclick=()=>{
    if($(id).getAttribute("aria-pressed")==="true") return;
    $("demo").setAttribute("aria-pressed",id==="demo");
    $("custom").setAttribute("aria-pressed",id==="custom");
    $("example").hidden=id!=="demo";
    $("personal").hidden=id!=="custom";
    restart();
  };
  $("physics").onchange=restart;
  $("defaults").onclick=()=>{
    for(const [key] of parameters) {
      const control=$("tune-"+key);
      control.value=control.defaultValue;
      control.oninput();
    }
    $("physics").checked=true;
    $("speed").value=$("speed").defaultValue;
    restart();
  };
}

export function settings() {
  $("response").hidden=!$("physics").checked;
  if (!$("physics").checked) return {};
  const physics={};
  const personal=!$("personal").hidden;
  for(const [key] of parameters) {
    if(!personal || key==="lookahead") {
      physics[key]=Number($("tune-"+key).value);
      continue;
    }
    const input=$("measure-"+key);
    if(!input.validity.valid) return null;
    physics[key]=input.value==="" ? null : input.valueAsNumber;
  }
  return {physics};
}

function chart(rows, saved) {
  const canvas=$("plot");
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if (!w || !h) return;
  const scale=Math.min(devicePixelRatio,2);
  canvas.width=w*scale;
  canvas.height=h*scale;
  const c=canvas.getContext("2d");
  c.scale(scale,scale);
  const maxTime=Math.max(5,Math.ceil(Math.max(rows.at(-1)?.[0]||0,saved.at(-1)?.[0]||0)/5)*5);
  const maxError=Math.max(10,Math.ceil(Math.max(0,...rows.map(r=>r[8]*100),...saved.map(r=>r[8]*100))/10)*10);
  const x=t=>36+t/maxTime*(w-55);
  const y=cm=>h-22-cm/maxError*(h-32);
  c.font="11px Consolas,monospace";
  c.strokeStyle="#dedad2";
  c.fillStyle="#6a6256";
  c.textAlign="right";
  for(let i=0;i<=2;i++) {
    const value=i*maxError/2;
    c.fillText(value,30,y(value)+4);
    c.beginPath();
    c.moveTo(x(0),y(value));
    c.lineTo(x(maxTime),y(value));
    c.stroke();
  }
  c.textAlign="center";
  for(let i=0;i<=5;i++) c.fillText(i*maxTime/5,x(i*maxTime/5),h-4);
  for (const [samples,color,dash] of [[saved,"#974963",[6,4]],[rows,"#2f2d29",[]]]) {
    c.lineWidth=2;
    c.strokeStyle=color;
    c.setLineDash(dash);
    c.beginPath();
    c.moveTo(x(0),y(0));
    for(const row of samples) c.lineTo(x(row[0]),y(row[8]*100));
    c.stroke();
  }
}

export class Comparison {
  constructor(refresh) {
    this.rows=[];
    this.reference=null;
    $("pin").onclick=()=>{
      this.reference={view:this.view, rows:this.rows.slice(), config:this.config, key:this.key};
      refresh();
    };
    $("clear").onclick=()=>{
      this.reference=null;
      refresh();
    };
    $("export").onclick=()=>this.download();
    new ResizeObserver(()=>chart(this.rows,this.reference?.rows||[])).observe($("plot"));
  }

  reset(scene, model) {
    const course=JSON.stringify([scene.start,scene.goal,scene.walls,scene.clockwise]);
    if (this.course!==course) this.reference=null;
    this.course=course;
    this.direction=scene.clinic?(scene.clockwise?"cw":"ccw"):"";
    this.config={speed:scene.speed,...model?.physics};
    this.rows=[];
  }

  path() {
    return this.reference?.rows.map(r=>[r[1],r[2]]) || [];
  }

  update(view,key,messages,en) {
    this.view=view;
    this.key=key;
    const ref=this.reference;
    const complete=["done","obstacle","contact","off_course","overshoot","target_behind","timeout"].includes(key);
    $("pin").disabled=!complete || !this.rows.length;
    $("export").disabled=!this.rows.length;
    $("clear").hidden=$("ref-key").hidden=!ref;
    $("tip").hidden=!!ref;
    const body=$("runs");
    body.replaceChildren();
    const add=(name,v,status,config)=>{
      const tr=body.insertRow();
      const cells=[name,messages[status]?.[en?2:0]||status,
        (v.time||0).toFixed(2)+" s",((v.peak||0)*100).toFixed(1)+" cm",
        ((v.rms||0)*100).toFixed(1)+" cm", config.grip==null?"—":(v.limited||0).toFixed(2)+" s"];
      for(const s of cells) tr.insertCell().textContent=s;
    };
    if(ref) add(en?"Reference":"基准",ref.view,ref.key,ref.config);
    if(key!=="incomplete") add(en?"Current":"本次",view,key,this.config);
    chart(this.rows,ref?.rows||[]);
    const diff=[];
    if(ref && key!=="incomplete") {
      if (("delay" in ref.config)!==("delay" in this.config)) {
        diff.push(en?"Vehicle model changed":"已切换车辆模型");
      }
      for(const [key,zh,label,,,,,unit] of [["speed","巡航速度","Cruise speed",0,0,0,0,"m/s"],...parameters]) {
        const old=ref.config[key], value=this.config[key];
        if (old!==value && old!==undefined && value!==undefined) {
          const off=en?"off":"关闭";
          diff.push((en?label:zh)+" "+(old??off)+" → "+(value??off)+" "+unit);
        }
      }
    }
    $("changes").textContent=diff.join(" · ");
  }

  download() {
    const names=["speed",...parameters.map(p=>p[0])];
    const csv=[["run","status","time_s","x_m","y_m","heading_rad","requested_m_s","speed_m_s",
      "yaw_rate_rad_s","steer_deg","error_m","lateral_limited","model",...names,"clinic_direction"].join(",")];
    for(const [name,run] of [["reference",this.reference],["current",this]]) {
      if(!run) continue;
      const tuning=names.map(k=>run.config[k]??"");
      const model="delay" in run.config?"bicycle":"ideal";
      for(const row of run.rows) csv.push([name,run.key,...row,model,...tuning,this.direction].join(","));
    }
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([csv.join("\r\n")],{type:"text/csv"}));
    link.download="smartcar-runs.csv";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  }
}
