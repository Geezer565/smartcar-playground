import * as T from "./three.module.min.js";

// Metres. The simulation's (x, y) plane maps to Three's (x, -z).
const cube = new T.BoxGeometry();
const cylinder = new T.CylinderGeometry(.5, .5, 1, 24);
const paints = new Map();
function paint(color) {
  if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({color, roughness:.64}));
  return paints.get(color);
}
function part(parent, color, size, position, geometry = cube) {
  const object = new T.Mesh(geometry, paint(color));
  object.scale.set(...size);
  object.position.set(...position);
  parent.add(object);
  return object;
}

function rover(base) {
  const car = new T.Group();
  const rubber = 0x252427, alloy = 0xcac6b9, amber = 0xf69826;
  const wheels = [];
  const mid = base/2;
  part(car, rubber, [base+.082,.025,.121], [mid,.044,0]);
  part(car, amber, [base+.063,.03,.103], [mid,.07,0]);
  part(car, 0x383735, [base+.018,.014,.08], [mid,.092,0]);
  part(car, 0xf0ede1, [.064,.027,.073], [mid,.108,0]);
  part(car, rubber, [.05,.026,.05], [mid,.135,0], cylinder);
  part(car, amber, [.043,.006,.043], [mid,.15,0], cylinder);
  part(car, rubber, [.025,.045,.051], [base,.104,0]);
  part(car, 0x797976, [.019,.015,.019], [base+.015,.115,0], cylinder).rotation.z = Math.PI/2;
  for (const side of [-1,1]) {
    part(car, 0xffeec2, [.008,.016,.022], [base+.034,.072,.034*side]);
    part(car, 0xbf2c13, [.009,.014,.024], [-.034,.072,.034*side]);
    for (const front of [false,true]) {
      const pivot = new T.Group();
      pivot.position.set(front ? base : 0, .034, side*.071);
      car.add(pivot);
      const wheel = new T.Group();
      pivot.add(wheel);
      part(wheel,rubber,[.068,.028,.068],[0,0,0],cylinder).rotation.x = Math.PI/2;
      part(wheel,alloy,[.039,.029,.039],[0,0,0],cylinder).rotation.x = Math.PI/2;
      part(wheel,rubber,[.008,.028,.03],[0,0,0]);
      wheels.push({front,pivot,wheel,side});
    }
  }
  // Soft contact shadow, attached to the chassis.
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 96;
  const ctx = stamp.getContext("2d");
  const shade = ctx.createRadialGradient(48,48,10,48,48,48);
  shade.addColorStop(0,"#251809cc");
  shade.addColorStop(1,"#25180900");
  ctx.fillStyle = shade;
  ctx.fillRect(0,0,96,96);
  const shadow = new T.Mesh(new T.PlaneGeometry(base+.28,.3),
    new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),transparent:true,depthWrite:false}));
  shadow.rotation.x = -Math.PI/2;
  shadow.position.set(mid,.001,0);
  car.add(shadow);
  return {car, wheels, base, shadow};
}

function courseShadow() {
  const stamp=document.createElement("canvas");
  stamp.width=720;
  stamp.height=520;
  const c=stamp.getContext("2d");
  c.shadowColor="#37281970";
  c.shadowBlur=21;
  c.shadowOffsetY=10;
  c.fillRect(60,60,600,400);
  const mesh=new T.Mesh(new T.PlaneGeometry(14.4,10.4),
    new T.MeshBasicMaterial({map:new T.CanvasTexture(stamp),transparent:true,depthWrite:false}));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.set(6,-.245,-4);
  return mesh;
}

function finishFlag() {
  const group=new T.Group();
  part(group,0x332f2a,[.036,.85,.036],[0,.425,0],cylinder);
  for(let i=0;i<5;i++) for(let j=0;j<3;j++) {
    part(group,(i+j)%2 ? 0xfffcf6 : 0x2f2c28,[.113,.113,.025],[(i+.5)*.112,.79-j*.112,0]);
  }
  return group;
}

