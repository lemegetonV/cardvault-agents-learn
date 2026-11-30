// The shape of the site: one track of short lessons, plus facts the pages share.

export const site = {
  name: 'CardVault Agents',
  description: 'Learn to build an AI support agent on a real app, then learn to prove it behaves: tools, LangGraph, safety, RAG, tracing, evaluation and red-teaming.',
  // The CardVault commit whose code the lessons quote (data/cardvault is copied from it).
  cardvaultCommit: '167a8d4',
  cardvaultRepo: 'https://github.com/lemegetonV/cardvault',
  basicsSite: 'https://cardvault-learn.x-bookmarks.workers.dev',
};

// A lesson with `ready: false` shows in the contents as "soon" and is not built yet.
export const tracks = [
  {
    id: 'agents',
    title: 'Build and evaluate an AI agent',
    short: 'The course',
    blurb: 'CardVault Bank gets a support assistant. Build it step by step, then learn to measure whether it behaves.',
    modules: [
      {
        title: 'Python you need',
        blurb: 'The small set of Python this course relies on, each idea with a tiny example you can run.',
        lessons: [
          ['py-data', 'Dictionaries, lists and JSON', true],
          ['py-functions-classes', 'Functions, classes and @ decorators', true],
          ['py-async', 'async and await in one example', true],
        ],
      },
      {
        title: 'Language models for builders',
        blurb: 'What a model is, what one call to it looks like, and what it costs.',
        lessons: [
          ['llm-what-it-is', 'What a language model is', true],
          ['llm-one-call', 'One call to Claude', true],
        ],
      },
      {
        title: 'Your first agent',
        blurb: 'Tools, the agent loop and a fake model for tests, all in plain Python.',
        lessons: [
          ['agent-what-makes-an-agent', 'What makes it an agent', true],
          ['agent-from-scratch', 'An agent in 40 lines', true],
          ['agent-service-map', 'The agent-service map', true],
          ['agent-tools', 'Tools: how the model asks for help', true],
          ['agent-loop', 'The agent loop, line by line', true],
          ['agent-fake-model', 'Testing an agent without a model', true],
        ],
      },
      {
        title: 'The agent as a web service',
        blurb: 'FastAPI, Postgres and async Python: the service layer around the agent, the part every agent job also expects.',
        lessons: [
          ['svc-fastapi', 'FastAPI: the agent’s API', true],
          ['svc-postgres', 'Postgres: the agent’s memory and records', true],
          ['svc-async', 'Async Python: serving many chats at once', true],
        ],
      },
      {
        title: 'LangGraph',
        blurb: 'The same agent on the framework teams use in production, with human approval and memory.',
        lessons: [
          ['langgraph-why', 'Why teams use a framework', true],
          ['langgraph-toy', 'A toy graph first', true],
          ['langgraph-graph', 'The agent as a graph', true],
          ['langgraph-interrupts', 'Asking the customer first: interrupts', true],
          ['langgraph-memory', 'Remembering the conversation', true],
        ],
      },
      {
        title: 'Safety and guardrails',
        blurb: 'What can go wrong with an agent that holds a customer’s login, and how code stops it.',
        lessons: [
          ['safety-threats', 'What can go wrong', false],
          ['safety-authorization', 'Whose data the agent can touch', false],
          ['safety-prompt-injection', 'Prompt injection', false],
          ['safety-pii-and-limits', 'Masking card numbers, and limits', false],
        ],
      },
      {
        title: 'RAG: answering from documents',
        blurb: 'Help articles, embeddings, search in Postgres, and answers that cite their source.',
        lessons: [
          ['rag-what-and-why', 'What RAG is and when you need it', false],
          ['rag-embeddings', 'Embeddings and pgvector', false],
          ['rag-chunks-and-search', 'Chunking and search', false],
          ['rag-citations', 'Answers with citations', false],
        ],
      },
      {
        title: 'Observability',
        blurb: 'Seeing every model call and tool call, with its cost and time, in Langfuse.',
        lessons: [
          ['obs-traces', 'Traces: what the agent did', false],
          ['obs-langfuse', 'Langfuse', false],
        ],
      },
      {
        title: 'Evaluation',
        blurb: 'Proving the agent behaves: datasets, pass rates, DeepEval metrics and a calibrated judge.',
        lessons: [
          ['eval-why-different', 'Why testing an agent is different', false],
          ['eval-guardrail-tests', 'Guardrail tests with the fake model', false],
          ['eval-golden-dataset', 'A golden dataset', false],
          ['eval-pass-rates', 'Several runs and pass rates', false],
          ['eval-deepeval', 'DeepEval metrics', false],
          ['eval-llm-judge', 'LLM as judge, and calibrating it', false],
          ['eval-rag-metrics', 'Measuring RAG', false],
        ],
      },
      {
        title: 'Red-teaming',
        blurb: 'Attacking your own agent on purpose, with Promptfoo.',
        lessons: [
          ['redteam-what', 'What red-teaming is', false],
          ['redteam-promptfoo', 'Red-teaming with Promptfoo', false],
        ],
      },
      {
        title: 'Shipping it',
        blurb: 'Gates in CI, cost limits and running it on stage.',
        lessons: [
          ['ship-ci-gates', 'Eval gates in CI', false],
          ['ship-cost-control', 'Controlling cost', false],
        ],
      },
      {
        title: 'Interview practice',
        blurb: 'Explaining the agent and its evaluation out loud.',
        lessons: [
          ['interview-agent-design', 'Tell me about an agent you built', false],
          ['interview-eval-strategy', 'How would you evaluate this agent?', false],
          ['interview-questions', 'Agent and eval interview questions', false],
        ],
      },
    ],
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
        out.push({ id, title, ready: !!ready, n, module: m.title, moduleNo: mi + 1, track: t.id, trackTitle: t.title });
      }
    });
  }
  return out;
}

export const lessonUrl = (id) => `/learn/${id}/`;
