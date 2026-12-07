const aqua = "#4df4ce", gold = "#ffc265";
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
export function drawCourse(canvas, scene, plan, mini=false) {
  canvas.width=mini?240:1200;
  canvas.height=mini?160:800;
  const c=canvas.getContext("2d");
  if (mini) c.scale(.2,.2);
  c.fillStyle="#122938";
  c.fillRect(0,0,1200,800);
  if (!mini) {
    for(let x=10;x<1200;x+=20)
      for(let y=10;y<800;y+=20) disk(c,x,y,1.5,"#345162");
    const tile=document.createElement("canvas");
    tile.width=tile.height=10;
    const t=tile.getContext("2d");
    t.fillStyle="#203b4b";
    t.fillRect(0,0,10,10);
    line(t,[[0,10],[10,0]],"#304d5d",2);
    c.fillStyle=c.createPattern(tile,"repeat");
    for(const [x,y] of plan.margin || []) c.fillRect(20*x,780-20*y,20,20);
  }
  for(const [x,y] of scene.walls) {
    c.fillStyle="#acc6d7";
    c.fillRect(20*x,780-20*y,mini?24:20,20);
    if(!mini) {
      c.fillStyle="#809fb2";
      c.fillRect(20*x,798-20*y,20,2);
    }
  }
  const points=(plan.path || []).map(point);
  line(c,points,gold,mini?16:4,mini?[]:[11,10]);
  if (!mini) for(let k=6;k<points.length-3;k+=10) {
    const [x,y]=points[k];
    c.save();
    c.translate(x,y);
    c.rotate(Math.atan2(points[k+1][1]-points[k-1][1],points[k+1][0]-points[k-1][0]));
    line(c,[[-7,-8],[2,0],[-7,8]],gold,4);
    c.restore();
  }
  for (const [cell,color,label] of [[scene.start,aqua,"A"],[scene.goal,gold,"B"]]) {
    const [x,y]=center(cell);
    disk(c,x,y,mini?37:41,color+"22");
    disk(c,x,y,mini?31:22,color);
    if(!mini) {
      c.fillStyle="#102432";
      c.font="bold 27px system-ui";
      c.textAlign="center";
      c.fillText(label,x,y+9);
    }
  }
}

export function drawCar(canvas, base, view, trace, showScan) {
  const {pose, scan, target} = view;
  const c=canvas.getContext("2d");
  c.drawImage(base,0,0);
  if(!pose) return;
  c.save();
  if (showScan && scan) {
    const origin = point(scan.origin);
    scan.ranges.forEach((r, i) => {
      const angle = scan.angle + i * scan.increment;
      const hit = point([scan.origin[0] + r*Math.cos(angle), scan.origin[1] + r*Math.sin(angle)]);
      line(c, [origin, hit], "#85cfff33", 1.5);
      if (r < 3) disk(c, ...hit, 4, "#88d4ff");
    });
  }
  if(target) {
    const [x,y] = point(target);
    c.strokeStyle = "#fff";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x,y,9,0,2*Math.PI);
    c.stroke();
  }
  const path=trace.map(point);
  line(c,path,aqua+"30",16);
  line(c,path,aqua,5);
  c.translate(...point(pose));
  c.rotate(-pose[2]);
  // Enlarged icon for readability. The collision radius is defined in Python.
  function box(x,y,w,h,r,fill) {
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=fill; c.fill();
  }
  for(const x of [-21,8]) for(const y of [-21,12]) box(x,y,15,9,3,"#050e18");
  box(-30,-17,60,34,10,"#eafaff");
  box(-18,-13,32,26,7,"#164054");
  box(-13,-10,17,20,5,"#23b59f");
  for (const y of [-12,5]) {
    box(25,y,5,7,2,aqua);
    box(-30,y,5,7,2,"#fd7156");
  }
  c.restore();
}
