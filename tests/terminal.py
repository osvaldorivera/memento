"""Exercise the native program on a real pseudo-terminal without a GUI."""
import fcntl
import json
import os
import re
import select
import struct
import subprocess
import termios
import time
import tempfile


def resize(fd, cols, rows):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', rows, cols, 0, 0))


def read(fd, marker, timeout=3):
    data = bytearray()
    deadline = time.monotonic() + timeout
    # The PTY may split the ANSI reset into a separate read under load.
    # Wait for the actual frame terminator before measuring idle output.
    while marker not in data or (marker in (b'Quit', b'Task', b'deliberate edit')
                                 and b'\x1b[0m' not in data[data.index(marker):]):
        if not select.select([fd], [], [], max(0, deadline - time.monotonic()))[0]:
            raise AssertionError((marker, data[-150:]))
        data.extend(os.read(fd, 65536))
    while select.select([fd], [], [], 0)[0]:
        data.extend(os.read(fd, 65536))
    return re.sub(r'\x1b\[[?;0-9]*[A-Za-z]', '', data.decode())


def check_grid(frame, weeks, cols, rows):
    lines = frame.splitlines()
    assert max(map(len, lines)) <= cols, max(map(len, lines))
    marks = set('●○◉■▪□◆▲▼◈◐◑')
    cells = [line for line in lines if 'lived' not in line and 'min/day' not in line]
    count = sum(c in marks for line in cells for c in line)
    assert count == weeks, (count, weeks)


def load_profile(directory):
    return json.loads(subprocess.check_output(['./memento','--profile'],
                                              env=dict(os.environ, MEMENTO_DIR=directory)))


def exercise(exit_key):
    master, slave = os.openpty()
    before = termios.tcgetattr(slave)
    resize(slave, 80, 24)
    directory = tempfile.mkdtemp(dir='.build',prefix='terminal-')
    proc = subprocess.Popen(['./memento','--text'], stdin=slave, stdout=slave, stderr=slave,
                            env=dict(os.environ, TERM='xterm-256color', NO_COLOR='1', MEMENTO_DIR=directory))
    try:
        check_grid(read(master, b'Quit', timeout=10), 4160, 80, 24)
        assert not select.select([master], [], [], .21)[0], 'idle redraw'
        os.write(master, b'\x1b[C')
        held = read(master, b'deliberate edit')
        assert 'Age 35' in held and 'deliberate edit' in held
        os.write(master, b't60 Read')
        read(master, b'\x1b[?25h')
        resize(slave, 56, 18)
        frame = read(master, b'\x1b[?25h')
        assert 'task 60 Read' in frame
        check_grid(frame, 4160, 56, 18)
        os.write(master, b'ing\r')
        assert 'Reading' in read(master, b'Quit')
        os.write(master, b'c')
        read(master, b'Quit')
        assert load_profile(directory)['theme'] == 'passive-blue'
        resize(slave, 38, 12)
        short = read(master, b'Task')
        assert 'Reading' in short
        check_grid(short, 4160, 38, 30)
        resize(slave, 100, 28)
        check_grid(read(master, b'Quit'), 4160, 100, 28)
        os.write(master, b't480 Sleep\r')
        stacked = read(master, b'Quit')
        assert 'Reading' in stacked and 'Sleep' in stacked
        check_grid(stacked, 4160, 100, 28)
        assert stacked.count('◆') == 77 and stacked.count('▲') == 608  # includes legend
        os.write(master, b't901 Extra\r')
        assert '1440' in read(master, b'\x1b[?25h')
        os.write(master, b'\x1b')
        read(master, b'Quit')
        os.write(master, b'x')
        assert 'Reading' not in read(master, b'Quit')
        os.write(master, b'x')
        assert 'Sleep' in read(master, b'Quit')
        os.write(master, b's39 90\r')
        check_grid(read(master, b'Quit'), 4680, 100, 28)
        os.write(master, b's99 50\r')
        assert 'Invalid' in read(master, b'\x1b[?25h')
        os.write(master, b'\x1b')
        assert 'Age 39' in read(master, b'Quit')
        os.write(master, b'pFamily\r')
        family = read(master, b'Quit')
        assert 'Family' in family and 'Age 35' in family
        check_grid(family, 4160, 100, 28)
        os.write(master, b's45 95\r')
        check_grid(read(master, b'Quit'), 4940, 100, 28)
        os.write(master, b'pdefault\r')
        original = read(master, b'Quit')
        assert 'Age 39' in original and 'Sleep' in original and 'Reading' in original
        check_grid(original, 4680, 100, 28)
        os.write(master, b'pFamily\r')
        family = read(master, b'Quit')
        assert 'Age 45' in family
        check_grid(family, 4940, 100, 28)
        saved = load_profile(directory)
        assert saved['active_profile'] == 'Family' and not saved['activities']
        assert len(saved['profiles']) == 2
        os.write(master, exit_key)
        read(master, b'\x1b[?1049l')
        assert proc.wait(timeout=2) == 0
        assert termios.tcgetattr(slave) == before, 'terminal settings changed'
    finally:
        if proc.poll() is None:
            proc.kill()
            proc.wait()
        os.close(master)
        os.close(slave)


for key in (b'q', b'\x03'):
    exercise(key)
print('PASS: idle, resize, full week totals, shortcuts, profiles, errors, Escape and terminal restoration')
