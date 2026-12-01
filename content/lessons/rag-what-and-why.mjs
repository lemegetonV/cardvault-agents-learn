import { code, lines, terminal, figure, keyIdea, mixUp, testerEye, checkYourself, interview } from '../../src/components.mjs';
import { ragFlow } from '../diagrams/agents.mjs';

export default {
  minutes: 10,
  lede: 'So far the assistant answers from the customer’s own data, which its tools fetch from the bank. Customers also ask about the bank’s rules: “Can I add my prepaid card to the wallet?”, “What does token inactive mean?”. No bank API returns those answers, and the model does not know CardVault’s rules. RAG is how an agent answers such questions from documents you control instead of from memory.',
  youWill: 'You will be able to say what RAG is, when an agent needs it, why CardVault does it as a tool, and what the first, simplest kind of search gets wrong.',
  body: `
<h2>The problem: the model would guess</h2>
<p>A language model learned from a huge amount of public text. It knows how wallets work at banks in general, but it has never seen CardVault Bank’s rules, because they exist only in this project. Ask it whether a prepaid card can go in the wallet and it will produce something that sounds right. It might even be right. But it is a guess, and a bank cannot give customers guesses about its own rules.</p>
<p>The fix is simple to say: before answering, look the rule up in the bank’s own documents and give the model the relevant part. That is <strong>retrieval-augmented generation</strong>, or <strong>RAG</strong>: <em>retrieve</em> some text, use it to <em>augment</em> (add to) what the model reads, then let it <em>generate</em> the answer.</p>

<h2>RAG in CardVault: just another tool</h2>
<p>CardVault has 26 help articles, written like a real bank’s help centre, in <code>app/services/agent/help/</code>. The model reaches them through a fourth read-only tool, <code>search_help_articles</code>, so it fits the Think, Act, Observe cycle you already know:</p>
${figure({ svg: ragFlow(), caption: 'Think: Claude decides this is a rules question. Act: CardVault searches the articles. Observe: the 3 closest sections come back, and Claude answers from them.' })}
<p>Here is how the tool introduces itself to the model:</p>
${code({ title: 'app/services/agent/tools.py', src: `
    {
        "name": "search_help_articles",
        "description": (
            "Search CardVault Bank's help articles for the bank's rules and how-tos: which "
            "cards can be added to the wallet, what a status or decline reason means, how to "
            "dispute a purchase, what the app and this assistant can do. Returns the 3 "
            "closest article sections with a score (higher is closer). Use it for questions "
            "about policy or how things work, not for the customer's own data."
        ),
` })}
${lines([
  ['"description": ( … )', '<p>The model chooses tools by reading their descriptions, so this text is what teaches it <em>when</em> to search: rules and how-tos, not the customer’s own data, which the other tools fetch.</p>'],
  ['Returns the 3 closest article sections with a score', '<p>The model is told what will come back, so it knows a low score means a weak match.</p>'],
])}
<p>And the system prompt adds the rule that makes it RAG rather than “search, then ignore”:</p>
${code({ title: 'app/services/agent/prompts.py', src: `
- For questions about the bank's rules or how something works (which cards can be added to \\
the wallet, what a status means, how to dispute a purchase), search the help articles with \\
search_help_articles and answer only from what they say. If no result is about the \\
question, say you do not know and suggest contacting the bank. When you use an article, \\
end your answer with "Source: " and the article's exact title.
` })}
<p>With the real model (Claude Haiku), alice asked “How do I change my card PIN?”. No article covers PINs. The search still returned its 3 closest sections (about adding a card, reporting a card lost and verifying your phone), and the model did what the prompt asked:</p>
<blockquote><p>“I couldn’t find any help article about changing a card PIN, so I don’t have the bank’s steps for that. I’d suggest contacting CardVault Bank directly for help with your PIN. I can help with wallet questions, wallet purchases, or your cards.”</p></blockquote>
${mixUp('<p>“RAG means the model learns the documents.” It does not. Nothing about the model changes. The documents are searched on every question and the matching parts are placed in front of the model for that one answer. Change an article and the very next answer uses the new text. Teaching the model new knowledge permanently is called fine-tuning, a different and much heavier technique.</p>')}

<h2>Toy first: the simplest search</h2>
<p>How should the search find the right article? The first idea most people have is to count shared words. Here it is with three tiny “articles”:</p>
${code({ title: 'toys/keyword_search.py', src: `
articles = {
    "prepaid-cards": "Prepaid cards cannot be added to the checkout wallet. Only credit and debit cards.",
    "reporting-a-card-lost": "Report a lost or stolen card on the Cards page. It is blocked at once.",
    "session-timeout": "A session lasts 15 minutes. You are signed out if you do nothing.",
}


def words(text):
    return set(text.lower().replace(".", "").replace("?", "").split())


def search(question):
    scores = {}
    for article_id, text in articles.items():
        scores[article_id] = len(words(question) & words(text))  # & = words in both sets
    return sorted(scores.items(), key=lambda pair: pair[1], reverse=True)


print(search("Can I add a prepaid card to the wallet?"))
print(search("Can a top-up card go in my wallet?"))
print(search("Why was I logged out?"))
` })}
${terminal([['python keyword_search.py', `[('prepaid-cards', 4), ('reporting-a-card-lost', 3), ('session-timeout', 1)]
[('reporting-a-card-lost', 2), ('prepaid-cards', 1), ('session-timeout', 1)]
[('session-timeout', 1), ('prepaid-cards', 0), ('reporting-a-card-lost', 0)]`]], 'Terminal (real output)')}
${lines([
  ['set(text.lower()…split())', '<p>A <strong>set</strong> is a collection with no duplicates and no order. <code>split()</code> cuts the text into words; <code>set(…)</code> keeps each word once.</p>'],
  ['words(question) & words(text)', '<p><code>&</code> between two sets gives the words that are in both. <code>len</code> counts them: that count is the score.</p>'],
  ['sorted(…, key=lambda pair: pair[1], reverse=True)', '<p>Sorts the <code>(article, score)</code> pairs by the score, highest first. A <code>lambda</code> is a one-line function with no name: here “given a pair, use its second item”.</p>'],
])}
<p>The first question works, barely: the lost-card article scores 3 only because it shares “a”, “card” and “to”. The second question fails: “top-up card” means prepaid card, but shares no useful word with it. The third works by luck, through the single word “out”. Customers do not use the bank’s words, so a search that matches spelling instead of meaning will often hand the model the wrong article. The next lesson fixes that with embeddings.</p>

${keyIdea('<p>RAG answers from your documents instead of the model’s memory: search them, put the best matches in front of the model, and tell it to answer only from those. In CardVault the search is one more read-only tool, so the model decides when a question needs it, and the trace shows exactly what it searched for and what it got.</p>')}

${testerEye('<p>RAG adds a new way to be wrong: the search can bring back the wrong text, and then even a perfect model answers wrongly. So test the two halves separately. Does the search find the right article for a question? Does the model answer from what it was given? CardVault has a test endpoint for the first half alone, and later lessons measure both.</p>')}

${checkYourself([
  {
    q: 'alice asks “Why was my last payment declined?”. Which tool should the assistant use first?',
    options: ['search_help_articles', 'list_wallet_transactions', 'Neither; the model knows', 'report_card_lost'],
    answer: 1,
    why: '<p>This is about her own data, so the bank tool comes first. The help search could add what a decline reason means, but it cannot know which payment was declined. With the real model, the assistant did both: it looked up the declined purchase, then searched for what “insufficient funds” means.</p>',
  },
  {
    q: 'An article is edited to change a rule. When does the assistant start using the new rule?',
    options: ['After the model is retrained', 'On the next answer that searches for it (once the index has the new text)', 'Never; models remember old text', 'After 24 hours'],
    answer: 1,
    why: '<p>RAG does not change the model. The text is searched on every question, so the next search that finds it uses the new version. In CardVault the index is rebuilt from the files when the service starts.</p>',
  },
  {
    q: 'Why did the keyword search fail on “Can a top-up card go in my wallet?”',
    options: ['The question was too long', 'It matches words, not meaning, and “top-up” never appears in the article', 'Sets cannot hold hyphens', 'Python sorts wrongly'],
    answer: 1,
    why: '<p>Counting shared words only works when the customer uses the same words as the author. Meaning-based search, with embeddings, is the fix.</p>',
  },
])}

${interview({
  say: `<p>“Our support agent answers policy questions with RAG. We have a set of help articles; the agent has a search tool, and the system prompt tells it to answer only from what the search returns, say when nothing matches, and cite the article. Doing retrieval as a tool means the model decides when it’s needed and every search is visible in the trace.”</p>`,
  qa: [
    ['When would you use RAG instead of fine-tuning?', '<p>When the knowledge changes or must be exact and attributable, like policies or product docs. RAG uses the current text on every question and can cite it. Fine-tuning changes the model’s behaviour or style; it is slow to update and cannot point to a source.</p>'],
    ['What are the two ways a RAG answer can go wrong?', '<p>Retrieval can return the wrong or incomplete text, or the model can misuse good text: ignore it, leave a step out, or add facts that are not there. You test and measure them separately.</p>'],
  ],
})}
`,
};
