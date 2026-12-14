// Diagrams for the "Python you need" pages. Same colours as the rest of the course:
// green is the bank's data and code, gold is something a model sent, plain is anything else.
import { svg, box, arrow, text } from '../../src/components.mjs';
import { at } from '../../src/blocks.mjs';

/** One card as a dictionary, and three cards as a list. */
export function dictAndList() {
  const W = 860, H = 300;
  let b = '';
  b += at(1, text(20, 30, 'A dictionary: one thing, named parts', 't-md', 'start')
    + [['"last4"', '"2045"'], ['"product"', '"DEBIT"'], ['"available"', '157928']].map(([k, v], i) => (
      box(20, 46 + i * 42, 130, 36, k, { kind: 'plain', cls: 't-sm', rx: 6 })
      + box(150, 46 + i * 42, 150, 36, v, { kind: 'bank', cls: 't-sm', rx: 6 }))).join('')
    + text(85, 190, 'keys', 't-sm t-muted') + text(225, 190, 'values', 't-sm t-muted'));
  b += at(2, text(380, 30, 'A list: several things, in order', 't-md', 'start')
    + ['2045', '4417', '7380'].map((l, i) => box(380 + i * 160, 60, 140, 90, `card ${l}`, { kind: 'bank', sub: '{ … }' })).join('')
    + ['[0]', '[1]', '[2]'].map((n, i) => text(450 + i * 160, 176, n, 't-mono')).join(''));
  b += at(3, text(770, 198, 'also [-1], the last', 't-mono')
    + text(20, 250, 'card["last4"] reads by name', 't-mono', 'start')
    + text(380, 250, 'cards[0]["last4"] reads by position, then by name', 't-mono', 'start'));
  return svg(W, H, 'A dictionary holds values under names called keys, like one card with last4, product and available. A list holds things in order, numbered from 0; position -1 is the last. You read a dictionary by key and a list by position.', b);
}

/** A dictionary becomes text to travel, and becomes a dictionary again on the other side. */
export function jsonTrip() {
  const W = 860, H = 220;
  let b = '';
  b += at(1, box(20, 70, 180, 80, 'Python data', { kind: 'bank', sub: 'dict · list · None' })
    + arrow([[200, 110], [276, 110]]) + text(238, 98, 'json.dumps', 't-mono'));
  b += at(2, box(280, 70, 300, 80, 'JSON text', { kind: 'plain', sub: '{"limit": 5, "x": null}' })
    + text(430, 180, 'only text can travel over the network', 't-sm t-muted'));
  b += at(3, arrow([[580, 110], [656, 110]]) + text(618, 98, 'json.loads', 't-mono')
    + box(660, 70, 180, 80, 'Python data', { kind: 'bank', sub: 'read it with ["limit"]' }));
  return svg(W, H, 'json.dumps turns a Python dictionary into JSON text, which can travel over the network. json.loads turns the text back into a dictionary that you can read with square brackets.', b);
}

/** How an agent runs the tool a model asked for: look the name up, call it with the input. */
export function toolLookup() {
  const W = 880, H = 260;
  let b = '';
  b += at(1, box(20, 70, 230, 100, 'Tool request', { kind: 'event', sub: 'name + input' })
    + text(135, 196, '{"name": "get_balance", …}', 't-mono'));
  b += at(2, arrow([[250, 120], [316, 120]])
    + box(320, 40, 240, 160, '', { kind: 'plain' })
    + text(440, 66, 'TOOLS', 't-lg')
    + text(340, 100, '"list_cards"  → list_cards', 't-mono', 'start')
    + text(340, 130, '"get_balance" → get_balance', 't-mono', 'start')
    + text(440, 180, 'a dictionary of functions', 't-sm t-muted'));
  b += at(3, arrow([[560, 120], [626, 120]])
    + box(630, 70, 230, 100, 'get_balance(**input)', { kind: 'bank', cls: 't-md', sub: 'runs with card="2045"' }));
  return svg(W, H, 'A tool request carries a name and an input. The code looks the name up in a dictionary of functions, then calls the function it found, unpacking the input into keyword arguments.', b);
}

