// engine.js — the rules of Pasar Pagi, with no drawing in it: match state,
// stall contracts, playing a card, the rival merchant's brain, and the
// dawn resolution that turns stall power into lost capital and stars.
//
// A match is an OPEN-HAND duel: the dawn market hides nothing, so both
// hands lie face up and every placement is a reply the rival can read.
// Each dawn, three stalls post a spice contract. Cards matching a stall's
// contract sell at +2 power there. After both merchants place, each stall
// compares power; the loser pays the difference from their capital
// (their life total) and the winner takes a reputation star.

import { SUIT_IDS, RIVALS, buildDeck, mulberry32 } from './cards.js';

export const MAX_DAWNS = 9;
export const STALLS = 3;
export const PER_STALL = 2;      // cards per merchant per stall per dawn
export const CONTRACT_BONUS = 2;
export const HAND_LIMIT = 7;

export function coinsForDawn(dawn) { return Math.min(3 + Math.floor((dawn - 1) / 2), 6); }

function merchant(name, capital) {
  return { name, capital, maxCapital: capital, stars: 0, hand: [], deck: [], discard: [], shield: 0, discount: 0 };
}

export function newMatch({ rivalIndex = 0, seed = 1, mode = 'campaign' } = {}) {
  const rng = mulberry32(seed * 7919 + rivalIndex * 104729 + 17);
  const rivalDef = RIVALS[rivalIndex];
  const state = {
    mode, rivalIndex, rivalDef, seed, rng,
    dawn: 1, phase: 'title', // title | play | rival | resolve | over
    player: merchant('You', 32),
    rival: merchant(rivalDef.name, rivalDef.capital),
    stalls: [], log: [], floaters: [], particles: [],
    selected: -1, winner: null, reason: '', turnCoins: 0, rivalCoins: 0,
    lastResolution: [], shake: 0, banner: '', bannerSub: '', bannerUntil: 0,
  };
  state.player.deck = buildDeck(rng);
  state.rival.deck = buildDeck(rng);
  draw(state, state.player, 5);
  draw(state, state.rival, 5);
  postContracts(state);
  state.turnCoins = coinsForDawn(1);
  state.rivalCoins = coinsForDawn(1);
  log(state, `${rivalDef.name}, ${rivalDef.title}, holds the market.`);
  log(state, 'Match each stall’s contract for +2 power.');
  return state;
}

export function postContracts(state) {
  // One contract suit per stall, never the same suit twice in a dawn.
  const suits = [...SUIT_IDS];
  for (let i = suits.length - 1; i > 0; i--) {
    const j = Math.floor(state.rng() * (i + 1));
    [suits[i], suits[j]] = [suits[j], suits[i]];
  }
  state.stalls = suits.slice(0, STALLS).map((suit, i) => ({
    index: i, contract: suit, player: [], rival: [], verdict: '',
  }));
}

export function draw(state, who, n) {
  for (let k = 0; k < n; k++) {
    if (who.hand.length >= HAND_LIMIT) return;
    if (!who.deck.length) {
      who.deck = who.discard.splice(0);
      for (let i = who.deck.length - 1; i > 0; i--) {
        const j = Math.floor(state.rng() * (i + 1));
        [who.deck[i], who.deck[j]] = [who.deck[j], who.deck[i]];
      }
    }
    if (who.deck.length) who.hand.push(who.deck.pop());
  }
}

export function log(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 5);
}

export function effectiveCost(who, card) { return Math.max(0, card.cost - who.discount); }

export function cardPower(state, who, card, stall) {
  let power = card.power;
  if (card.suit === stall.contract) power += CONTRACT_BONUS;
  if (card.effect === 'bold') {
    const foe = who === state.player ? state.rival : state.player;
    if (who.capital < foe.capital) power += 3;
  }
  return power;
}

export function stallPower(state, side, stall) {
  const who = side === 'player' ? state.player : state.rival;
  return stall[side].reduce((sum, card) => sum + cardPower(state, who, card, stall), 0);
}

export function canPlay(state, side, handIndex, stallIndex) {
  const who = side === 'player' ? state.player : state.rival;
  const coins = side === 'player' ? state.turnCoins : state.rivalCoins;
  const card = who.hand[handIndex];
  const stall = state.stalls[stallIndex];
  if (!card || !stall) return 'No such card or stall.';
  if (stall[side].length >= PER_STALL) return 'That stall is full (2 cards).';
  if (effectiveCost(who, card) > coins) return 'Not enough coins this dawn.';
  return '';
}

