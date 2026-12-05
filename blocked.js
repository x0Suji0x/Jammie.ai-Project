// blocked.js — owned by faiz (docs/qa)
// contract: window.isBlocked(text) -> true if text contains a blocked word

(function () {
  var BLOCKED_WORDS = [
    // slurs & hate speech
    "nigger", "nigga", "faggot", "fag", "dyke", "tranny", "retard", "retarded",
    "chink", "spic", "kike", "wetback", "raghead", "towelhead", "cracker",
    "paki", "bitch", "whore", "slut", "cunt", "bastard", "motherfucker",
    "fuck", "shit", "asshole", "dickhead", "prick", "wanker",

    // religion
    "hindu", "muslim", "islam", "islamic", "christian", "christ", "jesus",
    "allah", "quran", "bible", "temple", "mosque", "church", "gurdwara",
    "sikh", "jain", "buddhist", "jew", "jewish", "kafir", "jihad", "hindutva",
    "convert", "blasphemy",

    // caste
    "brahmin", "dalit", "shudra", "kshatriya", "vaishya", "chamar", "bhangi",
    "sc/st", "obc", "caste", "untouchable", "reservation", "savarna",

    // politics
    "bjp", "congress", "aap", "modi", "rahul", "gandhi", "kejriwal",
    "trump", "biden", "election", "vote", "parliament", "communist",
    "fascist", "nazi", "hitler", "terrorist", "terrorism", "anti-national",
    "propaganda",

    // body jokes & appearance shaming
    "fat", "fatso", "obese", "ugly", "skinny", "anorexic", "midget",
    "dwarf", "bald", "balding", "boobs", "tits", "ass", "butt", "penis",
    "vagina", "dick", "cock", "pussy", "boner", "sexy", "nude", "naked",
    "porn", "horny"
  ];

  // Build word-boundary regexes once for fast, accurate matching
  var BLOCKED_PATTERNS = BLOCKED_WORDS.map(function (word) {
    var escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp("\\b" + escaped + "\\b", "i");
  });

  window.isBlocked = function (text) {
    if (!text || typeof text !== "string") {
      return false;
    }
    var cleaned = text.trim();
    if (!cleaned) {
      return false;
    }
    for (var i = 0; i < BLOCKED_PATTERNS.length; i++) {
      if (BLOCKED_PATTERNS[i].test(cleaned)) {
        return true;
      }
    }
    return false;
  };
})();
