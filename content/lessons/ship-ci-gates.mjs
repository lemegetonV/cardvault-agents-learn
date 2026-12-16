import { keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { chat, walk, runPy, codeWalk, predict, doIt, w } from '../../src/blocks.mjs';
import { ciGates } from '../diagrams/agents.mjs';

export default {
  minutes: 8,
  lede: 'You now have three kinds of eval: free guardrail checks, a paid golden dataset and a paid red-team. An eval only protects you if it runs at the right moment. This page shows how CardVault wires them into GitHub Actions, so a pull request that breaks a guardrail turns red before anyone merges it.',
  body: `
<h2>A moment in the chat</h2>
<p>Imagine a developer “tidies up” the Confirm step and, by mistake, lets an action run straight away. Nothing looks wrong in a quick chat:</p>
${chat([
  ['you', 'Remove my card from the wallet'],
  ['bot', 'Done, the card is out of your wallet.'],
  ['note', 'No Confirm button was shown. The guardrail eval “nothing changes until the customer confirms” fails, and the pull request shows a red check.'],
], { play: true, caption: 'An illustration. The reply even sounds better than before, which is why a person reviewing the change could miss it.' })}
<p>A <strong>CI gate</strong> is a check that runs automatically on every change, in continuous integration (CI), and blocks the change from going further when it fails. CardVault’s gate is a GitHub Actions workflow called <code>agent-evals</code>.</p>

<h2>The idea in one picture</h2>
<p>Not every eval can run on every change: the real model costs money and takes minutes. So the workflow has three jobs. Press <b>Start</b>.</p>
${walk({
  id: 'ci-gates',
  svg: ciGates(),
  steps: [
    { title: 'Every pull request', note: 'The guardrail and retrieval evals run against the ' + w('fake model') + '. Free, seconds, the same every run. This is the gate.' },
    { title: 'By hand: real', note: 'Someone ticks “real” and the golden dataset runs against Claude. It saves every reply, check and judge reason as a report.' },
    { title: 'By hand: redteam', note: 'Ticking “redteam” runs the Promptfoo attacks. A hand-written attack that succeeds fails the job.' },
  ],
})}

<h2>Try it small</h2>
<p>Two ideas sit under any CI gate: which checks run for which event, and the <strong>exit code</strong>. Every program ends with a number; 0 means success, anything else means failure, and CI turns a non-zero exit code into a red check. pytest exits with 1 when a test fails.</p>
${runPy({
  file: 'ci_gate.py',
  output: `pull request: ['guardrails']
manual, real ticked: ['guardrails', 'golden']
exit code: 0
exit code: 1`,
  task: '<p>Change the second call to <code>evals_for("manual", ["golden", "redteam"])</code> and run. Both paid jobs are chosen, and the free one still runs too.</p>',
})}
${predict('In the toy, what does `evals_for("pull_request", ["golden"])` return?', '<p><code>[\'guardrails\']</code>. Ticking a paid eval has no effect on a pull request: paid evals only run when someone starts the workflow by hand.</p>')}

<h2>See it in CardVault</h2>
${codeWalk({
  title: '.github/workflows/agent-evals.yml',
  lang: 'yaml',
  src: `
on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:
    inputs:
      real:
        description: Also run the real-model evals (uses the ANTHROPIC_API_KEY secret, costs money)
        type: boolean
        default: false
...
jobs:
  guardrails:
    runs-on: ubuntu-latest
...
      - name: Start CardVault (fake model)
        uses: ./.github/actions/start-stack
...
      - name: Guardrail and retrieval evals
        working-directory: evals
        run: pytest -v

  real-model:
    if: github.event_name == 'workflow_dispatch' && inputs.real
...
      ANTHROPIC_API_KEY: \${{ secrets.ANTHROPIC_API_KEY }}
...
      - name: Golden dataset evals
        working-directory: evals
        run: pytest -m real -n 4 -v -rA

      - name: Save the runs (replies, checks, judge reasons)
        if: always()
        uses: actions/upload-artifact@v6
`,
  notes: [
    ['pull_request:', '<p>The events that start the workflow: a push to main, any pull request, and <code>workflow_dispatch</code>, the “Run workflow” button.</p>'],
    ['real:', '<p>A tick box on that button. The paid job only runs when it is ticked.</p>'],
    ['- name: Start CardVault (fake model)', '<p>Starts the whole stack with no API key, so the agent uses the fake model.</p>'],
    ['run: pytest -v', '<p>The gate itself. A failing guardrail makes pytest exit with 1, and the pull request shows a red check.</p>'],
    ["if: github.event_name == 'workflow_dispatch' && inputs.real", '<p>The paid job runs only from the button, with “real” ticked. It never runs on a pull request by accident.</p>'],
    ['ANTHROPIC_API_KEY:', '<p>The API key comes from a repository secret, never from the code. The job stops with a clear error if the secret is missing.</p>'],
    ['if: always()', '<p>Saves the report even when evals fail, because the failed runs are exactly what you need to read.</p>'],
  ],
})}
${mixUp('<p>“Put every eval in the pull-request gate, to be safe.” Paid, non-deterministic evals in a gate make every change slow and costly, and an unlucky run blocks good work, so people learn to ignore red checks. Gate on the deterministic evals; run the paid ones on purpose, before a release or after a prompt or model change.</p>')}
${keyIdea('<p>A CI gate runs automatically on every change and blocks it when a check fails. CardVault gates every pull request on the free, deterministic guardrail and retrieval evals, and runs the paid golden dataset and red-team by hand, saving their evidence.</p>')}
${testerEye('<p>Know when each paid eval should run: after a change to the prompt, the tools or the model, and before a release. A prompt edit can pass every guardrail and still make answers worse, which only the golden dataset would show.</p>')}

${checkYourself([
  {
    q: 'Why does the real-model job not run on every pull request?',
    options: ['GitHub forbids it', 'It costs money, takes minutes and is non-deterministic, so it would make the gate slow, costly and sometimes wrong', 'The real model cannot run in CI', 'It needs a person to read it'],
    answer: 1,
    why: '<p>It can run in CI, from the button, with the key from a secret. Running it on every change would make the gate slow and costly, and an unlucky run would block good work.</p>',
  },
  {
    q: 'Why does the report step use `if: always()`?',
    options: ['To run it twice', 'So the report is saved even when the evals fail', 'To skip it on pull requests', 'Because uploads are slow'],
    answer: 1,
    why: '<p>By default a step is skipped after a failed step. The failed runs are what you most need to read, so the report must be saved anyway.</p>',
  },
])}

${doIt({
  task: '<p>A teammate changes one line of the system prompt. Which evals should run before merging, and how would each start?</p>',
  hint: '<p>Which eval checks the code, and which checks the answers?</p>',
  answer: '<p>The guardrail and retrieval evals run by themselves on the pull request. Because the prompt changes the model’s answers, also start the workflow by hand with “real” ticked to run the golden dataset, and with “redteam” ticked if the change touches safety rules.</p>',
})}

${interview({
  say: '<p>“Every pull request runs the deterministic evals in GitHub Actions: the guardrails against a scripted fake model plus the retrieval checks, in seconds and for free. That is the merge gate. The golden dataset and the Promptfoo red-team cost money and vary run to run, so they run from a manual workflow with the API key from a secret, and they always upload their reports.”</p>',
  qa: [
    ['Would you block a merge on a real-model eval?', '<p>Usually not on every pull request. I gate on deterministic checks and run the real-model suite before releases or after prompt and model changes, with a threshold and the report reviewed by a person.</p>'],
    ['How do you keep API keys safe in CI?', '<p>Store them as repository secrets, pass them as environment variables only to the jobs that need them, and never run those jobs on untrusted pull requests, such as ones from a copy of the repository made by a stranger (GitHub does not give those runs your secrets, and you should not either).</p>'],
  ],
})}
`,
};
