const blogpostMarkdown = `# control

*humans should focus on bigger problems*

## Setup

\`\`\`bash
git clone git@github.com:anysphere/control
\`\`\`

\`\`\`bash
./init.sh
\`\`\`

## Features

- **Optimistic Parsing**: Renders immediately.
- **Styling**: Supports *italics*, **bold**, and \`code\`.
- **Clean**: Hides markdown syntax!

## Folder structure

**The most important folders are:**

1. \`vscode\`: this is our fork of vscode, as a submodule.
2. \`milvus\`: this is where our Rust server code lives.
3. \`schema\`: this is our Protobuf definitions for communication between the client and the server.

## Releasing

Within \`vscode/\`:

- Bump the version
- Then:

\`\`\`
git checkout build-todesktop
git merge main
git push origin build-todesktop
\`\`\`
`;

// Inject styles directly
const style = document.createElement('style');
style.textContent = `
    #markdownContainer {
        white-space: pre-wrap;
        font-family: 'Segoe UI', system-ui, sans-serif;
        line-height: 1.6;
        color: #e0e0e0;
        background-color: #1e1e1e;
        padding: 20px;
    }
    .inline-code {
        background-color: #3e3e3e;
        color: #e0e0e0;
        font-family: monospace;
        padding: 2px 4px;
        border-radius: 4px;
    }
    .code-block {
        display: block;
        background-color: #2d2d2d;
        color: #f8f8f2;
        font-family: monospace;
        padding: 15px;
        border-radius: 6px;
        white-space: pre-wrap;
        margin: 15px 0;
        border: 1px solid #444;
    }
    .h1 { font-size: 2em; font-weight: bold; margin-top: 0.67em; margin-bottom: 0.67em; display: block; border-bottom: 1px solid #444; padding-bottom: 0.3em; }
    .h2 { font-size: 1.5em; font-weight: bold; margin-top: 0.83em; margin-bottom: 0.83em; display: block; border-bottom: 1px solid #444; padding-bottom: 0.3em; }
    .h3 { font-size: 1.17em; font-weight: bold; margin-top: 1em; margin-bottom: 1em; display: block; }
    .bold { font-weight: bold; color: #fff; }
    .italic { font-style: italic; color: #ccc; }
    .list-item { display: list-item; margin-left: 20px; list-style-type: disc; }
`;
document.head.appendChild(style);

let currentContainer: HTMLElement | null = null;
// Do not edit this method
function runStream() {
    currentContainer = document.getElementById('markdownContainer')!;
    // Clear previous content if any (though cleaner to just append in a real stream)
    currentContainer.innerHTML = '';

    const tokens: string[] = [];
    let remainingMarkdown = blogpostMarkdown;
    while (remainingMarkdown.length > 0) {
        const tokenLength = Math.floor(Math.random() * 18) + 2;
        const token = remainingMarkdown.slice(0, tokenLength);
        tokens.push(token);
        remainingMarkdown = remainingMarkdown.slice(tokenLength);
    }

    const toCancel = setInterval(() => {
        const token = tokens.shift();
        if (token) {
            addToken(token);
        } else {
            clearInterval(toCancel);
        }
    }, 20);
}

// Global Parser State
type State = 'TEXT' | 'CODE_PENDING' | 'INLINE_CODE' | 'BLOCK_CODE' | 'BLOCK_PENDING_CLOSE' | 'INLINE_PENDING_CLOSE';
let state: State = 'TEXT';

// Buffers and counters
let pendingBuffer = ''; // Stores characters like `, *, # while deciding what they are
let activeStyles = new Set<string>(); // Current active styles (bold, italic)
let activeBlockType: string | null = null; // h1, h2, list-item, etc.
let isStartOfLine = true;
let backtickCount = 0;
let openBackticks = 0;

let activeSpan: HTMLElement | null = null;

function addToken(token: string) {
    if (!currentContainer) return;
    for (const char of token) {
        processChar(char);
    }
}

