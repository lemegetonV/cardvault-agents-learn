import { figure, table, keyIdea, testerEye, interview, checkYourself } from '../../src/components.mjs';
import { chat, codeWalk, w, predict, doIt } from '../../src/blocks.mjs';
import { pauseAcrossRequests } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'Your hand-written loop answers questions cleanly. Then the bank asks for a new ability: let alice remove a card from her wallet, but only after she presses Confirm. That one rule breaks a single-request loop and explains why agent teams reach for LangGraph.',
  body: `
<h2>A moment in the chat</h2>
<p>Watch how one action splits across two separate requests from alice’s browser. Press <b>Next message</b> to play it through.</p>
${chat([
  ['you', 'Please remove my debit card from the wallet.'],
  ['tool', 'list_cards', '{}', 'DEBIT ending 2045 (card_id ca4d…0002)'],
  ['tool', 'remove_card_from_wallet', '{"card_id": "ca4d…0002"}', 'Paused: nothing changed yet, waiting for alice'],
  ['bot', 'Please confirm: Remove your DEBIT card ending 2045 from the wallet.'],
  ['note', 'Two minutes pass. alice presses Confirm, which sends a brand-new HTTP request.'],
  ['bot', 'Your DEBIT card ending 2045 has been removed from the wallet.'],
], { play: true, caption: 'Reading cards happens straight away. Removing a card stops and waits for a second request from alice.' })}
<p>Reading alice’s data is harmless, so the assistant can do it at once. Changing her account is different. A model can misread a request, or an injection can push it towards an unwanted action. The bank’s rule is strict: <strong>nothing changes until alice confirms it.</strong></p>

<h2>The idea in one picture</h2>
<p>In <a href="/learn/agent-loop/">The real loop, stop by stop</a>, the whole ${w('loop')} ran inside one HTTP request. A Confirm button splits one ${w('turn')} across two requests, minutes apart, maybe hitting two different servers.</p>
${figure({ svg: pauseAcrossRequests(), caption: 'One action, two HTTP requests. Between them the agent must stop and store its state in Postgres.' })}
<p><strong>LangGraph</strong> is an open-source Python framework that runs an ${w('agent')} as a graph of functions (called <em>nodes</em>) linked by arrows (called <em>edges</em>). It keeps the same Think, Act, Observe cycle, and adds three things a hand-written loop lacks:</p>
${table(['Feature', 'What it gives CardVault'], [
  ['**Checkpointing**', 'After every node, the whole state is saved to Postgres under the conversation id. No manual message loading.'],
  ['**Interrupts**', '`interrupt()` pauses a node mid-run and saves it; a later request resumes it at that exact line.'],
  ['**Explicit graph**', 'Nodes and routes are declared in code, so you can draw, review and test every path.'],
])}
<p>LangGraph builds on <strong>LangChain</strong>, which supplies shared building blocks. Two matter here: typed message classes (<code>HumanMessage</code>, <code>AIMessage</code>, <code>ToolMessage</code>, <code>SystemMessage</code>) and <code>ChatAnthropic</code>. <code>ChatAnthropic</code> wraps the Messages API from <a href="/learn/llm-one-call/">One call to Claude</a> behind a common <code>BaseChatModel</code> interface.</p>

<h2>Pausing by hand</h2>
<p>Before reaching for a framework, picture trying to pause the hand-written <code>while True</code> loop yourself. Between Request 1 and Request 2, your code would have to save five things by hand and rebuild the loop around them later:</p>
<ul>
<li>the conversation messages so far,</li>
<li>which action tool Claude asked for, and its <code>tool_call_id</code>,</li>
<li>the exact summary shown to alice,</li>
<li>how many tool calls this turn has already spent,</li>
<li>and which line inside the loop to jump back to when Confirm arrives.</li>
</ul>
${predict('alice asks to remove a card, shuts her laptop for ten minutes, and then taps Confirm on her phone. Why can the server not just keep the Python loop waiting in memory?', '<p>An HTTP request times out after seconds, not ten minutes. Even without a timeout, the service might restart or another server copy might receive the Confirm request. Saved state in Postgres survives all three.</p>')}

<h2>See it in CardVault</h2>
<p>To plug into LangGraph, CardVault swapped its custom <code>ClaudeModel</code> for LangChain’s <code>ChatAnthropic</code> and made <code>FakeModel</code> inherit from <code>BaseChatModel</code> too. Click the numbered lines to read how both fit behind <code>get_model</code>.</p>
${codeWalk({
  title: 'app/services/agent/llm.py',
  src: `
class FakeModel(BaseChatModel):
    customer_id: uuid.UUID
    # One queue per customer, shared by every FakeModel (ClassVar: not a per-object field).
    queues: ClassVar[dict[uuid.UUID, deque[dict]]] = defaultdict(deque)
...
    def bind_tools(self, tools: list, **kwargs: Any) -> FakeModel:
        return self  # the script already says which tool to "choose"

    def _generate(
        self, messages: list, stop: Any = None, run_manager: Any = None, **kwargs: Any
    ) -> ChatResult:
        queue = self.queues[self.customer_id]
        scripted = queue.popleft() if queue else {"text": "This is the fake model's answer."}
        if "tool" in scripted:
            call = {
                "name": scripted["tool"],
                "args": scripted.get("input", {}),
                "id": f"toolu_fake_{uuid.uuid4().hex[:12]}",
            }
            message = AIMessage(content="", tool_calls=[call])
            message.response_metadata["stop_reason"] = "tool_use"
