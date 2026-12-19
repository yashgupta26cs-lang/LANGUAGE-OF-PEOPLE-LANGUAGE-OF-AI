/*
 * ALL-LANGUAGE-AI — assistant.js
 * The smart conversational layer, all local and instant (no network):
 *   1. Sentence smoother: choppy sign tokens -> warm, polite human sentences,
 *      in the listener's language (English, Hindi, Kannada, Tamil, Telugu, Spanish).
 *   2. Reply assistant: reads the other person's words (speech-to-text) and
 *      suggests one-tap replies, each with the matching hand sign.
 *   3. Sign Book search: natural questions like "how to say doctor",
 *      "ISL letter K", "emergency" or "water in Hindi".
 * Classic script: exposes window.ALAAssistant. Uses ALASignBook and ALAPhrases when present.
 */
(function (global) {
  'use strict';

  var Book = global.ALASignBook;
  var has = Object.prototype.hasOwnProperty;
  var SUPPORTED = { en: 1, hi: 1, kn: 1, ta: 1, te: 1, es: 1 };

  function base(lang) { return String(lang || 'en').toLowerCase().replace('_', '-').split('-')[0]; }
  function L(en, hi, kn, ta, te, es) { return { en: en, hi: hi, kn: kn, ta: ta, te: te, es: es }; }
  function bookSpeech(id) { var e = Book && Book.byId(id); return e ? e.naturalSpeech : null; }

  // ---------------------------------------------------------------------
  // Natural phrases per gloss (one sign on its own)
  // ---------------------------------------------------------------------
  var GLOSS_BOOK = {
    HELLO: 'hello', YES: 'yes', NO: 'no', WATER: 'water', WAIT: 'wait', HELP: 'help', OKAY: 'okay', CALL: 'phone',
    'EXCUSE-ME': 'excuse_me', HUNGRY: 'hungry', BATHROOM: 'restroom', FOOD: 'food', STOP: 'stop', PAIN: 'pain',
    'THANK-YOU': 'thank_you', PLEASE: 'please', SORRY: 'sorry', MORE: 'more', FINISHED: 'finished', EMERGENCY: 'emergency',
    DOCTOR: 'doctor', HOSPITAL: 'hospital', MEDICINE: 'medicine', HOME: 'home', THIRSTY: 'thirsty', TIRED: 'tired',
    SLEEP: 'sleep', DRINK: 'drink', EAT: 'eat', TEA: 'tea', MONEY: 'money', BUS: 'bus', WHERE: 'direction', AMBULANCE: 'ambulance',
    POLICE: 'police', UNDERSTAND: 'understand', 'NOT-UNDERSTAND': 'dont_understand', REPEAT: 'repeat', SLOW: 'slow',
    HAPPY: 'happy', SAD: 'sad', SCARED: 'scared', MOTHER: 'mother', FATHER: 'father', FRIEND: 'friend', GOODBYE: 'goodbye',
    NAME: 'my_name_is', DIZZY: 'dizzy', ALLERGY: 'allergy', BREATHE: 'breathe'
  };
  var INLINE = {
    ILOVEYOU: L('I love you.', 'मुझे तुमसे प्यार है।', 'ನಾನು ನಿನ್ನನ್ನು ಪ್ರೀತಿಸುತ್ತೇನೆ.', 'நான் உன்னை நேசிக்கிறேன்.', 'నేను నిన్ను ప్రేమిస్తున్నాను.', 'Te quiero.'),
    'STOP-LISTEN': L('Please stop for a moment and listen.', 'कृपया एक पल रुकिए और सुनिए।', 'ದಯವಿಟ್ಟು ಒಂದು ಕ್ಷಣ ನಿಲ್ಲಿ ಮತ್ತು ಕೇಳಿ.', 'தயவுசெய்து ஒரு நிமிடம் நின்று கேளுங்கள்.', 'దయచేసి ఒక్క క్షణం ఆగి వినండి.', 'Por favor, pare un momento y escuche.'),
    NAMASTE: L('Namaste.', 'नमस्ते।', 'ನಮಸ್ತೆ.', 'வணக்கம்.', 'నమస్తే.', 'Namaste.'),
    UNWELL: L('I am not feeling well.', 'मेरी तबीयत ठीक नहीं है।', 'ನನಗೆ ಹುಷಾರಿಲ್ಲ.', 'எனக்கு உடம்பு சரியில்லை.', 'నాకు ఒంట్లో బాగోలేదు.', 'No me siento bien.'),
    LISTEN: L('Please listen to me.', 'कृपया मेरी बात सुनिए।', 'ದಯವಿಟ್ಟು ನನ್ನ ಮಾತು ಕೇಳಿ.', 'தயவுசெய்து நான் சொல்வதைக் கேளுங்கள்.', 'దయచేసి నా మాట వినండి.', 'Por favor, escúcheme.'),
    COME: L('Please come here.', 'कृपया यहाँ आइए।', 'ದಯವಿಟ್ಟು ಇಲ್ಲಿ ಬನ್ನಿ.', 'தயவுசெய்து இங்கே வாருங்கள்.', 'దయచేసి ఇక్కడికి రండి.', 'Por favor, venga aquí.')
  };

  function naturalRow(gloss) {
    if (has.call(INLINE, gloss)) return INLINE[gloss];
    if (has.call(GLOSS_BOOK, gloss)) return bookSpeech(GLOSS_BOOK[gloss]);
    return null;
  }

  // ---------------------------------------------------------------------
  // Combined templates (several signs in a row)
  // ---------------------------------------------------------------------
  var TEMPLATES = [
    { need: ['EMERGENCY', 'DOCTOR'], row: L('This is an emergency. I need a doctor right away, please.', 'यह आपातकाल है। मुझे तुरंत डॉक्टर चाहिए।', 'ಇದು ತುರ್ತು ಪರಿಸ್ಥಿತಿ. ನನಗೆ ತಕ್ಷಣ ವೈದ್ಯರು ಬೇಕು.', 'இது அவசரம். எனக்கு உடனே ஒரு மருத்துவர் வேண்டும்.', 'ఇది అత్యవసరం. నాకు వెంటనే డాక్టర్ కావాలి.', 'Es una emergencia. Necesito un médico ahora mismo, por favor.') },
    { need: ['HELP', 'DOCTOR'], row: L('Excuse me, I need a doctor. Could you please help me?', 'माफ़ कीजिए, मुझे डॉक्टर की ज़रूरत है। क्या आप मेरी मदद कर सकते हैं?', 'ಕ್ಷಮಿಸಿ, ನನಗೆ ವೈದ್ಯರು ಬೇಕು. ದಯವಿಟ್ಟು ನನಗೆ ಸಹಾಯ ಮಾಡುತ್ತೀರಾ?', 'மன்னிக்கவும், எனக்கு ஒரு மருத்துவர் வேண்டும். தயவுசெய்து எனக்கு உதவுவீர்களா?', 'క్షమించండి, నాకు డాక్టర్ కావాలి. దయచేసి నాకు సహాయం చేస్తారా?', 'Disculpe, necesito un médico. ¿Me podría ayudar, por favor?') },
    { need: ['HELP', 'PAIN'], row: L('Please help me, I am in pain.', 'कृपया मेरी मदद कीजिए, मुझे दर्द हो रहा है।', 'ದಯವಿಟ್ಟು ನನಗೆ ಸಹಾಯ ಮಾಡಿ, ನನಗೆ ನೋವಾಗುತ್ತಿದೆ.', 'தயவுசெய்து எனக்கு உதவுங்கள், எனக்கு வலிக்கிறது.', 'దయచేసి నాకు సహాయం చేయండి, నాకు నొప్పిగా ఉంది.', 'Por favor, ayúdeme, tengo dolor.') },
    { need: ['PAIN', 'DOCTOR'], row: L('I am in pain. I need a doctor, please.', 'मुझे दर्द हो रहा है। मुझे डॉक्टर चाहिए।', 'ನನಗೆ ನೋವಾಗುತ್ತಿದೆ. ನನಗೆ ವೈದ್ಯರು ಬೇಕು.', 'எனக்கு வலிக்கிறது. எனக்கு ஒரு மருத்துவர் வேண்டும்.', 'నాకు నొప్పిగా ఉంది. నాకు డాక్టర్ కావాలి.', 'Tengo dolor. Necesito un médico, por favor.') },
    { need: ['CALL', 'EMERGENCY'], row: L('Please call someone for help. This is urgent.', 'कृपया मदद के लिए किसी को फ़ोन कीजिए। यह ज़रूरी है।', 'ದಯವಿಟ್ಟು ಸಹಾಯಕ್ಕಾಗಿ ಯಾರಿಗಾದರೂ ಕರೆ ಮಾಡಿ. ಇದು ತುರ್ತು.', 'தயவுசெய்து உதவிக்கு யாரையாவது அழையுங்கள். இது அவசரம்.', 'దయచేసి సహాయం కోసం ఎవరికైనా ఫోన్ చేయండి. ఇది అత్యవసరం.', 'Por favor, llame a alguien para pedir ayuda. Es urgente.') },
    { need: ['CALL', 'HELP'], row: L('Please call someone for help. This is urgent.', 'कृपया मदद के लिए किसी को फ़ोन कीजिए। यह ज़रूरी है।', 'ದಯವಿಟ್ಟು ಸಹಾಯಕ್ಕಾಗಿ ಯಾರಿಗಾದರೂ ಕರೆ ಮಾಡಿ. ಇದು ತುರ್ತು.', 'தயவுசெய்து உதவிக்கு யாரையாவது அழையுங்கள். இது அவசரம்.', 'దయచేసి సహాయం కోసం ఎవరికైనా ఫోన్ చేయండి. ఇది అత్యవసరం.', 'Por favor, llame a alguien para pedir ayuda. Es urgente.') },
    { need: ['HUNGRY', 'FOOD'], row: L('Excuse me, I am hungry. Where can I find food?', 'माफ़ कीजिए, मुझे भूख लगी है। खाना कहाँ मिलेगा?', 'ಕ್ಷಮಿಸಿ, ನನಗೆ ಹಸಿವಾಗಿದೆ. ಊಟ ಎಲ್ಲಿ ಸಿಗುತ್ತದೆ?', 'மன்னிக்கவும், எனக்குப் பசிக்கிறது. சாப்பாடு எங்கே கிடைக்கும்?', 'క్షమించండి, నాకు ఆకలిగా ఉంది. భోజనం ఎక్కడ దొరుకుతుంది?', 'Disculpe, tengo hambre. ¿Dónde puedo encontrar comida?') },
    { need: ['MORE', 'WATER'], row: L('Could I please have some more water?', 'क्या मुझे थोड़ा और पानी मिल सकता है?', 'ದಯವಿಟ್ಟು ಇನ್ನೂ ಸ್ವಲ್ಪ ನೀರು ಕೊಡುತ್ತೀರಾ?', 'தயவுசெய்து இன்னும் கொஞ்சம் தண்ணீர் தருவீர்களா?', 'దయచేసి ఇంకొంచెం నీళ్ళు ఇస్తారా?', '¿Me podría dar un poco más de agua, por favor?') },
    { need: ['MORE', 'FOOD'], row: L('Could I please have a little more food?', 'क्या मुझे थोड़ा और खाना मिल सकता है?', 'ದಯವಿಟ್ಟು ಇನ್ನೂ ಸ್ವಲ್ಪ ಊಟ ಕೊಡುತ್ತೀರಾ?', 'தயவுசெய்து இன்னும் கொஞ்சம் சாப்பாடு தருவீர்களா?', 'దయచేసి ఇంకొంచెం భోజనం ఇస్తారా?', '¿Me podría dar un poco más de comida, por favor?') },
    { need: ['WHERE', 'BATHROOM'], book: 'restroom' },
    { need: ['WAIT', 'PLEASE'], book: 'wait' },
    { need: ['WATER', 'PLEASE'], book: 'water' },
    { need: ['NO', 'THANK-YOU'], book: 'no' },
    { need: ['YES', 'PLEASE'], row: L('Yes, please.', 'हाँ, कृपया।', 'ಹೌದು, ದಯವಿಟ್ಟು.', 'ஆம், தயவுசெய்து.', 'అవును, దయచేసి.', 'Sí, por favor.') },
    { need: ['HELLO', 'NAME'], row: L('Hello, my name is', 'नमस्ते, मेरा नाम', 'ನಮಸ್ಕಾರ, ನನ್ನ ಹೆಸರು', 'வணக்கம், என் பெயர்', 'నమస్కారం, నా పేరు', 'Hola, me llamo') }
  ];

  // Words that only add politeness or a subject; dropped when other signs carry the meaning.
  var FILLER = { I: 1, ME: 1, MY: 1, PLEASE: 1 };

  // Plain text (custom signs, typed words) -> gloss.
  var LEXICON = {
    'i': 'I', 'me': 'ME', 'my': 'MY', 'mine': 'MY',
    'hello': 'HELLO', 'hi': 'HELLO', 'hey': 'HELLO', 'namaste': 'NAMASTE', 'hello nice to meet you': 'HELLO',
    'yes': 'YES', 'yeah': 'YES', 'no': 'NO', 'nope': 'NO',
    'water': 'WATER', 'i need water': 'WATER', 'drink water': 'WATER',
    'wait': 'WAIT', 'please wait': 'WAIT', 'one moment': 'WAIT',
    'help': 'HELP', 'please help me': 'HELP', 'help me': 'HELP',
    'ok': 'OKAY', 'okay': 'OKAY', 'i am okay': 'OKAY', 'fine': 'OKAY',
    'call': 'CALL', 'phone': 'CALL', 'please call someone': 'CALL',
    'hungry': 'HUNGRY', 'i am hungry': 'HUNGRY', 'food': 'FOOD', 'eat': 'FOOD', 'i would like some food': 'FOOD',
    'bathroom': 'BATHROOM', 'washroom': 'BATHROOM', 'toilet': 'BATHROOM', 'restroom': 'BATHROOM', 'i need the washroom': 'BATHROOM',
    'stop': 'STOP', 'please stop': 'STOP', 'pain': 'PAIN', 'hurt': 'PAIN', 'i am in pain': 'PAIN',
    'thank you': 'THANK-YOU', 'thanks': 'THANK-YOU', 'thank you very much': 'THANK-YOU', 'please': 'PLEASE',
    'sorry': 'SORRY', 'i am sorry': 'SORRY', 'more': 'MORE', 'more please': 'MORE', 'finished': 'FINISHED', 'done': 'FINISHED', 'all done thank you': 'FINISHED',
    'emergency': 'EMERGENCY', 'this is an emergency': 'EMERGENCY', 'doctor': 'DOCTOR', 'hospital': 'HOSPITAL', 'medicine': 'MEDICINE',
    'home': 'HOME', 'where': 'WHERE', 'name': 'NAME', 'my name is': 'NAME', 'thirsty': 'THIRSTY', 'tired': 'TIRED',
    'i love you': 'ILOVEYOU', 'stop please listen': 'STOP-LISTEN', 'i am not feeling well': 'UNWELL', 'please listen to me': 'LISTEN',
    'please come here': 'COME', 'come here': 'COME', 'excuse me': 'EXCUSE-ME'
  };
  function clean(s) { return String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim(); }
  function glossOf(text) {
    var k = clean(text);
    if (has.call(LEXICON, k)) return LEXICON[k];
    return String(text || '').trim().toUpperCase();
  }

  // ---------------------------------------------------------------------
  // Localisation helpers
  // ---------------------------------------------------------------------
  /** Picks the row text for lang; falls back to English with lang 'en' so the voice always matches the words. */
  function pick(row, lang) {
    var b = base(lang);
    if (row && b !== 'en' && row[b]) return { text: row[b], lang: lang };
    return { text: row ? row.en : '', lang: b === 'en' ? lang : 'en' };
  }

  /** Translates a plain English phrase (built-in sign texts, quick phrases) into lang. */
  function localizeText(text, lang) {
    var b = base(lang);
    if (b === 'en') return { text: text, lang: lang };
    if (global.ALAPhrases) {
      var t = global.ALAPhrases.translate(text, lang);
      if (t !== text) return { text: t, lang: lang };
    }
    var row = naturalRow(glossOf(text));
    if (row && row[b] && clean(row.en) === clean(text)) return { text: row[b], lang: lang };
    return { text: text, lang: 'en' };
  }

  /**
   * tokens: [{ gloss, text, custom }]. mode: 'natural' | 'exact'.
   * Returns { text, lang } ready to speak.
   */
  function smooth(tokens, lang, mode) {
    tokens = (tokens || []).filter(function (t) { return t && (t.gloss || t.text); });
    if (!tokens.length) return { text: '', lang: lang };
    var b = base(lang);
    if (mode === 'exact') {
      var parts = tokens.map(function (t) { return localizeText(t.text, lang); });
      var allSame = parts.every(function (p) { return base(p.lang) === base(parts[0].lang); });
      if (!allSame) parts = tokens.map(function (t) { return { text: t.text, lang: 'en' }; });
      return { text: parts.map(function (p) { return p.text.replace(/[.।]\s*$/, ''); }).join(b === 'hi' || b === 'mr' ? '। ' : '. '), lang: parts[0].lang };
    }
    var glosses = tokens.map(function (t) { return t.gloss || glossOf(t.text); });
    var combined = combine(tokens, lang);
    if (combined) return combined;
    // Compose: each meaningful sign as its own natural sentence, in order, without repeats.
    var content = tokens.filter(function (t, k) { return !FILLER[glosses[k]] || tokens.length === 1; });
    if (!content.length) content = tokens;
    var seen = {}, out = [], outLang = lang, canTranslate = true;
    content.forEach(function (t) {
      var g = t.gloss || glossOf(t.text);
      if (seen[g]) return;
      seen[g] = 1;
      var row = t.custom ? null : naturalRow(g);
      if (row) out.push({ row: row });
      else out.push({ plain: t.text });
    });
    if (b !== 'en') {
      canTranslate = out.every(function (o) { return o.row ? !!o.row[b] : localizeText(o.plain, lang).lang !== 'en'; });
      if (!canTranslate) outLang = 'en';
    }
    var lb = base(outLang);
    var text = out.map(function (o) {
      if (o.row) return lb === 'en' ? o.row.en : o.row[lb];
      return lb === 'en' ? o.plain : localizeText(o.plain, outLang).text;
    }).join(' ');
    return { text: text, lang: outLang };
  }

  /** A template sentence when these signs together form a known request, else null. */
  function combine(tokens, lang) {
    var glosses = (tokens || []).map(function (t) { return t.gloss || glossOf(t.text); });
    var set = {};
    glosses.forEach(function (g) { set[g] = 1; });
    for (var i = 0; i < TEMPLATES.length; i++) {
      var tp = TEMPLATES[i];
      if (!tp.need.every(function (g) { return set[g]; })) continue;
      var rest = glosses.filter(function (g) { return tp.need.indexOf(g) < 0 && !FILLER[g]; });
      if (rest.length) continue; // other signs too: compose instead
      return pick(tp.row || bookSpeech(tp.book), lang);
    }
    return null;
  }

  /** Language of a phrase from its script (for custom signs typed in any language). */
  function scriptLang(text) {
    var t = String(text || '');
    if (/[\u0C80-\u0CFF]/.test(t)) return 'kn-IN';
    if (/[\u0B80-\u0BFF]/.test(t)) return 'ta-IN';
    if (/[\u0C00-\u0C7F]/.test(t)) return 'te-IN';
    if (/[\u0D00-\u0D7F]/.test(t)) return 'ml-IN';
    if (/[\u0980-\u09FF]/.test(t)) return 'bn-IN';
    if (/[\u0A80-\u0AFF]/.test(t)) return 'gu-IN';
    if (/[\u0A00-\u0A7F]/.test(t)) return 'pa-IN';
    if (/[\u0900-\u097F]/.test(t)) return /\b(आहे|आहेत|मला|तुम्ही)\b|आहे/.test(t) ? 'mr-IN' : 'hi-IN';
    if (/[\u0600-\u06FF]/.test(t)) return 'ar-SA';
    if (/[\u3040-\u30FF]/.test(t)) return 'ja-JP';
    if (/[\u4E00-\u9FFF]/.test(t)) return 'zh-CN';
    if (/[ñ¿¡áéíóú]/i.test(t)) return 'es-ES';
    return '';
  }

  /** Natural single-sign phrase. */
  function natural(gloss, text, lang) { return smooth([{ gloss: gloss, text: text }], lang, 'natural'); }

  // ---------------------------------------------------------------------
  // Reply assistant (their words -> one-tap answers)
  // ---------------------------------------------------------------------
  var REPLIES = {
    yes_please: { row: L('Yes, please.', 'हाँ, कृपया।', 'ಹೌದು, ದಯವಿಟ್ಟು.', 'ஆம், தயவுசெய்து.', 'అవును, దయచేసి.', 'Sí, por favor.'), sign: 'yes' },
    no_thanks: { book: 'no', sign: 'no' },
    okay: { book: 'okay', sign: 'okay' },
    wait: { book: 'wait', sign: 'wait' },
    need_help: { row: L('No, I need help, please.', 'नहीं, मुझे मदद चाहिए।', 'ಇಲ್ಲ, ನನಗೆ ಸಹಾಯ ಬೇಕು.', 'இல்லை, எனக்கு உதவி வேண்டும்.', 'లేదు, నాకు సహాయం కావాలి.', 'No, necesito ayuda, por favor.'), sign: 'help' },
    doctor: { book: 'doctor', sign: 'doctor' },
    little: { row: L('Just a little, please.', 'बस थोड़ा सा, कृपया।', 'ಸ್ವಲ್ಪ ಸಾಕು, ದಯವಿಟ್ಟು.', 'கொஞ்சம் போதும், தயவுசெய்து.', 'కొంచెం చాలు, దయచేసి.', 'Solo un poco, por favor.'), sign: 'more' },
    call_someone: { row: L('Please call someone for me.', 'कृपया मेरे लिए किसी को फ़ोन कीजिए।', 'ದಯವಿಟ್ಟು ನನಗಾಗಿ ಯಾರಿಗಾದರೂ ಕರೆ ಮಾಡಿ.', 'தயவுசெய்து எனக்காக யாரையாவது அழையுங்கள்.', 'దయచేసి నా కోసం ఎవరికైనా ఫోన్ చేయండి.', 'Por favor, llame a alguien por mí.'), sign: 'phone' },
    hungry_yes: { row: L('Yes, I am hungry.', 'हाँ, मुझे भूख लगी है।', 'ಹೌದು, ನನಗೆ ಹಸಿವಾಗಿದೆ.', 'ஆம், எனக்குப் பசிக்கிறது.', 'అవును, నాకు ఆకలిగా ఉంది.', 'Sí, tengo hambre.'), sign: 'hungry' },
    spell: { row: L('Let me spell my name for you.', 'मेरा नाम एक-एक अक्षर में देखिए।', 'ನನ್ನ ಹೆಸರನ್ನು ಅಕ್ಷರಗಳಲ್ಲಿ ನೋಡಿ.', 'என் பெயரை எழுத்து எழுத்தாகப் பாருங்கள்.', 'నా పేరును అక్షరం అక్షరంగా చూడండి.', 'Le deletreo mi nombre.'), sign: 'my_name_is', action: 'spell' },
    go_home: { book: 'home', sign: 'home' },
    show_way: { row: L('Could you please show me the way?', 'क्या आप मुझे रास्ता दिखा सकते हैं?', 'ದಯವಿಟ್ಟು ನನಗೆ ದಾರಿ ತೋರಿಸುತ್ತೀರಾ?', 'தயவுசெய்து எனக்கு வழி காட்டுவீர்களா?', 'దయచేసి నాకు దారి చూపిస్తారా?', '¿Me podría mostrar el camino, por favor?'), sign: 'direction' },
    dont_understand: { book: 'dont_understand', sign: 'dont_understand' },
    repeat: { book: 'repeat', sign: 'repeat' },
    slow: { book: 'slow', sign: 'slow' },
    understand: { book: 'understand', sign: 'understand' },
    thanks: { book: 'thank_you', sign: 'thank_you' }
  };
  function replyRow(id) { var r = REPLIES[id]; return r ? (r.row || bookSpeech(r.book)) : null; }

  var TOPICS = [
    { re: /\b(okay|ok|alright|all right|fine|hurt|injured|safe|well)\b|ठीक|सही|चोट|ಚೆನ್ನಾಗಿ|நலம|బాగున/, replies: ['okay', 'need_help', 'wait', 'doctor'] },
    { re: /\b(water|drink|thirsty|juice|tea|coffee)\b|पानी|चाय|ನೀರು|தண்ணீர்|నీళ్ళ|agua/, replies: ['yes_please', 'no_thanks', 'little', 'wait'] },
    { re: /\b(food|eat|hungry|lunch|dinner|breakfast|snack)\b|खाना|भूख|ಊಟ|சாப்பா|భోజన|comida/, replies: ['hungry_yes', 'no_thanks', 'little', 'wait'] },
    { re: /\b(help|assist|need anything|need something)\b|मदद|सहायता|ಸಹಾಯ|உதவ|సహాయ|ayuda/, replies: ['yes_please', 'no_thanks', 'call_someone', 'wait'] },
    { re: /\b(your name|who are you|called)\b|नाम|ಹೆಸರು|பெயர்|పేరు|nombre/, replies: ['spell', 'wait', 'repeat'] },
    { re: /\b(where|address|going|lost|direction|way)\b|कहाँ|ಎಲ್ಲಿ|எங்கே|ఎక్కడ|dónde/, replies: ['go_home', 'show_way', 'wait', 'repeat'] },
    { re: /\b(doctor|hospital|pain|sick|ambulance|medicine)\b|डॉक्टर|दर्द|ವೈದ್ಯ|மருத்துவ|డాక్టర్/, replies: ['need_help', 'okay', 'doctor', 'call_someone'] }
  ];
  var YESNO = /^(are|is|am|do|does|did|can|could|would|will|should|shall|have|has|may|want|need|was|were)\b/;

  /**
   * Analyses a final transcript of what the other person said.
   * Returns { kind: 'yesno' | 'question' | 'statement', replies: [{ id, text, lang, sign, action }] }.
   */
  function analyze(transcript, lang) {
    var t = clean(transcript);
    if (!t) return { kind: 'statement', replies: [] };
    var question = /\?\s*$/.test(String(transcript)) || YESNO.test(t) || /\b(what|why|how|when|who|which|where)\b/.test(t) ||
      /क्या|कहाँ|कैसे|कब|क्यों|ಏನು|ಎಲ್ಲಿ|ಹೇಗೆ|என்ன|எங்கே|எப்படி|ఏమి|ఎక్కడ|ఎలా|\bkya\b/.test(t);
    var yesno = YESNO.test(t) || /क्या|\bkya\b/.test(t);
    var ids = null;
    for (var i = 0; i < TOPICS.length; i++) if (TOPICS[i].re.test(t)) { ids = TOPICS[i].replies; break; }
    var kind = yesno ? 'yesno' : question ? 'question' : 'statement';
    if (!ids) {
      if (kind === 'yesno') ids = ['yes_please', 'no_thanks', 'okay', 'wait'];
      else if (kind === 'question') ids = ['dont_understand', 'slow', 'wait'];
      else ids = ['understand', 'repeat', 'thanks'];
    }
    return {
      kind: kind,
      replies: ids.map(function (id) {
        var row = replyRow(id), p = pick(row, lang);
        return { id: id, label: row.en, text: p.text, lang: p.lang, sign: REPLIES[id].sign, action: REPLIES[id].action || '' };
      })
    };
  }

  // ---------------------------------------------------------------------
  // Sign Book smart search
  // ---------------------------------------------------------------------
  var LANG_WORDS = { english: 'en', hindi: 'hi', 'हिन्दी': 'hi', 'हिंदी': 'hi', kannada: 'kn', tamil: 'ta', telugu: 'te', spanish: 'es', espanol: 'es', 'español': 'es' };
  var STOP = { how: 1, to: 1, do: 1, does: 1, i: 1, you: 1, say: 1, sign: 1, signs: 1, the: 1, a: 1, an: 1, in: 1, for: 1, what: 1, is: 1, show: 1, me: 1, please: 1, word: 1, of: 1, make: 1, language: 1, find: 1, learn: 1, teach: 1, can: 1, with: 1 };

  /** Returns { query, lang, system, entries: [entry], top, answer } for a natural question. */
  function searchBook(query) {
    var res = { query: query, lang: '', system: '', entries: [], top: null };
    if (!Book) return res;
    var q = clean(query);
    if (!q) return res;
    Object.keys(LANG_WORDS).forEach(function (w) {
      var re = new RegExp('(^|\\s)(in\\s+)?' + w + '(\\s|$)');
      if (re.test(q)) { res.lang = LANG_WORDS[w]; q = q.replace(re, ' ').trim(); }
    });
    if (/\b(isl|indian)\b/.test(q)) { res.system = 'ISL'; q = q.replace(/\b(isl|indian)\b/g, ' '); }
    if (/\basl\b|\bamerican\b/.test(q)) { res.system = 'ASL'; q = q.replace(/\b(asl|american)\b/g, ' '); }
    q = q.replace(/\s+/g, ' ').trim();
    var letter = (q.match(/\b(?:letter|alphabet)\s+([a-z])\b/) || [])[1] || (/^[a-z]$/.test(q) ? q : '');
    var number = (q.match(/\b(?:number\s+)?(\d{1,3})\b/) || [])[1] || '';
    var words = q.split(' ').filter(function (w) { return w && !STOP[w] && w !== 'letter' && w !== 'number' && w !== 'alphabet'; });
    var scored = [];
    Book.ENTRIES.forEach(function (e) {
      var s = 0;
      if (res.system && e.system !== res.system && !(res.system === 'ASL' && e.system === 'Universal')) { if (!letter) return; }
      var wl = e.word.toLowerCase(), parts = wl.split(/\s*\/\s*|\s*·\s*/);
      if (letter) {
        if ((e.chapter === 'asl-alphabet' || e.chapter === 'isl-alphabet') && wl === 'letter ' + letter) {
          s += 200;
          if (res.system && e.system === res.system) s += 100;
          if (!res.system && e.system === 'ASL') s += 10;
        }
      }
      if (number && e.id === 'num_' + number) s += 200;
      var phrase = words.join(' ');
      if (phrase) {
        if (parts.indexOf(phrase) >= 0 || wl === phrase) s += 120;
        else if (wl.indexOf(phrase) === 0) s += 70;
        else if (phrase.length > 2 && wl.indexOf(phrase) >= 0) s += 50;
        var kw = ' ' + e.keywords.toLowerCase() + ' ';
        words.forEach(function (w) {
          if (w.length < 2) return;
          if (kw.indexOf(' ' + w + ' ') >= 0) s += 45;
          else if (w.length > 3 && kw.indexOf(w) >= 0) s += 20;
          if (parts.some(function (p) { return p === w; })) s += 60;
          var ch = Book.chapter(e.chapter);
          if (ch && w.length > 3 && ch.title.toLowerCase().indexOf(w) >= 0) s += 15;
          var ns = e.naturalSpeech;
          Object.keys(ns).forEach(function (k) { if (k !== 'en' && w.length > 1 && ns[k].toLowerCase().indexOf(w) >= 0) s += 40; });
          if (w.length > 4 && (e.handshape + ' ' + e.steps.join(' ')).toLowerCase().indexOf(w) >= 0) s += 4;
        });
      }
      if (s > 0) scored.push({ e: e, s: s });
    });
    scored.sort(function (a, b) { return b.s - a.s || Book.ENTRIES.indexOf(a.e) - Book.ENTRIES.indexOf(b.e); });
    res.entries = scored.map(function (x) { return x.e; });
    res.top = scored.length && scored[0].s >= 40 ? scored[0].e : null;
    return res;
  }

  global.ALAAssistant = {
    SUPPORTED: SUPPORTED,
    glossOf: glossOf,
    smooth: smooth,
    combine: combine,
    scriptLang: scriptLang,
    natural: natural,
    localizeText: localizeText,
    pick: pick,
    analyze: analyze,
    replyRow: replyRow,
    searchBook: searchBook
  };
})(typeof window !== 'undefined' ? window : globalThis);
