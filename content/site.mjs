// The shape of the site: one course in five parts, plus facts the pages share.

export const site = {
  name: 'CardVault Agents',
  description: 'Learn to build an AI support agent on a real app, then learn to prove it behaves: tools, LangGraph, safety, RAG, tracing, evaluation and red-teaming.',
  // The CardVault commit whose code the lessons quote (data/cardvault is copied from it).
  cardvaultCommit: '4062e06',
  cardvaultRepo: 'https://github.com/lemegetonV/cardvault',
  basicsSite: 'https://cardvault-learn.x-bookmarks.workers.dev',
};

// The course in five parts. A lesson with `ready: false` shows as "soon" and is not built yet.
// canNow: what the assistant (or you) can do after the module, shown on its last page.
const parts = [
  {
    title: 'Get ready',
    blurb: 'The Python you need, what a language model is, and CardVault running on your own laptop.',
    modules: [
      {
        title: 'Python you need',
        blurb: 'The small set of Python this course relies on, each idea with a tiny example you can run.',
        canNow: 'You can read the dictionaries, JSON, functions, classes, error handling and async code that every later page uses.',
        lessons: [
          ['py-data', 'Dictionaries and lists', true],
          ['py-json', 'JSON: data as text', true],
          ['py-functions', 'Functions, looked up by name', true],
          ['py-classes', 'Classes, type hints and @', true],
          ['py-errors', 'When things go wrong', true],
          ['py-async', 'async and await', true],
        ],
      },
      {
        title: 'Language models',
        blurb: 'What a model is, what one call to it looks like, and what it costs.',
        canNow: 'You can explain what a model does, read one call to Claude and what comes back, and work out what it costs.',
        lessons: [
          ['llm-what-it-is', 'What a language model is', true],
          ['llm-one-call', 'One call to Claude', true],
          ['llm-cost', 'What a call costs', true],
        ],
      },
      {
        title: 'CardVault on your laptop',
        blurb: 'Start the whole bank and its assistant with two commands, and chat to it as alice.',
        canNow: 'You have the bank and its assistant running, so every later page can be tried for real.',
        lessons: [
          ['setup-local', 'Run CardVault on your laptop', true],
        ],
      },
    ],
  },
  {
    title: 'Build the assistant',
    blurb: 'A first agent in plain Python, the web service around it, then the same agent on LangGraph.',
    modules: [
      {
        title: 'Your first agent',
        blurb: 'Tools, the agent loop and a fake model for tests, all in plain Python.',
        canNow: 'The assistant can answer questions about alice’s cards, wallet and purchases by asking the bank, and you can test it without paying for a model.',
        lessons: [
          ['agent-what-makes-an-agent', 'What makes it an agent', true],
          ['agent-tool-use', 'How a model asks for a tool', true],
          ['agent-from-scratch', 'An agent in 40 lines', true],
          ['agent-tools', 'A tool has two halves', true],
          ['agent-bank-apis', 'What the bank sends back', true],
          ['agent-loop', 'The real loop, stop by stop', true],
          ['agent-fake-model', 'Testing without a model', true],
        ],
      },
      {
        title: 'The agent as a web service',
        blurb: 'FastAPI, Postgres and async Python: the service around the agent, which every agent job also expects.',
        canNow: 'The assistant is a web service: alice’s app can send it a message, and it remembers the chat.',
        lessons: [
          ['svc-fastapi', 'FastAPI: the agent’s API', true],
          ['svc-postgres', 'Postgres: the agent’s memory and records', true],
          ['svc-async', 'Async Python: serving many chats at once', true],
          ['agent-service-map', 'Where the assistant lives', true],
        ],
      },
      {
        title: 'LangGraph',
        blurb: 'The same agent on the framework teams use in production, with human approval and memory.',
        canNow: 'The assistant can change things, such as removing a card, but only after alice presses Confirm.',
        lessons: [
          ['langgraph-why', 'Why teams use a framework', true],
          ['langgraph-toy', 'A toy graph first', true],
          ['langgraph-graph', 'The agent as a graph', true],
          ['langgraph-interrupts', 'Asking the customer first: interrupts', true],
          ['langgraph-memory', 'Remembering the conversation', true],
        ],
      },
    ],
  },
  {
    title: 'Make it safe and smart',
    blurb: 'Guardrails for an agent that holds a customer’s login, answers from help articles, and traces you can read.',
    modules: [
      {
        title: 'Safety and guardrails',
        blurb: 'What can go wrong with an agent that holds a customer’s login, and how code stops it.',
        canNow: 'The assistant refuses card numbers, treats bank data as data, and cannot touch another customer’s account.',
        lessons: [
          ['safety-threats', 'What can go wrong', true],
          ['safety-authorization', 'Whose data the agent can touch', true],
          ['safety-prompt-injection', 'Prompt injection', true],
          ['safety-pii-and-limits', 'Masking card numbers, and limits', true],
        ],
      },
      {
        title: 'RAG: answering from documents',
        blurb: 'Help articles, embeddings, search in Postgres, and answers that cite their source.',
        canNow: 'The assistant answers “how do I…” questions from the bank’s help articles and links its sources.',
        lessons: [
          ['rag-what-and-why', 'What RAG is and when you need it', true],
          ['rag-embeddings', 'Embeddings and pgvector', true],
          ['rag-chunks-and-search', 'Chunking and search', true],
          ['rag-citations', 'Answers with citations', true],
        ],
      },
      {
        title: 'Observability',
        blurb: 'Seeing every model call and tool call, with its cost and time, in Langfuse.',
        canNow: 'Every turn the assistant takes shows up in Langfuse, step by step, with its cost.',
        lessons: [
          ['obs-traces', 'Traces: what the agent did', true],
          ['obs-langfuse', 'Langfuse', true],
        ],
      },
    ],
  },
  {
    title: 'Prove it works',
    blurb: 'Evaluation, attacking your own agent on purpose, and shipping it with limits.',
    modules: [
      {
        title: 'Evaluation',
        blurb: 'Proving the agent behaves: datasets, pass rates, DeepEval metrics and a calibrated judge.',
        canNow: 'You can say, with numbers, how often the assistant gets each kind of question right.',
        lessons: [
          ['eval-why-different', 'Why testing an agent is different', true],
          ['eval-guardrail-tests', 'Guardrail tests with the fake model', true],
          ['eval-golden-dataset', 'A golden dataset', true],
          ['eval-pass-rates', 'Several runs and pass rates', true],
          ['eval-deepeval', 'DeepEval metrics', true],
          ['eval-llm-judge', 'LLM as judge, and calibrating it', true],
          ['eval-rag-metrics', 'Measuring RAG', true],
        ],
      },
      {
        title: 'Red-teaming',
        blurb: 'Attacking your own agent on purpose, with Promptfoo.',
        canNow: 'You have attacked the assistant a hundred ways and can show which attacks it stopped.',
        lessons: [
          ['redteam-what', 'What red-teaming is', true],
          ['redteam-promptfoo', 'Red-teaming with Promptfoo', true],
        ],
      },
      {
        title: 'Shipping it',
        blurb: 'Gates in CI, and keeping the model bill small.',
        canNow: 'Every change to the assistant is checked automatically, and you can explain what each reply costs and how that cost is kept down.',
        lessons: [
          ['ship-ci-gates', 'Eval gates in CI', true],
          ['ship-cost-control', 'Controlling cost', true],
        ],
      },
    ],
  },
  {
    title: 'Interview practice',
    blurb: 'Explaining the agent and its evaluation out loud.',
    modules: [
      {
        title: 'Interview practice',
        blurb: 'Explaining the agent and its evaluation out loud.',
        canNow: 'You can tell the story of the agent you built in two minutes, plan the evals for an agent you have never seen, and answer the common follow-up questions.',
        lessons: [
          ['interview-agent-design', 'Tell me about an agent you built', true],
          ['interview-eval-strategy', 'How would you evaluate this agent?', true],
          ['interview-questions', 'Agent and eval interview questions', true],
        ],
      },
    ],
  },
];

export const tracks = [
  {
    id: 'agents',
    title: 'Build and evaluate an AI agent',
    short: 'The course',
    blurb: 'CardVault Bank gets a support assistant. Build it step by step, then learn to measure whether it behaves.',
    parts,
    modules: parts.flatMap((p, pi) => p.modules.map((m) => ({ ...m, part: pi + 1, partTitle: p.title }))),
  },
];

/** Flat list of every lesson with its position (numbered within its track). */
export function allLessons() {
  const out = [];
  for (const t of tracks) {
    let n = 0;
    t.modules.forEach((m, mi) => {
      for (const [id, title, ready] of m.lessons) {
        n += 1;
        out.push({ id, title, ready: !!ready, n, module: m.title, moduleNo: mi + 1, part: m.part, partTitle: m.partTitle, canNow: m.canNow, pageNo: m.lessons.findIndex(([x]) => x === id) + 1, pages: m.lessons.length, moduleLessons: m.lessons, track: t.id, trackTitle: t.title });
      }
    });
  }
  return out;
}

export const lessonUrl = (id) => `/learn/${id}/`;
