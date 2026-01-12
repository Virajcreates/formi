"use strict";
const blogpostMarkdown = `# control

*humans should focus on bigger problems*

## Setup

\`\`\`bash
git clone git@github.com:anysphere/control
\`\`\`

\`\`\`bash
./init.sh
\`\`\`

## Folder structure

**The most important folders are:**

1. \`vscode\`: this is our fork of vscode, as a submodule.
2. \`milvus\`: this is where our Rust server code lives.
3. \`schema\`: this is our Protobuf definitions for communication between the client and the server.

Each of the above folders should contain fairly comprehensive README files; please read them. If something is missing, or not working, please add it to the README!

Some less important folders:

1. \`release\`: this is a collection of scripts and guides for releasing various things.
2. \`infra\`: infrastructure definitions for the on-prem deployment.
3. \`third_party\`: where we keep our vendored third party dependencies.

## Miscellaneous things that may or may not be useful

##### Where to find rust-proto definitions

They are in a file called \`aiserver.v1.rs\`. It might not be clear where that file is. Run \`rg --files --no-ignore bazel-out | rg aiserver.v1.rs\` to find the file.

## Releasing

Within \`vscode/\`:

- Bump the version
- Then:

\`\`\`
git checkout build-todesktop
git merge main
git push origin build-todesktop
\`\`\`

- Wait for 14 minutes for gulp and ~30 minutes for todesktop
- Go to todesktop.com, test the build locally and hit release
`;
// Inject styles directly
const style = document.createElement('style');
style.textContent = `
    #markdownContainer {
        white-space: pre-wrap;
        font-family: sans-serif;
        line-height: 1.5;
    }
    .inline-code {
        background-color: #eee;
        color: #333;
        font-family: monospace;
        padding: 2px 4px;
        border-radius: 4px;
    }
    .code-block {
        display: block;
        background-color: #2d2d2d;
        color: #f8f8f2;
        font-family: monospace;
        padding: 10px;
        border-radius: 4px;
        white-space: pre-wrap;
        margin: 10px 0;
    }
`;
document.head.appendChild(style);
let currentContainer = null;
// Do not edit this method
function runStream() {
    currentContainer = document.getElementById('markdownContainer');
    // this randomly split the markdown into tokens between 2 and 20 characters long
    // simulates the behavior of an ml model thats giving you weirdly chunked tokens
    const tokens = [];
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
        }
        else {
            clearInterval(toCancel);
        }
    }, 20);
}
let state = 'TEXT';
let ticksCount = 0; // Counts consecutive backticks in pending states
let openTicks = 0; // How many ticks opened the current inline code
let activeSpan = null;
function addToken(token) {
    if (!currentContainer)
        return;
    for (const char of token) {
        processChar(char);
    }
}
function processChar(char) {
    if (state === 'TEXT') {
        if (char === '`') {
            state = 'CODE_PENDING';
            ticksCount = 1;
            // Don't print opener
        }
        else {
            appendToDom(char, null);
        }
        return;
    }
    if (state === 'CODE_PENDING') {
        if (char === '`') {
            ticksCount++;
            if (ticksCount === 3) {
                state = 'BLOCK_CODE';
                // Upgrade previous span to block if it exists (it shouldn't really if we are hiding ticks)
                // But since we hid the ticks, we just start a new block span on next char 
            }
        }
        else {
            // It was inline code opening (1 or 2 ticks)
            state = 'INLINE_CODE';
            openTicks = ticksCount;
            ticksCount = 0;
            // Current char is content
            appendToDom(char, 'inline-code');
        }
        return;
    }
    if (state === 'INLINE_CODE') {
        if (char === '`') {
            state = 'CLOSE_PENDING';
            ticksCount = 1;
            // Don't print yet, might be close
        }
        else {
            appendToDom(char, 'inline-code');
        }
        return;
    }
    if (state === 'CLOSE_PENDING') {
        if (char === '`') {
            ticksCount++;
            // Still pending
        }
        else {
            // Found a non-backtick. check if we closed.
            if (ticksCount === openTicks) {
                // Successfully closed previous code.
                state = 'TEXT';
                ticksCount = 0;
                // This char is text
                if (char === '`') {
                    state = 'CODE_PENDING';
                    ticksCount = 1;
                }
                else {
                    appendToDom(char, null);
                }
            }
            else {
                // False alarm. The backticks we saw were content.
                state = 'INLINE_CODE';
                // Flush the backticks we swallowed
                const backticks = '`'.repeat(ticksCount);
                appendToDom(backticks, 'inline-code');
                ticksCount = 0;
                // And process current char
                appendToDom(char, 'inline-code');
            }
        }
        return;
    }
    if (state === 'BLOCK_CODE') {
        if (char === '`') {
            state = 'BLOCK_CLOSE_PENDING';
            ticksCount = 1;
            // Don't print
        }
        else {
            appendToDom(char, 'code-block');
        }
        return;
    }
    if (state === 'BLOCK_CLOSE_PENDING') {
        if (char === '`') {
            ticksCount++;
            if (ticksCount === 3) {
                state = 'TEXT';
                ticksCount = 0;
                // End of block. We swallowed the 3 ticks.
            }
        }
        else {
            // False alarm
            state = 'BLOCK_CODE';
            // Flush backticks
            const backticks = '`'.repeat(ticksCount);
            appendToDom(backticks, 'code-block');
            ticksCount = 0;
            appendToDom(char, 'code-block');
        }
        return;
    }
}
function appendToDom(text, className) {
    const safeActiveClass = activeSpan ? (activeSpan.className === '' ? null : activeSpan.className) : null;
    if (activeSpan && safeActiveClass === className) {
        activeSpan.textContent += text;
    }
    else {
        const span = document.createElement('span');
        if (className)
            span.className = className;
        span.textContent = text;
        currentContainer.appendChild(span);
        activeSpan = span;
    }
}
//# sourceMappingURL=MarkdownParser.js.map