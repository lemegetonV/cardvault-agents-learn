// Diagrams for the course. Green is CardVault Bank (what we build and test), plain is the
// model or the customer, gold is a model's tool request, red is a stop.
import { svg, box, arrow, text } from '../../src/components.mjs';

/** A model writes one piece of text at a time, adding each to what it has read. */
export function nextToken() {
  const W = 860, H = 230;
  let b = '';
  b += box(20, 70, 300, 70, 'Text so far', { kind: 'plain', sub: '“Your card was declined because”' });
  b += arrow([[320, 105], [376, 105]]);
  b += box(380, 70, 170, 70, 'Model', { kind: 'plain', sub: 'predicts what comes next' });
  b += arrow([[550, 105], [606, 105]]);
  b += box(610, 40, 230, 40, '“ the” · most likely', { kind: 'event', cls: 't-md' });
  b += box(610, 90, 230, 40, '“ your” · likely', { kind: 'plain', cls: 't-md' });
  b += box(610, 140, 230, 40, '“ banana” · almost never', { kind: 'plain', cls: 't-md' });
  b += arrow([[725, 40], [725, 18], [170, 18], [170, 66]], 'ln-event', 'ah-event');
  b += text(450, 12, 'add the chosen piece and repeat', 't-sm');
  return svg(W, H, 'The model reads the text so far, scores every possible next piece of text, picks one, adds it to the text, and repeats until the answer is finished.', b);
}

/** One request to the Messages API and the response that comes back. */
export function oneCall() {
  const W = 880, H = 300;
  let b = '';
  b += box(20, 40, 250, 220, '', { kind: 'bank' });
  b += text(145, 70, 'Your code sends', 't-lg');
  ['model', 'system (standing instructions)', 'messages (the chat so far)', 'tools (optional)', 'max_tokens'].forEach((s, i) => {
    b += text(40, 104 + i * 30, s, 't-mono', 'start');
  });
  b += arrow([[270, 120], [366, 120]]);
  b += text(318, 108, 'HTTPS', 't-sm');
  b += box(370, 80, 150, 100, 'Claude', { kind: 'plain', sub: 'Messages API' });
  b += arrow([[520, 150], [606, 150]]);
  b += box(610, 40, 250, 220, '', { kind: 'plain' });
  b += text(735, 70, 'It answers with', 't-lg');
  ['content (blocks: text, tool_use…)', 'stop_reason (why it stopped)', 'usage (tokens in and out)'].forEach((s, i) => {
    b += text(630, 110 + i * 34, s, 't-mono', 'start');
  });
  return svg(W, H, 'Your code sends the model name, a system prompt, the messages so far, optional tools and a maximum length. Claude answers with content blocks, a stop reason and the token usage.', b);
}

/** Workflow versus agent: who decides the next step. */
export function workflowVsAgent() {
  const W = 880, H = 290;
  let b = '';
  b += text(20, 28, 'A workflow: your code decides the steps', 't-md', 'start');
  ['look up card', 'model words it', 'reply'].forEach((s, i) => {
    b += box(20 + i * 196, 46, 150, 50, s, { kind: 'bank', cls: 't-sm' });
    if (i) b += arrow([[20 + i * 196 - 46, 71], [20 + i * 196 - 4, 71]]);
  });
  b += text(20, 150, 'An agent: the model decides the next step', 't-md', 'start');
  b += box(20, 170, 130, 60, 'Model', { kind: 'plain', sub: 'what next?' });
  b += arrow([[150, 186], [246, 186]], 'ln-event', 'ah-event');
  b += text(198, 176, 'use a tool', 't-sm');
  b += box(250, 170, 150, 60, 'Your code', { kind: 'bank', sub: 'runs the tool' });
  b += arrow([[250, 216], [154, 216]], 'ln-mock', 'ah-mock');
  b += text(202, 236, 'result', 't-sm');
  b += arrow([[85, 230], [85, 262], [530, 262], [530, 234]], 'ln');
  b += box(470, 180, 120, 50, 'reply', { kind: 'plain', cls: 't-sm' });
  b += text(300, 280, 'or, when it has enough: answer', 't-sm');
  b += box(640, 46, 220, 184, '', { kind: 'plain' });
  b += text(750, 78, 'Same tools,', 't-md');
  b += text(750, 100, 'different driver', 't-md');
  b += text(750, 140, 'Workflow: predictable,', 't-sm');
  b += text(750, 160, 'but only the paths you wrote.', 't-sm');
  b += text(750, 190, 'Agent: flexible, but you must', 't-sm');
  b += text(750, 210, 'test what it chooses.', 't-sm');
  return svg(W, H, 'In a workflow, your code runs fixed steps and may ask the model to word the answer. In an agent, the model chooses which tool to use next, your code runs it and sends the result back, until the model answers.', b);
}

