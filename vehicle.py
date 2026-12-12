"""Planar, forward-only rear-axle bicycle model for the browser test bench."""
from collections import deque
from dataclasses import dataclass
import math

from smartcar_kit.chassis import Ackermann
from smartcar_kit.messages import Velocity
from smartcar_kit.simulation import move


@dataclass(frozen=True)
class Setup:
    wheelbase: float = 0.16  # m
    limit: float = 30.0      # degrees
    rate: float = 180.0      # degrees/s
    delay: int = 50          # ms, in controller periods
    acceleration: float = 0.65
    braking: float = 0.85
    grip: float | None = 0.8  # None disables the combined traction limit
    lookahead: float = 0.42  # m

    def __post_init__(self):
        for value, lo, hi in ((self.wheelbase, .1, .30), (self.limit, 10, 45),
                              (self.rate, 30, 360), (self.delay, 0, 400),
                              (self.acceleration, .1, 1.5), (self.braking, .1, 2),
                              (self.lookahead, .2, 1.2)):
            if not lo <= value <= hi:
                raise ValueError("parameter outside the test range")
        if self.grip is not None and not .03 <= self.grip <= 1:
            raise ValueError("grip outside the test range")
        if self.delay % 50:
            raise ValueError("delay must be a multiple of 50 ms")


class Vehicle:
    # Dimensions relative to the rear axle. The renderer uses the same offsets.
    half_width = .085
    overhang = .05

    def __init__(self, setup):
        self.setup = setup
        self.drive = Ackermann(setup.wheelbase, math.radians(setup.limit))
        self.queue = deque([Velocity()] * int(setup.delay // 50))
        self.speed = self.angle = self.yaw_rate = 0.
        self.skid = False

    def contact(self, grid, pose):
        """Oriented rectangle vs boundary and occupied squares, separating axes."""
        half = self.setup.wheelbase / 2
        length, width = half + self.overhang, self.half_width
        c, s = math.cos(pose.yaw), math.sin(pose.yaw)
        x, y = pose.x + half*c, pose.y + half*s
        rx, ry = abs(c)*length + abs(s)*width, abs(s)*length + abs(c)*width
        r = grid.resolution
        if x <= rx or y <= ry or x+rx >= grid.width*r or y+ry >= grid.height*r:
            return True
        projection = (abs(c)+abs(s))*r/2
        for i in range(math.floor((x-rx)/r)-1, math.floor((x+rx)/r)+1):
            for j in range(math.floor((y-ry)/r)-1, math.floor((y+ry)/r)+1):
                if (i, j) not in grid.blocked:
                    continue
                dx, dy = (i+.5)*r-x, (j+.5)*r-y
                if (abs(dx) <= rx+r/2 and abs(dy) <= ry+r/2
                        and abs(dx*c+dy*s) <= length+projection
                        and abs(dy*c-dx*s) <= width+projection):
                    return True
        return False

    def step(self, grid, pose, command, dt):
        self.queue.append(command)
        requested, target = self.drive.convert(self.queue.popleft())
        h = dt / 5
        max_delta = math.radians(self.setup.rate)*h
        grip = math.inf if self.setup.grip is None else self.setup.grip * 9.81
        travel = 0.
        self.skid = False
        for _ in range(5):
            self.angle += max(-max_delta, min(max_delta, target-self.angle))
            # Longitudinal acceleration has priority in the friction budget.
            acceleration = max(-min(grip, self.setup.braking),
                               min(grip, self.setup.acceleration, (requested-self.speed)/h))
            next_speed = max(0., self.speed + acceleration*h)
            v = (self.speed + next_speed)/2
            omega = v*math.tan(self.angle)/self.setup.wheelbase
            lateral = math.sqrt(max(0., grip**2-acceleration**2))
            if abs(v*omega) > lateral:
                omega = math.copysign(lateral/v, omega)
                self.skid = True
            predicted = move(pose, Velocity(v, omega), h)
            if self.contact(grid, predicted):
                self.speed = self.yaw_rate = 0.
                return pose, travel, True
            pose = predicted
            self.speed = next_speed
            self.yaw_rate = omega if next_speed else 0.
            travel += v*h
        return pose, travel, False

    @property
    def stopped(self):
        return self.speed < 1e-8 and not any(cmd.speed for cmd in self.queue)


def cross_track_error(pose, path):
    """Distance from the rear axle to the nearest point of the route polyline."""
    best = math.inf
    for (x, y), (u, v) in zip(path, path[1:]):
        dx, dy = u-x, v-y
        px, py = pose.x-x, pose.y-y
        fraction = max(0., min(1., (px*dx+py*dy)/(dx*dx+dy*dy)))
        best = min(best, math.hypot(px-fraction*dx, py-fraction*dy))
    return best