function processChar(char: string) {
    // 1. Handle Code Blocks and Inline Code (Highest Priority)
    if (state === 'BLOCK_CODE') {
        if (char === '`') {
            state = 'BLOCK_PENDING_CLOSE';
            backtickCount = 1;
            // Don't print
        } else {
            appendToDom(char, 'code-block');
        }
        return;
    }

    if (state === 'BLOCK_PENDING_CLOSE') {
        if (char === '`') {
            backtickCount++;
            if (backtickCount === 3) {
                state = 'TEXT';
                backtickCount = 0;
            }
        } else {
            // Was content
            state = 'BLOCK_CODE';
            appendToDom('`'.repeat(backtickCount) + char, 'code-block');
            backtickCount = 0;
        }
        return;
    }

    if (state === 'INLINE_CODE') {
        if (char === '`') {
            state = 'INLINE_PENDING_CLOSE';
            backtickCount = 1;
        } else {
            appendToDom(char, 'inline-code');
        }
        return;
    }

    if (state === 'INLINE_PENDING_CLOSE') {
        if (char === '`') {
            backtickCount++;
        } else {
            if (backtickCount === openBackticks) {
                state = 'TEXT';
                backtickCount = 0;
                // Process current char as text
                processTextChar(char);
            } else {
                state = 'INLINE_CODE';
                appendToDom('`'.repeat(backtickCount) + char, 'inline-code');
                backtickCount = 0;
            }
        }
        return;
    }

    if (state === 'CODE_PENDING') {
        if (char === '`') {
            backtickCount++;
            if (backtickCount === 3) {
                state = 'BLOCK_CODE';
                backtickCount = 0;
            }
        } else {
            state = 'INLINE_CODE';
            openBackticks = backtickCount;
            backtickCount = 0;
            appendToDom(char, 'inline-code');
        }
        return;
    }

    // 2. Handle Text State (Headings, Bold, Italic, Lists)
    if (state === 'TEXT') {
        if (char === '`') {
            state = 'CODE_PENDING';
            backtickCount = 1;
            return;
        }
        processTextChar(char);
    }
}

function processTextChar(char: string) {
    // Newline handling: reset line-based states
    if (char === '\n') {
        flushBuffer();
        appendToDom('\n', null);
        activeBlockType = null;
        isStartOfLine = true;
        return;
    }

    // Start of line handling (Headings, Lists)
    if (isStartOfLine) {
        if (char === '#') {
            pendingBuffer += char;
            return;
        }
        if (char === ' ' && pendingBuffer.startsWith('#')) {
            // Heading detected
            const level = pendingBuffer.length;
            if (level <= 6) {
                activeBlockType = `h${level}`;
            }
            pendingBuffer = ''; // Swallow syntax
            isStartOfLine = false; // We are now in the content of the line
            return;
        }

        if (char === '-' || char === '*') {
            // Potential list
            pendingBuffer += char;
            return;
        }
        if (char === ' ' && (pendingBuffer === '-' || pendingBuffer === '*')) {
            activeBlockType = 'list-item';
            pendingBuffer = '';
            isStartOfLine = false;
            return;
        }

        // If we buffered something but it didn't turn into a block (e.g. "##Hello")
        // or just normal text "H"
        if (pendingBuffer.length > 0 && char !== '#' && char !== ' ') {
            // Flush buffer as normal text
            appendToDom(pendingBuffer, null);
            pendingBuffer = '';
            isStartOfLine = false;
        }
    }

    // Bold / Italic detection (* or _)
    // Simple state machine: if see *, check next.
    // If ** -> toggle bold. If * -> toggle italic.

    if (char === '*') {
        if (pendingBuffer === '*') {
            // We have **, toggle BOLD
            if (activeStyles.has('bold')) activeStyles.delete('bold');
            else activeStyles.add('bold');
            pendingBuffer = '';
        } else {
            pendingBuffer = '*';
        }
        return;
    } else if (pendingBuffer === '*') {
        // We had one star, now something else. Toggle ITALIC.
        if (activeStyles.has('italic')) activeStyles.delete('italic');
        else activeStyles.add('italic');
        pendingBuffer = '';
        // Process current char
        // Fall through...
    }

    // Regular char processing
    if (isStartOfLine && pendingBuffer.length > 0) {
        // We were buffering potential start-of-line syntax, but failed matches were flushed above?
        // Wait, if I have "H" -> isStartOfLine=true. processTextChar catches it.
        // It triggers nothing.
        // We need to mark isStartOfLine false if we consume a "normal" char
        isStartOfLine = false;
    }

    // Safety flush if any buffer remains (unmatched syntax)
    if (pendingBuffer.length > 0) {
        appendToDom(pendingBuffer, null);
        pendingBuffer = '';
    }

    appendToDom(char, null);
    isStartOfLine = false;
}

function flushBuffer() {
    if (pendingBuffer.length > 0) {
        appendToDom(pendingBuffer, null);
        pendingBuffer = '';
    }
}

function appendToDom(text: string, fixedClass: string | null) {
    // Construct class list
    const classes = [];
    if (fixedClass) {
        classes.push(fixedClass);
    } else {
        if (activeBlockType) classes.push(activeBlockType);
        if (activeStyles.has('bold')) classes.push('bold');
        if (activeStyles.has('italic')) classes.push('italic');
    }

    const className = classes.join(' ') || null;

    const safeActiveClass = activeSpan ? (activeSpan.className === '' ? null : activeSpan.className) : null;

    if (activeSpan && safeActiveClass === className) {
        activeSpan.textContent += text;
    } else {
        const span = document.createElement('span');
        if (className) span.className = className;
        span.textContent = text;
        currentContainer!.appendChild(span);
        activeSpan = span;
    }
}