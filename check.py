"""Smoke-test the same adapter used in the browser."""
import sys

sys.path.insert(0, 'core')
from bridge import Drive, scenes
from smartcar_kit.messages import Pose2D
from smartcar_kit.planning import GridMap
from vehicle import Setup, Vehicle

drive = Drive()
for scene in scenes():
    assert drive.plan(scene)['status'] == 'ready'
    end = drive.advance(1200)
    assert end['status'] == 'done' and end['gap'] <= .12 and end['speed'] == 0

blank = scenes()[2]
assert drive.plan(dict(blank, start=blank['goal']))['status'] == 'same'
assert drive.plan(dict(blank, start=(0, 0)))['status'] == 'clearance'
assert drive.plan(dict(blank, walls=[(30, y) for y in range(40)]))['status'] == 'unreachable'
drive.plan(blank)
drive.advance(3)
stop = drive.stop()
assert stop['speed'] == 0 and drive.advance(5)['pose'] == stop['pose']

# Same path and control loop, different command transport times.
slalom = scenes()[0]
drive.plan(dict(slalom, physics={}))
normal = drive.advance(1200)
drive.plan(dict(slalom, physics={'delay': 300}))
assert drive.advance(6)['distance'] == 0
delayed = drive.advance(1200)
assert normal['status'] == delayed['status'] == 'done'
assert normal['speed'] == delayed['speed'] == 0
assert delayed['peak'] > normal['peak'] > 0
drive.plan(dict(slalom, physics={'grip': None}))
unlimited = drive.advance(1200)
assert unlimited['status'] == 'done' and unlimited['limited'] == 0

# The front overhang touches a wall before the rear axle does.
grid = GridMap(20, 20, .2, frozenset({(6, 5)}))
vehicle = Vehicle(Setup())
assert vehicle.contact(grid, Pose2D(1., 1.1, 0.))
assert not vehicle.contact(grid, Pose2D(1., 1.1, 1.57))
