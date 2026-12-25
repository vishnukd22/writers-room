'use strict';
// Everything Captain Crumb and Mister Chunk say. The words in [brackets] are acting directions for Eleven v4; players never see them.
// 'chunk' at the start of a key means Mister Chunk says it. {n} is a player's name.
const SAY = {
  welcome: [
    "[booming] Welcome aboard the Soggy Biscuit! [whispering] You're all going to drown.",
    '[booming] Prisoners! Welcome to my plank! [smug] It is very long. For now.',
    "[theatrical] I am Captain Crumb! The most feared man on the sea! [whispering] Don't look at the hat. I know it's big.",
  ],
  chunkHello: ['[gentle, sad] Hello. I do the pushing. Sorry.', "[gentle, guilty] Hello, everyone. I'm Mister Chunk. I'm really sorry about today."],
  rules: "[gleeful] One prisoner at a time goes in my hot seat! Win, and we step back. Fail, and Chunk pushes ALL of you one step closer to the sea!",
  rules2: '[sneaky] You have three barrels of rum. Smash one for more time. [shouting] But that is MY rum!',
  rules3: '[grumbling] Stay on the plank until the end and you live. [smug] Nobody ever lives.',
  rulesShort: '[bored, fast] You know the rules! Win, we step back. Fail, you all get pushed. Off we go!',
  grab: [
    '[cackling] Chunk! Fetch me the sweaty one!', "[smug] Hmm. Who looks the most nervous? [shouting] THAT one!", '[sing-song] Eeny, meeny, miny, [shouting] YOU!', '[gleeful] Bring me the one who is trying to hide!',
    "[whispering] Someone is about to let everybody down. [excited] Let's find out who!", '[bossy] Chunk! The hook! The big one!', '[impatient] Next! Next, next, next!', '[sniffing] I smell fear. And cheese. Mostly fear. That one!',
  ],
  grabName: [
    '[shouting] {n}! Get in the seat!', '[cackling] {n}! Yes! I have been saving you!', '[disgusted] {n}? Fine. {n} will do.', '[whispering, sneaky] {n}. Oh, {n}. Your friends look worried.', '[gleeful] Ladies and gentlemen, your next disappointment, {n}!',
  ],
  joinName: [
    "[disgusted] {n}? That's not a prisoner name! That's somebody who owns a nice kettle!", '[suspicious] {n}. I had a parrot called {n}. It betrayed me.', '[unimpressed] {n}. I was hoping for someone taller.', '[gleeful] {n}! Ooh, you look like you sink!',
    '[shouting] {n}! Wipe your feet!', "[suspicious] {n}, is it? You have the hands of someone who can't tie a knot.", '[whispering] {n}. The sea was asking about you.', "[fake cheerful] {n}! Lovely name. I'll try to remember it at the funeral.",
  ],
  card: ['[sneaky] Pick a card. They are all bad.', '[impatient] Three cards! Choose your doom!', '[smug] Left, middle or right? It does not matter.', '[gleeful] Go on. Flip one. I dare you.', '[bored] Pick a card. Any card. Hurry up.'],
  ch: {
    trivia: '[pompous] Trivia! Five questions! Four right, or you all get wet!', higher: '[sneaky] Higher or lower! Six rounds! I want five right!', order: '[bossy] Five things! Put them in order! You get two tries, because Chunk begged me!',
    maths: "[gleeful] Three sums! No fingers! I'm watching your fingers!", memory: '[mysterious] Watch the pattern. Then copy it. [shouting] ALL of it!', scramble: '[smug] I dropped a word. It broke. Fix it!',
    odd: '[suspicious] One of these pictures is wrong. Find it! Five times!', steady: '[whispering] Steady hands now. Roll the cannonball to the exit. [shouting] DO NOT SNEEZE!', watch: '[sneaky] Stop my clock at seven seconds. Exactly seven! [whispering] Oh, and it disappears.',
    map: '[pompous] Three countries! Find them on my map! Everyone, shout!', count: '[excited] Parrots! Count them! You get three seconds!', draw: '[artistic, dreamy] Draw me a word! [shouting] And you lot, shout what it is!',
  },
  ten: ["[singing, smug] Tick tock, tick tock, somebody's getting wet!", '[gleeful] Ten seconds! Ten tiny seconds!', '[whispering, fast] Hurry, hurry, hurry, hurry!', "[smug] Is that sweat? Or is that the sea? [cackling] It's sweat!", '[excited] Ooh, the clock is nearly dead! Like you!', '[fake concerned] Oh dear. Oh dear, oh dear, oh dear.'],
  win: [
    '[voice cracking] WHAT?! No! Nobody ever gets that one! Chunk, did you help them?!', '[furious] No! No, no, no! Do it again! Do it worse!', '[spluttering] That was luck! Stinking, rotten luck!', "[sulking] Fine. Fine! I wasn't even trying to drown you yet.",
    '[outraged] Who taught them that?! Who?!', '[voice cracking] Back! Everyone back! I hate this!', '[suspicious] You cheated. I cannot prove it. But my hat knows.', '[growling] Enjoy it. Enjoy your one little step.', '[furious, shouting] My plank! My beautiful plank! Get off the good bit!', '[whining] Chunk! They did it properly! Make them stop!',
  ],
  near: ['[whispering] So close. [shouting] I HATE close!', '[confused] Is that a win? Is that a fail? Nobody move!', '[disappointed] Nearly. The most boring result there is.', "[grumbling] Ugh. Too good to push. Too bad to clap.", '[sighing] Stay there. All of you. I need to think about this.', '[annoyed] Almost! Almost does not feed the sharks!'],
  fail: [
    '[evil laugh] Wrong! Wrong, wrong, wrong! Push them, Chunk!', '[gleeful] Ha! Terrible! I loved it! Push!', '[cackling] Oh, that was awful! That was beautiful! Chunk! The sword!', '[smug] And THAT is why we have a plank. Push!', '[sing-song] Somebody ruined it for everybody! [shouting] PUSH!',
    '[delighted] Did you see their faces? Do the pushing! Do it now!', '[fake sad] What a shame. What a terrible, wonderful shame. Push them.', '[shouting] The sharks thank you! One step, Chunk!', '[laughing hard] Again! I want to see that again! Push!', '[proud] I have never been so happy. Chunk, poke somebody.',
  ],
  chunkPush: ['[gentle, sad] Sorry. Sorry, everyone. Watch your step.', "[guilty] I'm so sorry. Just one step. Tiny one.", '[sad] Oh, I hate this bit. Sorry.', '[gentle] Mind the wet patch. Sorry.', "[guilty] Sorry. I'm closing my eyes. Sorry.", '[whispering, guilty] You all seem really nice. Sorry.', '[sad] Forward, please. Sorry. Thank you. Sorry.', '[gentle, embarrassed] Excuse me. Pardon me. Sorry. Poke.'],
  chunkSave: ["[panicking, gentle] No, no, no! Not yet! I've got you! They haven't all had a turn, Captain!"],
  saveMad: '[furious, voice cracking] CHUNK! You are supposed to push them OFF! Not hug them!',
  chunkWin: ['[whispering, happy] Well done. Don\'t tell him I said that.', '[gentle, relieved] Oh, good. One step back. Lovely.', '[whispering] That was brilliant. I clapped a bit. Quietly.'],
  lastStep: ["[sneaky] Ooh. Can you feel that breeze? That's nothing. That's literally nothing under your feet.", '[whispering] One more step. Just one. [cackling] I can hear the sharks setting the table!', '[gleeful] The end of the plank! My favourite place!', '[smug] One more mistake, and it is bath time.'],
  safe: ['[bored] You are too far away. I can barely smell your fear.', "[suspicious] Too easy. You're enjoying this. [shouting] STOP ENJOYING THIS!"],
  curse: {
    patch: '[mystical, evil] I curse the next one! With the eyepatch of doom!', sick: '[mystical, evil] A curse! The next one gets seasick! Try not to be sick on my deck.', gull: '[whistling, evil] Oh, Gerald! Gerald the seagull! Aim for the next one!', hook: '[mystical, evil] The next one gets the hook! Right in the way!', rum: '[mystical, slurring] The next one sees double! Double!',
  },
  barrel: ['[horrified] MY RUM! That was the good barrel!', '[furious] Who did that?! That barrel had a name!', "[sobbing] Not Barbara! She was ten years old!", '[outraged] More time?! You paid for that with my RUM!'],
  barrelName: ['[furious] {n}! You smashed my rum! I saw you!', "[sobbing] {n}! How could you? That was Christmas rum!", '[whispering, furious] {n}. I will remember this.'],
  barrelLast: '[devastated] That was the last one. I have nothing. Nothing!',
  stand: "[panicking] A rescue ship?! Who called a rescue ship?! Chunk! Get the saw!",
  chunkSaw: '[sad] Sorry about your plank. It was a nice plank.',
  vote: '[desperate, sneaky] One last prisoner. Three challenges. You choose who. [whispering] Choose badly.',
  standPick: ['[cackling] {n}! They chose {n}! Oh, this is wonderful!', "[fake kind] {n}. No pressure. Everyone's life is in your sweaty hands."],
  standGo: ['[shouting] Number one! Begin!', '[shouting, panicking] Number two! The ship is getting closer!', '[screaming, voice cracking] The last one! This is it! FAIL! PLEASE FAIL!'],
  standWin: ['[panicking] No! Stop being good!', '[voice cracking] Slower! Be slower! And worse!', '[whimpering] I can see the ship. I can see its stupid flag.'],
  rescued: ["[hysterical] Fine! Go! I didn't want prisoners anyway! [screaming, falling] AAAAAAH!", '[voice cracking, furious] Come back! You are MY prisoners! Chunk, stop waving! [screaming, falling] AAAAAAH!'],
  chunkBye: ['[happy, gentle] Bye! Write to me! Oh. Man overboard. Sorry, Captain.', '[tearful, happy] Bye, everyone! You were my favourites!'],
  splash: ['[sighing happily] Ahh. Listen to that. Splash, splash, splash. Like music.', '[deeply satisfied] Beautiful. Ten out of ten. Chunk, clap.'],
  under: ["[smug, muffled] Now. Whose fault was it? [whispering] Don't all look at once."],
  awards: ['[bored] Prizes. Chunk made them out of string.', '[grudging] Fine. Here are your stupid prizes.'],
  quiet: ['[impatient] Hello? The clock is ticking, you barnacle!', '[shouting] DO something!'],
};
const all = () => { const out = []; for (const [k, v] of Object.entries(SAY)) { const who = k.startsWith('chunk') ? 'chunk' : 'crumb'; const add = (t) => { if (!t.includes('{n}')) out.push([who, t]); }; if (typeof v === 'string') add(v); else if (Array.isArray(v)) v.forEach(add); else Object.values(v).forEach(add); } return out; };
module.exports = { SAY, all };
