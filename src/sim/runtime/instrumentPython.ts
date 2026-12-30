/**
 * Line-number-preserving MicroPython source instrumentor.
 *
 * Wraps `while <cond>:` and `for <target> in <iter>:` headers on the exact same
 * physical line so:
 *   1. Even bare infinite loops (`while True: pass`) yield cleanly to Pause/Stop.
 *   2. Exact original line numbers are preserved in Python tracebacks.
 *   3. Source file & line numbers are tracked for hardware event attribution.
 */

interface ScanState {
  inTripleQuote: '"""' | "'''" | null;
  parenDepth: number;
}

/**
 * Find the index of the colon terminating a `while` or `for` header on a single line,
 * ignoring colons inside string literals, comments, slices/dicts/lambdas inside parens.
 */
function findHeaderColonIndex(line: string, startIndex: number): number {
  let depth = 0;
  let quote: '"' | "'" | null = null;
  let escaped = false;

  for (let i = startIndex; i < line.length; i++) {
    const ch = line[i];

    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }

    if (ch === '#') {
      break; // Comment begins
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      depth++;
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (ch === ':' && depth === 0) {
      return i;
    }
  }
  return -1;
}

/**
 * Find the top-level ` in ` keyword separating target and iterable in a `for` header.
 */
function findForInIndex(headerBody: string): number {
  let depth = 0;
  let quote: '"' | "'" | null = null;
  let escaped = false;

  for (let i = 0; i < headerBody.length; i++) {
    const ch = headerBody[i];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      depth++;
      continue;
    }
    if (ch === ')' || ch === ']' || ch === '}') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0 && headerBody.startsWith(' in ', i)) {
      return i;
    }
  }
  return -1;
}

function updateScanState(line: string, state: ScanState): void {
  let i = 0;
  let singleQuote: '"' | "'" | null = null;
  let escaped = false;

  while (i < line.length) {
    const ch = line[i];

    if (state.inTripleQuote) {
      if (line.startsWith(state.inTripleQuote, i)) {
        state.inTripleQuote = null;
        i += 3;
        continue;
      }
      if (ch === '\\') {
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    if (singleQuote) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === singleQuote) {
        singleQuote = null;
      }
      i++;
      continue;
    }

    if (ch === '#') {
      break;
    }
    if (line.startsWith('"""', i)) {
      state.inTripleQuote = '"""';
      i += 3;
      continue;
    }
    if (line.startsWith("'''", i)) {
      state.inTripleQuote = "'''";
      i += 3;
      continue;
    }
    if (ch === '"' || ch === "'") {
      singleQuote = ch;
      i++;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') {
      state.parenDepth++;
    } else if (ch === ')' || ch === ']' || ch === '}') {
      state.parenDepth = Math.max(0, state.parenDepth - 1);
    }
    i++;
  }
}

export interface InstrumentOptions {
  /** Also inject same-line `__sim_line(file, lineno)` hooks on simple statements & if/elif for single-step debugging. */
  enableLineHooks?: boolean;
}

const COMPOUND_OR_SPECIAL_RE =
  /^(?:if|elif|else|try|except|finally|def|class|with|while|for|import|from|global|nonlocal|async|match|case)\b/;

export function instrumentPythonSource(
  source: string,
  filename: string,
  options: InstrumentOptions = {}
): string {
  const enableLineHooks = options.enableLineHooks ?? false;
  const lines = source.split('\n');
  const state: ScanState = { inTripleQuote: null, parenDepth: 0 };
  const safeFile = JSON.stringify(filename);
  let prevEndedWithBackslash = false;

  const outLines = lines.map((line, idx) => {
    const lineno = idx + 1;
    const wasInMultiline =
      state.inTripleQuote !== null || state.parenDepth > 0 || prevEndedWithBackslash;
    const trimmed = line.trimStart();
    const indentLen = line.length - trimmed.length;
    const indent = line.slice(0, indentLen);

    let result = line;

    if (!wasInMultiline && trimmed.length > 0 && !trimmed.startsWith('#') && !trimmed.startsWith('@')) {
      // Match `while <cond>:`
      if (/^while(?:\s|\()/.test(trimmed)) {
        const colonIdx = findHeaderColonIndex(trimmed, 5);
        if (colonIdx !== -1) {
          const cond = trimmed.slice(5, colonIdx).trim();
          const rest = trimmed.slice(colonIdx); // includes ':' and optional inline suite/comment
          if (cond.length > 0 && !cond.includes(':=')) {
            result = `${indent}while __sim_tick(${safeFile}, ${lineno}) and (${cond})${rest}`;
          }
        }
      }
      // Match `for <target> in <iter>:`
      else if (/^for\s+/.test(trimmed)) {
        const colonIdx = findHeaderColonIndex(trimmed, 3);
        if (colonIdx !== -1) {
          const headerBody = trimmed.slice(4, colonIdx);
          const inIdx = findForInIndex(headerBody);
          if (inIdx !== -1) {
            const target = headerBody.slice(0, inIdx).trim();
            const iterable = headerBody.slice(inIdx + 4).trim();
            const rest = trimmed.slice(colonIdx);
            if (target.length > 0 && iterable.length > 0) {
              result = `${indent}for ${target} in __sim_iter(${safeFile}, ${lineno}, (${iterable}))${rest}`;
            }
          }
        }
      }
      // Optional statement & branch line hooks (strictly same physical line -> zero line-number drift!)
      else if (enableLineHooks) {
        if (/^(?:if|elif)(?:\s|\()/.test(trimmed)) {
          const kwLen = trimmed.startsWith('elif') ? 4 : 2;
          const kw = trimmed.slice(0, kwLen);
          const colonIdx = findHeaderColonIndex(trimmed, kwLen);
          if (colonIdx !== -1) {
            const cond = trimmed.slice(kwLen, colonIdx).trim();
            const rest = trimmed.slice(colonIdx);
            if (cond.length > 0 && !cond.includes(':=')) {
              result = `${indent}${kw} __sim_line(${safeFile}, ${lineno}) and (${cond})${rest}`;
            }
          }
        } else if (
          !COMPOUND_OR_SPECIAL_RE.test(trimmed) &&
          !trimmed.startsWith('"""') &&
          !trimmed.startsWith("'''")
        ) {
          result = `${indent}__sim_line(${safeFile}, ${lineno}); ${trimmed}`;
        }
      }
    }

    updateScanState(line, state);
    prevEndedWithBackslash = line.trimEnd().endsWith('\\');
    return result;
  });

  return outLines.join('\n');
}
