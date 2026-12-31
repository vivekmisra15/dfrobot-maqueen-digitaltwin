import { autocompletion, type CompletionContext } from '@codemirror/autocomplete';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { Compartment, EditorState, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet } from '@codemirror/view';
import { EditorView, basicSetup } from 'codemirror';
import { Download, FileCode2, Plus, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type UiTheme, useSimulatorStore } from '../../store/useSimulatorStore';
import { Tooltip } from '../common/Tooltip';

const editorThemeCompartment = new Compartment();

const paperLabLightEditorTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      fontSize: '13.5px',
      backgroundColor: '#fcfbf8',
      color: '#18202c',
    },
    '.cm-scroller': {
      overflow: 'auto',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    },
    '.cm-content': {
      paddingBottom: '80px',
      caretColor: '#2563eb',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#2563eb',
    },
    '.cm-gutters': {
      backgroundColor: '#f3f1eb',
      color: '#6d7582',
      borderRight: '1px solid #dfd9cc',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#e7e3d9',
      color: '#18202c',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(37, 99, 235, 0.055)',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
      backgroundColor: 'rgba(37, 99, 235, 0.18)',
    },
  },
  { dark: false }
);

const nightLabDarkEditorTheme = [
  oneDark,
  EditorView.theme({
    '&': { height: '100%', fontSize: '13.5px' },
    '.cm-scroller': {
      overflow: 'auto',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    },
    '.cm-gutters': { backgroundColor: '#0f172a', borderRight: '1px solid #1e293b' },
    '.cm-content': { paddingBottom: '80px' },
  }),
];

function getEditorThemeExtension(theme: UiTheme) {
  return theme === 'light' ? paperLabLightEditorTheme : nightLabDarkEditorTheme;
}

const setHighlightLinesEffect = StateEffect.define<{
  activeLine: number | null;
  paused: boolean;
  jumpLine: number | null;
}>();

const activeRunLineDeco = Decoration.line({
  attributes: {
    style: 'background-color: rgba(56, 189, 248, 0.14); border-left: 2px solid #38bdf8;',
  },
});

const activePausedLineDeco = Decoration.line({
  attributes: {
    style: 'background-color: rgba(245, 158, 11, 0.22); border-left: 2px solid #f59e0b;',
  },
});

const jumpFlashLineDeco = Decoration.line({
  attributes: {
    style: 'background-color: rgba(16, 185, 129, 0.22); border-left: 2px solid #10b981;',
  },
});

const lineHighlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(decos, tr) {
    let next = decos.map(tr.changes);
    for (const eff of tr.effects) {
      if (eff.is(setHighlightLinesEffect)) {
        const { activeLine, paused, jumpLine } = eff.value;
        const ranges: Array<{ from: number; deco: Decoration }> = [];
        if (activeLine !== null && activeLine >= 1 && activeLine <= tr.state.doc.lines) {
          const lineObj = tr.state.doc.line(activeLine);
          ranges.push({ from: lineObj.from, deco: paused ? activePausedLineDeco : activeRunLineDeco });
        }
        if (
          jumpLine !== null &&
          jumpLine !== activeLine &&
          jumpLine >= 1 &&
          jumpLine <= tr.state.doc.lines
        ) {
          const lineObj = tr.state.doc.line(jumpLine);
          ranges.push({ from: lineObj.from, deco: jumpFlashLineDeco });
        }
        ranges.sort((a, b) => a.from - b.from);
        next = Decoration.set(ranges.map((r) => r.deco.range(r.from)));
      }
    }
    return next;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const MICROBIT_COMPLETIONS = [
  { label: 'display.show', type: 'function', info: 'Show an Image, character, or animation on 5×5 LEDs' },
  { label: 'display.scroll', type: 'function', info: 'Scroll text across the 5×5 LED matrix' },
  { label: 'display.set_pixel', type: 'function', info: 'Set LED (x, y, brightness 0..9)' },
  { label: 'display.clear', type: 'function', info: 'Turn off all 25 LEDs' },
  { label: 'display.read_light_level', type: 'function', info: 'Read ambient light level (0..255)' },
  { label: 'Image.HEART', type: 'constant', info: 'Built-in heart icon' },
  { label: 'Image.HAPPY', type: 'constant', info: 'Built-in happy face' },
  { label: 'Image.SAD', type: 'constant', info: 'Built-in sad face' },
  { label: 'Image.YES', type: 'constant', info: 'Built-in checkmark' },
  { label: 'Image.NO', type: 'constant', info: 'Built-in cross' },
  { label: 'button_a.is_pressed', type: 'function', info: 'True while Button A is held down' },
  { label: 'button_a.was_pressed', type: 'function', info: 'True if Button A was pressed since last check' },
  { label: 'button_b.is_pressed', type: 'function', info: 'True while Button B is held down' },
  { label: 'button_b.was_pressed', type: 'function', info: 'True if Button B was pressed since last check' },
  { label: 'pin_logo.is_touched', type: 'function', info: 'True while gold touch logo is touched' },
  { label: 'i2c.init', type: 'function', info: 'Initialize I2C bus (default P19/P20, 100kHz)' },
  { label: 'i2c.scan', type: 'function', info: 'Return list of 7-bit I2C addresses found on bus' },
  { label: 'i2c.write', type: 'function', info: 'Write bytes to 7-bit I2C address' },
  { label: 'i2c.read', type: 'function', info: 'Read n bytes from 7-bit I2C address' },
  { label: 'accelerometer.get_values', type: 'function', info: 'Return (x, y, z) in millig' },
  { label: 'accelerometer.was_gesture', type: 'function', info: 'Check gesture e.g. "shake", "face up"' },
  { label: 'compass.heading', type: 'function', info: 'Return heading in degrees (0..359)' },
  { label: 'temperature', type: 'function', info: 'Return board temperature in Celsius' },
  { label: 'microphone.sound_level', type: 'function', info: 'Return sound level (0..255)' },
  { label: 'speaker.on', type: 'function', info: 'Enable micro:bit V2 onboard speaker' },
  { label: 'speaker.off', type: 'function', info: 'Disable micro:bit V2 onboard speaker' },
  { label: 'music.play', type: 'function', info: 'Play a melody or list of notes' },
  { label: 'music.pitch', type: 'function', info: 'Play frequency in Hz for duration ms' },
  { label: 'neopixel.NeoPixel', type: 'class', info: 'Control WS2812 RGB LEDs e.g. NeoPixel(pin15, 4)' },
  { label: 'machine.time_pulse_us', type: 'function', info: 'Measure pulse width in microseconds on a pin' },
  { label: 'sleep', type: 'function', info: 'Pause execution for ms milliseconds (virtual time)' },
  { label: 'running_time', type: 'function', info: 'Milliseconds elapsed since program start' },
  { label: 'maqueen.motor_run', type: 'function', info: 'Run LEFT/RIGHT/BOTH motor (dir: FORWARD/BACKWARD, speed 0..255)' },
  { label: 'maqueen.motor_stop', type: 'function', info: 'Stop LEFT, RIGHT, or BOTH motors' },
  { label: 'maqueen.set_motor_speed', type: 'function', info: 'Set signed left/right motor speeds (-255..255)' },
  { label: 'maqueen.set_headlights', type: 'function', info: 'Turn LEFT (P8), RIGHT (P12), or BOTH headlights ON/OFF' },
  { label: 'maqueen.set_rgb_lights', type: 'function', info: 'Set RGB underglow LED (0..3 or ALL) to (r, g, b) on P15' },
  { label: 'maqueen.set_all_rgb', type: 'function', info: 'Set all 4 RGB underglow LEDs on P15' },
  { label: 'maqueen.clear_rgb', type: 'function', info: 'Turn off all 4 RGB underglow LEDs' },
  { label: 'maqueen.play_buzzer', type: 'function', info: 'Play frequency (Hz) on Maqueen P0 passive buzzer' },
  { label: 'maqueen.stop_buzzer', type: 'function', info: 'Stop Maqueen P0 passive buzzer' },
  { label: 'maqueen.read_line_sensor', type: 'function', info: 'Read LEFT (P13) or RIGHT (P14) line sensor (0=black, 1=white)' },
  { label: 'maqueen.read_line_sensors', type: 'function', info: 'Return (left, right) tuple from P13 and P14' },
  { label: 'maqueen.read_ultrasonic_distance', type: 'function', info: 'Measure HC-SR04 distance in cm (or -1 on timeout)' },
  { label: 'maqueen.set_servo_angle', type: 'function', info: 'Set Servo S1 (0x14) or S2 (0x15) angle 0..180°' },
  { label: 'maqueen.read_ir', type: 'function', info: 'Decode 32-bit NEC IR remote command on P16 (or None)' },
  { label: 'maqueen.read_version', type: 'function', info: 'Read Maqueen 0x10 firmware version string' },
];

function microbitCompletionSource(context: CompletionContext) {
  const word = context.matchBefore(/[\w.]+/);
  if (!word || (word.from === word.to && !context.explicit)) return null;
  return {
    from: word.from,
    options: MICROBIT_COMPLETIONS,
    validFor: /^[\w.]*$/,
  };
}

export function PythonEditor() {
  const files = useSimulatorStore((s) => s.files);
  const activeFileName = useSimulatorStore((s) => s.activeFileName);
  const setActiveFile = useSimulatorStore((s) => s.setActiveFile);
  const updateFileContent = useSimulatorStore((s) => s.updateFileContent);
  const addFile = useSimulatorStore((s) => s.addFile);
  const deleteFile = useSimulatorStore((s) => s.deleteFile);
  const snapshot = useSimulatorStore((s) => s.snapshot);
  const status = useSimulatorStore((s) => s.status);
  const highlightedSource = useSimulatorStore((s) => s.highlightedSource);
  const uiTheme = useSimulatorStore((s) => s.uiTheme);
  const uiThemeRef = useRef<UiTheme>(uiTheme);
  uiThemeRef.current = uiTheme;

  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeFileRef = useRef(activeFileName);
  activeFileRef.current = activeFileName;
  const syncingRef = useRef(false);
  const fileStatesRef = useRef<Map<string, EditorState>>(new Map());

  const [addingFile, setAddingFile] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);

  const activeFile = files.find((f) => f.name === activeFileName) ?? files[0];

  const createFileEditorState = (doc: string) =>
    EditorState.create({
      doc,
      extensions: [
        basicSetup,
        python(),
        editorThemeCompartment.of(getEditorThemeExtension(uiThemeRef.current)),
        lineHighlightField,
        autocompletion({ override: [microbitCompletionSource] }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !syncingRef.current) {
            updateFileContent(activeFileRef.current, update.state.doc.toString());
          }
        }),
      ],
    });

  // Initialize CodeMirror 6 instance once
  useEffect(() => {
    if (!editorHostRef.current) return;

    const initialState = createFileEditorState(activeFile?.content ?? '');
    if (activeFile) {
      fileStatesRef.current.set(activeFile.name, initialState);
    }

    const view = new EditorView({
      state: initialState,
      parent: editorHostRef.current,
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
      fileStatesRef.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconfigure CodeMirror theme dynamically when switching Paper Lab <-> Night Lab
  useEffect(() => {
    const ext = getEditorThemeExtension(uiTheme);
    const view = viewRef.current;
    if (view) {
      view.dispatch({ effects: editorThemeCompartment.reconfigure(ext) });
    }
    // Re-apply theme on any cached per-tab EditorStates
    for (const [key, cachedState] of fileStatesRef.current.entries()) {
      const tr = cachedState.update({ effects: editorThemeCompartment.reconfigure(ext) });
      fileStatesRef.current.set(key, tr.state);
    }
  }, [uiTheme]);

  // Switch cleanly to per-file EditorState (preserving independent Undo/Redo per tab)
  const prevFileNameRef = useRef(activeFileName);
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !activeFile) return;

    const prevName = prevFileNameRef.current;
    if (prevName !== activeFile.name) {
      // Save outgoing tab's EditorState (cursor + undo history)
      fileStatesRef.current.set(prevName, view.state);
      prevFileNameRef.current = activeFile.name;

      const cached = fileStatesRef.current.get(activeFile.name);
      syncingRef.current = true;
      if (cached && cached.doc.toString() === activeFile.content) {
        view.setState(cached);
      } else {
        const fresh = createFileEditorState(activeFile.content);
        fileStatesRef.current.set(activeFile.name, fresh);
        view.setState(fresh);
      }
      syncingRef.current = false;
      return;
    }

    // Same tab name, but external replacement (e.g. loading a starter/saved project or import)
    const current = view.state.doc.toString();
    if (current !== activeFile.content) {
      syncingRef.current = true;
      const fresh = createFileEditorState(activeFile.content);
      fileStatesRef.current.clear();
      fileStatesRef.current.set(activeFile.name, fresh);
      view.setState(fresh);
      syncingRef.current = false;
    }
  }, [activeFileName, activeFile]);

  // Auto-switch editor tab when Single-Stepping enters another student module (e.g. my_effects.py)
  useEffect(() => {
    if (
      status === 'paused' &&
      snapshot?.activeFile &&
      snapshot.activeFile !== activeFileName &&
      files.some((f) => f.name === snapshot.activeFile)
    ) {
      setActiveFile(snapshot.activeFile);
    }
  }, [status, snapshot?.activeFile, activeFileName, files, setActiveFile]);

  // Highlight active executing/paused line & handle click-to-jump from Events/I2C logs
  const lastJumpSeqRef = useRef<number>(0);
  const jumpClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const view = viewRef.current;
    if (!view || !activeFile) return;

    const isLive = status === 'running' || status === 'paused';
    const activeLine =
      isLive && snapshot?.activeFile === activeFile.name && snapshot.activeLine
        ? snapshot.activeLine
        : null;
    const jumpLine =
      highlightedSource && highlightedSource.file === activeFile.name
        ? highlightedSource.line
        : null;

    view.dispatch({
      effects: setHighlightLinesEffect.of({
        activeLine,
        paused: status === 'paused',
        jumpLine,
      }),
    });

    // Scroll active line into view when paused/stepping
    if (status === 'paused' && activeLine !== null && activeLine <= view.state.doc.lines) {
      const pos = view.state.doc.line(activeLine).from;
      view.dispatch({ effects: EditorView.scrollIntoView(pos, { y: 'center' }) });
    }

    // Scroll & place cursor on clicked source-jump line, then gently clear green flash after 2.5s
    if (
      highlightedSource &&
      highlightedSource.file === activeFile.name &&
      highlightedSource.seq !== lastJumpSeqRef.current &&
      highlightedSource.line <= view.state.doc.lines
    ) {
      lastJumpSeqRef.current = highlightedSource.seq;
      const lineObj = view.state.doc.line(highlightedSource.line);
      view.dispatch({
        selection: { anchor: lineObj.from },
        effects: EditorView.scrollIntoView(lineObj.from, { y: 'center' }),
      });
      if (jumpClearTimerRef.current) clearTimeout(jumpClearTimerRef.current);
      const seqAtDispatch = highlightedSource.seq;
      jumpClearTimerRef.current = setTimeout(() => {
        const cur = useSimulatorStore.getState().highlightedSource;
        if (cur && cur.seq === seqAtDispatch) {
          useSimulatorStore.setState({ highlightedSource: null });
        }
      }, 2500);
    }
  }, [activeFile, status, snapshot?.activeFile, snapshot?.activeLine, highlightedSource]);

  useEffect(() => {
    return () => {
      if (jumpClearTimerRef.current) clearTimeout(jumpClearTimerRef.current);
    };
  }, []);

  const handleCreateFile = () => {
    const ok = addFile(newFileName);
    if (!ok) {
      setFileError('Use a valid Python module name (e.g. my_robot.py) that does not already exist.');
      return;
    }
    setNewFileName('');
    setFileError(null);
    setAddingFile(false);
  };

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list) return;
    for (const file of Array.from(list)) {
      const text = await file.text();
      const name = file.name.endsWith('.py') ? file.name : `${file.name}.py`;
      if (files.some((f) => f.name === name)) {
        updateFileContent(name, text);
        setActiveFile(name);
      } else {
        addFile(name, text);
      }
    }
    e.target.value = '';
  };

  const handleDownloadActive = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col bg-slate-900">
      {/* Multi-file tab bar */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-2 py-1.5">
        <div className="flex items-center gap-1 overflow-x-auto">
          {files.map((f) => {
            const isActive = f.name === activeFile?.name;
            const isExecutingHere =
              snapshot?.status === 'running' && snapshot.activeFile === f.name;
            return (
              <div
                key={f.name}
                className={`group flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? 'bg-slate-800 text-sky-300 ring-1 ring-sky-500/40'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveFile(f.name)}
                  className="flex items-center gap-1.5"
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>{f.name}</span>
                  {f.name === 'maqueen.py' && (
                    <span
                      className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-semibold text-amber-300"
                      title="Overrides the built-in maqueen.py library"
                    >
                      custom
                    </span>
                  )}
                  {isExecutingHere && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                      title="Currently executing"
                    />
                  )}
                </button>
                {f.name !== 'main.py' && (
                  <button
                    type="button"
                    onClick={() => deleteFile(f.name)}
                    title={`Delete ${f.name}`}
                    className="ml-0.5 rounded p-0.5 text-slate-500 opacity-0 transition hover:bg-slate-700 hover:text-rose-400 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}

          {addingFile ? (
            <div className="flex items-center gap-1 pl-1">
              <input
                type="text"
                autoFocus
                value={newFileName}
                onChange={(e) => {
                  setNewFileName(e.target.value);
                  setFileError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateFile();
                  if (e.key === 'Escape') {
                    setAddingFile(false);
                    setFileError(null);
                  }
                }}
                placeholder="my_lib.py"
                className="w-28 rounded border border-sky-500/50 bg-slate-900 px-2 py-0.5 text-xs text-slate-100 outline-none"
              />
              <button
                type="button"
                onClick={handleCreateFile}
                className="rounded bg-sky-600 px-2 py-0.5 text-xs font-medium text-white hover:bg-sky-500"
              >
                Add
              </button>
            </div>
          ) : (
            <Tooltip label="Create a reusable Python module (.py) to import in main.py">
              <button
                type="button"
                onClick={() => setAddingFile(true)}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-sky-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Module</span>
              </button>
            </Tooltip>
          )}
        </div>

        {/* Import / Export .py */}
        <div className="flex items-center gap-1 pl-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".py"
            multiple
            className="hidden"
            onChange={handleImportFiles}
          />
          <Tooltip label="Import existing .py file(s) from your computer">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Import</span>
            </button>
          </Tooltip>
          <Tooltip label={`Download ${activeFile?.name ?? 'main.py'} as a .py file`}>
            <button
              type="button"
              onClick={handleDownloadActive}
              className="flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export .py</span>
            </button>
          </Tooltip>
        </div>
      </div>

      {fileError && (
        <div className="border-b border-rose-500/30 bg-rose-950/60 px-3 py-1 text-xs text-rose-300">
          {fileError}
        </div>
      )}

      {/* CodeMirror 6 container */}
      <div ref={editorHostRef} className="min-h-0 flex-1 overflow-hidden" />
    </div>
  );
}
