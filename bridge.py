"""Small stateful adapter shared by the browser worker and native checks."""
import json
import math

from smartcar_kit.control import PursuitConfig
from smartcar_kit.messages import Pose2D
from smartcar_kit.mission import Event
from smartcar_kit.planning import GridMap, astar
from smartcar_kit.runtime import RobotRuntime
from smartcar_kit.simulation import DemoConfig, collision, demo_world, move, scan_world


def scenes():
    grid, start, goal = demo_world(DemoConfig())
    islands = [(x, y) for x in range(60) for y in range(40)
               if (16 <= x <= 21 and 7 <= y <= 20)
               or (32 <= x <= 38 and 19 <= y <= 32)]
    return [dict(start=start, goal=goal, walls=walls, speed=0.45)
            for walls in (sorted(grid.blocked), islands, [])]


class Drive:
    def plan(self, scene):
        cfg = self.cfg = DemoConfig(speed=scene['speed'])
        self.grid = GridMap(60, 40, cfg.resolution, frozenset(map(tuple, scene['walls'])))
        a, b = tuple(scene['start']), tuple(scene['goal'])
        inflated = self.grid.inflate(cfg.planning_clearance)
        self.status = 'invalid'
        result = dict(margin=sorted(inflated.blocked), path=[])
        if a == b or not inflated.free(a) or not inflated.free(b):
            return dict(result, status='same' if a == b else 'clearance')
        try:
            cells = astar(inflated, a, b)
        except ValueError:
            return dict(result, status='unreachable')
        path = [self.grid.world(cell) for cell in cells]
        self.goal = path[-1]
        self.robot = RobotRuntime(path, PursuitConfig(cruise_speed=cfg.speed, lookahead=cfg.lookahead))
        self.robot.event(Event.ARM)
        self.robot.event(Event.START)
        yaw = math.atan2(path[1][1]-path[0][1], path[1][0]-path[0][0])
        self.pose = Pose2D(*path[0], yaw)
        self.ticks = 0
        self.distance = self.speed = self.yaw_rate = 0.0
        self.target = None
        self.scan = scan_world(self.grid, self.pose, 0)
        self.scan_pose = self.pose
        self.status = 'ready'
        return dict(result, path=path, **self.snapshot())

    def snapshot(self):
        p = self.pose
        scan = self.scan
        front = [r for i, r in enumerate(scan.ranges)
                 if abs(scan.angle_min + i * scan.angle_increment) <= math.pi / 4]
        return dict(status=self.status, pose=[p.x, p.y, p.yaw],
                    yaw_rate=self.yaw_rate, target=self.target, front=min(front),
                    scan=dict(origin=[self.scan_pose.x, self.scan_pose.y],
                              angle=self.scan_pose.yaw + scan.angle_min,
                              increment=scan.angle_increment, ranges=scan.ranges),
                    time=self.ticks*self.cfg.dt, distance=self.distance, speed=self.speed,
                    gap=math.dist((p.x, p.y), self.goal))

    def advance(self, count):
        trace = []
        dt = self.cfg.dt
        for _ in range(count):
            if self.status not in ('ready', 'moving'):
                break
            now = self.ticks * dt
            p = self.pose
            self.scan_pose = p
            self.scan = scan_world(self.grid, p, now)
            out = self.robot.step(p, pose_stamp=now, scan=self.scan,
                                  now=now, dt=dt)
            self.speed = out.result.command.speed
            self.yaw_rate = out.result.command.yaw_rate
            self.target = out.target
            if out.state == 'completed' or out.result.reason != 'ok':
                self.status = 'done' if out.state == 'completed' else out.result.reason
                break
            # Only nearby cells can touch the disk during a single 50 ms step.
            x, y = self.grid.cell(p.x, p.y)
            reach = math.ceil((self.cfg.robot_radius + abs(self.speed)*dt)/self.grid.resolution)
            near = {(i, j) for i in range(x-reach, x+reach+1)
                    for j in range(y-reach, y+reach+1)} & self.grid.blocked
            local = GridMap(60, 40, self.grid.resolution, near)
            for sub in range(1, 6):
                q = move(p, out.result.command, dt*sub/5)
                if collision(local, q, self.cfg.robot_radius):
                    self.status, self.speed, self.yaw_rate = 'contact', 0, 0
                    return dict(self.snapshot(), trace=trace)
            self.pose = q
            self.distance += math.hypot(q.x-p.x, q.y-p.y)
            self.ticks += 1
            trace.append([q.x, q.y])
            self.status = 'moving'
            if self.ticks >= 6000:
                self.status, self.speed, self.yaw_rate = 'timeout', 0, 0
        return dict(self.snapshot(), trace=trace)

    def stop(self):
        self.robot.emergency_stop()
        self.status, self.speed, self.yaw_rate = 'estop', 0, 0
        return self.snapshot()


drive = Drive()


def dispatch(action, payload):
    data = json.loads(payload)
    if action == 'plan':
        result = drive.plan(data)
    elif action == 'tick':
        result = drive.advance(data)
    elif action == 'stop':
        result = drive.stop()
    else:
        raise ValueError(action)
    return json.dumps(result)