...
def get_model(customer_id: uuid.UUID) -> BaseChatModel:
    name = model_name()
    if name == "fake":
        return FakeModel(customer_id=customer_id)
    # Support chat needs quick, short answers: low effort means less thinking.
    return ChatAnthropic(model=name, max_tokens=4000, effort="low")  # reads ANTHROPIC_API_KEY
`,
  notes: [
    ['class FakeModel(BaseChatModel):', '<p>Inherits LangChain’s chat-model methods (<code>invoke</code>, <code>ainvoke</code>, callbacks), so the graph treats the ' + w('fake model') + ' and Claude identically.</p>'],
    ['queues: ClassVar[', '<p><code>ClassVar</code> tells the class that <code>queues</code> belongs to <code>FakeModel</code> itself rather than each instance, so every fake shares the same queued test scripts.</p>'],
    ['def bind_tools(', '<p><code>**kwargs</code> accepts any extra keyword arguments LangChain passes in a ' + w('dictionary') + '. Claude attaches tool schemas here; the fake already has its script, so it returns <code>self</code>.</p>'],
    ['def _generate(', '<p>The internal method (leading underscore) that LangChain calls when the graph awaits <code>ainvoke</code>. It pops the next scripted reply for this customer.</p>'],
    ['AIMessage(content="", tool_calls=[call])', '<p>Returns a tool request in LangChain’s standard shape (<code>name</code>, <code>args</code>, <code>id</code>), matching what <code>ChatAnthropic</code> builds from Claude’s <code>tool_use</code> blocks.</p>'],
    ['def get_model(', '<p>Returns either <code>FakeModel</code> or <code>ChatAnthropic</code>. Notice the same settings as before: <code>max_tokens=4000</code> and <code>effort="low"</code>.</p>'],
  ],
})}
${keyIdea('<p>A framework earns its keep when an agent must <em>pause and resume</em> across requests. LangGraph’s ' + w('checkpoint', 'checkpoints') + ' and ' + w('interrupt', 'interrupts') + ' save and restore half-finished turns without custom plumbing.</p>')}
${testerEye('<p>Because <code>FakeModel</code> still reads from <code>POST /test/fake-model</code>, every test from <a href="/learn/agent-fake-model/">Testing without a model</a> runs unchanged against the LangGraph version. Keeping old tests green while swapping the engine is how you prove no behaviour regressed.</p>')}

${checkYourself([
  {
    q: 'Why did CardVault move from a hand-written loop to LangGraph?',
    options: [
      'Claude stopped supporting plain Python loops',
      'Human confirmation spans two HTTP requests, so the agent must pause, save state and resume',
      'LangGraph makes each call to Claude cheaper',
      'A hand-written loop cannot call read-only bank tools',
    ],
    answer: 1,
    why: '<p>Pausing for Confirm and resuming in a later request is what needs saved state and interrupts. Claude still works fine with plain Python loops, LangGraph does not change token prices, and the hand-written loop already ran read-only tools.</p>',
  },
  {
    q: 'Why does `FakeModel` inherit from `BaseChatModel`?',
    options: [
      'So it can call the real Anthropic API during tests',
      'So the graph can call `bind_tools` and `ainvoke` on it exactly as it does on `ChatAnthropic`',
      'Because Python requires every class to have a parent class',
      'So Postgres saves the fake queue inside checkpoints',
    ],
    answer: 1,
    why: '<p>Sharing the <code>BaseChatModel</code> interface lets the graph run unchanged with either Claude or the fake. <code>FakeModel</code> never calls the internet, Python classes need no parent class, and queues stay in memory rather than Postgres.</p>',
  },
])}

${doIt({
  task: '<p>Compare two messages from alice: (1) “How many cards do I have?” and (2) “Report my debit card lost.” For each one, write down how many HTTP requests the browser sends, whether the agent must pause between requests, and whether a hand-written loop would be enough.</p>',
  hint: '<p>Ask yourself which message only reads data and which one changes alice’s account.</p>',
  answer: '<ol><li><b>“How many cards do I have?”</b> One HTTP request (<code>POST /v1/chat</code>), no pause, read-only tool (<code>list_cards</code>). A hand-written loop handles this easily.</li><li><b>“Report my debit card lost.”</b> Two HTTP requests (<code>POST /v1/chat</code> to propose and pause, then <code>POST /v1/chat/confirm</code> to confirm or cancel). The agent must save its state between requests, which is where LangGraph’s checkpoints and interrupts pay off.</li></ol>',
})}

${interview({
  say: '<p>“We built the first assistant as a hand-written loop. When we added account-changing actions that require customer confirmation, one turn had to span two HTTP requests. We moved to LangGraph for Postgres checkpointing and human-in-the-loop interrupts (a person approves each action), used LangChain’s ChatAnthropic for Claude, and kept our FakeModel behind the same BaseChatModel interface so existing tests did not change.”</p>',
  qa: [
    ['When would you skip a framework and write the loop by hand?', '<p>When an agent finishes inside one request with a handful of read-only tools and no human pauses. A short hand-written loop has fewer layers and is quicker to trace. A framework pays off once you need resumable pauses, persistent state or complex branching.</p>'],
    ['Why does a bank insist on human-in-the-loop for actions?', '<p>A model can misread a request, or a prompt injection can try to trigger an unwanted change. Requiring explicit confirmation stops silent damage and records that the customer approved the exact action.</p>'],
    ['How do LangChain and LangGraph relate?', '<p>LangChain provides model wrappers and standard message types across providers. LangGraph sits on top to run stateful agent graphs with checkpointing and interrupts.</p>'],
  ],
})}
`,
};
