# The agent's two tables in SQLite, a small database built into Python.
# Postgres speaks the same SQL for everything below.
import json
import sqlite3

db = sqlite3.connect(":memory:")  # a database that lives only while this runs
db.execute("PRAGMA foreign_keys = ON")  # SQLite checks foreign keys only when asked
db.execute("CREATE TABLE conversations (conversation_id TEXT PRIMARY KEY, customer_id TEXT NOT NULL)")
db.execute("""CREATE TABLE turns (
    trace_id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations (conversation_id),
    user_message TEXT NOT NULL,
    reply TEXT NOT NULL,
    trace TEXT NOT NULL)""")

# One turn, saved in one transaction: both rows, or neither.
with db:
    db.execute("INSERT INTO conversations VALUES (?, ?)", ("c1", "alice"))
    trace = {"tool_calls": 1, "cost_usd": 0.000275}
    db.execute("INSERT INTO turns VALUES (?, ?, ?, ?, ?)",
               ("t1", "c1", "Hi", "Hello! How can I help?", json.dumps(trace)))

for row in db.execute("SELECT conversation_id, user_message, reply FROM turns"):
    print(row)

try:
    with db:
        db.execute("INSERT INTO turns VALUES (?, ?, ?, ?, ?)", ("t2", "c9", "Hi", "Hello", "{}"))
except sqlite3.IntegrityError as error:
    print("refused:", error)

print("turns stored:", db.execute("SELECT COUNT(*) FROM turns").fetchone()[0])
