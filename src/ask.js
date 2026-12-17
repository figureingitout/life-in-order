import { addDays, fromStr } from './util';

// Works out what the bar at the bottom should do with what was typed: 'add', 'find', 'ask', 'note' or 'feedback'.
// When it is not clear it says 'add', and the AI that sorts it can still send it somewhere else.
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

// Talks about a part of this app, and says it should be different.
const APP = /\b(the|this) app\b|\b(search bar|version history|record button|(today|notes|audio|photos|calendar|report|settings) (page|screen|tab)|tabs|swiping|slide to delete)\b/i;
const CHANGE = /\b(should(n'?t)?|needs? to|doesn'?t|isn'?t|won'?t|can'?t|broken|buggy|clunky|crash\w*|glitch\w*|would be (nice|better)|i('?d| would)? (want|wish|like)|let'?s|can we|could we|instead of|go away|get rid of)\b/i;
// "alarm 6am", "set an alarm for 7", "wake me up at 5:30"
const ALARM = /^(?:(?:set|make|add|create) (?:an? |my )?alarm\b|alarm\b|wake me\b)|^(?:can you |please )?(?:set|make) (?:me )?an? alarm\b/i;
// "for the team: fix the fence"
const TEAM = /^(?:(?:add )?(?:to |for )(?:the |my )?team(?: list)?\s*[:,\-]?|(?:the |my )?team(?: list)?\s*[:\-]|(?:have|get) (?:the |my )?(?:team|crew|guys)(?: to)?(?=\s))\s*/i;
export const readTeam = text => String(text || '').trim().replace(POLITE, '').replace(TEAM, '').replace(/^./, c => c.toUpperCase());
const NOTE = /^(?:(?:take|make|add|save|write) a (?:new )?note(?: to self)?\b|new note\b|note to self\b|(?:write|jot) (?:this )?down\b|note(?=\s*:))\s*[:,\-]?\s*(?:that\s+)?/i;
const POLITE = /^(?:(?:hey|ok|okay|please)[, ]+)?(?:(?:can|could|would|will) you (?:please )?)?/i;
const ADD = /^(?:add|remind me|schedule|create|book|put|set up|new (?:task|appointment))\b/i;
// The note without "take a note" in front.
export const readNote = text => {
  const body = String(text || '').trim();
  return body.replace(POLITE, '').replace(NOTE, '').trim() || body;
};
export const wantsAdd = text => ADD.test(String(text || '').trim().replace(POLITE, ''));

export const guessMode = text => {
  const said = String(text || '').trim();
  const t = said.replace(POLITE, '');
  if (FEEDBACK.test(said)) return 'feedback';
  if (ALARM.test(t)) return 'alarm';
  if (TEAM.test(t)) return 'team';
  if (NOTE.test(t) && t.replace(NOTE, '').trim()) return 'note';
  if (!t || t.includes('\n') || ADD.test(t)) return 'add';
  if (ASK.test(t)) return 'ask';
  if (FIND.test(t)) return 'find';
  if (QUESTION.test(t) || t.endsWith('?')) return 'ask';
  if (APP.test(t) && CHANGE.test(t)) return 'feedback';
  return 'add';
};

// What Ask should do: build a plan, review the boxes, or answer a question.
export const askKind = text => {
  const t = String(text || '').trim();
  if (/^(please )?(review|prioriti[sz]e|organi[sz]e|sort out) my\b|^help me prioriti[sz]e/i.test(t)) return 'review';
  if (/^(please )?plan\b|^help me plan\b/i.test(t)) return 'plan';
  return 'answer';
};

const SKIP = new Set("can could would will you find search look up for show me my the a an is are was were be when whens where wheres who whos which what whats did do does have has had i im am at on in of to about any all please and with there it that this time got going happening scheduled".split(' '));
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
