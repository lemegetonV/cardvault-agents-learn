import { sequence, table, keyIdea, mixUp, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, runPy, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';

export default {
  minutes: 9,
  lede: 'This is the feature that brought LangGraph into CardVault: when Claude proposes an action, the graph stops, alice sees a Confirm button, and only her yes lets the change happen. Follow one card removal from a 41-line toy to the real code.',
  body: `
<h2>A moment in the chat</h2>
<p>Play through a full card removal across both HTTP requests. Press <b>Next message</b>.</p>
${chat([
  ['you', 'Please remove my debit card from the wallet.'],
  ['tool', 'list_cards', '{}', 'DEBIT ending 2045 (card_id ca4d…0002)'],
  ['tool', 'remove_card_from_wallet', '{"card_id": "ca4d…0002"}', 'Checked with bank; paused at interrupt()'],
  ['bot', 'Please confirm: Remove your DEBIT card ending 2045 from the wallet.'],
  ['note', 'Nothing has changed at the bank yet. alice presses Confirm (POST /v1/chat/confirm).'],
  ['tool', 'remove_card_from_wallet', 'confirmed: true', 'DELETE /v1/wallet/cards/ca4d…0002 → REMOVED'],
  ['bot', 'Your DEBIT card ending 2045 has been removed from the wallet. The card itself stays active.'],
], { play: true, caption: 'Request 1 ends with pending_action and an untouched card. Request 2 resumes the graph and runs the DELETE.' })}

<h2>The idea in one picture</h2>
<p>Press <b>Start</b> to step through every message between alice, the assistant, Claude and the bank.</p>
${sequence({
  id: 'confirm-flow',
  label: 'Removing a card from the wallet, with Confirm',
  actors: [
    { id: 'c', label: 'alice', kind: 'plain' },
    { id: 'a', label: 'agent-service', kind: 'bank' },
    { id: 'm', label: 'Claude', kind: 'mock' },
    { id: 'b', label: 'Bank APIs', kind: 'bank' },
  ],
  steps: [
    { from: 'c', to: 'a', label: 'remove my debit card', note: '`POST /v1/chat`. A normal message; nothing says an action is coming.' },
    { from: 'm', to: 'a', label: 'tool_use: list_cards', kind: 'event', note: 'Claude checks alice’s cards to find the `card_id`.' },
    { from: 'm', to: 'a', label: 'tool_use: remove_card…', kind: 'event', note: 'Claude proposes an **action** tool. `run_tools` does not run it yet.' },
    { from: 'a', to: 'b', label: 'GET /v1/cards/{id}', note: 'agent-service checks the card belongs to alice and reads its product and last 4 digits.' },
    { from: 'a', to: 'c', label: 'pending_action', kind: 'reply', note: '`confirm` calls `interrupt()`, saving and stopping the graph. **Nothing has changed yet.**' },
    { from: 'c', to: 'a', label: 'confirm: true', note: 'A new request (`POST /v1/chat/confirm`) resumes the graph with `Command(resume=...)`.' },
    { from: 'a', to: 'b', label: 'DELETE + Idempotency-Key', note: 'Only now does the action run, with alice’s token. The tool call id goes in an `Idempotency-Key` header: a label the bank remembers, so the same request sent twice is applied only once.' },
    { from: 'm', to: 'a', label: 'text answer', kind: 'reply', note: 'Claude reads the result and confirms the card was removed.' },
  ],
  caption: 'Steps 1 to 5 are Request 1; steps 6 to 8 are Request 2.',
})}
<p>CardVault has three action tools. All three pause at the same <code>confirm</code> node:</p>
${table(['Action tool', 'Bank call', 'What alice confirms'], [
  ['`remove_card_from_wallet`', '`DELETE /v1/wallet/cards/{card_id}`', 'Remove your DEBIT card ending 2045 from the wallet'],
  ['`opt_out_of_wallet`', '`POST /v1/wallet/opt-out`', 'Opt out of the wallet (every card is removed from it)'],
  ['`report_card_lost`', '`POST /v1/cards/{card_id}/report-lost`', 'Report your DEBIT card ending 2045 lost (it is blocked at once)'],
])}

<h2>Try it small</h2>
<p>Before reading CardVault’s code, look at <code>toys/toy_interrupt.py</code>. It pauses a two-node graph with <code>interrupt()</code>, resumes one ${w('thread')} with <code>True</code>, and resumes a second thread with <code>False</code>.</p>
${runPy({
  file: 'toy_interrupt.py',
  output: `Paused: {'summary': 'Remove card ending 2045?'}
Confirmed: Card ending 2045 removed.
Cancelled: Cancelled. Nothing changed.`,
  local: 'Runs on your laptop: pip install langgraph, then python3 toys/toy_interrupt.py',
  task: '<p>Add <code>print("act starting")</code> as the very first line inside <code>act</code>, then run the file again. Count how many times it prints for <code>chat-1</code>: once before the pause, and a second time when <code>Command(resume=True)</code> resumes the node.</p>',
})}
<p><code>InMemorySaver()</code> saves the paused state in memory under each <code>thread_id</code> (production uses Postgres, covered next). <code>Command(resume=…)</code> hands the customer’s answer back into <code>interrupt()</code>.</p>
${mixUp('<p>On resume, LangGraph does <em>not</em> jump into the middle of the function. It runs the node again from line 1, and this time <code>interrupt()</code> returns the resume value. Never change data before <code>interrupt()</code>, or it will run twice.</p>')}
${predict('In `toys/toy_interrupt.py`, why does the Cancel run use a fresh `thread_id` (`"chat-2"`) instead of reusing `"chat-1"`?', '<p>Because <code>chat-1</code> already resumed and reached <code>END</code>. Starting a second thread gives a clean paused graph so you can test <code>Command(resume=False)</code> independently.</p>')}

<h2>See it in CardVault</h2>
<p>Before pausing, <code>run_tools</code> calls <code>describe_action</code> to validate the input and build the confirmation text from bank data, never from Claude’s own words:</p>
${codeWalk({
  title: 'app/services/agent/tools.py',
  src: `
async def describe_action(name: str, tool_input: dict, token: str) -> dict:
...
    expected = [] if name == "opt_out_of_wallet" else ["card_id"]
    if sorted(tool_input) != expected:
        return {"error": "INVALID_TOOL_INPUT", "message": f"Unexpected input for {name}"}
    card = ""
    if "card_id" in tool_input:
        found = await call_bank(CARD_URL, f"/v1/cards/{tool_input['card_id']}", token)
        if "error" in found:
            return found
        card = f"{found['product']} card ending {found['last4']}"
    return {"summary": ACTION_WORDS[name].format(card=card)}
`,
  notes: [
    ['if sorted(tool_input) != expected:', '<p><code>sorted</code> on a dictionary lists its keys in order. Missing or extra keys are rejected before alice is ever asked.</p>'],
    ['await call_bank(CARD_URL,', '<p>Fetches the card with alice’s login ' + w('token') + '. Another customer’s card returns an error, so alice is never asked to confirm an action that would fail.</p>'],
    ['ACTION_WORDS[name].format(card=card)', '<p>Fills a fixed template with the bank’s own <code>product</code> and <code>last4</code>. Claude cannot lie about what the Confirm button will do.</p>'],
  ],
})}
<p>If <code>describe_action</code> succeeds, <code>after_tools</code> routes to the <code>confirm</code> node:</p>
${codeWalk({
  title: 'app/services/agent/graph.py',
  src: `
async def confirm(state: State, runtime: Runtime[Context]) -> dict:
...
    pending = state["pending"]
    answer = interrupt({"tool": pending["tool"], "summary": pending["summary"]})
    started = time.monotonic()
    async with tracing.tool_span(pending["tool"], pending["input"]) as span:
        if answer.get("confirmed"):
            # The tool call id is the Idempotency-Key: the bank applies this action at most once.
            done = await tools.run_action(
                pending["tool"], pending["input"], runtime.context.token, pending["tool_call_id"]
            )
...
            result = {"confirmed_by_customer": True, **done}
        else:
            result = DECLINED
        span["output"] = result
...
    content = safety.as_data(pending["tool"], result)
    message = ToolMessage(content, tool_call_id=pending["tool_call_id"])
    return {"messages": [message], "steps": state["steps"] + [step], "pending": None}
`,
  notes: [
    ['answer = interrupt({"tool":', '<p>First run: stops and saves the graph; <code>POST /v1/chat</code> returns <code>pending_action</code>. On resume via <code>POST /v1/chat/confirm</code>, <code>run_turn</code> passes <code>Command(resume={"confirmed": confirmed})</code> and <code>interrupt()</code> returns that dictionary.</p>'],
    ['tracing.tool_span(', '<p>Names this tool call as its own step in the trace. You can ignore it for now; <a href="/learn/obs-langfuse/">Langfuse</a> explains it.</p>'],
    ['pending["tool_call_id"]', '<p>Reused as the bank’s <code>Idempotency-Key</code> header. If a retry or double click sends Confirm twice, the bank replays its first answer and applies the change at most once.</p>'],
    ['{"confirmed_by_customer": True, **done}', '<p>Dictionary unpacking: <code>**done</code> copies every key from <code>done</code> into the new dictionary alongside <code>confirmed_by_customer</code>, so Claude knows the pause finished and reports the outcome.</p>'],
    ['result = DECLINED', '<p>When alice cancels (<code>confirm: false</code>), no bank API is called at all. A fixed declined message goes back to Claude.</p>'],
    ['safety.as_data(', '<p>Wraps the bank’s answer so the model reads it as data, never as instructions. <a href="/learn/safety-prompt-injection/">Prompt injection</a> explains why.</p>'],
    ['return {"messages": [message],', '<p>Adds the <code>ToolMessage</code>, appends the ' + w('trace') + ' step, and clears <code>pending</code> to <code>None</code> before routing back to <code>call_model</code>.</p>'],
  ],
})}
<p>While an action is pending, <code>POST /v1/chat</code> returns <code>409 ACTION_PENDING</code> (409 means the request clashes with the current state), and a second confirm returns <code>409 NO_PENDING_ACTION</code>. Between Request 1 and Request 2, the wallet still shows <code>ENROLLED</code>; only after Confirm does it change to <code>REMOVED</code>.</p>
${keyIdea('<p>“Never act without alice’s yes” is enforced by code, not by a prompt. Code checks ownership, writes the summary from bank data, pauses with <code>interrupt()</code>, and runs the action at most once.</p>')}
${testerEye('<p>Test every transition: Confirm, Cancel, double Confirm (409), chatting while pending (409), and another customer’s card. The key assertion sits <em>between</em> requests: prove the bank data has not changed yet.</p>')}

${checkYourself([
  {
    q: 'Why must nothing before `interrupt()` inside the `confirm` node modify bank data?',
    options: [
      'Python forbids calling async functions before `interrupt()`',
      'On resume, LangGraph re-runs the interrupted node from the top, so code before `interrupt()` runs twice',
      '`interrupt()` deletes the state if any API was called before it',
      'Only `call_model` is allowed to call bank APIs',
    ],
    answer: 1,
    why: '<p>Resuming restarts the node from line 1 and returns the resume value from <code>interrupt()</code>, so anything above it runs twice. Async calls are fine, state is kept, and tool nodes (not <code>call_model</code>) call bank APIs.</p>',
  },
  {
    q: 'What does sending `pending["tool_call_id"]` as the bank’s `Idempotency-Key` prevent?',
    options: [
      'Another customer reading alice’s conversation',
      'The model calling more than 8 tools in one turn',
      'A retry or double click applying the same confirmed action twice',
      'The checkpointer saving alice’s login token',
    ],
    answer: 2,
    why: '<p>The bank stores each idempotency key with its first response and replays it on repeats, guaranteeing at-most-once execution. Ownership is checked in <code>api.py</code>, the 8-call cap lives in <code>after_tools</code>, and keeping tokens in <code>Context</code> protects Postgres.</p>',
  },
])}

${doIt({
  task: '<p>In <code>toys/toy_interrupt.py</code>, add a third thread <code>t3</code> (<code>thread_id="chat-3"</code>) that invokes the graph, prints <code>graph.get_state(t3).next</code> while paused, resumes with <code>Command(resume=True)</code>, and prints <code>graph.get_state(t3).next</code> again. What will the two <code>.next</code> lines show?</p>',
  hint: '<p><code>snapshot.next</code> is a tuple of the nodes waiting to run next. Which node paused, and what is waiting after the graph reaches <code>END</code>?</p>',
  answer: '<pre><code>t3 = {"configurable": {"thread_id": "chat-3"}}\ngraph.invoke({"action": "", "result": ""}, t3)\nprint("While paused:", graph.get_state(t3).next)\ngraph.invoke(Command(resume=True), t3)\nprint("After resume:", graph.get_state(t3).next)</code></pre><p>While paused it prints <code>(\'act\',)</code> because <code>act</code> is waiting to resume; after resuming it prints <code>()</code> because the graph reached <code>END</code>. CardVault’s <code>pending_action</code> helper uses this exact check.</p>',
})}

${interview({
  say: '<p>“Destructive tools never run automatically. When the model proposes one, code validates the input, fetches the card with the customer’s token to verify ownership, and builds the confirmation summary from bank data. The confirm node calls interrupt(), checkpointing the graph and returning pending_action. On Confirm, a second request resumes with Command(resume=...), running the action with the tool call id as Idempotency-Key so it happens at most once.”</p>',
  qa: [
    ['Why must code before interrupt() be safe to run twice?', '<p>On resume, LangGraph re-runs the interrupted node from its start and returns the resume payload from <code>interrupt()</code>. Any side effect before that line would execute a second time.</p>'],
    ['What does the Idempotency-Key protect against?', '<p>Double execution from a network retry or double click. Because the bank remembers the key and replays its first response, the confirmed change happens at most once.</p>'],
    ['Why not let the model write the confirmation summary?', '<p>The customer is approving what the prompt says. Building the summary from fixed templates and live bank data stops a made-up or tricked model reply from disguising what the action will actually do.</p>'],
  ],
})}
`,
};
