"""Small stateful adapter shared by the browser worker and native checks."""
import json
import math

from smartcar_kit.control import PurePursuit, PursuitConfig
import clinic
from smartcar_kit.messages import Pose2D, Velocity
from smartcar_kit.mission import Event
from smartcar_kit.planning import GridMap, astar
from smartcar_kit.runtime import RobotRuntime
from smartcar_kit.simulation import DemoConfig, collision, demo_world, move, scan_world
from vehicle import Setup, Vehicle, cross_track_error


def scenes():
    grid, start, goal = demo_world(DemoConfig())
    islands = [(x, y) for x in range(60) for y in range(40)
               if (16 <= x <= 21 and 7 <= y <= 20)
               or (32 <= x <= 38 and 19 <= y <= 32)]
    return [dict(start=start, goal=goal, walls=walls, speed=0.45)
            for walls in (sorted(grid.blocked), islands, [])] + [clinic.scene()]


class Drive:
    def plan(self, scene):
        setup = Setup(**scene.get('physics', {}))
        self.car = Vehicle(setup) if 'physics' in scene else None
        self.braking_for = None
        cfg = self.cfg = DemoConfig(speed=scene['speed'], lookahead=setup.lookahead)
        self.clinic = scene.get('clinic', False)
        geometry = (50, 50, .1) if self.clinic else (60, 40, cfg.resolution)
        self.grid = GridMap(*geometry, frozenset(map(tuple, scene['walls'])))
        self.leg = 0
        if self.clinic:
            path, self.stops = clinic.route(scene['clockwise'])
            return self.prepare(path, dict(margin=[]))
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
        return self.prepare(path, result)

    def prepare(self, path, result):
        cfg = self.cfg
        self.path = path
        self.pursuit = PursuitConfig(cruise_speed=cfg.speed, lookahead=cfg.lookahead)
        self.start_leg()
        yaw = math.atan2(path[1][1]-path[0][1], path[1][0]-path[0][0])
        self.pose = Pose2D(*path[0], yaw)
        self.ticks = 0
        self.distance = self.speed = self.yaw_rate = 0.0
        self.command = Velocity()
        self.error = self.peak = self.sum_squared = 0.
        self.limited = 0
        self.target = None
        self.scan = scan_world(self.grid, self.pose, 0)
        self.scan_pose = self.pose
        self.status = 'ready'
        return dict(result, path=path, **self.snapshot())

    def start_leg(self):
        # Avoid jumping to the return path where the loop shares the gate.
        # Only the pickup and parking point require a full stop.
        track = self.path
        if self.clinic:
            start = self.stops[self.leg-1] if self.leg else 0
            end = self.stops[self.leg]
            self.transition = end-start
            track = self.path[start:end+1+(24 if self.leg in (1, 2) else 0)]
        self.goal = track[-1] if self.leg == 0 else self.path[-1]
        if self.leg >= 2:
            self.robot.follower = PurePursuit(track, self.pursuit)
            return
        self.robot = RobotRuntime(track, self.pursuit)
        self.robot.event(Event.ARM)
        self.robot.event(Event.START)

    def snapshot(self):
        p = self.pose
        scan = self.scan
        front = [r for i, r in enumerate(scan.ranges)
                 if abs(scan.angle_min + i * scan.angle_increment) <= math.pi / 4]
        return dict(status=self.status, pose=[p.x, p.y, p.yaw], leg=self.leg,
                    steer=math.degrees(self.car.angle) if self.car else None,
                    request=self.command.speed, peak=self.peak, error=self.error,
                    rms=math.sqrt(self.sum_squared / max(1, self.ticks)),
                    limited=self.limited*self.cfg.dt, braking=self.braking_for,
                    yaw_rate=self.yaw_rate, target=self.target, front=min(front),
                    scan=dict(origin=[self.scan_pose.x, self.scan_pose.y],
                              angle=self.scan_pose.yaw + scan.angle_min,
                              increment=scan.angle_increment, ranges=scan.ranges),
                    time=self.ticks*self.cfg.dt, distance=self.distance, speed=self.speed,
                    gap=math.dist((p.x, p.y), self.goal))

    def ideal_step(self, p, dt):
        for sub in range(1, 6):
            q = move(p, self.command, dt*sub/5)
            if collision(self.grid, q, self.cfg.robot_radius):
                return p, 0., True
        return q, math.hypot(q.x-p.x, q.y-p.y), False

    def advance(self, count):
        trace, rows = [], []
        dt = self.cfg.dt
        for _ in range(count):
            if self.status not in ('ready', 'moving'):
                break
            now = self.ticks * dt
            p = self.pose
            self.scan_pose = p
            self.scan = scan_world(self.grid, p, now)
            if self.braking_for is None:
                if self.leg in (1, 2) and self.robot.follower.index >= self.transition:
                    self.leg += 1
                    self.start_leg()
                out = self.robot.step(p, pose_stamp=now, scan=self.scan, now=now, dt=dt)
                self.command, self.target = out.result.command, out.target
                if out.state == 'completed' or out.result.reason != 'ok':
                    self.braking_for = 'done' if out.state == 'completed' else out.result.reason
                    self.command = Velocity()
            if self.car:
                q, travel, hit = self.car.step(self.grid, p, self.command, dt)
                self.speed, self.yaw_rate = self.car.speed, self.car.yaw_rate
                self.limited += int(self.car.skid)
            elif self.braking_for and not self.clinic:
                self.speed = self.yaw_rate = 0.
                self.status = self.braking_for
                break
            else:
                self.speed, self.yaw_rate = self.command.speed, self.command.yaw_rate
                q, travel, hit = self.ideal_step(p, dt)
            self.pose = q
            self.distance += travel
            self.ticks += 1
            trace.append([q.x, q.y])
            self.error = cross_track_error(q, self.robot.follower.path)
            self.peak = max(self.peak, self.error)
            self.sum_squared += self.error**2
            rows.append([self.ticks*dt, q.x, q.y, q.yaw, self.command.speed, self.speed,
                         self.yaw_rate, math.degrees(self.car.angle) if self.car else None,
                         self.error, int(self.car is not None and self.car.skid)])
            self.status = 'moving'
            if hit:
                self.status, self.speed, self.yaw_rate = 'contact', 0., 0.
            elif self.clinic and not clinic.on_course(q.x, q.y):
                self.status, self.speed, self.yaw_rate = 'off_course', 0., 0.
            elif self.braking_for and (not self.car or self.car.stopped):
                self.status = self.braking_for
                if self.status == 'done' and math.dist((q.x, q.y), self.goal) > .12:
                    self.status = 'overshoot'
                if self.status == 'done' and self.clinic and self.leg == 0:
                    self.leg = 1
                    self.start_leg()
                    self.status, self.braking_for = 'moving', None
            if self.status == 'moving' and self.ticks >= (3600 if self.clinic else 6000):
                self.status, self.speed, self.yaw_rate = 'timeout', 0, 0
        return dict(self.snapshot(), trace=trace, rows=rows)

    def stop(self):
        self.robot.emergency_stop()
        self.command = Velocity()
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
