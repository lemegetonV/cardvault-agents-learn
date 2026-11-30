import { figure, code, keyIdea, testerEye, interview, table, lines, pyNote } from '../../src/components.mjs';
import { pauseAcrossRequests } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'The hand-written loop answers questions well. Then the bank asks for something new: the assistant should be able to remove a card from the wallet, but only after the customer presses Confirm. That one requirement breaks the simple loop, and it is the reason most agent teams use a framework. This lesson shows the problem, the framework CardVault chose, and what changed in the code.',
  youWill: 'You will be able to explain why a human approval step needs saved state, what LangGraph and LangChain each provide, and how the model code changed from step 1 to step 2.',
  body: `
<h2>The new requirement</h2>
<p>Reading a customer’s data is harmless. Changing it is not: removing a card from the wallet, opting out, reporting a card lost. A model can misunderstand (“remove” the card from what?), and a prompt injection could try to trigger an action the customer never wanted. So the bank’s rule is simple: <strong>the assistant may propose an action, but nothing changes until the customer confirms it.</strong></p>
<p>That sounds like one <code>if</code>. It is not, because of where the customer is. They are in a browser. The assistant’s proposal has to go back to them as an HTTP response, and their Confirm comes back as a <strong>new</strong> HTTP request, seconds or hours later, maybe to a different copy of the service.</p>
${figure({ svg: pauseAcrossRequests(), caption: 'One action, two requests. Between them, the agent must be stopped and its state stored somewhere.' })}
<p>The step 1 loop runs from start to finish inside one request. To pause in the middle, the service would have to save exactly where the loop stopped (the conversation, the proposed action, the tool request it answers, how many tool calls were used) and later rebuild the loop at that point. Writing that by hand for every kind of pause is where home-made agents get complicated and fragile.</p>

<h2>What LangGraph provides</h2>
<p><strong>LangGraph</strong> is an open-source library for building agents as <strong>graphs</strong>: each step is a Python function (a <em>node</em>), and small routing functions choose which node runs next. It is the most widely used agent framework in Python teams, and it gives three things the step 1 loop lacked:</p>
${table(['Feature', 'What it means for CardVault'], [
  ['**Checkpointing**', 'After every node, the whole state is saved to Postgres, keyed by the conversation. No loading and saving messages by hand.'],
  ['**Interrupts**', '`interrupt()` stops the graph mid-step and saves it; a later request resumes it at that exact point. That is the Confirm button.'],
  ['**An explicit graph**', 'The flow is declared as nodes and edges, so it can be drawn, reviewed and tested route by route.'],
])}
<p>It does <em>not</em> change what an agent is. Underneath, the graph runs the same loop you know: call the model, run the tools it asks for, call it again. The next lesson shows that the nodes are the loop’s steps, cut apart.</p>

<h2>LangChain: one way to talk to every model</h2>
<p>LangGraph sits on <strong>LangChain</strong>, a library of shared building blocks. Two of them matter here:</p>
<ul>
<li><strong>Message types.</strong> Instead of dictionaries with a <code>role</code>, the conversation is a list of objects: <code>HumanMessage</code> (the customer), <code>AIMessage</code> (the model, possibly with <code>tool_calls</code>), <code>ToolMessage</code> (a tool result, tagged with the call it answers) and <code>SystemMessage</code>.</li>
<li><strong>Chat models.</strong> <code>ChatAnthropic</code>, from the <code>langchain-anthropic</code> package, wraps the Claude API you met in “One call to Claude” behind LangChain’s standard chat-model interface. Other providers have their own classes with the same methods, so the graph does not care which model it calls.</li>
</ul>

<h2>The model code, before and after</h2>
<p>In step 1, <code>llm.py</code> had its own <code>ClaudeModel</code> class around the Anthropic SDK. Now <code>get_model</code> returns LangChain chat models:</p>
${code({ title: 'app/services/agent/llm.py', src: `
def get_model(customer_id: uuid.UUID) -> BaseChatModel:
    name = model_name()
    if name == "fake":
        return FakeModel(customer_id=customer_id)
    # Support chat needs quick, short answers: low effort means less thinking.
    return ChatAnthropic(model=name, max_tokens=4000, effort="low")  # reads ANTHROPIC_API_KEY
