"""Smoke-test the same adapter used in the browser."""
import sys

sys.path.insert(0, 'core')
from bridge import Drive, scenes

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
