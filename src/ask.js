import { addDays, fromStr } from './util';

// Works out what the bar at the bottom should do with what was typed: 'add', 'find' or 'ask'.
const ASK = /^(please )?(plan (my|the|out my) (day|morning|afternoon|evening)|plan today|(review|prioriti[sz]e|organi[sz]e|sort out) my (day|tasks|list|matrix|to-?do)|help me (plan|prioriti[sz]e|decide|focus))|what should i|what (do|can) i (do|work on|start|tackle)|what('?s| is) (the )?(most important|my priority)|where (do|should) i start|how should i/i;
const FIND = /^(find (?!an? )|search\b|look up\b|show (me|my)\b)/i;
const QUESTION = /^(where\b|when('?s)?\b|who('?s)?\b|which\b|what('?s)?\b|how (many|much|long|often|do|did|is|are|was|should|can)\b|did i\b|do i\b|have i\b|am i\b|is there\b|are there\b|should i\b|can i\b|tell me\b|summari[sz]e\b)/i;

const FEEDBACK = /^(app )?(feedback|bug|bug report|problem|idea|suggestion)\s*[:\-]|^feedback\b|^(the|this) (app|screen|button|page)\b|^this is(n'?t| not)? (broken|working)/i;
// The message without a leading "feedback:", and which kind of feedback it is.
export const readFeedback = text => {
  const body = String(text || '').trim();
  const kind = /^(app )?(bug|problem)|broken|crash|not working|(does|is|was|do)n'?t |wrong|stuck/i.test(body) ? 'problem' : /\blove\b/i.test(body) ? 'love' : 'idea';
  return { kind, body: body.replace(/^(app )?(feedback|bug report|bug|problem|idea|suggestion)\s*[:\-]\s*|^feedback\s+/i, '') || body };
};

export const guessMode = text => {
  const t = String(text || '').trim();
  if (!t || t.includes('\n')) return 'add';
  if (FEEDBACK.test(t)) return 'feedback';
  if (ASK.test(t)) return 'ask';
  if (FIND.test(t)) return 'find';
  if (QUESTION.test(t) || t.endsWith('?')) return 'ask';
  return 'add';
};

// What Ask should do: build a plan, review the boxes, or answer a question.
export const askKind = text => {
  const t = String(text || '').trim();
  if (/^(please )?(review|prioriti[sz]e|organi[sz]e|sort out) my\b|^help me prioriti[sz]e/i.test(t)) return 'review';
  if (/^(please )?plan\b|^help me plan\b/i.test(t)) return 'plan';
  return 'answer';
};

const SKIP = new Set("find search look up for show me my the a an is are was were be when whens where wheres who whos which what whats did do does have has had i im am at on in of to about any all please and with there it that this time got going happening scheduled".split(' '));
const KIND = new Set('appointment appointments task tasks note notes recording recordings photo photos picture pictures'.split(' '));
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// Turns what was typed into the words to look for, plus a day when it is a question about one.
export const readSearch = (text, today) => {
  const raw = String(text || '').toLowerCase().replace(/['\u2019]/g, '').replace(/[?!.,;]+(?=\s|$)/g, ' ').split(/\s+/).filter(Boolean);
  let words = raw.filter(w => !SKIP.has(w));
  let day = null;
  if (guessMode(text) !== 'add') {
    const w = words.find(x => ['today', 'tomorrow', 'yesterday'].includes(x) || DAYS.includes(x));
    if (w) {
      day = w === 'today' ? today : w === 'tomorrow' ? addDays(today, 1) : w === 'yesterday' ? addDays(today, -1) : addDays(today, (DAYS.indexOf(w) - fromStr(today).getDay() + 7) % 7);
      words = words.filter(x => x !== w);
    }
  }
  const rest = words.filter(w => !KIND.has(w));
  if (rest.length || day) words = rest;
  if (!words.length && !day) words = raw;
  return { words: words.slice(0, 6), day };
};
