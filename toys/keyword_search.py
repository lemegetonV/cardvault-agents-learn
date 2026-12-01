# A tiny search: score each article by how many words it shares with the question.
# No libraries, no model. Run: python keyword_search.py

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