export function createWorld(canvas, map, onLost) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  canvas.addEventListener("webglcontextlost", onLost);
  const scene = new T.Scene();
  const horizon = new T.Color(0xe9e5dc);
  const flag = finishFlag();
  const shadow=courseShadow();
  scene.add(shadow,flag);
  const fog = new T.Fog(0xe9e5dc, 9, 22);
  const ambient = new T.HemisphereLight(0xfff9ef, 0xdad3c7, 1.85);
  const sun = new T.DirectionalLight(0xfff9ee, 2.3);
  sun.position.set(-3,8,5);
  scene.add(ambient,sun);
  const rim=part(scene,0x56514c,[12.13,.18,8.13],[6,-.095,-4]);
  const edge=part(scene,0xb1aba0,[12.24,.07,8.24],[6,-.2,-4]);
  const cones=new T.Group();
  const coneShape=new T.CylinderGeometry(.009,.047,.16,16);
  const stripe=new T.CylinderGeometry(.024,.032,.03,16);
  scene.add(cones);
  const texture = new T.CanvasTexture(map);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = Math.min(4,renderer.capabilities.getMaxAnisotropy());
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  const floor = new T.Mesh(new T.PlaneGeometry(12,8),new T.MeshBasicMaterial({map:texture}));
  floor.rotation.x = -Math.PI/2;
  floor.position.set(6,0,-4);
  scene.add(floor);
  // Solid geometry keeps route markings sharp from the onboard camera.
  const markings = new T.InstancedMesh(cube,new T.MeshBasicMaterial({color:0xca541a}),4800);
  markings.frustumCulled=false;
  const ring = new T.Mesh(new T.RingGeometry(.046,.059,32),new T.MeshBasicMaterial({color:0x554634}));
  ring.rotation.x=-Math.PI/2;
  scene.add(markings,ring);
  let route;
  function setRoute(points) {
    if(route===points) return;
    route=points;
    let n=0;
    for(let i=1;i<points.length;i++) {
      const [x,y]=points[i-1], [u,v]=points[i];
      const dx=u-x, dy=v-y;
      const m=new T.Matrix4().makeRotationY(Math.atan2(dy,dx));
      m.scale(new T.Vector3(Math.hypot(dx,dy)*.6,.001,.03));
      m.setPosition(x+dx/2,.001,-y-dy/2);
      markings.setMatrixAt(n++,m);
    }
    markings.count=n;
    markings.instanceMatrix.needsUpdate=true;
  }
  const walls = new T.InstancedMesh(cube,new T.MeshStandardMaterial(),2400*3);
  walls.frustumCulled = false;
  scene.add(walls);
  const matrix = new T.Matrix4();
  let course, vehicle, width, height, occupied;
  function setup(data, wheelbase) {
    if (!vehicle || vehicle.base!==wheelbase) {
      if (vehicle) {
        scene.remove(vehicle.car);
        vehicle.shadow.geometry.dispose();
        vehicle.shadow.material.map.dispose();
        vehicle.shadow.material.dispose();
      }
      vehicle = rover(wheelbase);
      scene.add(vehicle.car);
    }
    if(course===data.walls) return;
    course=data.walls;
    const [w,h]=data.clinic?[5,5]:[12,8];
    for(const item of [floor,shadow,rim,edge]) {
      item.position.x=w/2;
      item.position.z=-h/2;
    }
    rim.scale.set(w+.13,.18,h+.13);
    edge.scale.set(w+.24,.07,h+.24);
    floor.scale.set(w/12,h/8,1);
    shadow.scale.copy(floor.scale);
    texture.repeat.x=data.clinic?2/3:1;
    texture.offset.x=data.clinic?1/6:0;
    cones.clear();
    walls.visible=!data.clinic;
    occupied=new Set();
    if(data.clinic) {
      for(const [i,j] of course) {
        const x=(i+.5)/10, z=-(j+.5)/10;
        part(cones,0x40342b,[.10,.016,.10],[x,.008,z]);
        part(cones,0xec6719,[1,1,1],[x,.096,z],coneShape);
        part(cones,0xfffcf6,[1,1,1],[x,.10,z],stripe);
      }
      return;
    }
    occupied=new Set(course.map(([i,j])=>j*60+i));
    let index=0;
    function section(x,z,h,thickness,size,color) {
      matrix.makeScale(size,thickness,size);
      matrix.setPosition(x,h,z);
      walls.setMatrixAt(index,matrix);
      walls.setColorAt(index++,new T.Color(color));
    }
    for(const [i,j] of course) {
      const x=(i+.5)*.2, z=-(j+.5)*.2;
      section(x,z,.145,.29,.2,0x77736b);
      section(x,z,.28,.052,.202,(i+j)%4<2 ? 0xf3efe3 : 0xd07729);
      section(x,z,.317,.024,.193,0x4b4844);
    }
    walls.count=index;
    walls.instanceMatrix.needsUpdate=true;
    if(walls.instanceColor) walls.instanceColor.needsUpdate=true;
  }

  const top = new T.OrthographicCamera(-6,6,4,-4,.05,80);
  const follow = new T.PerspectiveCamera(57,1.5,.025,50);
  let azimuth=-.25, elevation=.92, zoom=1, drag, current;
  function render() {
    if(!current || !canvas.clientWidth) return;
    const {view,data,mode,base}=current;
    setup(data,base);
    if(width!==canvas.clientWidth || height!==canvas.clientHeight) {
      width=canvas.clientWidth;
      height=canvas.clientHeight;
      renderer.setSize(width,height,false);
    }
    const aspect=width/height;
    const [x,y,yaw]=view.pose || [6,4,0];
    vehicle.car.visible=!!view.pose;
    vehicle.car.position.set(x,0,-y);
    vehicle.car.rotation.y=yaw;
    const overview=mode==="overview" || !view.pose;
    scene.background=overview ? null : horizon;
    flag.visible=!data.clinic && overview && (view.gap??1)>.55;
    flag.position.set((data.goal[0]+.5)*.2,0,-(data.goal[1]+.5)*.2);
    flag.rotation.y=azimuth;
    markings.visible=!overview;
    ring.visible=!overview && !!view.target;
    if(view.target) ring.position.set(view.target[0],.003,-view.target[1]);
    scene.fog=overview ? null : fog;
    vehicle.car.scale.setScalar(overview ? (data.clinic?1.25:1.95) : 1);
    for(const {front,pivot,wheel,side} of vehicle.wheels) {
      const angle = T.MathUtils.degToRad(view.steer||0);
      const curvature = Math.tan(angle)/base;
      pivot.rotation.y=front ? Math.atan2(Math.tan(angle),1+side*.071*curvature) : 0;
      wheel.rotation.z=-(view.distance||0)/.034;
    }
    if(overview) {
      const c=Math.cos(azimuth), s=Math.sin(azimuth);
      const [w,h]=data.clinic?[5,5]:[12,8];
      const spanX=(w+.5)*Math.abs(c)+(h+.5)*Math.abs(s);
      const spanY=((w+.5)*Math.abs(s)+(h+.5)*Math.abs(c))*Math.sin(elevation)+(data.clinic ? .38 : .65);
      const half=Math.max(spanY,spanX/aspect)*.5/zoom;
      top.left=-half*aspect; top.right=half*aspect;
      top.top=half; top.bottom=-half;
      top.position.set(w/2+16*s*Math.cos(elevation),16*Math.sin(elevation),-h/2+16*c*Math.cos(elevation));
      top.lookAt(w/2,0,-h/2);
      top.updateProjectionMatrix();
      renderer.render(scene,top);
    } else {
      const dx=Math.cos(yaw), dz=-Math.sin(yaw);
      const driver=mode==="driver";
      let back=driver ? -base : .82;
      if(!driver) {
        // Shorten the boom before a wall can hide the rear axle.
        for(let d=.06;d<back;d+=.04) {
          const i=Math.floor((x-d*dx)*5), j=Math.floor((y+d*dz)*5);
          if(i>=0 && i<60 && j>=0 && j<40 && occupied.has(j*60+i)) {
            back=Math.max(.08,d-.07);
            break;
          }
        }
      }
      follow.position.set(x-back*dx,driver ? .17 : .64,-y-back*dz);
      const ahead=driver ? 1.18 : .4*back+.08;
      follow.lookAt(x+dx*ahead,0,-y+dz*ahead);
      follow.aspect=aspect;
      follow.updateProjectionMatrix();
      renderer.render(scene,follow);
    }
  }
  canvas.onpointerdown=e=>{
    if(current?.mode!=="overview") return;
    canvas.setPointerCapture(e.pointerId);
    drag=[e.clientX,e.clientY,azimuth,elevation];
  };
  canvas.onpointermove=e=>{
    if(!drag) return;
    azimuth=drag[2]-(e.clientX-drag[0])*.008;
    elevation=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.008,.33,1.53);
    render();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  new ResizeObserver(render).observe(canvas);
  return {
    draw(view,data,mode,base,points) {
      setRoute(points);
      current={view,data,mode,base};
      texture.needsUpdate=true;
      render();
    },
    zoom(delta) {
      if(!delta) {azimuth=-.25; elevation=.92; zoom=1}
      else zoom=T.MathUtils.clamp(zoom+delta,.75,2.25);
      render();
    }
  };
}
