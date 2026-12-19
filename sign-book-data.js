/*
 * ALL-LANGUAGE-AI — sign-book-data.js
 * The Sign Language Book: 136 documented signs in 8 chapters.
 * Classic script: exposes window.ALASignBook = { CHAPTERS, ENTRIES, byId, LANGS }.
 *
 * Every entry has:
 *   id, word, chapter, system ('Universal' | 'ASL' | 'ISL'), handsRequired (1 | 2),
 *   signType ('static' | 'motion'), naturalSpeech { en, hi, kn, ta, te, es },
 *   handshape, steps [2-3], tip, detectable ('builtin' | 'motion' | 'trainable'),
 *   svgKey + svg (pose spec for hand-svg.js), keywords, and optional note / mistake.
 *   check: how Practice Mode verifies it with the camera ({ mode: 'conv' | 'spell' | 'motion', id }) or null.
 *
 * Sources and conventions: ASL descriptions follow standard ASL dictionaries
 * (Lifeprint / Handspeak conventions). The ISL two-hand alphabet follows the
 * BANZSL-derived two-handed alphabet widely taught in India; regional
 * variations exist, so teach the AI your own version with "Train this sign".
 * Translations: native-speaker corrections are welcome.
 */
(function (global) {
  'use strict';

  var CHAPTERS = [
    { id: 'asl-alphabet', num: 1, title: 'ASL Fingerspelling Alphabet', short: 'ASL A–Z', intro: 'One hand spells every letter of the English alphabet. Hold your hand at shoulder height, palm toward the person you are talking to.' },
    { id: 'isl-alphabet', num: 2, title: 'ISL Two-Hand Alphabet', short: 'ISL A–Z', intro: 'Indian Sign Language spells with two hands. Your non-dominant hand is the base; the dominant hand points, touches or forms the letter on it. Vowels are the five fingertips: A thumb, E index, I middle, O ring, U little finger.' },
    { id: 'numbers', num: 3, title: 'Numbers', short: 'Numbers', intro: 'Counting signs. Palm faces the viewer for 1 to 5 in ASL counting; keep fingers clearly separated so each one can be seen.' },
    { id: 'greetings', num: 4, title: 'Everyday Greetings & Social Basics', short: 'Greetings', intro: 'The polite everyday signs that open and close a conversation.' },
    { id: 'daily', num: 5, title: 'Daily Needs, Food & Travel', short: 'Daily needs', intro: 'Signs for food, drink, rest, money and getting around.' },
    { id: 'health', num: 6, title: 'Health, Safety & Emergencies', short: 'Health & safety', intro: 'Signs to ask for help quickly and clearly. In a real emergency, also use the SOS button in Quick Speak.' },
    { id: 'people', num: 7, title: 'People, Family & Places', short: 'People & places', intro: 'Family members, people you meet, and the places you go every day.' },
    { id: 'feelings', num: 8, title: 'Feelings, Actions & Questions', short: 'Feelings & questions', intro: 'How you feel, whether you understood, and the question words.' }
  ];

  var LANGS = [
    { code: 'en', name: 'English', bcp: 'en-IN' },
    { code: 'hi', name: 'हिन्दी Hindi', bcp: 'hi-IN' },
    { code: 'kn', name: 'ಕನ್ನಡ Kannada', bcp: 'kn-IN' },
    { code: 'ta', name: 'தமிழ் Tamil', bcp: 'ta-IN' },
    { code: 'te', name: 'తెలుగు Telugu', bcp: 'te-IN' },
    { code: 'es', name: 'Español Spanish', bcp: 'es-ES' }
  ];

  var ENTRIES = [];

  function detectableFor(check, type) {
    if (!check) return 'trainable';
    if (check.mode === 'motion' || type === 'motion') return 'motion';
    return 'builtin';
  }

  function add(o) {
    var e = {
      id: o.id,
      word: o.word,
      chapter: o.chapter,
      system: o.system,
      handsRequired: o.hands,
      signType: o.type,
      naturalSpeech: o.speech,
      handshape: o.handshape,
      steps: o.steps,
      tip: o.tip,
      detectable: o.detectable || detectableFor(o.check, o.type),
      svgKey: o.id,
      svg: o.svg,
      check: o.check || null,
      keywords: o.keywords || '',
      note: o.note || '',
      mistake: o.mistake || ''
    };
    ENTRIES.push(e);
    return e;
  }

  // =====================================================================
  // CHAPTER 1 — ASL fingerspelling alphabet (26)
  // =====================================================================
  function letterSpeech(L) {
    return { en: 'The letter ' + L + '.', hi: 'अक्षर ' + L, kn: 'ಅಕ್ಷರ ' + L, ta: 'எழுத்து ' + L, te: 'అక్షరం ' + L, es: 'La letra ' + L + '.' };
  }
  var ASL = [
    ['A', { f: 'cccc', t: 'side' }, 'Fist with the thumb resting up against the side of the index finger.',
      ['Close all four fingers into a fist.', 'Rest the thumb straight up along the side of the index finger, not across the front.'],
      'Turn the palm toward the camera so the thumb is visible beside the knuckles.', 'Tucking the thumb across the fingers makes S, not A.'],
    ['B', { f: 'eeee', t: 'tuck' }, 'Four fingers straight up and together, thumb folded across the palm.',
      ['Hold all four fingers straight up, pressed together.', 'Fold the thumb across the palm so it touches the base of the ring finger.'],
      'Keep the fingers touching each other; spread fingers read as the number 4 or 5.', 'Letting the thumb stick out sideways.'],
    ['C', { f: 'hhhh', t: 'out', r: -12 }, 'Fingers and thumb curved together into the shape of a C.',
      ['Curve the four fingers together as if holding a cup.', 'Curve the thumb below them so the hand makes a C seen from the side.'],
      'Turn your hand slightly sideways so the camera sees the C opening.', 'Closing the gap so much that it looks like O.'],
    ['D', { f: 'eccc', t: 'pinch' }, 'Index finger up; the other fingertips touch the thumb tip in a circle.',
      ['Point the index finger straight up.', 'Bend the middle, ring and little fingers so their tips touch the thumb tip, forming a round shape.'],
      'Keep the index finger fully straight so it reads clearly against the circle.', 'Letting the circle collapse into a fist (that is the number 1).'],
    ['E', { f: 'hhhh', t: 'tuck' }, 'Fingertips bent down to rest on the thumb, which lies across the palm.',
      ['Fold the thumb across the palm.', 'Bend all four fingers at the middle joints so the fingertips rest on top of the thumb.'],
      'Show the palm to the camera so the curled fingertips are visible.', 'Squeezing a tight fist hides the shape; keep the fingertips visible on the thumb.'],
    ['F', { f: 'peee', t: 'pinch', s: 1 }, 'Index finger and thumb touch in a circle; other three fingers up and spread.',
      ['Touch the tip of the index finger to the tip of the thumb.', 'Hold the middle, ring and little fingers straight up and slightly apart.'],
      'Keep the circle open and round so the camera sees a hole between thumb and index.', 'This looks like the "OK" gesture; in fingerspelling it is F.'],
    ['G', { f: 'eccc', t: 'out', r: -80 }, 'Index finger and thumb point sideways, parallel, other fingers curled.',
      ['Turn the hand sideways, palm facing you.', 'Point the index finger and thumb forward in parallel, a small gap between them.'],
      'Hold the hand sideways at chest height, not pointing at the camera.', 'Pointing the index up instead of sideways (that reads as D or 1).'],
    ['H', { f: 'eecc', t: 'tuck', r: -80 }, 'Index and middle fingers together, pointing sideways.',
      ['Turn the hand sideways, palm facing you.', 'Extend the index and middle fingers together, pointing to the side; tuck the rest.'],
      'Keep the two fingers touching and horizontal.', 'Pointing up turns H into U.'],
    ['I', { f: 'ccce', t: 'tuck' }, 'Little finger up, other fingers in a fist with the thumb across them.',
      ['Make a fist with the thumb across the front of the fingers.', 'Raise only the little finger straight up.'],
      'Show the palm side so the raised little finger is clear.', 'Letting the thumb stick out makes Y.'],
    ['J', { f: 'ccce', t: 'tuck', m: 'j' }, 'Make I, then draw a J in the air with the little finger.',
      ['Form the letter I.', 'Move the hand down and twist it so the little finger traces a J hook.'],
      'Make the hook large and smooth; the camera follows your little fingertip.', 'Moving too fast for the camera to see the hook.'],
    ['K', { f: 'eecc', t: 'between', s: 1 }, 'Index up, middle finger angled forward, thumb touching the middle finger.',
      ['Raise the index finger and angle the middle finger forward.', 'Place the thumb tip between them, against the middle of the middle finger.'],
      'Keep the thumb visible between the two fingers.', 'Without the thumb between them it is V.'],
    ['L', { f: 'eccc', t: 'out' }, 'Thumb and index finger stretched out in an L shape.',
      ['Point the index finger straight up.', 'Stretch the thumb out sideways at a right angle; curl the other fingers.'],
      'Make a clear right angle between thumb and index.', 'A lazy angle can look like G.'],
    ['M', { f: 'hhhc', t: 'tuck' }, 'Thumb tucked under the index, middle and ring fingers.',
      ['Fold the index, middle and ring fingers down over the thumb.', 'The thumb tip peeks out between the ring and little fingers.'],
      'Show the palm side toward the camera, hand slightly tilted down.', 'Using only two fingers over the thumb makes N.'],
    ['N', { f: 'hhcc', t: 'tuck' }, 'Thumb tucked under the index and middle fingers.',
      ['Fold the index and middle fingers down over the thumb.', 'The thumb tip peeks out between the middle and ring fingers.'],
      'Tilt the hand slightly so the two folded fingers are visible.', 'Three fingers over the thumb makes M.'],
    ['O', { f: 'hhhh', t: 'pinch' }, 'All fingertips touch the thumb tip to form a round O.',
      ['Curve all four fingers.', 'Touch their tips to the thumb tip so the hand makes an O.'],
      'Turn slightly sideways so the camera sees the round opening.', 'Flattening the fingers makes a flat O (the "food" handshape).'],
    ['P', { f: 'eecc', t: 'between', s: 1, flip: 1 }, 'The K handshape pointing downward.',
      ['Form K.', 'Turn the wrist so the index finger points forward and the middle finger points down.'],
      'Hold it in front of your body, below the shoulder.', 'Pointing it up keeps it K.'],
    ['Q', { f: 'eccc', t: 'out', flip: 1 }, 'The G handshape pointing downward.',
      ['Form G with index and thumb.', 'Turn the hand so both point down to the floor.'],
      'Keep the gap between index and thumb visible.', 'Pointing sideways keeps it G.'],
    ['R', { f: 'eecc', t: 'tuck' }, 'Index and middle fingers crossed, pointing up.',
      ['Raise the index and middle fingers.', 'Cross the middle finger over the back of the index finger.'],
      'Keep the crossed fingers touching so they read as one twisted shape.', 'Uncrossed fingers make U.'],
    ['S', { f: 'cccc', t: 'tuck' }, 'Closed fist with the thumb across the front of the fingers.',
      ['Close all fingers into a fist.', 'Wrap the thumb across the front of the middle finger.'],
      'Keep the palm toward the camera.', 'Thumb at the side makes A.'],
    ['T', { f: 'cccc', t: 'between' }, 'Thumb tucked between the index and middle fingers.',
      ['Make a fist.', 'Push the thumb tip up between the index and middle fingers.'],
      'Show the palm side so the thumb tip is visible between the knuckles.', 'Thumb under two fingers is N.'],
    ['U', { f: 'eecc', t: 'tuck' }, 'Index and middle fingers up and together.',
      ['Raise the index and middle fingers, pressed together.', 'Hold the ring and little fingers down with the thumb.'],
      'Keep the two fingers touching all the way up.', 'Spreading them makes V.'],
    ['V', { f: 'eecc', t: 'tuck', s: 1 }, 'Index and middle fingers up and spread apart.',
      ['Raise the index and middle fingers.', 'Spread them into a V; hold the others down with the thumb.'],
      'Make the V wide so the camera sees space between the fingers.', 'Fingers together make U.'],
    ['W', { f: 'eeec', t: 'tuck', s: 1 }, 'Index, middle and ring fingers up and spread.',
      ['Raise the index, middle and ring fingers, spread apart.', 'Hold the little finger down with the thumb.'],
      'Keep all three fingers straight and visible.', 'This is also the number 6 in ASL; context tells them apart.'],
    ['X', { f: 'hccc', t: 'tuck' }, 'Index finger bent into a hook, other fingers curled.',
      ['Make a fist with the thumb on the side.', 'Raise the index finger and bend it into a hook.'],
      'Show the hook from the side so its curve is visible.', 'A straight index makes the number 1.'],
    ['Y', { f: 'ccce', t: 'out', s: 1 }, 'Thumb and little finger stretched out, middle three curled.',
      ['Curl the index, middle and ring fingers.', 'Stretch the thumb and little finger out as far as they go.'],
      'Spread thumb and little finger wide.', 'Adding the index finger makes "I love you".'],
    ['Z', { f: 'eccc', t: 'tuck', m: 'z' }, 'Index finger draws a Z in the air.',
      ['Point the index finger forward.', 'Draw a Z: across, diagonally back, and across again.'],
      'Draw it big and steady at chest height.', 'Drawing it too small for the camera to follow.']
  ];
  ASL.forEach(function (r) {
    var L = r[0], motion = L === 'J' || L === 'Z';
    add({
      id: 'asl_' + L.toLowerCase(), word: 'Letter ' + L, chapter: 'asl-alphabet', system: 'ASL', hands: 1,
      type: motion ? 'motion' : 'static', svg: r[1], handshape: r[2], steps: r[3], tip: r[4], mistake: r[5],
      speech: letterSpeech(L), check: { mode: motion ? 'motion' : 'spell', id: L },
      keywords: 'asl letter fingerspell alphabet ' + L
    });
  });

  // =====================================================================
  // CHAPTER 2 — ISL two-hand alphabet (26)
  // =====================================================================
  // [letter, svg, handshape, steps, comparison with ASL]
  var ISL = [
    ['A', { two: 'touch', touch: 'thumb' }, 'Dominant index finger touches the tip of the other thumb.',
      ['Hold your non-dominant hand open, palm toward you, fingers spread.', 'Touch the tip of its thumb with your dominant index finger.'], 'ASL A is a one-hand fist; ISL vowels are fingertip touches.'],
    ['B', { two: 'pair', f: 'pppp', t: 'pinch' }, 'Both hands curl thumb and fingers into rings, held side by side.',
      ['Curl the thumb and fingers of each hand into a rounded ring.', 'Hold the two rings together side by side, like the two bumps of a B.'], 'ASL B is a flat hand with the thumb folded in.'],
    ['C', { f: 'hhhh', t: 'out', r: -12 }, 'One dominant hand curved into a C.',
      ['Curve the dominant hand into a C, thumb below the fingers.', 'Hold it to the side so the opening of the C faces the viewer.'], 'Same idea as ASL C; it can be made with one hand.'],
    ['D', { two: 'touch', touch: 'index', f: 'hccc', t: 'pinch' }, 'Dominant thumb and index make a half circle against the other upright index finger.',
      ['Hold the non-dominant index finger straight up.', 'Curve the dominant thumb and index into a half circle and place it against that finger to make a D.'], 'ASL D is one hand with the index up.'],
    ['E', { two: 'touch', touch: 'index' }, 'Dominant index finger touches the tip of the other index finger.',
      ['Hold the non-dominant hand open, palm toward you.', 'Touch the tip of its index finger with your dominant index finger.'], 'ASL E is one hand with fingertips resting on the thumb.'],
    ['F', { two: 'cross', f: 'eecc', t: 'tuck', f2: 'eecc' }, 'Two fingers of the dominant hand laid across two fingers of the other hand.',
      ['Hold the non-dominant index and middle fingers out, together.', 'Lay the dominant index and middle fingers across them at a right angle.'], 'ASL F is the one-hand "OK" circle.'],
    ['G', { two: 'stack', f: 'cccc', t: 'tuck', f2: 'cccc' }, 'Dominant fist taps on top of the other fist.',
      ['Make two fists.', 'Place the dominant fist on top of the other and tap it down once.'], 'ASL G points index and thumb sideways.'],
    ['H', { two: 'touch', touch: 'palm', f: 'eeee', t: 'side' }, 'Dominant flat palm brushes across the other palm.',
      ['Hold the non-dominant hand flat, palm up.', 'Brush the dominant flat hand across it from the heel to the fingertips.'], 'ASL H is two fingers pointing sideways.'],
    ['I', { two: 'touch', touch: 'middle' }, 'Dominant index finger touches the tip of the other middle finger.',
      ['Hold the non-dominant hand open, palm toward you.', 'Touch the tip of its middle finger with your dominant index finger.'], 'ASL I raises the little finger.'],
    ['J', { two: 'touch', touch: 'middle', m: 'j' }, 'Dominant index draws a J down the other palm from the middle fingertip.',
      ['Start on the tip of the non-dominant middle finger.', 'Draw a J hook down across the palm with the dominant index finger.'], 'ASL J is drawn in the air with the little finger.'],
    ['K', { two: 'touch', touch: 'index', f: 'hccc' }, 'Bent dominant index rests on the other index finger.',
      ['Hold the non-dominant index finger up.', 'Bend the dominant index and rest its knuckle on the top of that finger to make a K.'], 'ASL K is one hand with the thumb between two fingers.'],
    ['L', { two: 'touch', touch: 'palm', f: 'eccc' }, 'Dominant index finger lies across the other open palm.',
      ['Hold the non-dominant hand open, palm toward you.', 'Lay the dominant index finger flat across the palm.'], 'ASL L is the one-hand L shape.'],
    ['M', { two: 'touch', touch: 'palm', f: 'eeec' }, 'Three dominant fingers placed on the other palm.',
      ['Hold the non-dominant hand flat, palm up or toward you.', 'Place the dominant index, middle and ring fingertips on the palm.'], 'ASL M folds three fingers over the thumb.'],
    ['N', { two: 'touch', touch: 'palm', f: 'eecc' }, 'Two dominant fingers placed on the other palm.',
      ['Hold the non-dominant hand flat.', 'Place the dominant index and middle fingertips on the palm.'], 'ASL N folds two fingers over the thumb.'],
    ['O', { two: 'touch', touch: 'ring' }, 'Dominant index finger touches the tip of the other ring finger.',
      ['Hold the non-dominant hand open, palm toward you.', 'Touch the tip of its ring finger with your dominant index finger.'], 'ASL O is one round hand.'],
    ['P', { two: 'touch', touch: 'index', f: 'peee', t: 'pinch' }, 'Dominant thumb-and-index ring held against the other index finger.',
      ['Hold the non-dominant index finger up.', 'Make a ring with the dominant thumb and index and hold it at the top of that finger, like a P.'], 'ASL P is K pointing down.'],
    ['Q', { two: 'touch', touch: 'edge', f: 'peee', t: 'pinch' }, 'Dominant ring hangs below the other hand like the tail of Q.',
      ['Hold the non-dominant hand flat, palm down.', 'Make a ring with the dominant thumb and index and hold it under the edge of that hand.'], 'ASL Q is G pointing down.'],
    ['R', { two: 'touch', touch: 'palm', f: 'hccc' }, 'Bent dominant index finger curls on the other palm.',
      ['Hold the non-dominant hand flat, palm up.', 'Curl the dominant index finger and rest it on the palm.'], 'ASL R crosses two fingers.'],
    ['S', { two: 'pair', f: 'ccch', t: 'tuck' }, 'The two little fingers hook together.',
      ['Curl both hands loosely.', 'Hook the little finger of one hand around the little finger of the other.'], 'ASL S is one closed fist.'],
    ['T', { two: 'touch', touch: 'edge' }, 'Dominant index tip touches the little-finger edge of the other palm.',
      ['Hold the non-dominant hand flat, palm toward you.', 'Touch the dominant index fingertip to the outer edge of the palm, below the little finger.'], 'ASL T tucks the thumb between two fingers.'],
    ['U', { two: 'touch', touch: 'pinky' }, 'Dominant index finger touches the tip of the other little finger.',
      ['Hold the non-dominant hand open, palm toward you.', 'Touch the tip of its little finger with your dominant index finger.'], 'ASL U holds two fingers up together.'],
    ['V', { two: 'touch', touch: 'palm', f: 'eecc', s: 1 }, 'Dominant V fingers placed on the other palm.',
      ['Hold the non-dominant hand flat.', 'Place the dominant index and middle fingers in a V on the palm.'], 'ASL V is the same V shape made in the air with one hand.'],
    ['W', { two: 'pair', f: 'eeee', t: 'out', s: 1 }, 'Fingers of both hands interlock.',
      ['Spread the fingers of both hands.', 'Slide them together so the fingers interlock like a woven W.'], 'ASL W raises three fingers on one hand.'],
    ['X', { two: 'cross', f: 'eccc', t: 'tuck', f2: 'eccc' }, 'Both index fingers cross to make an X.',
      ['Point both index fingers.', 'Cross them in front of you to form an X.'], 'ASL X is a single hooked index finger.'],
    ['Y', { two: 'touch', touch: 'thumb', f: 'eccc' }, 'Dominant index rests in the V between the other thumb and index.',
      ['Hold the non-dominant hand with thumb and index spread.', 'Rest the dominant index finger in the gap between them to make a Y.'], 'ASL Y stretches the thumb and little finger.'],
    ['Z', { two: 'touch', touch: 'palm', f: 'eccc', m: 'z' }, 'Dominant index draws a Z on or near the other palm.',
      ['Hold the non-dominant hand flat as a writing surface.', 'Draw a Z with the dominant index finger.'], 'ASL Z is drawn in the air.']
  ];
  ISL.forEach(function (r) {
    var L = r[0], oneHand = L === 'C';
    add({
      id: 'isl_' + L.toLowerCase(), word: 'Letter ' + L, chapter: 'isl-alphabet', system: 'ISL', hands: oneHand ? 1 : 2,
      type: r[1].m ? 'motion' : 'static', svg: r[1], handshape: r[2], steps: r[3],
      tip: oneHand ? 'Hold the C to the side of your body at chest height.' : 'Keep both hands inside the camera frame and in front of your chest, not overlapping your face.',
      note: 'Compared with ASL: ' + r[4], speech: letterSpeech(L), check: null,
      keywords: 'isl indian letter fingerspell alphabet two hand ' + L
    });
  });

  // =====================================================================
  // CHAPTER 3 — Numbers (14)
  // =====================================================================
  var NUMS = [
    ['0', 'zero', 'शून्य', 'ಸೊನ್ನೆ', 'பூஜ்ஜியம்', 'సున్నా', 'cero', { f: 'hhhh', t: 'pinch' }, 'All fingertips touch the thumb to make an O.', ['Curve all fingers and the thumb.', 'Touch the fingertips to the thumb tip to form a round 0.'], 'Same shape as the letter O; context tells them apart.', 'spell'],
    ['1', 'one', 'एक', 'ಒಂದು', 'ஒன்று', 'ఒకటి', 'uno', { f: 'eccc', t: 'tuck' }, 'Index finger up, palm facing you.', ['Raise only the index finger.', 'Hold the thumb over the curled fingers.'], 'Keep the thumb tucked so it is not read as L.', 'spell'],
    ['2', 'two', 'दो', 'ಎರಡು', 'இரண்டு', 'రెండు', 'dos', { f: 'eecc', t: 'tuck', s: 1 }, 'Index and middle fingers up and apart.', ['Raise the index and middle fingers in a V.', 'Hold the thumb over the other fingers.'], 'Spread the two fingers clearly.', 'spell'],
    ['3', 'three', 'तीन', 'ಮೂರು', 'மூன்று', 'మూడు', 'tres', { f: 'eecc', t: 'out', s: 1 }, 'Thumb, index and middle fingers out.', ['Raise the index and middle fingers.', 'Stretch the thumb out to the side as the third finger.'], 'In ASL the thumb counts as one of the three fingers.', 'spell'],
    ['4', 'four', 'चार', 'ನಾಲ್ಕು', 'நான்கு', 'నాలుగు', 'cuatro', { f: 'eeee', t: 'tuck', s: 1 }, 'Four fingers up and apart, thumb folded in.', ['Raise all four fingers, spread apart.', 'Fold the thumb across the palm.'], 'Spread the fingers; together they read as B.', 'spell'],
    ['5', 'five', 'पाँच', 'ಐದು', 'ஐந்து', 'ఐదు', 'cinco', { f: 'eeee', t: 'out', s: 1 }, 'All five fingers spread open.', ['Open the hand fully.', 'Spread all five fingers wide, palm toward the viewer.'], 'Hold still; waving the hand reads as "hello".', 'spell'],
    ['6', 'six', 'छह', 'ಆರು', 'ஆறு', 'ఆరు', 'seis', { f: 'eeec', t: 'tuck', s: 1 }, 'Thumb touches the little finger; three fingers up.', ['Raise the index, middle and ring fingers.', 'Touch the thumb tip to the little fingertip.'], 'Same handshape as ASL W.', 'spell'],
    ['7', 'seven', 'सात', 'ಏಳು', 'ஏழு', 'ఏడు', 'siete', { f: 'eepe', t: 'pinch', s: 1 }, 'Thumb touches the ring finger; others up.', ['Raise the index, middle and little fingers.', 'Touch the thumb tip to the ring fingertip.'], 'Keep the touching ring finger visible.', 'spell'],
    ['8', 'eight', 'आठ', 'ಎಂಟು', 'எட்டு', 'ఎనిమిది', 'ocho', { f: 'epee', t: 'pinch', s: 1 }, 'Thumb touches the middle finger; others up.', ['Raise the index, ring and little fingers.', 'Touch the thumb tip to the middle fingertip.'], 'Tilt slightly so the touching fingers are visible.', 'spell'],
    ['9', 'nine', 'नौ', 'ಒಂಬತ್ತು', 'ஒன்பது', 'తొమ్మిది', 'nueve', { f: 'peee', t: 'pinch', s: 1 }, 'Thumb touches the index finger; others up.', ['Raise the middle, ring and little fingers.', 'Touch the thumb tip to the index fingertip in a circle.'], 'Same handshape as the letter F.', 'spell'],
    ['10', 'ten', 'दस', 'ಹತ್ತು', 'பத்து', 'పది', 'diez', { f: 'cccc', t: 'up', m: 'twist' }, 'Thumbs-up hand that shakes or twists slightly.', ['Make a fist with the thumb pointing up.', 'Twist the wrist gently side to side twice.'], 'Keep the twist small and clear.', null],
    ['20', 'twenty', 'बीस', 'ಇಪ್ಪತ್ತು', 'இருபது', 'ఇరవై', 'veinte', { f: 'pccc', t: 'pinch', m: 'tap' }, 'Index finger and thumb tap together twice.', ['Start with the index finger and thumb open (an L).', 'Snap them closed together twice.'], 'Make the tapping small and quick.', null],
    ['50', 'fifty', 'पचास', 'ಐವತ್ತು', 'ஐம்பது', 'యాభై', 'cincuenta', { f: 'eeee', t: 'out', s: 1, m: 'arc' }, 'Sign 5, then 0.', ['Show the number 5 with an open hand.', 'Close it into 0 (an O shape).'], 'Pause briefly between the two parts.', null],
    ['100', 'one hundred', 'सौ', 'ನೂರು', 'நூறு', 'వంద', 'cien', { f: 'hccc', t: 'tuck', m: 'arc' }, 'Sign 1, then C.', ['Show the number 1.', 'Then show the letter C (the Roman numeral for hundred).'], 'Make the C clearly to the side.', null]
  ];
  NUMS.forEach(function (r) {
    var digit = r[0], cap = r[1].charAt(0).toUpperCase() + r[1].slice(1);
    add({
      id: 'num_' + digit, word: digit + ' · ' + cap, chapter: 'numbers', system: 'ASL', hands: 1,
      type: r[7].m ? 'motion' : 'static', svg: r[7], handshape: r[8], steps: r[9], tip: r[10],
      speech: { en: cap + '.', hi: r[2], kn: r[3], ta: r[4], te: r[5], es: r[6].charAt(0).toUpperCase() + r[6].slice(1) + '.' },
      check: r[11] ? { mode: 'spell', id: digit } : null,
      note: 'Indian Sign Language counts 1 to 5 with the fingers too, but 3 is often index, middle and ring; 6 to 10 vary by region.',
      keywords: 'number count digit ' + r[1] + ' ' + digit
    });
  });

  // =====================================================================
  // CHAPTERS 4–8 — phrase signs
  // =====================================================================
  // p(id, word, chapter, system, hands, type, svg, handshape, steps, tip, speech, check, keywords, note)
  function p(id, word, chapter, system, hands, type, svg, handshape, steps, tip, speech, check, keywords, note) {
    return add({ id: id, word: word, chapter: chapter, system: system, hands: hands, type: type, svg: svg, handshape: handshape,
      steps: steps, tip: tip, speech: speech, check: check, keywords: keywords, note: note });
  }
  function S(en, hi, kn, ta, te, es) { return { en: en, hi: hi, kn: kn, ta: ta, te: te, es: es }; }
  var conv = function (id) { return { mode: 'conv', id: id }; };
  var mot = function (id) { return { mode: 'motion', id: id }; };
  var spell = function (id) { return { mode: 'spell', id: id }; };

  // ---------- Chapter 4: Greetings (14) ----------
  var G = 'greetings';
  p('hello', 'Hello', G, 'ASL', 1, 'motion', { f: 'eeee', t: 'side', m: 'forward', loc: 'forehead' }, 'Flat hand salutes outward from the forehead.',
    ['Hold a flat hand, fingers together, with the fingertips near your forehead.', 'Move it outward and away, like a small salute.'],
    'A friendly side-to-side wave also works and the camera reads it as "hello".',
    S('Hello, nice to meet you.', 'नमस्ते, आपसे मिलकर अच्छा लगा।', 'ನಮಸ್ಕಾರ, ನಿಮ್ಮನ್ನು ಭೇಟಿಯಾಗಿ ಸಂತೋಷವಾಯಿತು.', 'வணக்கம், உங்களைச் சந்தித்ததில் மகிழ்ச்சி.', 'నమస్కారం, మిమ్మల్ని కలవడం సంతోషంగా ఉంది.', 'Hola, mucho gusto.'),
    mot('wave'), 'hi hey greet wave namaste');
  p('good_morning', 'Good Morning', G, 'ASL', 2, 'motion', { two: 'stack', f: 'eeee', t: 'side', f2: 'eeee', m: 'up' }, 'GOOD, then MORNING: a flat hand rises like the sun.',
    ['GOOD: touch your fingertips to your chin and move the flat hand forward and down.', 'MORNING: rest the other arm flat across your body; raise the dominant flat hand up from the elbow like the rising sun.'],
    'Do the two parts at chest height so both fit inside the camera frame.',
    S('Good morning.', 'सुप्रभात।', 'ಶುಭೋದಯ.', 'காலை வணக்கம்.', 'శుభోదయం.', 'Buenos días.'), null, 'morning greet');
  p('good_afternoon', 'Good Afternoon', G, 'ASL', 2, 'motion', { two: 'stack', f: 'eeee', t: 'side', f2: 'eeee', r: 30 }, 'GOOD, then AFTERNOON: the forearm tilts like the sun past noon.',
    ['GOOD: fingertips from the chin move forward and down.', 'AFTERNOON: rest the dominant forearm on the back of the other hand and tilt it about 45 degrees forward.'],
    'Keep the tilt slow so it is clearly visible.',
    S('Good afternoon.', 'नमस्कार, शुभ दोपहर।', 'ಶುಭ ಮಧ್ಯಾಹ್ನ.', 'மதிய வணக்கம்.', 'శుభ మధ్యాహ్నం.', 'Buenas tardes.'), null, 'afternoon greet');
  p('good_night', 'Good Night', G, 'ASL', 2, 'motion', { two: 'stack', f: 'hhhh', t: 'side', f2: 'eeee', m: 'down' }, 'GOOD, then NIGHT: a bent hand sets over the other wrist.',
    ['GOOD: fingertips from the chin move forward and down.', 'NIGHT: hold the other arm flat; arc the bent dominant hand down over its wrist like a setting sun.'],
    'Make the setting motion smooth and downward.',
    S('Good night, sleep well.', 'शुभ रात्रि।', 'ಶುಭ ರಾತ್ರಿ.', 'இனிய இரவு வணக்கம்.', 'శుభ రాత్రి.', 'Buenas noches, que descanses.'), null, 'night sleep bye');
  p('goodbye', 'Goodbye', G, 'Universal', 1, 'motion', { f: 'eeee', t: 'out', s: 1, m: 'wave' }, 'Open hand waves, or the fingers fold down and up.',
    ['Raise an open hand, palm facing the other person.', 'Wave side to side, or fold the fingers down and up a few times.'],
    'Wave in front of your shoulder, not your face.',
    S('Goodbye, see you soon.', 'अलविदा, फिर मिलेंगे।', 'ಹೋಗಿ ಬರುತ್ತೇನೆ, ಮತ್ತೆ ಸಿಗೋಣ.', 'போய் வருகிறேன், மீண்டும் சந்திப்போம்.', 'వెళ్ళొస్తాను, మళ్ళీ కలుద్దాం.', 'Adiós, hasta pronto.'), mot('wave'), 'bye see you later leave');
  p('please', 'Please', G, 'ASL', 1, 'motion', { f: 'eeee', t: 'side', m: 'circle', loc: 'chest' }, 'Flat hand circles on the chest.',
    ['Place a flat hand on the centre of your chest.', 'Rub it in a small circle, clockwise.'],
    'For the camera, make the circle in front of your chest so the hand stays in view.',
    S('Please.', 'कृपया।', 'ದಯವಿಟ್ಟು.', 'தயவுசெய்து.', 'దయచేసి.', 'Por favor.'), mot('circle_open'), 'kindly request polite');
  p('thank_you', 'Thank You', G, 'ASL', 1, 'motion', { f: 'eeee', t: 'side', m: 'forward', loc: 'chin' }, 'Fingertips at the chin move forward toward the person.',
    ['Touch the fingertips of a flat hand to your chin.', 'Move the hand forward and slightly down toward the person you are thanking.'],
    'Start high in the frame and push clearly toward the camera.',
    S('Thank you so much, I really appreciate it.', 'बहुत-बहुत धन्यवाद, मैं आपका आभारी हूँ।', 'ತುಂಬಾ ಧನ್ಯವಾದಗಳು.', 'மிக்க நன்றி.', 'చాలా ధన్యవాదాలు.', 'Muchas gracias, te lo agradezco mucho.'), mot('push'), 'thanks grateful dhanyavad shukriya');
  p('sorry', 'Sorry', G, 'ASL', 1, 'motion', { f: 'cccc', t: 'side', m: 'circle', loc: 'chest' }, 'A-hand (fist) circles on the chest.',
    ['Make a fist with the thumb on the side (letter A).', 'Rub it in a circle over your heart.'],
    'Circle in front of your chest so the camera can follow the fist.',
    S('I am sorry.', 'मुझे माफ़ कीजिए।', 'ನನ್ನನ್ನು ಕ್ಷಮಿಸಿ.', 'என்னை மன்னிக்கவும்.', 'నన్ను క్షమించండి.', 'Lo siento.'), mot('circle_fist'), 'apologise apology maaf');
  p('excuse_me', 'Excuse Me', G, 'ASL', 2, 'motion', { two: 'touch', touch: 'palm', f: 'hhhc', m: 'forward' }, 'Bent fingertips brush across the other palm, twice.',
    ['Hold the non-dominant hand flat, palm up.', 'Brush the bent fingertips of the dominant hand across it, forward, two times.'],
    'Keep both hands at chest height and inside the frame.',
    S('Excuse me.', 'माफ़ कीजिए।', 'ಕ್ಷಮಿಸಿ.', 'மன்னிக்கவும்.', 'క్షమించండి.', 'Disculpe.'), null, 'pardon attention');
  p('yes', 'Yes', G, 'ASL', 1, 'motion', { f: 'cccc', t: 'tuck', m: 'nod' }, 'S-hand (fist) nods up and down like a head.',
    ['Make a fist.', 'Bend the wrist up and down, like a head nodding yes.'],
    'Nod the fist two or three times; a thumbs-up also says yes to the camera.',
    S('Yes, that is right.', 'हाँ, सही है।', 'ಹೌದು, ಸರಿ.', 'ஆம், சரி.', 'అవును, సరే.', 'Sí, así es.'), mot('nod_fist'), 'yeah agree haan correct');
  p('no', 'No', G, 'Universal', 1, 'motion', { f: 'eccc', t: 'tuck', m: 'wave' }, 'Index finger wags side to side.',
    ['Raise the index finger.', 'Wag it side to side two or three times.'],
    'ASL NO snaps the index and middle fingers onto the thumb; the camera reads the finger wag.',
    S('No, thank you.', 'नहीं, धन्यवाद।', 'ಇಲ್ಲ, ಧನ್ಯವಾದಗಳು.', 'இல்லை, நன்றி.', 'వద్దు, ధన్యవాదాలు.', 'No, gracias.'), mot('wag'), 'nope disagree nahi', 'ASL form: index and middle fingers close onto the thumb, like a mouth saying "no".');
  p('youre_welcome', "You're Welcome", G, 'ASL', 1, 'motion', { f: 'eeee', t: 'side', m: 'back' }, 'Flat hand sweeps in toward your body.',
    ['Hold a flat hand out to the side, palm up.', 'Sweep it in toward your waist, as if inviting.'],
    'Make a smooth, open sweep within the frame.',
    S('You are welcome.', 'कोई बात नहीं।', 'ಪರವಾಗಿಲ್ಲ.', 'பரவாயில்லை.', 'పర్వాలేదు.', 'De nada.'), null, 'welcome no problem');
  p('nice_to_meet', 'Nice to Meet You', G, 'ASL', 2, 'motion', { two: 'pair', f: 'eccc', t: 'tuck', m: 'together' }, 'NICE (palm slides on palm), MEET (index fingers come together), YOU (point).',
    ['NICE: slide the dominant flat palm across the other palm.', 'MEET: bring two upright index fingers together.', 'YOU: point to the person.'],
    'Keep each part separate and clear.',
    S('Nice to meet you.', 'आपसे मिलकर अच्छा लगा।', 'ನಿಮ್ಮನ್ನು ಭೇಟಿಯಾಗಿ ಸಂತೋಷವಾಯಿತು.', 'உங்களைச் சந்தித்ததில் மகிழ்ச்சி.', 'మిమ్మల్ని కలవడం సంతోషంగా ఉంది.', 'Mucho gusto en conocerte.'), null, 'meet introduce');
  p('my_name_is', 'My Name Is', G, 'ASL', 2, 'motion', { two: 'cross', f: 'eecc', t: 'tuck', f2: 'eecc', m: 'tap' }, 'MY (hand on chest), then NAME (two H-hands tap crosswise).',
    ['MY: place a flat hand on your chest.', 'NAME: tap the middle finger of one H-hand across the index finger of the other H-hand twice.', 'Then fingerspell your name.'],
    'Use Fingerspelling Mode in the translator to spell your name letter by letter.',
    S('My name is', 'मेरा नाम', 'ನನ್ನ ಹೆಸರು', 'என் பெயர்', 'నా పేరు', 'Me llamo'), spell('H'), 'name introduce myself called');

  // ---------- Chapter 5: Daily needs (16) ----------
  var D = 'daily';
  p('water', 'Water', D, 'ASL', 1, 'motion', { f: 'eeec', t: 'tuck', s: 1, loc: 'chin', m: 'tap' }, 'W-hand taps the chin twice.',
    ['Make a W: index, middle and ring fingers up and apart.', 'Tap the index finger against your chin twice.'],
    'Show the W clearly to the camera; it checks the W handshape.',
    S('Excuse me, could I please have some water?', 'माफ़ कीजिए, क्या मुझे थोड़ा पानी मिल सकता है?', 'ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ನೀರು ಕೊಡುತ್ತೀರಾ?', 'தயவுசெய்து கொஞ்சம் தண்ணீர் தருவீர்களா?', 'దయచేసి కొంచెం నీళ్ళు ఇస్తారా?', 'Disculpe, ¿me podría dar un poco de agua?'), spell('W'), 'drink paani neer thirsty');
  p('food', 'Food', D, 'ASL', 1, 'motion', { f: 'pppp', t: 'pinch', loc: 'mouth', m: 'tap' }, 'Flat-O hand taps the lips repeatedly.',
    ['Bring all fingertips together onto the thumb (flat O).', 'Tap the fingertips to your lips a few times.'],
    'Hold the bunched fingertips toward the camera so the shape is clear.',
    S('Could I please have something to eat?', 'क्या मुझे कुछ खाने को मिल सकता है?', 'ದಯವಿಟ್ಟು ಏನಾದರೂ ತಿನ್ನಲು ಕೊಡುತ್ತೀರಾ?', 'தயவுசெய்து சாப்பிட ஏதாவது தருவீர்களா?', 'దయచేసి తినడానికి ఏమైనా ఇస్తారా?', '¿Me podría dar algo de comer, por favor?'), conv('flat_o'), 'eat meal khana snack');
  p('hungry', 'Hungry', D, 'ASL', 1, 'motion', { f: 'hhhh', t: 'out', loc: 'chest', m: 'down' }, 'C-hand moves down the chest to the stomach.',
    ['Make a C-hand, palm facing you.', 'Place it on your upper chest and move it down to your stomach.'],
    'Keep the C open toward you; the camera checks the C handshape.',
    S('I am hungry.', 'मुझे भूख लगी है।', 'ನನಗೆ ಹಸಿವಾಗಿದೆ.', 'எனக்குப் பசிக்கிறது.', 'నాకు ఆకలిగా ఉంది.', 'Tengo hambre.'), spell('C'), 'hunger starving bhookh');
  p('thirsty', 'Thirsty', D, 'ASL', 1, 'motion', { f: 'eccc', t: 'tuck', r: 160, loc: 'throat', m: 'down' }, 'Index fingertip traces down the throat.',
    ['Point the index finger at your throat, just under the chin.', 'Draw it straight down your throat.'],
    'Lift your chin slightly so the motion stays visible.',
    S('I am thirsty.', 'मुझे प्यास लगी है।', 'ನನಗೆ ಬಾಯಾರಿಕೆಯಾಗಿದೆ.', 'எனக்குத் தாகமாக இருக்கிறது.', 'నాకు దాహంగా ఉంది.', 'Tengo sed.'), null, 'thirst drink pyaas');
  p('eat', 'Eat', D, 'ASL', 1, 'motion', { f: 'pppp', t: 'pinch', loc: 'mouth', m: 'tap' }, 'Flat-O hand moves to the mouth once or twice.',
    ['Bunch the fingertips onto the thumb.', 'Bring them to your lips once or twice, as if putting food in your mouth.'],
    'Same handshape as FOOD; one or two taps instead of many.',
    S('I would like to eat now.', 'मुझे अभी खाना है।', 'ನಾನು ಈಗ ಊಟ ಮಾಡಬೇಕು.', 'நான் இப்போது சாப்பிட வேண்டும்.', 'నేను ఇప్పుడు తినాలి.', 'Me gustaría comer ahora.'), conv('flat_o'), 'eating lunch dinner breakfast');
  p('drink', 'Drink', D, 'ASL', 1, 'motion', { f: 'hhhh', t: 'out', loc: 'mouth', m: 'back' }, 'C-hand tilts toward the mouth like a cup.',
    ['Shape your hand as if holding a cup (C-hand).', 'Tilt it toward your mouth as if drinking.'],
    'Keep the cup shape open toward the camera.',
    S('I would like something to drink.', 'मुझे कुछ पीना है।', 'ನನಗೆ ಏನಾದರೂ ಕುಡಿಯಬೇಕು.', 'எனக்கு ஏதாவது குடிக்க வேண்டும்.', 'నాకు ఏదైనా తాగాలి.', 'Quisiera algo de beber.'), spell('C'), 'drinking juice beverage');
  p('tea', 'Tea / Coffee', D, 'ASL', 2, 'motion', { two: 'stack', f: 'peee', t: 'pinch', f2: 'hhhh', m: 'circle' }, 'TEA: F-hand stirs inside an O-hand. COFFEE: fist grinds on fist.',
    ['TEA: make an O with the non-dominant hand like a cup.', 'Dip the dominant F-hand (thumb and index pinched) into it and stir in small circles.'],
    'For COFFEE, circle one fist on top of the other, like grinding beans.',
    S('Could I have a cup of tea, please?', 'क्या मुझे एक कप चाय मिल सकती है?', 'ದಯವಿಟ್ಟು ಒಂದು ಕಪ್ ಚಹಾ ಕೊಡುತ್ತೀರಾ?', 'தயவுசெய்து ஒரு கப் டீ தருவீர்களா?', 'దయచేసి ఒక కప్పు టీ ఇస్తారా?', '¿Me da una taza de té, por favor?'), spell('F'), 'chai coffee cup hot drink');
  p('restroom', 'Restroom / Bathroom', D, 'ASL', 1, 'motion', { f: 'cccc', t: 'between', m: 'shake' }, 'T-hand shakes side to side.',
    ['Make a T: thumb tucked between the index and middle fingers.', 'Shake the hand gently side to side.'],
    'Show the palm side so the thumb is visible between the knuckles.',
    S('Excuse me, where is the restroom?', 'माफ़ कीजिए, शौचालय कहाँ है?', 'ಕ್ಷಮಿಸಿ, ಶೌಚಾಲಯ ಎಲ್ಲಿದೆ?', 'மன்னிக்கவும், கழிவறை எங்கே?', 'క్షమించండి, బాత్రూమ్ ఎక్కడ ఉంది?', 'Disculpe, ¿dónde está el baño?'), spell('T'), 'toilet washroom bathroom loo');
  p('sleep', 'Sleep', D, 'ASL', 1, 'motion', { f: 'eeee', t: 'out', s: 1, loc: 'forehead', m: 'down' }, 'Open hand pulls down over the face and closes, eyes closing.',
    ['Hold an open hand in front of your forehead.', 'Pull it down over your face, closing the fingers into a flat O as your eyes close.'],
    'Do it slowly; resting your cheek on your hands is also understood.',
    S('I need to sleep.', 'मुझे सोना है।', 'ನಾನು ಮಲಗಬೇಕು.', 'நான் தூங்க வேண்டும்.', 'నేను నిద్రపోవాలి.', 'Necesito dormir.'), null, 'rest bed nap neend');
  p('tired', 'Tired', D, 'ASL', 2, 'motion', { two: 'pair', f: 'hhhh', t: 'out', loc: 'chest', m: 'down' }, 'Bent hands on the chest droop down.',
    ['Place the fingertips of both bent hands on your chest.', 'Let them roll down and droop, shoulders relaxing.'],
    'Keep both hands in the frame below your chin.',
    S('I am tired and need some rest.', 'मुझे थकान हो रही है, मुझे थोड़ा आराम चाहिए।', 'ನನಗೆ ಸುಸ್ತಾಗಿದೆ, ಸ್ವಲ್ಪ ವಿಶ್ರಾಂತಿ ಬೇಕು.', 'எனக்குக் களைப்பாக இருக்கிறது, கொஞ்சம் ஓய்வு வேண்டும்.', 'నాకు అలసటగా ఉంది, కొంచెం విశ్రాంతి కావాలి.', 'Necesito descansar un poco.'), null, 'exhausted sleepy weak');
  p('money', 'Money / Pay', D, 'ASL', 2, 'motion', { two: 'touch', touch: 'palm', f: 'pppp', t: 'pinch', m: 'tap' }, 'Flat-O hand taps the other palm.',
    ['Hold the non-dominant hand flat, palm up.', 'Tap the back of a flat-O hand into it twice, like setting down coins.'],
    'PAY: flick the index finger forward off the palm.',
    S('How much do I need to pay?', 'मुझे कितने पैसे देने हैं?', 'ನಾನು ಎಷ್ಟು ಹಣ ಕೊಡಬೇಕು?', 'நான் எவ்வளவு பணம் கொடுக்க வேண்டும்?', 'నేను ఎంత డబ్బు ఇవ్వాలి?', '¿Cuánto tengo que pagar?'), conv('flat_o'), 'pay price cost paisa rupees cash');
  p('bus', 'Bus / Train', D, 'ASL', 2, 'motion', { two: 'cross', f: 'eecc', t: 'tuck', f2: 'eecc', m: 'back' }, 'TRAIN: two fingers slide along two fingers. BUS: B-hands one behind the other.',
    ['TRAIN: hold both H-hands (two fingers out); slide the dominant fingers back and forth along the other two.', 'BUS: place one B-hand behind the other and pull it back, showing a long vehicle.'],
    'Keep the sliding motion slow and horizontal.',
    S('Where can I catch the bus?', 'बस कहाँ से मिलेगी?', 'ಬಸ್ ಎಲ್ಲಿ ಸಿಗುತ್ತದೆ?', 'பேருந்து எங்கே கிடைக்கும்?', 'బస్సు ఎక్కడ దొరుకుతుంది?', '¿Dónde puedo tomar el autobús?'), null, 'train travel transport metro station');
  p('direction', 'Direction / Where', D, 'ASL', 1, 'motion', { f: 'eccc', t: 'tuck', m: 'wave' }, 'Index finger up, shakes side to side.',
    ['Raise the index finger, palm facing out.', 'Shake it side to side a few times with a questioning face.'],
    'Raise your eyebrows; in ASL the face shows it is a question.',
    S('Excuse me, which way should I go?', 'माफ़ कीजिए, मुझे किस तरफ़ जाना चाहिए?', 'ಕ್ಷಮಿಸಿ, ನಾನು ಯಾವ ಕಡೆ ಹೋಗಬೇಕು?', 'மன்னிக்கவும், நான் எந்தப் பக்கம் போக வேண்டும்?', 'క్షమించండి, నేను ఏ వైపు వెళ్ళాలి?', 'Disculpe, ¿hacia dónde debo ir?'), mot('wag'), 'way route location lost kahan');
  p('home', 'Home', D, 'ASL', 1, 'motion', { f: 'pppp', t: 'pinch', loc: 'cheek', m: 'arc' }, 'Flat-O hand touches near the mouth, then near the ear.',
    ['Bunch the fingertips onto the thumb (flat O).', 'Touch the side of your mouth, then move to your cheek near the ear.'],
    'Turn your head slightly so the camera sees both touches.',
    S('I want to go home.', 'मुझे घर जाना है।', 'ನಾನು ಮನೆಗೆ ಹೋಗಬೇಕು.', 'நான் வீட்டுக்குப் போக வேண்டும்.', 'నేను ఇంటికి వెళ్ళాలి.', 'Quiero ir a casa.'), conv('flat_o'), 'house ghar return');
  p('more', 'More', D, 'ASL', 2, 'motion', { two: 'pair', f: 'pppp', t: 'pinch', m: 'tap' }, 'Two flat-O hands tap their fingertips together.',
    ['Bunch the fingertips of both hands (flat O).', 'Tap the fingertips of the two hands together two or three times.'],
    'Tap in the middle of the frame so the camera sees both hands meet.',
    S('A little more, please.', 'थोड़ा और, कृपया।', 'ದಯವಿಟ್ಟು ಇನ್ನೂ ಸ್ವಲ್ಪ.', 'தயவுசெய்து இன்னும் கொஞ்சம்.', 'దయచేసి ఇంకొంచెం.', 'Un poco más, por favor.'), mot('tap'), 'again extra aur');
  p('finished', 'Finished / Done', D, 'ASL', 2, 'motion', { two: 'pair', f: 'eeee', t: 'out', s: 1, m: 'apart' }, 'Two open hands flip outward and apart.',
    ['Hold both open hands in front of you, palms toward you.', 'Flip them outward and sweep them apart.'],
    'Start with the hands close together so the sweep apart is clear.',
    S('All done, thank you.', 'हो गया, धन्यवाद।', 'ಮುಗಿಯಿತು, ಧನ್ಯವಾದಗಳು.', 'முடிந்தது, நன்றி.', 'అయిపోయింది, ధన్యవాదాలు.', 'Ya terminé, gracias.'), mot('apart'), 'done complete over enough bas');

  // ---------- Chapter 6: Health & safety (14) ----------
  var H = 'health';
  p('help', 'Help', H, 'ASL', 2, 'motion', { two: 'stack', f: 'cccc', t: 'up', f2: 'eeee', t2: 'side', m: 'up' }, 'Thumbs-up fist rests on the other flat palm; both lift.',
    ['Make a fist with the thumb up and rest it on your other flat palm.', 'Lift both hands up together.'],
    'The camera recognises the thumbs-up fist resting on an open palm.',
    S('Excuse me, could you please help me?', 'माफ़ कीजिए, क्या आप मेरी मदद कर सकते हैं?', 'ಕ್ಷಮಿಸಿ, ದಯವಿಟ್ಟು ನನಗೆ ಸಹಾಯ ಮಾಡುತ್ತೀರಾ?', 'மன்னிக்கவும், தயவுசெய்து எனக்கு உதவுவீர்களா?', 'క్షమించండి, దయచేసి నాకు సహాయం చేస్తారా?', 'Disculpe, ¿me podría ayudar, por favor?'), conv('help_asl'), 'assist support madad sahayam');
  p('emergency', 'Emergency', H, 'ASL', 1, 'motion', { f: 'hhhh', t: 'tuck', m: 'shake' }, 'E-hand (or fist) shakes quickly side to side.',
    ['Make the letter E (or a fist).', 'Shake it quickly side to side at shoulder height.'],
    'Shake firmly so the camera sees the fast movement.',
    S('This is an emergency. Please help me.', 'यह आपातकाल है। कृपया मेरी मदद कीजिए।', 'ಇದು ತುರ್ತು ಪರಿಸ್ಥಿತಿ. ದಯವಿಟ್ಟು ನನಗೆ ಸಹಾಯ ಮಾಡಿ.', 'இது அவசரம். தயவுசெய்து எனக்கு உதவுங்கள்.', 'ఇది అత్యవసరం. దయచేసి నాకు సహాయం చేయండి.', 'Es una emergencia. Por favor, ayúdeme.'), mot('shake_fist'), 'urgent sos danger accident');
  p('doctor', 'Doctor', H, 'ASL', 2, 'motion', { two: 'touch', touch: 'back', f: 'hhhc', m: 'tap' }, 'Fingertips tap the inside of the other wrist, like checking a pulse.',
    ['Turn the non-dominant hand palm up.', 'Tap your fingertips (or an M or D handshape) on the inside of that wrist twice.'],
    'Keep the wrist facing the camera so the tap is visible.',
    S('I need a doctor, please.', 'मुझे डॉक्टर की ज़रूरत है।', 'ನನಗೆ ವೈದ್ಯರು ಬೇಕು.', 'எனக்கு ஒரு மருத்துவர் வேண்டும்.', 'నాకు డాక్టర్ కావాలి.', 'Necesito un médico, por favor.'), null, 'physician medical nurse clinic');
  p('hospital', 'Hospital', H, 'ASL', 1, 'motion', { f: 'eecc', t: 'tuck', loc: 'shoulder', m: 'down' }, 'H-hand draws a cross on the upper arm.',
    ['Make an H-hand (index and middle together).', 'Draw a small cross on your upper arm: down, then across.'],
    'Turn the arm a little toward the camera.',
    S('Please take me to the hospital.', 'कृपया मुझे अस्पताल ले चलिए।', 'ದಯವಿಟ್ಟು ನನ್ನನ್ನು ಆಸ್ಪತ್ರೆಗೆ ಕರೆದುಕೊಂಡು ಹೋಗಿ.', 'தயவுசெய்து என்னை மருத்துவமனைக்கு அழைத்துச் செல்லுங்கள்.', 'దయచేసి నన్ను ఆసుపత్రికి తీసుకెళ్ళండి.', 'Por favor, lléveme al hospital.'), spell('U'), 'clinic aspatal admit');
  p('medicine', 'Medicine', H, 'ASL', 2, 'motion', { two: 'touch', touch: 'palm', f: 'ceee', m: 'circle' }, 'Bent middle finger circles in the other palm.',
    ['Hold the non-dominant hand flat, palm up.', 'Rub the tip of the dominant bent middle finger in small circles on that palm, like grinding medicine.'],
    'Keep the palm facing up toward the camera.',
    S('I need my medicine.', 'मुझे मेरी दवा चाहिए।', 'ನನಗೆ ನನ್ನ ಔಷಧಿ ಬೇಕು.', 'எனக்கு என் மருந்து வேண்டும்.', 'నాకు నా మందు కావాలి.', 'Necesito mi medicina.'), null, 'tablet pill dawai medication');
  p('pain', 'Pain / Hurt', H, 'ASL', 2, 'motion', { two: 'pair', f: 'eccc', t: 'tuck', m: 'together' }, 'Two index fingers point at each other and jab or twist.',
    ['Point both index fingers toward each other.', 'Jab them toward each other (or twist) near the place that hurts.'],
    'The camera recognises two index fingers pointing tip to tip.',
    S('I am in pain. It hurts here.', 'मुझे दर्द हो रहा है। यहाँ दर्द है।', 'ನನಗೆ ನೋವಾಗುತ್ತಿದೆ. ಇಲ್ಲಿ ನೋವಿದೆ.', 'எனக்கு வலிக்கிறது. இங்கே வலிக்கிறது.', 'నాకు నొప్పిగా ఉంది. ఇక్కడ నొప్పి ఉంది.', 'Tengo dolor. Me duele aquí.'), conv('pain'), 'hurt ache dard injury');
  p('ambulance', 'Call Ambulance', H, 'ASL', 1, 'motion', { f: 'hhhh', t: 'out', s: 1, loc: 'head', m: 'twist' }, 'CALL (Y-hand at the ear), then a claw hand twists above the head like a siren light.',
    ['CALL: hold a Y-hand to your ear like a phone.', 'AMBULANCE: raise a claw hand above your head and twist it like a flashing light.'],
    'Keep the hand above your head inside the frame.',
    S('Please call an ambulance.', 'कृपया एम्बुलेंस बुलाइए।', 'ದಯವಿಟ್ಟು ಆಂಬುಲೆನ್ಸ್ ಕರೆಯಿರಿ.', 'தயவுசெய்து ஆம்புலன்ஸை அழையுங்கள்.', 'దయచేసి అంబులెన్స్‌ని పిలవండి.', 'Por favor, llame a una ambulancia.'), null, 'ambulance 108 112 emergency');
  p('police', 'Call Police', H, 'ASL', 1, 'motion', { f: 'hhhh', t: 'out', loc: 'chest', m: 'tap' }, 'CALL, then a C-hand taps the chest like a badge.',
    ['CALL: Y-hand at the ear.', 'POLICE: tap a C-hand on the left side of your chest, where a badge sits.'],
    'Hold the C-hand still for a moment so the camera sees it.',
    S('Please call the police.', 'कृपया पुलिस को बुलाइए।', 'ದಯವಿಟ್ಟು ಪೊಲೀಸರನ್ನು ಕರೆಯಿರಿ.', 'தயவுசெய்து காவல்துறையை அழையுங்கள்.', 'దయచేసి పోలీసులను పిలవండి.', 'Por favor, llame a la policía.'), spell('C'), 'police 100 112 theft danger');
  p('allergy', 'Allergy', H, 'ASL', 2, 'motion', { two: 'pair', f: 'eccc', t: 'tuck', loc: 'nose', m: 'apart' }, 'Index touches the nose, then both index fingers pull apart.',
    ['Touch your nose with the index finger.', 'Bring it down beside the other index finger, then pull both apart (OPPOSITE).'],
    'Pull the fingers apart slowly and widely.',
    S('I have an allergy. Please be careful.', 'मुझे एलर्जी है। कृपया ध्यान रखिए।', 'ನನಗೆ ಅಲರ್ಜಿ ಇದೆ. ದಯವಿಟ್ಟು ಎಚ್ಚರವಾಗಿರಿ.', 'எனக்கு ஒவ்வாமை இருக்கிறது. தயவுசெய்து கவனமாக இருங்கள்.', 'నాకు అలెర్జీ ఉంది. దయచేసి జాగ్రత్తగా ఉండండి.', 'Tengo una alergia. Por favor, tenga cuidado.'), null, 'allergic reaction peanut');
  p('dizzy', 'Dizzy / Unwell', H, 'ASL', 1, 'motion', { f: 'hhhh', t: 'out', s: 1, loc: 'forehead', m: 'circle' }, 'Claw hand circles in front of the forehead.',
    ['Make a claw hand (fingers bent and spread).', 'Circle it in front of your forehead, like the room spinning.'],
    'SICK: middle finger touches the forehead while the other middle finger touches the stomach.',
    S('I feel dizzy and unwell.', 'मुझे चक्कर आ रहे हैं और तबीयत ठीक नहीं है।', 'ನನಗೆ ತಲೆ ಸುತ್ತುತ್ತಿದೆ, ಹುಷಾರಿಲ್ಲ.', 'எனக்குத் தலை சுற்றுகிறது, உடம்பு சரியில்லை.', 'నాకు కళ్ళు తిరుగుతున్నాయి, ఒంట్లో బాగోలేదు.', 'Siento mareo y me encuentro mal.'), null, 'sick ill fever unwell chakkar');
  p('breathe', 'Breathe / Asthma', H, 'ASL', 2, 'motion', { two: 'pair', f: 'eeee', t: 'side', loc: 'chest', m: 'forward' }, 'Both flat hands on the chest move out and in with the breath.',
    ['Place both flat hands on your chest.', 'Move them out and back in, like a chest rising and falling.'],
    'For asthma, fingerspell A-S-T-H-M-A or point to your inhaler.',
    S('I cannot breathe properly.', 'मुझे ठीक से साँस नहीं आ रही है।', 'ನನಗೆ ಸರಿಯಾಗಿ ಉಸಿರಾಡಲು ಆಗುತ್ತಿಲ್ಲ.', 'என்னால் சரியாக மூச்சு விட முடியவில்லை.', 'నాకు సరిగ్గా ఊపిరి ఆడటం లేదు.', 'No puedo respirar bien.'), null, 'breath breathing inhaler asthma saans');
  p('wait', 'Wait', H, 'Universal', 1, 'static', { f: 'eccc', t: 'tuck' }, 'Index finger raised: "one moment".',
    ['Raise one index finger toward the person.', 'Hold it still for a moment.'],
    'ASL WAIT: both hands palms up, fingers wiggling. The camera reads the raised index finger.',
    S('Just a moment, please.', 'बस एक पल, कृपया।', 'ದಯವಿಟ್ಟು ಒಂದು ಕ್ಷಣ.', 'தயவுசெய்து ஒரு நிமிடம்.', 'దయచేసి ఒక్క క్షణం.', 'Un momento, por favor.'), conv('index_up'), 'hold on moment ruko minute');
  p('stop', 'Stop', H, 'Universal', 1, 'static', { f: 'eeee', t: 'side' }, 'Flat hand, fingers together, palm facing out.',
    ['Raise a flat hand with the fingers pressed together.', 'Face the palm toward the person and hold it still.'],
    'ASL STOP chops the flat hand down onto the other palm. Keep fingers together so it is not read as "hello".',
    S('Please stop.', 'कृपया रुकिए।', 'ದಯವಿಟ್ಟು ನಿಲ್ಲಿಸಿ.', 'தயவுசெய்து நிறுத்துங்கள்.', 'దయచేసి ఆపండి.', 'Por favor, pare.'), conv('flat_stop'), 'halt stop no more bas');
  p('okay', 'I Am Safe / Okay', H, 'Universal', 1, 'static', { f: 'peee', t: 'pinch', s: 1 }, 'Thumb and index make a circle, other fingers up.',
    ['Touch the thumb tip to the index fingertip.', 'Raise the other three fingers.'],
    'ASL FINE: the thumb of an open hand taps the chest.',
    S('I am okay, thank you.', 'मैं ठीक हूँ, धन्यवाद।', 'ನಾನು ಚೆನ್ನಾಗಿದ್ದೇನೆ, ಧನ್ಯವಾದಗಳು.', 'நான் நலமாக இருக்கிறேன், நன்றி.', 'నేను బాగానే ఉన్నాను, ధన్యవాదాలు.', 'Estoy bien, gracias.'), conv('ok'), 'fine safe alright theek');

  // ---------- Chapter 7: People & places (12) ----------
  var PP = 'people';
  p('mother', 'Mother', PP, 'ASL', 1, 'motion', { f: 'eeee', t: 'out', s: 1, loc: 'chin', m: 'tap' }, 'Open 5-hand, thumb taps the chin.',
    ['Spread all five fingers.', 'Tap your thumb on your chin twice.'],
    'The camera checks the open five-finger hand.',
    S('This is my mother.', 'यह मेरी माँ हैं।', 'ಇವರು ನನ್ನ ತಾಯಿ.', 'இவர் என் அம்மா.', 'ఈమె మా అమ్మ.', 'Ella es mi madre.'), conv('open_palm'), 'mom mum maa amma');
  p('father', 'Father', PP, 'ASL', 1, 'motion', { f: 'eeee', t: 'out', s: 1, loc: 'forehead', m: 'tap' }, 'Open 5-hand, thumb taps the forehead.',
    ['Spread all five fingers.', 'Tap your thumb on your forehead twice.'],
    'Male signs are made at the forehead, female signs at the chin.',
    S('This is my father.', 'ये मेरे पिताजी हैं।', 'ಇವರು ನನ್ನ ತಂದೆ.', 'இவர் என் அப்பா.', 'ఈయన మా నాన్న.', 'Él es mi padre.'), conv('open_palm'), 'dad papa appa pitaji');
  p('family', 'Family', PP, 'ASL', 2, 'motion', { two: 'pair', f: 'peee', t: 'pinch', s: 1, m: 'circle' }, 'Two F-hands circle outward until the little fingers meet.',
    ['Make F with both hands, touching at the index fingers.', 'Circle them outward and around until the little fingers meet, drawing a group.'],
    'Make the circle wide and in front of your chest.',
    S('This is my family.', 'यह मेरा परिवार है।', 'ಇದು ನನ್ನ ಕುಟುಂಬ.', 'இது என் குடும்பம்.', 'ఇది నా కుటుంబం.', 'Esta es mi familia.'), spell('F'), 'parivar relatives');
  p('friend', 'Friend', PP, 'ASL', 2, 'motion', { two: 'cross', f: 'hccc', t: 'tuck', f2: 'hccc', m: 'twist' }, 'Hooked index fingers link, then swap.',
    ['Hook your index finger over the other hooked index finger.', 'Flip and hook them the other way round.'],
    'Keep the hooked fingers in the middle of the frame.',
    S('This is my friend.', 'ये मेरे दोस्त हैं।', 'ಇವರು ನನ್ನ ಸ್ನೇಹಿತರು.', 'இவர் என் நண்பர்.', 'వీరు నా స్నేహితులు.', 'Le presento a mi amigo.'), null, 'dost buddy mate');
  p('teacher', 'Teacher', PP, 'ASL', 2, 'motion', { two: 'pair', f: 'pppp', t: 'pinch', loc: 'temple', m: 'forward' }, 'Flat-O hands at the temples move forward, then the person marker.',
    ['Hold both flat-O hands near your temples.', 'Move them forward twice (TEACH).', 'Then slide flat hands down your sides (PERSON).'],
    'Keep the hands at head height but inside the frame.',
    S('I need to speak with my teacher.', 'मुझे अपने शिक्षक से बात करनी है।', 'ನಾನು ನನ್ನ ಶಿಕ್ಷಕರ ಜೊತೆ ಮಾತನಾಡಬೇಕು.', 'நான் என் ஆசிரியரிடம் பேச வேண்டும்.', 'నేను మా టీచర్‌తో మాట్లాడాలి.', 'Necesito hablar con mi profesor.'), conv('flat_o'), 'sir madam school class guru');
  p('student', 'Student', PP, 'ASL', 2, 'motion', { two: 'touch', touch: 'palm', f: 'pppp', t: 'pinch', loc: 'forehead', m: 'up' }, 'Grab from the palm up to the forehead (LEARN), then the person marker.',
    ['Pick up imaginary knowledge from the flat palm with a flat-O hand.', 'Bring it to your forehead, then slide flat hands down your sides.'],
    'Do it slowly so the lift is visible.',
    S('I am a student.', 'मैं एक विद्यार्थी हूँ।', 'ನಾನು ವಿದ್ಯಾರ್ಥಿ.', 'நான் ஒரு மாணவர்.', 'నేను చదువుకుంటున్నాను.', 'Soy estudiante.'), null, 'pupil learner school college');
  p('man', 'Man', PP, 'ASL', 1, 'motion', { f: 'eeee', t: 'out', s: 1, loc: 'forehead', m: 'down' }, 'Thumb of a 5-hand touches the forehead, then the chest.',
    ['Touch the thumb of an open 5-hand to your forehead.', 'Move it down to touch your chest.'],
    'Keep the movement smooth from head to chest.',
    S('Please ask that man.', 'कृपया उस आदमी से पूछिए।', 'ದಯವಿಟ್ಟು ಆ ವ್ಯಕ್ತಿಯನ್ನು ಕೇಳಿ.', 'தயவுசெய்து அந்த மனிதரிடம் கேளுங்கள்.', 'దయచేసి ఆ వ్యక్తిని అడగండి.', 'Por favor, pregúntele a ese hombre.'), conv('open_palm'), 'male gentleman boy');
  p('woman', 'Woman', PP, 'ASL', 1, 'motion', { f: 'eeee', t: 'out', s: 1, loc: 'chin', m: 'down' }, 'Thumb of a 5-hand touches the chin, then the chest.',
    ['Touch the thumb of an open 5-hand to your chin.', 'Move it down to touch your chest.'],
    'Keep the movement smooth from chin to chest.',
    S('Please ask that woman.', 'कृपया उन महिला से पूछिए।', 'ದಯವಿಟ್ಟು ಆ ಮಹಿಳೆಯನ್ನು ಕೇಳಿ.', 'தயவுசெய்து அந்தப் பெண்ணிடம் கேளுங்கள்.', 'దయచేసి ఆ మహిళను అడగండి.', 'Por favor, pregúntele a esa mujer.'), conv('open_palm'), 'female lady girl');
  p('child', 'Child', PP, 'ASL', 1, 'motion', { f: 'eeee', t: 'side', r: -90, m: 'tap' }, 'Flat hand, palm down, pats at a child’s height.',
    ['Hold a flat hand palm down at waist height.', 'Pat downward gently, as if on a small child’s head.'],
    'Lower the camera or step back so the hand stays in view.',
    S('I cannot find my child. Please help.', 'मुझे मेरा बच्चा नहीं मिल रहा है। कृपया मदद कीजिए।', 'ನನ್ನ ಮಗು ಸಿಗುತ್ತಿಲ್ಲ. ದಯವಿಟ್ಟು ಸಹಾಯ ಮಾಡಿ.', 'என் குழந்தையைக் காணவில்லை. தயவுசெய்து உதவுங்கள்.', 'నా బిడ్డ కనిపించడం లేదు. దయచేసి సహాయం చేయండి.', 'No encuentro a mi hijo. Por favor, ayúdeme.'), null, 'kid baby son daughter bachcha lost');
  p('school', 'College / School', PP, 'ASL', 2, 'motion', { two: 'stack', f: 'eeee', t: 'side', f2: 'eeee', m: 'tap' }, 'SCHOOL: flat palms clap twice. COLLEGE: clap, then spiral up.',
    ['SCHOOL: clap the dominant flat palm down on the other palm twice.', 'COLLEGE: clap once, then circle the top hand up and away.'],
    'Keep both palms in front of your chest.',
    S('I need to go to college.', 'मुझे कॉलेज जाना है।', 'ನಾನು ಕಾಲೇಜಿಗೆ ಹೋಗಬೇಕು.', 'நான் கல்லூரிக்குப் போக வேண்டும்.', 'నేను కాలేజీకి వెళ్ళాలి.', 'Necesito ir a la universidad.'), null, 'college university class school');
  p('work', 'Work / Office', PP, 'ASL', 2, 'motion', { two: 'stack', f: 'cccc', t: 'tuck', f2: 'cccc', m: 'tap' }, 'Dominant fist taps the back of the other fist’s wrist.',
    ['Make two fists, palms down.', 'Tap the dominant fist on the back of the other wrist twice.'],
    'The camera recognises two fists in view.',
    S('I need to go to work.', 'मुझे काम पर जाना है।', 'ನಾನು ಕೆಲಸಕ್ಕೆ ಹೋಗಬೇಕು.', 'நான் வேலைக்குப் போக வேண்டும்.', 'నేను పనికి వెళ్ళాలి.', 'Necesito ir al trabajo.'), conv('both_fists'), 'job office kaam duty');
  p('phone', 'Phone / Call', PP, 'Universal', 1, 'static', { f: 'ccce', t: 'out', s: 1, loc: 'ear' }, 'Y-hand held at the ear like a phone.',
    ['Stretch out the thumb and little finger (Y-hand).', 'Hold it beside your ear like a phone.'],
    'Turn slightly so the camera sees the thumb and little finger.',
    S('Could you please make a phone call for me?', 'क्या आप मेरे लिए एक फ़ोन कर सकते हैं?', 'ದಯವಿಟ್ಟು ನನಗಾಗಿ ಒಂದು ಫೋನ್ ಮಾಡುತ್ತೀರಾ?', 'தயவுசெய்து எனக்காக ஒரு போன் செய்வீர்களா?', 'దయచేసి నా కోసం ఒక ఫోన్ చేస్తారా?', '¿Podría hacer una llamada por mí, por favor?'), conv('call_me'), 'call mobile telephone ring');

  // ---------- Chapter 8: Feelings & questions (14) ----------
  var F = 'feelings';
  p('happy', 'Happy', F, 'ASL', 1, 'motion', { f: 'eeee', t: 'side', loc: 'chest', m: 'up' }, 'Flat hand brushes up the chest in small circles.',
    ['Place a flat hand on your chest.', 'Brush it upward in small circles, with a smile.'],
    'Your face matters: smile while signing.',
    S('I am very happy.', 'मैं बहुत ख़ुश हूँ।', 'ನನಗೆ ತುಂಬಾ ಸಂತೋಷವಾಗಿದೆ.', 'நான் மிகவும் மகிழ்ச்சியாக இருக்கிறேன்.', 'నాకు చాలా సంతోషంగా ఉంది.', 'Estoy muy feliz.'), null, 'glad joy khush');
  p('sad', 'Sad', F, 'ASL', 2, 'motion', { two: 'pair', f: 'eeee', t: 'out', s: 1, loc: 'forehead', m: 'down' }, 'Two open hands slide down in front of the face.',
    ['Hold both open hands in front of your face, palms toward you.', 'Slide them slowly down, with a sad face.'],
    'The camera checks the two open hands.',
    S('I am feeling sad.', 'मैं उदास हूँ।', 'ನನಗೆ ಬೇಸರವಾಗಿದೆ.', 'எனக்கு வருத்தமாக இருக்கிறது.', 'నాకు బాధగా ఉంది.', 'Me siento triste.'), conv('both_open'), 'unhappy upset udaas');
  p('scared', 'Scared', F, 'ASL', 2, 'motion', { two: 'pair', f: 'eeee', t: 'out', s: 1, loc: 'chest', m: 'together' }, 'Two fists burst open toward the chest, startled.',
    ['Hold two fists at your sides.', 'Snap them open toward your chest, fingers spread, as if startled.'],
    'Make the opening quick and sharp.',
    S('I am scared.', 'मुझे डर लग रहा है।', 'ನನಗೆ ಭಯವಾಗುತ್ತಿದೆ.', 'எனக்குப் பயமாக இருக்கிறது.', 'నాకు భయంగా ఉంది.', 'Tengo miedo.'), null, 'afraid fear frightened dar');
  p('confused', 'Confused', F, 'ASL', 2, 'motion', { two: 'stack', f: 'hhhh', t: 'out', s: 1, f2: 'hhhh', loc: 'forehead', m: 'circle' }, 'Index at the forehead, then two claw hands circle over each other.',
    ['Touch your forehead with the index finger (THINK).', 'Circle two claw hands over each other in opposite directions (MIXED UP).'],
    'Keep the claw hands in front of your chest.',
    S('I am confused. Could you explain again?', 'मैं उलझन में हूँ। क्या आप फिर से समझा सकते हैं?', 'ನನಗೆ ಗೊಂದಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ವಿವರಿಸುತ್ತೀರಾ?', 'எனக்குக் குழப்பமாக இருக்கிறது. மீண்டும் விளக்குவீர்களா?', 'నాకు అయోమయంగా ఉంది. దయచేసి మళ్ళీ వివరిస్తారా?', 'No lo tengo claro. ¿Me lo puede explicar otra vez?'), null, 'confusion puzzled unclear');
  p('understand', 'Understand', F, 'ASL', 1, 'motion', { f: 'eccc', t: 'tuck', loc: 'temple', m: 'flick' }, 'Fist at the temple, index finger flicks up.',
    ['Hold a fist beside your temple.', 'Flick the index finger up, like a light turning on.'],
    'Keep the fist beside your head, not in front of your face.',
    S('I understand.', 'मुझे समझ आ गया।', 'ನನಗೆ ಅರ್ಥವಾಯಿತು.', 'எனக்குப் புரிந்தது.', 'నాకు అర్థమైంది.', 'Entiendo.'), null, 'got it clear samajh');
  p('dont_understand', "Don't Understand", F, 'ASL', 1, 'motion', { f: 'eccc', t: 'tuck', loc: 'temple', m: 'shake' }, 'UNDERSTAND with a head shake.',
    ['Make UNDERSTAND at the temple.', 'Shake your head at the same time.'],
    'The head shake is part of the sign; keep your face visible.',
    S('Sorry, I do not understand.', 'माफ़ कीजिए, मुझे समझ नहीं आया।', 'ಕ್ಷಮಿಸಿ, ನನಗೆ ಅರ್ಥವಾಗಲಿಲ್ಲ.', 'மன்னிக்கவும், எனக்குப் புரியவில்லை.', 'క్షమించండి, నాకు అర్థం కాలేదు.', 'Perdón, no entiendo.'), null, 'not understand unclear confused');
  p('repeat', 'Repeat Please', F, 'ASL', 2, 'motion', { two: 'touch', touch: 'palm', f: 'hhhh', m: 'arc' }, 'Bent hand arcs over and lands in the other palm (AGAIN).',
    ['Hold the non-dominant hand flat, palm up.', 'Arc the bent dominant hand over and land its fingertips in the palm.'],
    'Add PLEASE (circle on the chest) to be polite.',
    S('Could you please repeat that?', 'क्या आप कृपया फिर से कह सकते हैं?', 'ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ ಹೇಳುತ್ತೀರಾ?', 'தயவுசெய்து மீண்டும் சொல்வீர்களா?', 'దయచేసి మళ్ళీ చెప్తారా?', '¿Puede repetirlo, por favor?'), null, 'again repeat once more dobara');
  p('slow', 'Speak Slowly', F, 'ASL', 2, 'motion', { two: 'touch', touch: 'back', f: 'eeee', t: 'side', m: 'up' }, 'Dominant hand slowly strokes up the back of the other hand.',
    ['Hold the non-dominant hand palm down.', 'Slowly draw the dominant flat hand up its back toward the wrist.'],
    'Move slowly; the speed is the meaning.',
    S('Please speak slowly.', 'कृपया धीरे बोलिए।', 'ದಯವಿಟ್ಟು ನಿಧಾನವಾಗಿ ಮಾತನಾಡಿ.', 'தயவுசெய்து மெதுவாகப் பேசுங்கள்.', 'దయచేసి నెమ్మదిగా మాట్లాడండి.', 'Por favor, hable más despacio.'), null, 'slowly slow down dheere');
  p('who', 'Who', F, 'ASL', 1, 'motion', { f: 'eccc', t: 'out', loc: 'chin', m: 'wiggle' }, 'L-hand thumb on the chin, index finger bends.',
    ['Place the thumb of an L-hand on your chin.', 'Bend the index finger up and down twice, with eyebrows down.'],
    'The camera checks the L handshape.',
    S('Who is it?', 'कौन है?', 'ಯಾರು?', 'யார் அது?', 'ఎవరు?', '¿Quién es?'), spell('L'), 'who person kaun');
  p('what', 'What', F, 'ASL', 2, 'motion', { two: 'pair', f: 'eeee', t: 'out', s: 1, m: 'shake' }, 'Both palms up, shaking slightly side to side.',
    ['Hold both open hands in front of you, palms up.', 'Shake them gently side to side with a questioning face.'],
    'The camera checks the two open hands.',
    S('What happened?', 'क्या हुआ?', 'ಏನಾಯಿತು?', 'என்ன ஆச்சு?', 'ఏమైంది?', '¿Qué pasó?'), conv('both_open'), 'what kya question');
  p('when', 'When', F, 'ASL', 2, 'motion', { two: 'pair', f: 'eccc', t: 'tuck', m: 'circle' }, 'Index finger circles the other index tip, then lands on it.',
    ['Hold the non-dominant index finger up.', 'Circle the dominant index around it once and touch the tips together.'],
    'Keep both index fingers in the middle of the frame.',
    S('When is it?', 'कब?', 'ಯಾವಾಗ?', 'எப்போது?', 'ఎప్పుడు?', '¿Cuándo?'), null, 'time kab');
  p('where_q', 'Where', F, 'ASL', 1, 'motion', { f: 'eccc', t: 'tuck', m: 'wave' }, 'Index finger up, shakes side to side.',
    ['Raise the index finger, palm out.', 'Shake it side to side with eyebrows down.'],
    'The camera reads the finger shake.',
    S('Where is it?', 'कहाँ है?', 'ಎಲ್ಲಿದೆ?', 'எங்கே இருக்கிறது?', 'ఎక్కడ ఉంది?', '¿Dónde está?'), mot('wag'), 'where place kahan');
  p('why', 'Why', F, 'ASL', 1, 'motion', { f: 'ccce', t: 'out', s: 1, loc: 'forehead', m: 'forward' }, 'Fingertips touch the forehead and pull out into a Y-hand.',
    ['Touch your fingertips to your forehead.', 'Pull the hand away, changing it into a Y-hand.'],
    'The camera checks the Y handshape at the end.',
    S('Why?', 'क्यों?', 'ಯಾಕೆ?', 'ஏன்?', 'ఎందుకు?', '¿Por qué?'), spell('Y'), 'why reason kyon');
  p('how', 'How', F, 'ASL', 2, 'motion', { two: 'pair', f: 'hhhh', t: 'tuck', m: 'twist' }, 'Bent hands, knuckles together, roll forward to palms up.',
    ['Put the knuckles of two bent hands together, palms down.', 'Roll them forward until the palms face up.'],
    'Keep the roll smooth in front of your chest.',
    S('How do I do this?', 'यह कैसे करना है?', 'ಇದನ್ನು ಹೇಗೆ ಮಾಡುವುದು?', 'இதை எப்படிச் செய்வது?', 'ఇది ఎలా చేయాలి?', '¿Cómo se hace esto?'), null, 'how method kaise');

  var BY_ID = {};
  ENTRIES.forEach(function (e) { BY_ID[e.id] = e; });

  function byId(id) { return BY_ID[id] || null; }
  function chapter(id) { for (var i = 0; i < CHAPTERS.length; i++) if (CHAPTERS[i].id === id) return CHAPTERS[i]; return null; }

  global.ALASignBook = { CHAPTERS: CHAPTERS, ENTRIES: ENTRIES, LANGS: LANGS, byId: byId, chapter: chapter };
})(typeof window !== 'undefined' ? window : globalThis);