` })}
${lines([
  ['-> BaseChatModel', '<p>The return type is LangChain’s base class for every chat model. Both possible answers, the fake and Claude, are chat models.</p>'],
  ['FakeModel(customer_id=customer_id)', '<p>The fake now has to be called with a keyword argument, because it is a pydantic-style LangChain class (see below).</p>'],
  ['ChatAnthropic(model=name, max_tokens=4000, effort="low")', '<p>The same settings as step 1: the model name, the answer length ceiling and low effort. <code>ChatAnthropic</code> sends them to the same Messages API.</p>'],
])}
<p>The fake model changed shape too. To be swappable with <code>ChatAnthropic</code> it must <strong>be</strong> a LangChain chat model, so it inherits from <code>BaseChatModel</code> and fills in the one method LangChain asks for:</p>
${code({ title: 'app/services/agent/llm.py', src: `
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
` })}
${lines([
  ['class FakeModel(BaseChatModel):', '<p>Inherits everything a LangChain chat model has (<code>invoke</code>, <code>ainvoke</code>, callbacks). The fake only supplies the answers.</p>'],
  ['customer_id: uuid.UUID', '<p>A field, declared like a pydantic model field. That is why it is created with <code>FakeModel(customer_id=…)</code>.</p>'],
  ['queues: ClassVar[...] = defaultdict(deque)', '<p><code>ClassVar</code> tells pydantic “this belongs to the class, not to each object”, so all fakes share one dictionary of queues. A <code>defaultdict(deque)</code> creates an empty queue the first time a customer id is looked up.</p>'],
  ['def bind_tools(self, tools, **kwargs) -> FakeModel: return self', '<p>The graph calls <code>bind_tools</code> to attach the tool definitions. Claude needs them; the fake does not, so it returns itself unchanged.</p>'],
  ['def _generate(self, messages, stop=None, run_manager=None, **kwargs)', '<p>The method LangChain calls to get an answer. The leading underscore marks it as internal: callers use <code>ainvoke</code>, which calls this. <code>**kwargs</code> collects any other keyword arguments into a dictionary, so the fake accepts whatever LangChain passes.</p>'],
  ['AIMessage(content="", tool_calls=[call])', '<p>A model message asking for one tool, in LangChain’s standard shape: <code>name</code>, <code>args</code> and <code>id</code>. Claude’s <code>tool_use</code> blocks arrive in exactly this shape after <code>ChatAnthropic</code> converts them.</p>'],
  ['message.response_metadata["stop_reason"] = "tool_use"', '<p>Copies the stop reason where <code>ChatAnthropic</code> puts Claude’s, so the graph reads both the same way.</p>'],
])}
${pyNote('<p><strong><code>*args</code> and <code>**kwargs</code>.</strong> In a function definition, <code>**kwargs</code> means “accept any extra keyword arguments and put them in a dictionary called <code>kwargs</code>”; <code>*args</code> does the same for extra positional arguments, as a tuple. Library base classes often call your method with more arguments than you need, and these let your method accept them without listing each one.</p>')}
<p>The test endpoint, <code>POST /test/fake-model</code>, did not change, so every step 1 test still scripts the model the same way. That is the payoff of keeping the model behind one small interface.</p>

<h2>What was kept, what was replaced</h2>
${table(['Step 1 (hand-written)', 'Step 2 (LangGraph)'], [
  ['`agent.py`: the loop in one function', '`graph.py`: three nodes and two routing functions'],
  ['`ClaudeModel` around the Anthropic SDK', '`ChatAnthropic` from langchain-anthropic'],
  ['`messages` table, loaded and saved by `api.py`', 'LangGraph’s checkpointer saves the state; migration `0002` drops `messages`'],
  ['read-only tools only', 'plus three **action** tools that wait for Confirm'],
  ['`POST /v1/chat`', 'plus `POST /v1/chat/confirm`'],
])}
<p>The tools, the system prompt, the <code>turns</code> table with its trace, the limit of 8 tool calls and the fake model’s test endpoint all carried over. The step 1 code stays in the repository’s history under the git tag <code>agent-handwritten</code>; code titled “(step 1)” on this site comes from it.</p>
${keyIdea('<p>Frameworks earn their place when the agent must <em>stop and wait</em>: for a human approval, a long job or a second request. Saving and resuming a half-finished agent is the hard part, and LangGraph’s checkpoints and interrupts do it for you.</p>')}

${testerEye('<p>A rewrite like this is a regression risk, and the step 1 tests are the safety net. CardVault’s step 1 smoke checks for the agent (replies, traces, the 401 and 404 cases, the tool-call limit) are unchanged in the script and pass against the LangGraph version; the Confirm checks were added after them. Keep the old tests when the engine changes; that is how you prove the change kept the behaviour.</p>')}

${interview({
  say: `<p>“Our assistant started as a hand-written loop. When we added actions that need the customer’s confirmation, we moved to LangGraph, because a confirmation spans two HTTP requests and the agent has to stop and resume in between. LangGraph checkpoints the state to Postgres after every step and has interrupts for human approval. We use LangChain’s ChatAnthropic for Claude, and our fake model is a LangChain chat model too, so tests didn’t change.”</p>`,
  qa: [
    ['When would you not use a framework for an agent?', '<p>When the agent runs start to finish in one request, with a few tools and no pauses. A short hand-written loop is easier to read and debug. The framework pays off with human approval, long-running or resumable work, and branching flows.</p>'],
    ['What is human-in-the-loop and why does a bank want it?', '<p>A human approves a step before the agent takes it. For actions that change money or access, it stops a misunderstanding or a prompt injection from causing harm, and it gives a clear record of who approved what.</p>'],
    ['What is the difference between LangChain and LangGraph?', '<p>LangChain provides building blocks: message types, chat-model wrappers for each provider, tool definitions. LangGraph builds stateful agents from them as graphs, with checkpointing and interrupts.</p>'],
  ],
})}
`,
};
