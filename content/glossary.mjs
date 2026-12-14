// Words defined once. A lesson writes w('tool') and the reader taps the word for this meaning.
// lesson: the page that teaches the word properly ("More" links there).

export const glossary = {
  model: { word: 'model', def: 'The AI that reads text and writes text back, here Claude. It cannot do anything else on its own.', lesson: 'llm-what-it-is' },
  agent: { word: 'agent', def: 'A model in a loop with tools: it asks for a tool, your code runs it, the model reads the result, until it can answer.', lesson: 'agent-what-makes-an-agent' },
  workflow: { word: 'workflow', def: 'Code that runs fixed steps you chose in advance, perhaps with a model call in the middle. The model never picks the next step.', lesson: 'agent-what-makes-an-agent' },
  tool: { word: 'tool', def: 'A function your code offers the model. The model sees its name and description, and can ask you to run it.', lesson: 'agent-tools' },
  'tool request': { word: 'tool request', def: 'The model’s reply when it wants a tool run: a `tool_use` block with the tool’s name and input. Nothing has happened yet.', lesson: 'agent-tool-use' },
  'tool result': { word: 'tool result', def: 'What your code sends back after running a tool: a `tool_result` block, matched to the request by its id.', lesson: 'agent-tool-use' },
  loop: { word: 'agent loop', def: 'The code that calls the model, runs any tools it asks for, sends back the results and calls it again, until it answers or hits a limit.', lesson: 'agent-loop' },
  'system prompt': { word: 'system prompt', def: 'Instructions sent with every model call that set the assistant’s job and rules. Advice the model usually follows, not a guarantee.', lesson: 'llm-one-call' },
  token: { word: 'login token', def: 'A long string the bank gives alice when she signs in. Sent with each request, it proves who she is.', lesson: 'agent-tools' },
  'model tokens': { word: 'tokens', def: 'The small pieces of text a model reads and writes, about four characters each. Prices are per million tokens.', lesson: 'llm-what-it-is' },
  api: { word: 'API', def: 'A set of web addresses a program can call to get or change data, answering in JSON.', lesson: 'agent-bank-apis' },
  json: { word: 'JSON', def: 'A text format for data: `{"key": value}` objects and `[...]` lists. Python reads it as dictionaries and lists.', lesson: 'py-json' },
  schema: { word: 'JSON Schema', def: 'A standard way to describe what a JSON object may contain: which fields, their types and allowed values.', lesson: 'agent-tools' },
  trace: { word: 'trace', def: 'A saved record of one turn: every model call and tool call, with tokens, cost and time.', lesson: 'agent-loop' },
  turn: { word: 'turn', def: 'One customer message and everything the assistant does to answer it, however many model and tool calls that takes.', lesson: 'agent-loop' },
  'fake model': { word: 'fake model', def: 'A stand-in for Claude used in tests. It returns replies a test queued in advance: free, fast and the same every time.', lesson: 'agent-fake-model' },
  react: { word: 'ReAct', def: 'Reasoning and Acting: the pattern where a model thinks, asks for an action, observes the result, and repeats.', lesson: 'agent-what-makes-an-agent' },
  docker: { word: 'Docker', def: 'A tool that runs each service in its own sealed box, a container, so the whole app starts the same way on any computer.', lesson: 'setup-local' },
  container: { word: 'container', def: 'One running service packed with everything it needs, started by Docker.', lesson: 'setup-local' },
  make: { word: 'make', def: 'A command that runs named recipes from a file called Makefile, so `make up` stands for a longer command.', lesson: 'setup-local' },
  dictionary: { word: 'dictionary', def: 'Python’s `{"key": value}` collection. You read a value with `d["key"]` or `d.get("key")`.', lesson: 'py-data' },
};