// Place a card and resolve its market trick. Returns an event for the
// renderer/audio, or { error } when the placement is illegal.
export function playCard(state, side, handIndex, stallIndex) {
  const error = canPlay(state, side, handIndex, stallIndex);
  if (error) return { error };
  const who = side === 'player' ? state.player : state.rival;
  const foe = side === 'player' ? state.rival : state.player;
  const card = who.hand.splice(handIndex, 1)[0];
  const cost = effectiveCost(who, card);
  if (side === 'player') state.turnCoins -= cost; else state.rivalCoins -= cost;
  who.discount = 0;
  state.stalls[stallIndex][side].push(card);
  const notes = [];
  if (card.effect === 'harvest') { draw(state, who, 1); notes.push('draws 1'); }
  if (card.effect === 'bargain') { who.discount = 1; notes.push('next card −1 coin'); }
  if (card.effect === 'vault') { who.shield += 3; notes.push('shield +3'); }
  if (card.effect === 'fresh') { who.capital = Math.min(who.maxCapital, who.capital + 2); notes.push('+2 capital'); }
  if (card.effect === 'gossip' && foe.hand.length) {
    const lost = foe.hand.splice(Math.floor(state.rng() * foe.hand.length), 1)[0];
    foe.discard.push(lost); notes.push(`${foe.name} discards ${lost.name}`);
  }
  log(state, `${who.name} plays ${card.name} (${cardPower(state, who, card, state.stalls[stallIndex])})${notes.length ? ' — ' + notes.join(', ') : ''}.`);
  return { card, stallIndex, side, notes };
}

// ---- the rival merchant's brain -------------------------------------------
// Greedy with a reply model: score every legal placement by the stall swing
// it creates, the contract it matches, the trick it triggers, and (at high
// skill) whether the player's open hand can still answer that stall.
export function rivalMove(state) {
  const skill = state.rivalDef.skill;
  let best = null;
  for (let h = 0; h < state.rival.hand.length; h++) {
    for (let s = 0; s < STALLS; s++) {
      if (canPlay(state, 'rival', h, s)) continue;
      const card = state.rival.hand[h];
      const stall = state.stalls[s];
      const mine = stallPower(state, 'rival', stall);
      const theirs = stallPower(state, 'player', stall);
      const added = cardPower(state, state.rival, card, stall);
      let score = added * 1.6 - effectiveCost(state.rival, card) * 0.7;
      if (mine <= theirs && mine + added > theirs) score += 6;          // flips a stall
      if (mine > theirs) score -= (mine - theirs) * 0.55;              // overkill waste
      if (card.suit === stall.contract) score += 2.4 * skill + 0.6;    // contract sense
      if (card.effect === 'harvest' || card.effect === 'gossip') score += 1.6;
      if (card.effect === 'vault' && state.rival.capital < 12) score += 2.2;
      if (card.effect === 'fresh' && state.rival.capital < state.rival.maxCapital - 4) score += 1.4;
      // Can the player still answer? Their best affordable card for this stall.
      const answer = Math.max(0, ...state.player.hand
        .filter((c) => effectiveCost(state.player, c) <= state.turnCoins)
        .map((c) => cardPower(state, state.player, c, stall)));
      if (skill > 0.5 && mine + added <= theirs + answer && stall.player.length < PER_STALL) score -= 2.5 * skill;
      score += state.rng() * (1 - skill) * 5;                            // weaker rivals blunder
      if (!best || score > best.score) best = { handIndex: h, stallIndex: s, score };
    }
  }
  if (!best || best.score < 0.4) return null;
  return playCard(state, 'rival', best.handIndex, best.stallIndex);
}

