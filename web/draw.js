const trailColor = "#282726", routeColor = "#ca541a";
const point = ([x,y]) => [x*100,800-y*100];
const center = ([x,y]) => [20*x+10,790-20*y];

function line(c, points, color, width, dash=[]) {
  c.beginPath();
  points.forEach(([x,y], i)=> i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.lineWidth=width;
  c.strokeStyle=color;
  c.lineCap="round";
  c.lineJoin="round";
  c.setLineDash(dash);
  c.stroke();
  c.setLineDash([]);
}
function disk(c,x,y,r,color) {
  c.fillStyle=color;
  c.beginPath();
  c.arc(x,y,r,0,Math.PI*2);
  c.fill();
}
// Keep the shared 1200 × 800 texture. The clinic uses its central 800 px square.
function clinicFrame(c) {
  c.translate(200,-480);
  c.scale(1.6,1.6);
  c.beginPath();
  c.rect(0,300,500,500);
  c.clip();
}
function drawClinic(c, scene, mini, mode) {
  clinicFrame(c);
  function block(x,y,w,h,color,r=0) {
    c.beginPath();
    c.roundRect(x,y,w,h,r);
    c.fillStyle=color;
    c.fill();
  }
  block(0,300,500,300,"#efede4");
  block(0,600,500,200,"#e0e8ed");
  block(0,550,500,50,"#d4cbbd");
  for(let x=-40;x<500;x+=12) line(c,[[x,600],[x+40,550]],"#f4eee4",3);
  block(50,342,400,165,"#f6d67e",31);
  block(200,490,100,110,"#f6d67e");
  block(100,392,300,65,"#fffdf6",10);
  block(30,760,50,40,"#353533",6);
  block(450,600,50,40,"#a84216",6);
  c.textAlign="center";
  c.fillStyle="white";
  c.font="bold 23px system-ui";
  c.fillText("P",42,789);
  c.font="bold 12px system-ui";
  c.fillText("TASK",475,625);
  c.fillStyle="#5b5141";
  c.font="600 18px system-ui";
  c.fillText("C   /   CLINIC",250,431);
  c.font="600 14px system-ui";
  c.fillText("A   /   LOBBY",85,632);
  c.fillText("B",186,580);
  for(const [i,j] of scene.walls) {
    const x=i*10+5,y=795-j*10;
    disk(c,x,y,mini?10:7,"#593724");
    disk(c,x,y,5,"#e87926");
    if(mode==="flat") disk(c,x,y,2.5,"white");
  }
}
export function drawCourse(canvas, scene, plan, mini=false, mode="flat") {
  canvas.width=mini?240:1200;
  canvas.height=mini?160:800;
  const c=canvas.getContext("2d");
  if (mini) c.scale(.2,.2);
  c.fillStyle="#f7f6f2";
  c.fillRect(0,0,1200,800);
  if(scene.clinic) drawClinic(c,scene,mini,mode);
  else if (!mini) {
    for(let x=10;x<1200;x+=20)
      for(let y=10;y<800;y+=20) disk(c,x,y,1.5,"#d3cfc6");
    const tile=document.createElement("canvas");
    tile.width=tile.height=10;
    const t=tile.getContext("2d");
    t.fillStyle="#e7e4dd";
    t.fillRect(0,0,10,10);
    line(t,[[0,10],[10,0]],"#ccc8bf",2);
    c.fillStyle=c.createPattern(tile,"repeat");
    for(const [x,y] of plan.margin || []) c.fillRect(20*x,780-20*y,20,20);
    if(mode!=="flat") {
      c.fillStyle="#40372528";
      c.beginPath();
      for(const [x,y] of scene.walls) c.rect(20*x+12,780-20*y-17,22,24);
      c.fill();
    }
  }
  if(!scene.clinic) for(const [x,y] of scene.walls) {
    c.fillStyle="#64615c";
    c.fillRect(20*x,780-20*y,mini?24:20,20);
    if(!mini) {
      c.fillStyle="#474541";
      c.fillRect(20*x,798-20*y,20,2);
    }
  }
  const points=(mode==="follow" || mode==="driver") ? [] : (plan.path || []).map(point);
  if(scene.clinic) line(c,points,routeColor,mini?7:2.5,mini?[]:[7,5]);
  else line(c,points,routeColor,mini?16:5,mini?[]:[13,9]);
  if (!mini) for(let k=6;k<points.length-3;k+=10) {
    const [x,y]=points[k];
    c.save();
    c.translate(x,y);
    if(scene.clinic) c.scale(.65,.65);
    c.rotate(Math.atan2(points[k+1][1]-points[k-1][1],points[k+1][0]-points[k-1][0]));
    line(c,[[-7,-8],[2,0],[-7,8]],routeColor,4);
    c.restore();
  }
  if(scene.clinic) return;
  for (const [cell,color,label] of [[scene.start,trailColor,"A"],[scene.goal,routeColor,"B"]]) {
    const [x,y]=center(cell);
    disk(c,x,y,mini?37:41,color+"22");
    if(!mini && mode==="overview" && label==="B") {
      disk(c,x,y,23,color);
      disk(c,x,y,14,"#fffbf7");
      continue;
    }
    disk(c,x,y,mini?31:22,color);
    if(!mini) {
      c.fillStyle="#ffffff";
      c.font="bold 27px system-ui";
      c.textAlign="center";
      c.fillText(label,x,y+9);
    }
  }
}

export function drawCar(canvas, base, view, trace, showScan, mode, reference=[],clinic=false) {
  const {pose, scan, target} = view;
  const c=canvas.getContext("2d");
  c.drawImage(base,0,0);
  c.save();
  if(clinic) clinicFrame(c);
  if (reference.length) line(c, reference.map(point), "#974963", clinic?5:9, [13,9]);
  if(!pose) {c.restore();return}
  if (showScan && scan) {
    const origin = point(scan.origin);
    scan.ranges.forEach((r, i) => {
      const angle = scan.angle + i * scan.increment;
      const hit = point([scan.origin[0] + r*Math.cos(angle), scan.origin[1] + r*Math.sin(angle)]);
      line(c, [origin, hit], "#625e552a", 1.5);
      if (r < 3) {
        disk(c, ...hit, 5, "#fff");
        disk(c, ...hit, 3.5, "#9e3528");
      }
    });
  }
  if(target && (mode==="flat" || mode==="overview")) {
    const [x,y] = point(target);
    c.strokeStyle = "#554634";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x,y,9,0,2*Math.PI);
    c.stroke();
  }
  const path=trace.map(point);
  line(c,path,"#ffffff70",clinic?5:7);
  line(c,path,trailColor,clinic?2.8:5);
  if (mode!=="flat") {
    c.restore();
    return;
  }
  c.translate(...point(pose));
  if(clinic) c.scale(.58,.58);
  c.rotate(-pose[2]);
  // Enlarged icon for readability. The collision radius is defined in Python.
  function box(x,y,w,h,r,fill) {
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=fill; c.fill();
  }
  for(const x of [-21,8]) for(const y of [-21,12]) box(x,y,15,9,3,"#242321");
  box(-30,-17,60,34,10,"#df9140");
  box(-18,-13,32,26,7,"#514b44");
  box(-13,-10,17,20,5,"#dad6cd");
  for (const y of [-12,5]) {
    box(25,y,5,7,2,"#fff2c6");
    box(-30,y,5,7,2,"#96392d");
  }
  c.restore();
}