/** The agent loop with its stop conditions. */
export function agentLoop() {
  const W = 880, H = 330;
  let b = '';
  b += box(20, 130, 140, 60, 'Customer', { kind: 'plain', sub: 'one message' });
  b += arrow([[160, 160], [226, 160]]);
  b += box(230, 120, 170, 80, 'Call the model', { kind: 'bank', sub: 'chat so far + tools' });
  b += arrow([[400, 160], [466, 160]]);
  b += box(470, 120, 160, 80, 'Asked for tools?', { kind: 'event', cls: 't-md' });
  b += arrow([[550, 120], [550, 60], [316, 60], [316, 116]], 'ln-event', 'ah-event');
  b += text(433, 50, 'yes: run each tool, add the results, call again', 't-sm');
  b += arrow([[630, 160], [716, 160]]);
  b += text(672, 150, 'no', 't-sm');
  b += box(720, 130, 140, 60, 'Reply', { kind: 'plain', sub: 'the model’s text' });
  b += arrow([[550, 200], [550, 256]], 'ln-stop', 'ah');
  b += box(450, 260, 200, 56, 'Stop: 8 tool calls', { kind: 'stop', sub: 'fixed “sorry” reply' });
  b += text(560, 232, 'safety limit', 't-sm t-muted', 'start');
  return svg(W, H, 'The customer’s message goes to the model with the tools. If the model asks for tools, the code runs them, adds the results and calls the model again. When it answers with text, that is the reply. After 8 tool calls the loop stops with a fixed reply.', b);
}

/** Where agent-service sits among the CardVault services. */
export function serviceMap() {
  const W = 880, H = 340;
  let b = '';
  b += box(20, 140, 130, 64, 'Customer', { kind: 'plain', sub: 'with a login' });
  b += arrow([[150, 172], [246, 172]]);
  b += text(198, 162, 'POST /v1/chat', 't-mono');
  b += box(250, 120, 190, 104, 'agent-service', { kind: 'bank', sub: 'port 8006' });
  b += arrow([[345, 120], [345, 66]], 'ln', 'ah', { start: true });
  b += box(260, 14, 170, 50, 'Claude', { kind: 'plain', sub: 'or the fake model' });
  b += arrow([[345, 224], [345, 270]], 'ln', 'ah', { start: true });
  b += box(260, 274, 170, 50, 'agent database', { kind: 'bank', sub: 'chats and traces' });
  b += arrow([[440, 172], [560, 172]]);
  b += text(500, 162, 'customer’s token', 't-sm');
  b += `<rect class="zone" x="566" y="30" width="294" height="284" rx="16"/>`;
  b += text(582, 56, 'The bank’s customer APIs', 't-sm', 'start');
  b += box(590, 76, 250, 56, 'enrollment-service', { kind: 'bank', sub: 'get_wallet_status' });
  b += box(590, 146, 250, 56, 'card-service', { kind: 'bank', sub: 'list_cards' });
  b += box(590, 216, 250, 56, 'wallet-txn-service', { kind: 'bank', sub: 'list_wallet_transactions' });
  return svg(W, H, 'The customer sends a chat message to agent-service. agent-service talks to Claude (or the fake model), stores chats and traces in its own database, and calls three bank services with the customer’s own token: enrollment for the wallet, card for cards, wallet-txn for purchases.', b);
}

/** The agent code does not know which model it talks to. */
export function swapModel() {
  const W = 860, H = 230;
  let b = '';
  b += box(20, 80, 200, 70, 'The agent loop', { kind: 'bank', sub: 'agent.py' });
  b += arrow([[220, 115], [306, 115]]);
  b += text(263, 104, 'reply(...)', 't-mono');
  b += box(310, 80, 160, 70, 'a model', { kind: 'plain', sub: 'same method' });
  b += arrow([[470, 100], [576, 56]]);
  b += arrow([[470, 130], [576, 174]]);
  b += box(580, 24, 260, 64, 'ClaudeModel', { kind: 'plain', sub: 'real answers · costs money · varies' });
  b += box(580, 142, 260, 64, 'FakeModel', { kind: 'mock', sub: 'queued answers · free · same every time' });
  return svg(W, H, 'The agent loop calls reply on whatever model it is given. ClaudeModel calls the real API; FakeModel returns answers a test queued in advance. The loop’s code is the same for both.', b);
}
