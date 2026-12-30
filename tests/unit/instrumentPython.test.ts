import { describe, expect, it } from 'vitest';
import { instrumentPythonSource } from '../../src/sim/runtime/instrumentPython';

describe('instrumentPythonSource', () => {
  it('wraps while loops on the exact same physical line', () => {
    const src = ['x = 0', 'while x < 5:', '    x += 1'].join('\n');
    const out = instrumentPythonSource(src, 'main.py');
    const lines = out.split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe('while __sim_tick("main.py", 2) and (x < 5):');
  });

  it('handles inline while suites like `while True: pass`', () => {
    const out = instrumentPythonSource('while True: pass', 'main.py');
    expect(out).toBe('while __sim_tick("main.py", 1) and (True): pass');
  });

  it('wraps for loops cleanly and ignores colons inside comments or strings', () => {
    const src = 'for i in range(3): # loop: test\n    print("a:b")';
    const out = instrumentPythonSource(src, 'my_lib.py');
    const lines = out.split('\n');
    expect(lines[0]).toBe('for i in __sim_iter("my_lib.py", 1, (range(3))): # loop: test');
    expect(lines[1]).toBe('    print("a:b")');
  });

  it('safely wraps bare tuple iterables in for loops', () => {
    const out = instrumentPythonSource('for x in 1, 2, 3:\n    pass', 'main.py');
    expect(out.split('\n')[0]).toBe('for x in __sim_iter("main.py", 1, (1, 2, 3)):');
  });

  it('does not corrupt while/for text inside triple-quoted docstrings', () => {
    const src = ['"""', 'while True:', 'for x in y:', '"""', 'while True:', '    break'].join('\n');
    const out = instrumentPythonSource(src, 'main.py');
    const lines = out.split('\n');
    expect(lines[1]).toBe('while True:');
    expect(lines[2]).toBe('for x in y:');
    expect(lines[4]).toBe('while __sim_tick("main.py", 5) and (True):');
  });
});
