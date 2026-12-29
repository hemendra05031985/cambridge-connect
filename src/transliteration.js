// Offline Phonetic Transliteration & Virtual Script Keypads for Hindi (Devanagari) & Punjabi (Gurmukhi)
(function (global) {
  'use strict';

  const HI_DICT = {
    namaste: 'नमस्ते', namaskar: 'नमस्कार', aap: 'आप', aapka: 'आपका', aapki: 'आपकी',
    aapke: 'आपके', aapko: 'आपको', hum: 'हम', hamara: 'हमारा', sabhi: 'सभी', sab: 'सब',
    school: 'स्कूल', vidyalaya: 'विद्यालय', cambridge: 'कैम्ब्रिज', connect: 'कनेक्ट',
    chhutti: 'छुट्टी', avkash: 'अवकाश', band: 'बंद', khula: 'खुला', kal: 'कल',
    aaj: 'आज', parso: 'परसों', subah: 'सुबह', shaam: 'शाम', raat: 'रात',
    suchna: 'सूचना', zaroori: 'ज़रूरी', jaroori: 'ज़रूरी', avashyak: 'आवश्यक',
    kripya: 'कृपया', kripaya: 'कृपया', dhanyawad: 'धन्यवाद', dhanyavaad: 'धन्यवाद',
    shukriya: 'शुक्रिया', bachche: 'बच्चे', bachchon: 'बच्चों', vidyarthi: 'विद्यार्थी',
    chhatra: 'छात्र', abhibhavak: 'अभिभावक', mata: 'माता', pita: 'पिता',
    pariksha: 'परीक्षा', parinam: 'परिणाम', samay: 'समय', baje: 'बजे',
    hai: 'है', hain: 'हैं', ho: 'हो', tha: 'था', thi: 'थी', the: 'थे',
    hoga: 'होगा', hogi: 'होगी', rahega: 'रहेगा', rahegi: 'रहेगी', rahenge: 'रहेंगे',
    ka: 'का', ki: 'की', ke: 'के', ko: 'को', me: 'में', mein: 'में', se: 'से',
    par: 'पर', aur: 'और', ya: 'या', nahi: 'नहीं', nahin: 'नहीं', haan: 'हाँ',
    ji: 'जी', swagat: 'स्वागत', badhai: 'बधाई', shubhkamnayein: 'शुभकामनाएं',
    nimantran: 'निमंत्रण', tyohar: 'त्योहार', diwali: 'दिवाली', holi: 'होली',
    lohri: 'लोहड़ी', baisakhi: 'बैसाखी', fees: 'फीस', shulk: 'शुल्क',
    kaksha: 'कक्षा', pradhanacharya: 'प्रधानाचार्य', adhyapak: 'अध्यापक',
    bharat: 'भारत', hindi: 'हिन्दी', punjabi: 'पंजाबी', english: 'अंग्रेज़ी',
    suprabhat: 'सुप्रभात', shubh: 'शुभ', din: 'दिन', tarikh: 'तारीख',
    notice: 'नोटिस', meeting: 'मीटिंग', chhote: 'छोटे', bade: 'बड़े', pyare: 'प्यारे'
  };

  const PA_DICT = {
    sat: 'ਸਤ', sri: 'ਸ੍ਰੀ', akal: 'ਅਕਾਲ', waheguru: 'ਵਾਹਿਗੁਰੂ', khalsa: 'ਖਾਲਸਾ',
    fateh: 'ਫਤਿਹ', pyare: 'ਪਿਆਰੇ', vidyarthi: 'ਵਿਦਿਆਰਥੀ', vidyarthiyo: 'ਵਿਦਿਆਰਥੀਓ',
    maape: 'ਮਾਪੇ', mapeyo: 'ਮਾਪਿਓ', school: 'ਸਕੂਲ', cambridge: 'ਕੈਂਬਰਿਜ',
    chhutti: 'ਛੁੱਟੀ', chhuttiyan: 'ਛੁੱਟੀਆਂ', band: 'ਬੰਦ', khulla: 'ਖੁੱਲ੍ਹਾ',
    rahega: 'ਰਹੇਗਾ', rahegi: 'ਰਹੇਗੀ', rahange: 'ਰਹਿਣਗੇ', kal: 'ਕੱਲ੍ਹ',
    aaj: 'ਅੱਜ', ajj: 'ਅੱਜ', bhalke: 'ਭਲਕੇ', savere: 'ਸਵੇਰੇ', shaam: 'ਸ਼ਾਮ',
    raat: 'ਰਾਤ', suchna: 'ਸੂਚਨਾ', zaroori: 'ਜ਼ਰੂਰੀ', jaroori: 'ਜ਼ਰੂਰੀ',
    dhanwad: 'ਧੰਨਵਾਦ', dhanyawad: 'ਧੰਨਵਾਦ', shukriya: 'ਸ਼ੁਕਰੀਆ', kirpa: 'ਕਿਰਪਾ',
    karke: 'ਕਰਕੇ', samay: 'ਸਮਾਂ', saman: 'ਸਮਾਂ', waje: 'ਵਜੇ', baje: 'ਵਜੇ',
    pariksha: 'ਪ੍ਰੀਖਿਆ', imtihan: 'ਇਮਤਿਹਾਨ', natija: 'ਨਤੀਜਾ', punjabi: 'ਪੰਜਾਬੀ',
    punjab: 'ਪੰਜਾਬ', hindi: 'ਹਿੰਦੀ', sab: 'ਸਭ', sare: 'ਸਾਰੇ',
    tuhada: 'ਤੁਹਾਡਾ', tuhadi: 'ਤੁਹਾਡੀ', tuhade: 'ਤੁਹਾਡੇ', tuhanu: 'ਤੁਹਾਨੂੰ',
    sada: 'ਸਾਡਾ', sadi: 'ਸਾਡੀ', sade: 'ਸਾਡੇ', sanu: 'ਸਾਨੂੰ', assi: 'ਅਸੀਂ', tussi: 'ਤੁਸੀਂ',
    nu: 'ਨੂੰ', de: 'ਦੇ', di: 'ਦੀ', da: 'ਦਾ', te: 'ਤੇ', ate: 'ਅਤੇ',
    vich: 'ਵਿੱਚ', naal: 'ਨਾਲ', layi: 'ਲਈ', ton: 'ਤੋਂ', valon: 'ਵੱਲੋਂ', wallon: 'ਵੱਲੋਂ',
    hai: 'ਹੈ', han: 'ਹਨ', si: 'ਸੀ', hoya: 'ਹੋਇਆ', hove: 'ਹੋਵੇ', nahi: 'ਨਹੀਂ', nahin: 'ਨਹੀਂ',
    haan: 'ਹਾਂ', ji: 'ਜੀ', wadhai: 'ਵਧਾਈ', wadhaiyan: 'ਵਧਾਈਆਂ', khushi: 'ਖੁਸ਼ੀ',
    swagat: 'ਸੁਆਗਤ', parivar: 'ਪਰਿਵਾਰ', bachche: 'ਬੱਚੇ', bachcheyan: 'ਬੱਚਿਆਂ',
    mata: 'ਮਾਤਾ', pita: 'ਪਿਤਾ', gurpurab: 'ਗੁਰਪੁਰਬ', lohri: 'ਲੋਹੜੀ',
    vaisakhi: 'ਵਿਸਾਖੀ', baisakhi: 'ਵਿਸਾਖੀ', diwali: 'ਦੀਵਾਲੀ', holi: 'ਹੋਲੀ',
    class: 'ਕਲਾਸ', kaksha: 'ਕਲਾਸ', fees: 'ਫੀਸ', tarikh: 'ਤਾਰੀਖ', din: 'ਦਿਨ'
  };

  const HI_VOWELS_INDEP = [
    ['aa', 'आ'], ['ai', 'ऐ'], ['au', 'औ'], ['ee', 'ई'], ['ii', 'ई'],
    ['oo', 'ऊ'], ['uu', 'ऊ'], ['ri', 'ऋ'], ['A', 'आ'], ['I', 'ई'], ['U', 'ऊ'],
    ['a', 'अ'], ['i', 'इ'], ['u', 'उ'], ['e', 'ए'], ['o', 'ओ']
  ];

  const HI_MATRAS = [
    ['aa', 'ा'], ['ai', 'ै'], ['au', 'ौ'], ['ee', 'ी'], ['ii', 'ी'],
    ['oo', 'ू'], ['uu', 'ू'], ['ri', 'ृ'], ['A', 'ा'], ['I', 'ी'], ['U', 'ू'],
    ['a', ''], ['i', 'ि'], ['u', 'ु'], ['e', 'े'], ['o', 'ो']
  ];

  const HI_CONSONANTS = [
    ['ksh', 'क्ष'], ['gya', 'ज्ञ'], ['shr', 'श्र'],
    ['chh', 'छ'], ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'],
    ['Th', 'ठ'], ['Dh', 'ढ'], ['th', 'थ'], ['dh', 'ध'],
    ['ph', 'फ'], ['bh', 'भ'], ['sh', 'श'], ['Sh', 'ष'],
    ['k', 'क'], ['g', 'ग'], ['j', 'ज'], ['z', 'ज़'], ['T', 'ट'], ['D', 'ड'],
    ['t', 'त'], ['d', 'द'], ['N', 'ण'], ['n', 'न'],
    ['p', 'प'], ['f', 'फ़'], ['b', 'ब'], ['m', 'म'],
    ['y', 'य'], ['r', 'र'], ['l', 'ल'], ['v', 'व'], ['w', 'व'],
    ['s', 'स'], ['h', 'ह'], ['q', 'क़']
  ];

  const PA_VOWELS_INDEP = [
    ['aa', 'ਆ'], ['ai', 'ਐ'], ['au', 'ਔ'], ['ee', 'ਈ'], ['ii', 'ਈ'],
    ['oo', 'ਊ'], ['uu', 'ਊ'], ['A', 'ਆ'], ['I', 'ਈ'], ['U', 'ਊ'],
    ['a', 'ਅ'], ['i', 'ਇ'], ['u', 'ਉ'], ['e', 'ਏ'], ['o', 'ਓ']
  ];

  const PA_MATRAS = [
    ['aa', 'ਾ'], ['ai', 'ੈ'], ['au', 'ੌ'], ['ee', 'ੀ'], ['ii', 'ੀ'],
    ['oo', 'ੂ'], ['uu', 'ੂ'], ['A', 'ਾ'], ['I', 'ੀ'], ['U', 'ੂ'],
    ['a', ''], ['i', 'ਿ'], ['u', 'ੁ'], ['e', 'ੇ'], ['o', 'ੋ']
  ];

  const PA_CONSONANTS = [
    ['chh', 'ਛ'], ['kh', 'ਖ'], ['gh', 'ਘ'], ['ch', 'ਚ'], ['jh', 'ਝ'],
    ['Th', 'ਠ'], ['Dh', 'ਢ'], ['th', 'ਥ'], ['dh', 'ਧ'],
    ['ph', 'ਫ'], ['bh', 'ਭ'], ['sh', 'ਸ਼'],
    ['k', 'ਕ'], ['g', 'ਗ'], ['j', 'ਜ'], ['z', 'ਜ਼'], ['T', 'ਟ'], ['D', 'ਡ'],
    ['t', 'ਤ'], ['d', 'ਦ'], ['N', 'ਣ'], ['n', 'ਨ'],
    ['p', 'ਪ'], ['f', 'ਫ਼'], ['b', 'ਬ'], ['m', 'ਮ'],
    ['y', 'ਯ'], ['r', 'ਰ'], ['l', 'ਲ'], ['v', 'ਵ'], ['w', 'ਵ'],
    ['s', 'ਸ'], ['h', 'ਹ']
  ];

  function matchFromList(str, pos, list) {
    for (let i = 0; i < list.length; i++) {
      const key = list[i][0];
      if (str.startsWith(key, pos)) {
        return list[i];
      }
    }
    return null;
  }

  function transliterateWordRuleBased(word, script) {
    const isPa = script === 'pa';
    const vowelsIndep = isPa ? PA_VOWELS_INDEP : HI_VOWELS_INDEP;
    const matras = isPa ? PA_MATRAS : HI_MATRAS;
    const consonants = isPa ? PA_CONSONANTS : HI_CONSONANTS;
    const halant = isPa ? '੍' : '्';
    const anusvara = isPa ? 'ੰ' : 'ं';
    const bindi = isPa ? 'ਂ' : 'ं';
    const addak = 'ੱ';

    let out = '';
    let i = 0;
    let lastWasVowelOrInherent = false;
    let lastVowelLong = false;

    while (i < word.length) {
      // Handle nasal 'n' or 'm' before a consonant (not at start of word)
      if (
        i > 0 &&
        lastWasVowelOrInherent &&
        (word[i] === 'n' || word[i] === 'm') &&
        i + 1 < word.length &&
        !matchFromList(word, i + 1, matras) &&
        word[i + 1] !== word[i]
      ) {
        const nextC = matchFromList(word, i + 1, consonants);
        if (nextC) {
          out += isPa && lastVowelLong ? bindi : anusvara;
          i += 1;
          lastWasVowelOrInherent = false;
          continue;
        }
      }

      // Punjabi geminated consonants -> addak + consonant (e.g. pp -> ੱਪ, tt -> ੱਤ, jj -> ੱਜ)
      if (isPa && i > 0 && i + 1 < word.length && word[i] === word[i + 1]) {
        const singleC = matchFromList(word, i, consonants);
        if (singleC && singleC[0].length === 1 && !['a', 'e', 'i', 'o', 'u'].includes(word[i].toLowerCase())) {
          out += addak;
          i += 1;
          continue;
        }
      }

      const cMatch = matchFromList(word, i, consonants);
      if (cMatch) {
        const [romC, scriptC] = cMatch;
        i += romC.length;
        const mMatch = matchFromList(word, i, matras);
        if (mMatch) {
          const [romV, scriptM] = mMatch;
          out += scriptC + scriptM;
          i += romV.length;
          lastWasVowelOrInherent = true;
          lastVowelLong = ['aa', 'ee', 'ii', 'oo', 'uu', 'e', 'ai', 'o', 'au', 'A', 'I', 'U'].includes(romV);
        } else {
          // Check if followed by another consonant (cluster) -> add halant unless word end
          const nextC = i < word.length ? matchFromList(word, i, consonants) : null;
          if (nextC && !(word[i] === 'n' || word[i] === 'm')) {
            out += scriptC + halant;
            lastWasVowelOrInherent = false;
          } else {
            out += scriptC;
            lastWasVowelOrInherent = true;
            lastVowelLong = false;
          }
        }
        continue;
      }

      const vMatch = matchFromList(word, i, vowelsIndep);
      if (vMatch) {
        const [romV, scriptV] = vMatch;
        out += scriptV;
        i += romV.length;
        lastWasVowelOrInherent = true;
        lastVowelLong = ['aa', 'ee', 'ii', 'oo', 'uu', 'e', 'ai', 'o', 'au', 'A', 'I', 'U'].includes(romV);
        continue;
      }

      // Digits or unhandled character
      out += word[i];
      i += 1;
      lastWasVowelOrInherent = false;
    }

    return out;
  }

  function transliterateWord(rawWord, script) {
    if (!rawWord || (script !== 'hi' && script !== 'pa')) return rawWord;
    // Keep pure numbers, URLs, placeholders like {Name} unchanged
    if (/^[0-9]+$/.test(rawWord) || /^\{.*\}$/.test(rawWord)) return rawWord;
    const lower = rawWord.toLowerCase();
    const dict = script === 'pa' ? PA_DICT : HI_DICT;
    if (Object.prototype.hasOwnProperty.call(dict, lower)) {
      return dict[lower];
    }
    return transliterateWordRuleBased(rawWord, script);
  }

  const KEYPADS = {
    hi: [
      'अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ए', 'ऐ', 'ओ', 'औ', 'ऋ', 'अं', 'अः',
      'क', 'ख', 'ग', 'घ', 'च', 'छ', 'ज', 'झ', 'ट', 'ठ', 'ड', 'ढ', 'ण',
      'त', 'थ', 'द', 'ध', 'न', 'प', 'फ', 'ब', 'भ', 'म', 'य', 'र', 'ल', 'व',
      'श', 'ष', 'स', 'ह', 'क्ष', 'त्र', 'ज्ञ', 'श्र',
      'ा', 'ि', 'ी', 'ु', 'ू', 'े', 'ै', 'ो', 'ौ', 'ं', 'ँ', '्', '।', '₹'
    ],
    pa: [
      'ੳ', 'ਅ', 'ੲ', 'ਸ', 'ਹ', 'ਕ', 'ਖ', 'ਗ', 'ਘ', 'ਙ',
      'ਚ', 'ਛ', 'ਜ', 'ਝ', 'ਞ', 'ਟ', 'ਠ', 'ਡ', 'ਢ', 'ਣ',
      'ਤ', 'ਥ', 'ਦ', 'ਧ', 'ਨ', 'ਪ', 'ਫ', 'ਬ', 'ਭ', 'ਮ',
      'ਯ', 'ਰ', 'ਲ', 'ਵ', 'ੜ', 'ਸ਼', 'ਖ਼', 'ਗ਼', 'ਜ਼', 'ਫ਼', 'ਲ਼',
      'ਆ', 'ਇ', 'ਈ', 'ਉ', 'ਊ', 'ਏ', 'ਐ', 'ਓ', 'ਔ',
      'ਾ', 'ਿ', 'ੀ', 'ੁ', 'ੂ', 'ੇ', 'ੈ', 'ੋ', 'ੌ', 'ੰ', 'ਂ', 'ੱ', '੍', '।'
    ],
    en: [
      '🙏', '📢', '📅', '⏰', '🏫', '✅', '📌', '📞', '🎉', '📚', '📝', '👋', '₹', '•', '—', '→'
    ]
  };

  global.CambridgeTranslit = {
    transliterateWord,
    KEYPADS
  };
})(window);
