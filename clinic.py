"""Driving exercise based on the March 2026 smart healthcare course drawing."""
import math


def scene():
    cones = [(4, 11), (14, 15), (26, 1), (34, 12), (41, 2)]
    return dict(clinic=True, clockwise=True, start=(5, 2), goal=(5, 2),
                walls=cones, speed=.35)


def on_course(x, y):
    """Painted zones constrain the rear axle but do not reflect laser rays."""
    if y < 2 or (2 <= x <= 3 and y <= 3.43):
        return True
    def in_rect(width, height, r):
        dx = max(0, abs(x-2.5) - width/2 + r)
        dy = max(0, abs(y-3.755) - height/2 + r)
        return math.hypot(dx, dy) <= r
    return in_rect(4, 1.65, .31) and not in_rect(3, .65, .10)


def route(clockwise):
    """Sample the demonstration line in metres, from P back to P."""
    path = [(.55, .25)]

    def line(x, y):
        a, b = path[-1]
        n = math.ceil(math.hypot(x-a, y-b)/.08)
        path.extend((a+(x-a)*i/n, b+(y-b)*i/n) for i in range(1, n+1))

    def arc(x, y, r, start, end):
        step = 10 if end > start else -10
        for angle in range(start, end+step, step):
            t = math.radians(angle)
            line(x+r*math.cos(t), y+r*math.sin(t))

    line(2.3, .63)
    line(4.32, .95)
    arc(4.32, 1.33, .38, -90, 60)
    pickup = len(path)-1
    arc(4.32, 1.33, .38, 70, 90)
    line(3.08, 1.65)
    arc(3.08, 2.23, .58, -90, -180)
    line(2.5, 2.72)
    entry = len(path)-1
    # Reverse only the loop, keeping the lobby route unchanged.
    arc(2.04, 2.72, .46, 0, 90)
    arc(1.13, 3.56, .38, -90, -180)
    arc(1.13, 3.95, .38, 180, 90)
    line(2.5, 4.33)
    halfway = len(path)-1
    arc(3.87, 3.95, .38, 90, 0)
    arc(3.87, 3.56, .38, 0, -90)
    arc(2.96, 2.72, .46, 90, 180)
    if not clockwise:
        path[entry:] = reversed(path[entry:])
    line(2.5, 2.3)
    gate = len(path)-1
    line(2.38, 1.78)
    line(1.6, .72)
    line(*path[0])
    return path, (pickup, halfway, gate, len(path)-1)