/** A class is a blueprint; each object made from it has its own data. */
export function classBlueprint() {
  const W = 860, H = 260;
  let b = '';
  b += at(1, box(20, 50, 260, 160, '', { kind: 'plain' })
    + text(150, 80, 'class Card', 't-lg')
    + text(40, 118, 'data: last4, available', 't-mono', 'start')
    + text(40, 146, 'method: can_pay(amount)', 't-mono', 'start')
    + text(150, 190, 'the blueprint', 't-sm t-muted'));
  b += at(2, arrow([[280, 100], [396, 70]]) + arrow([[280, 160], [396, 190]])
    + box(400, 30, 220, 80, 'Card("2045", 157928)', { kind: 'bank', cls: 't-md', sub: 'one object' })
    + box(400, 150, 220, 80, 'Card("4417", 125000)', { kind: 'bank', cls: 't-md', sub: 'another object' }));
  b += at(3, text(650, 66, 'card.last4 → "2045"', 't-mono', 'start')
    + text(650, 92, 'card.can_pay(5000) → True', 't-mono', 'start')
    + text(650, 186, 'its last4 is "4417"', 't-mono', 'start'));
  return svg(W, H, 'A class is a blueprint listing data and methods. Calling the class makes objects. Each object has its own data, read with a dot, and shares the methods.', b);
}

/** try/except catches a failure; with always runs its exit step. */
export function tryWith() {
  const W = 860, H = 280;
  let b = '';
  b += at(1, box(20, 40, 200, 70, 'try:', { kind: 'bank', sub: 'call the function' })
    + arrow([[220, 75], [336, 75]]) + text(278, 64, 'works', 't-sm')
    + box(340, 40, 200, 70, 'carry on', { kind: 'bank', sub: 'use the result' }));
  b += at(2, arrow([[120, 110], [120, 166]], 'ln-stop', 'ah-stop') + text(130, 144, 'raises TypeError', 't-sm', 'start')
    + box(20, 170, 200, 70, 'except TypeError:', { kind: 'stop', cls: 't-md', sub: 'return an error result' })
    + arrow([[220, 205], [336, 205]])
    + box(340, 170, 200, 70, 'carry on', { kind: 'bank', sub: 'nothing crashed' }));
  b += at(3, `<rect class="zone" x="600" y="40" width="240" height="200" rx="16"/>`
    + text(720, 70, 'with Timer():', 't-mono')
    + box(630, 90, 180, 40, '__enter__  start', { kind: 'plain', cls: 't-sm', rx: 6 })
    + box(630, 140, 180, 40, 'your lines', { kind: 'plain', cls: 't-sm', rx: 6 })
    + box(630, 190, 180, 40, '__exit__  always', { kind: 'bank', cls: 't-sm', rx: 6 }));
  return svg(W, H, 'Inside try, if the code works you carry on. If it raises an error that except names, Python jumps to the except block instead of crashing. A with block runs its enter step first and its exit step last, even when an error happens inside.', b);
}

/** Two awaited calls one after the other take twice as long as the same calls gathered. */
export function awaitTimeline() {
  const W = 860, H = 284;
  let b = '';
  const bar = (x, y, w, label, kind) => box(x, y, w, 34, label, { kind, cls: 't-sm', rx: 6 });
  b += at(1, text(20, 30, 'await, then await: one after the other', 't-md', 'start')
    + text(20, 70, 'cards', 't-sm', 'start') + bar(120, 50, 300, 'waiting 1 s', 'plain')
    + text(20, 112, 'purchases', 't-sm', 'start') + bar(420, 92, 300, 'waiting 1 s', 'plain')
    + text(730, 114, '2.0 s', 't-md', 'start'));
  b += at(2, text(20, 166, 'asyncio.gather: both waits overlap', 't-md', 'start')
    + text(20, 206, 'cards', 't-sm', 'start') + bar(120, 186, 300, 'waiting 1 s', 'bank')
    + text(20, 248, 'purchases', 't-sm', 'start') + bar(120, 228, 300, 'waiting 1 s', 'bank')
    + text(430, 250, '1.0 s', 't-md', 'start'));
  return svg(W, H, 'Two calls that each wait one second take two seconds when the second is awaited after the first. With asyncio.gather both waits happen at the same time, so the pair takes one second.', b);
}