// ---- dawn resolution --------------------------------------------------------
// Compare every stall, pay the difference out of capital (shield first),
// award stars, clear the stalls, then either end the match or post the
// next dawn's contracts.
export function resolveDawn(state) {
  const events = [];
  for (const stall of state.stalls) {
    const p = stallPower(state, 'player', stall);
    const r = stallPower(state, 'rival', stall);
    // Payment is half the power gap (rounded up, capped): a stall is a
    // sale, not an execution, and matches should last most of the 9 dawns.
    const diff = Math.min(6, Math.ceil(Math.abs(p - r) / 2));
    let verdict = 'Split crowd — no sale.';
    if (p > r) {
      const paid = payCapital(state.rival, diff);
      state.player.stars += 1;
      verdict = `You win stall ${stall.index + 1} by ${p - r}: ${state.rival.name} pays ${paid}.`;
      events.push({ stall: stall.index, winner: 'player', amount: paid, p, r });
    } else if (r > p) {
      const paid = payCapital(state.player, diff);
      state.rival.stars += 1;
      verdict = `${state.rival.name} wins stall ${stall.index + 1} by ${r - p}: you pay ${paid}.`;
      events.push({ stall: stall.index, winner: 'rival', amount: paid, p, r });
    } else {
      events.push({ stall: stall.index, winner: 'tie', amount: 0, p, r });
    }
    stall.verdict = verdict;
    log(state, verdict);
    state.player.discard.push(...stall.player.splice(0));
    state.rival.discard.push(...stall.rival.splice(0));
  }
  state.lastResolution = events;
  const over = checkMatchEnd(state);
  if (!over) {
    state.dawn += 1;
    postContracts(state);
    state.turnCoins = coinsForDawn(state.dawn);
    state.rivalCoins = coinsForDawn(state.dawn);
    draw(state, state.player, 2);
    draw(state, state.rival, 2);
    log(state, `Dawn ${state.dawn} of ${MAX_DAWNS}: new contracts posted.`);
  }
  return events;
}

function payCapital(who, amount) {
  const blocked = Math.min(who.shield, amount);
  who.shield -= blocked;
  const paid = amount - blocked;
  who.capital -= paid;
  return paid;
}

export function checkMatchEnd(state) {
  const p = state.player, r = state.rival;
  let winner = null, reason = '';
  if (r.capital <= 0 && p.capital <= 0) { winner = p.stars >= r.stars ? 'player' : 'rival'; reason = 'Both capitals broke; stars decide.'; }
  else if (r.capital <= 0) { winner = 'player'; reason = `${r.name}’s capital is gone.`; }
  else if (p.capital <= 0) { winner = 'rival'; reason = 'Your capital is gone.'; }
  else if (state.dawn >= MAX_DAWNS) {
    if (p.capital !== r.capital) { winner = p.capital > r.capital ? 'player' : 'rival'; reason = `After ${MAX_DAWNS} dawns, capital decides.`; }
    else if (p.stars !== r.stars) { winner = p.stars > r.stars ? 'player' : 'rival'; reason = 'Capital tied; reputation stars decide.'; }
    else { winner = 'player'; reason = 'Dead even — the crowd crowns the newcomer.'; }
  }
  if (winner) { state.winner = winner; state.reason = reason; state.phase = 'over'; }
  return winner;
}

// A staged, rich mid-match position for screenshots and the title backdrop:
// real cards through the real rules, arranged so every system is visible.
export function stageShowcase(state) {
  state.phase = 'play';
  state.dawn = 4;
  state.player.capital = 21; state.rival.capital = 17;
  state.player.stars = 4; state.rival.stars = 3;
  state.player.shield = 3;
  state.turnCoins = 3; state.rivalCoins = 1;
  const take = (who, name) => {
    const i = who.deck.findIndex((c) => c.name === name);
    return i >= 0 ? who.deck.splice(i, 1)[0] : who.deck.pop();
  };
  state.stalls[0].contract = 'clove'; state.stalls[1].contract = 'pepper'; state.stalls[2].contract = 'nutmeg';
  state.stalls[0].player = [take(state.player, 'Smoked Clove')];
  state.stalls[0].rival = [take(state.rival, 'Clove Oil Vial')];
  state.stalls[1].player = [take(state.player, 'Black Pepper Sack'), take(state.player, 'Cinnamon Quill')];
  state.stalls[1].rival = [take(state.rival, 'White Pepper')];
  state.stalls[2].rival = [take(state.rival, 'Golden Mace')];
  state.player.hand = ['Grandmother’s Clove', 'Banda Nutmeg', 'Cinnamon Bundle', 'Pepper Pickle', 'First Clove Bud']
    .map((n) => take(state.player, n));
  state.rival.hand = ['Pepper Storm', 'Nutmeg Seed', 'Cinnamon Tea', 'Cracked Nutmeg']
    .map((n) => take(state.rival, n));
  state.selected = 1;
  state.log = [
    'You play Black Pepper Sack (8) on the Pepper stall.',
    `${state.rival.name} answers with White Pepper (9).`,
    'Contract match: +2 power. Shield 3 guards your capital.',
  ];
  return state;
}
