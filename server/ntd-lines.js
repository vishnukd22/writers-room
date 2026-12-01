'use strict';
// Supervisor Brenda, on the airport tannoy. Deadpan, bored, never surprised. ElevenLabs v3 tags in [brackets].
// {name} = a player, {n} = a number, {amt} = an amount like AED 2,000, {kg} = a weight, {what} = what was in a bag.
const SAY = {
  welcome: "[flat, bored] Good evening, and welcome to Arrivals. This is Supervisor Brenda. Passports ready. And your lies.",
  rules: "[deadpan] Simple. Each round, one of you is the customs officer. Everyone else gets a suitcase, and a dodgy offer of contraband. Sneak in as much as you dare. More contraband, more money, and a heavier bag. The officer can only search a few bags. Get through, you keep the cash. Get caught, you pay a fine. And if the officer searches a clean bag, the officer pays you. Bribes are welcome.",
  rulesShort: '[sighs] Same as before. Pack. Sweat. The officer only gets a few searches.',
  // a new round
  officer: [
    '[flat] Your customs officer this round is {name}. {n}.',
    "[flat] {name}, you're on the desk. {n}.",
    '[bored] Shift change. {name} is the officer now. {n}.',
  ],
  searches: { 1: 'One search. Make it count.', 2: 'Two searches. Use them wisely.', 3: 'Three searches. Spoilt.' },
  pack: [
    '[flat] Travellers, check your phones. Your contraband dealer has made you an offer. Pack as much as you dare.',
    '[flat] Pack your bags. A little contraband never hurt anyone. Except the people who got caught.',
  ],
  packHurry: ['[flat] Ten seconds. Zip it up.', '[sighs] The belt is moving. Zip your bags.'],
  underdog: '[dry] {name}, you look broke. Your dealer is giving you the good stuff this round.',
  // the desk
  desk: ['[flat] {name}. {kg} kilos.', '[bored] Next. {name}. The scale says {kg} kilos.', '[flat] {name}, on the scale please. {kg} kilos.'],
  bribe: ['[dry] And {amt} on the desk.', '[flat] Plus {amt} in an envelope. I saw nothing.'],
  bribeUp: ['[dry] {amt} now.', '[flat] {amt}. Freedom is getting expensive.'],
  sniff: ['[flat] Biscuit. Sniff.', '[bored] Send in Biscuit.'],
  bark: ['[deadpan] Biscuit is barking.', '[flat] Woof. Biscuit is interested.'],
  quiet: ['[flat] Biscuit has lost interest.', '[bored] Nothing. Biscuit just wants a snack.'],
  search: ['[flat] Flagged for a search. Step aside.', '[deadpan] That bag is getting opened. Wait over there.'],
  wave: ['[flat] Through you go.', '[bored] Off you go.', '[flat] Cleared. Next.'],
  timeout: ["[flat] The officer couldn't decide. Through you go."],
  noSearches: "[dry] No searches left. Everyone else walks through. Lucky them.",
  // the reveal
  revealIntro: "[flat] Right. Let's see what everyone was really carrying.",
  smuggled: ['[sighs] {name} smuggled in {what}. Right past us. {amt}.', '[dry] {name} walked out with {what}. {amt}. Unbelievable.'],
  smuggledBribe: '[flat] And the officer pockets {amt} for looking the other way.',
  cleanWave: ['[flat] {name} was clean. Nothing to see.', '[bored] {name}: clean. Boring. Next.'],
  cleanBribe: '[dry] {name} was clean, and paid a {amt} bribe anyway. Generous.',
  caught: ['[pleased] {name}, that is {what}. Fine: {amt}.', '[deadpan] Gotcha, {name}. {what}. {amt} to the officer.', '[flat] {what}. In your bag, {name}. {amt}, please.'],
  wrongly: ['[sighs] Clean. Completely clean. The officer owes {name} {amt}.', "[flat] Nothing in there, officer. That's {amt} to {name} for the trouble."],
  // between rounds
  scores: ['[flat] The money so far.', '[bored] Cash in hand. Let us see who is winning.'],
  lastRound: '[flat] Final round. Last chance to smuggle something stupid.',
  // the end
  winner: "[flat, a hint of respect] And the richest traveller tonight is {name}. Congratulations. Please don't come back.",
  tie: '[flat] It is a tie. You can share the shame.',
};

module.exports = { SAY };
