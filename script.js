/* ==========================================================
   hookmebysam — Full Application Logic
   ========================================================== */

'use strict';

// ==========================================================
// CONSTANTS & INITIAL DATA
// ==========================================================

const PROFILES_DATA = [
  {
    id: 'p1', name: 'Zainab', age: 22,
    occupation: 'Product Designer @ Paystack',
    education: 'University of Lagos (Unilag)',
    location: 'Lekki Phase 1, Lagos',
    height: '5\'7" (170 cm)',
    zodiac: 'Scorpio ♏',
    drinking: 'Socially 🍷',
    smoking: 'Non-smoker 🚭',
    workout: 'Active (Pilates & Gym) 🧘',
    tags: ['Amapiano 🎵', 'Travel ✈️', 'Coffee ☕'],
    bio: 'Tech lover, massive music head. Let\'s exchange playlists and chill at Lekki beach. Swipe right for positive vibes!',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=80',
    photos: [
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1523824921871-d6f1a15151f1?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=700&q=80'
    ],
    prompts: [
      { question: 'My simple pleasures...', answer: 'Warm cinnamon rolls, late-night driving playlists, and the sound of rain on Sunday morning.' },
      { question: 'Together, we could...', answer: 'Explore every rooftop lounge in Lagos, discover hidden art spots, and exchange Spotify blends.' },
      { question: 'A life goal of mine...', answer: 'Design an award-winning app and spend December watching sunsets in Cape Town.' }
    ],
    voiceIntro: { duration: '0:14', text: "Hey! I'm Zainab. I love listening to fresh Amapiano, designing sleek apps, and discovering new coffee spots in Lagos. Swipe right and say hi!" },
    distance: '3 km', isVerified: false, intent: 'dating', mutualChance: true,
    autoReply: 'Hey! Thanks for matching with me 😊 I was just listening to some new Amapiano tracks. Are you into music?',
    aiPrompt: 'Beautiful professional portrait of a 22 year old African woman smiling, Amapiano aesthetic, vibrant lighting, highly detailed studio photo'
  },
  {
    id: 'p2', name: 'Tunde', age: 25,
    occupation: 'Software Engineer & Indie Game Dev',
    education: 'University of Ibadan',
    location: 'Bodija, Ibadan',
    height: '6\'1" (185 cm)',
    zodiac: 'Taurus ♉',
    drinking: 'On special occasions 🥂',
    smoking: 'Never 🚫',
    workout: 'Basketball & Weights 🏀',
    tags: ['Gamer 🎮', 'Ibadan 🏞️', 'Foodie 🍕'],
    bio: 'Software developer by day, PS5 legend by night. Looking for someone to check out cool lounges in Ibadan.',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=700&q=80',
    photos: [
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=700&q=80'
    ],
    prompts: [
      { question: 'A boundary of mine is...', answer: 'Don\'t pause my multiplayer game unless there is freshly delivered jollof rice ready.' },
      { question: 'The key to my heart is...', answer: 'Competitive banter, good gaming setup recommendations, and exploring underrated food spots.' },
      { question: 'Two truths and a lie...', answer: 'Built an AI bot for chess, met Burna Boy at a lounge, ranked top 100 in FIFA West Africa.' }
    ],
    voiceIntro: { duration: '0:16', text: "What's up, I'm Tunde. Software dev by day, PS5 legend by night. If you love banter, good tech discussions, and authentic jollof rice, let's connect!" },
    distance: '12 km', isVerified: false, intent: 'friends', mutualChance: false,
    autoReply: '',
    aiPrompt: 'Close portrait of a young African man, 25 years old software engineer, tech setup in background, soft twilight lighting, cinematic'
  },
  {
    id: 'p3', name: 'Amara', age: 24,
    occupation: 'Fashion Label Creative Director',
    education: 'Covenant University',
    location: 'Victoria Island, Lagos',
    height: '5\'9" (175 cm)',
    zodiac: 'Leo ♌',
    drinking: 'Champagne & Cocktails 🍸',
    smoking: 'Non-smoker 🚭',
    workout: 'Hot Yoga & Reformer 🧘‍♀️',
    tags: ['Fashion 👗', 'Aesthetics 📸', 'Brunch 🥂'],
    bio: 'Fashion label designer. Let\'s take aesthetic polaroid pictures together and find the best pancake spot in Lagos.',
    image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=700&q=80',
    photos: [
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=700&q=80'
    ],
    prompts: [
      { question: 'My ideal Sunday looks like...', answer: 'Golden hour polaroid shoots, bottomless mimosa brunch, and curating fashion moodboards.' },
      { question: 'Green flags I look for...', answer: 'Consistent communication, someone who appreciates high aesthetics, and spontaneous weekend road trips.' },
      { question: 'Together, we could...', answer: 'Host unforgettable dinner parties and hunt down the most scenic travel destinations.' }
    ],
    voiceIntro: { duration: '0:15', text: "Hey there! I'm Amara. Fashion designer and aesthetic enthusiast. I'm all about spontaneous road trips, aesthetic photography, and good vibes. Looking forward to meeting someone special!" },
    distance: '7 km', isVerified: false, intent: 'relationship', mutualChance: true,
    autoReply: 'Hi! I saw your profile and loved your bio. Are you ready for a photo session? 📸',
    aiPrompt: 'Gorgeous artistic portrait of a creative 24 year old Nigerian fashion designer, studio backdrop with textiles, modern Lagos fashion, high detail'
  },
  {
    id: 'p4', name: 'Chidi', age: 27,
    occupation: 'Contemporary Art Curator & Host',
    education: 'Babcock University',
    location: 'Ikoyi, Lagos',
    height: '6\'2" (188 cm)',
    zodiac: 'Sagittarius ♐',
    drinking: 'Wine collector 🍷',
    smoking: 'Socially on rooftops 💨',
    workout: 'CrossFit & Swimming 🏊',
    tags: ['Fitness 💪', 'Art 🎨', 'Business 📈'],
    bio: 'Art gallery host. If you love fitness and museum date nights, let\'s connect.',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=700&q=80',
    photos: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1480429370139-e0132c086e2a?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1513956589380-bad6acb9b9d4?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1492447273231-0f8fecec1e3a?auto=format&fit=crop&w=700&q=80'
    ],
    prompts: [
      { question: 'The best travel story I have...', answer: 'Backpacking across Dakar and ending up curating an impromptu beachside pop-up gallery.' },
      { question: 'I get along best with people who...', answer: 'Have deep curiosity, appreciate contemporary African art, and never take themselves too seriously.' },
      { question: 'Dating me is like...', answer: 'VIP invites to gallery openings followed by 2 AM street food runs in high fashion.' }
    ],
    voiceIntro: { duration: '0:18', text: "Hello! I'm Chidi. Contemporary art curator and fitness lover. If your idea of a great date includes gallery walks, good wine, and deep conversation, we'll get along great." },
    distance: '5 km', isVerified: false, intent: 'relationship', mutualChance: true,
    autoReply: 'Hey! Glad we matched. What\'s your idea of a perfect weekend getaway? 🌊',
    aiPrompt: 'Close headshot of a handsome smiling 27 year old African man, gallery director, blurred artistic oil paintings background, clean lighting'
  },
  {
    id: 'p5', name: 'Sade', age: 23,
    occupation: 'Editorial Content Strategist',
    education: 'Obafemi Awolowo University (OAU)',
    location: 'Yaba, Lagos',
    height: '5\'6" (168 cm)',
    zodiac: 'Virgo ♍',
    drinking: 'Rarely ☕',
    smoking: 'Non-smoker 🚭',
    workout: 'Long nature walks & cycling 🚴‍♀️',
    tags: ['Books 📚', 'Nature 🌿', 'Yoruba Dem 💫'],
    bio: 'Bookworm and part-time content designer. Looking for honest connections only. Tell me your favorite book!',
    image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=700&q=80',
    photos: [
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=700&q=80'
    ],
    prompts: [
      { question: 'My most controversial opinion...', answer: 'Physical books with highlighted margins will always beat e-readers by a country mile.' },
      { question: 'I\'ll know it\'s time to delete this app when...', answer: 'We get lost talking about our favorite authors for four hours straight without looking at our phones.' },
      { question: 'My simple pleasures...', answer: 'Fresh matcha latte, buying flowers for myself, and the smell of old bookstores.' }
    ],
    voiceIntro: { duration: '0:15', text: "Hi! I'm Sade. Huge bookworm, content strategist, and lover of quiet nature walks. Tell me your favorite book when we match!" },
    distance: '18 km', isVerified: false, intent: 'dating', mutualChance: false,
    autoReply: '',
    aiPrompt: 'Thoughtful close portrait of a 23 year old African girl in a beautiful botanical garden holding a vintage book, natural ambient sunshine'
  },
  {
    id: 'p6', name: 'Kemi', age: 30,
    occupation: 'Senior Architect & Urban Designer',
    education: 'University of Lagos & Columbia Univ.',
    location: 'Banana Island, Ikoyi',
    height: '5\'8" (173 cm)',
    zodiac: 'Capricorn ♑',
    drinking: 'Dry red wine 🍷',
    smoking: 'Non-smoker 🚭',
    workout: 'Pilates & Morning jogs 🏃‍♀️',
    tags: ['Architecture 🏛️', 'Wine 🍷', 'Travel ✈️'],
    bio: 'Architect & rooftop enthusiast. Seeking deep conversations over wine or black coffee. Tell me your favorite city!',
    image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=700&q=80',
    photos: [
      'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1589156280159-27698a70f29e?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1567532939604-b6b5b0db2604?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=80'
    ],
    prompts: [
      { question: 'What I order for the table...', answer: 'Truffle fries, a bold Cabernet, and calamari to share while talking about architecture.' },
      { question: 'My golden rule in life...', answer: 'Design with purpose, speak with honesty, and always protect your inner peace.' },
      { question: 'Together, we could...', answer: 'Travel to Lisbon and Milan to study brutalist architecture and taste real gelato.' }
    ],
    voiceIntro: { duration: '0:14', text: "Hey! I'm Kemi. Medical doctor and wellness enthusiast. Looking for genuine connection with someone ambitious, kind, and emotionally grounded." },
    distance: '35 km', isVerified: false, intent: 'relationship', mutualChance: true,
    autoReply: 'Hello! Really liked your vibe. What\'s your favorite spot in town?',
    aiPrompt: 'Portrait of a 30 year old African woman architect smiling, modern office, natural warm lighting'
  },
  {
    id: 'p7', name: 'Emeka', age: 34,
    occupation: 'Fintech Co-Founder & Angel Investor',
    education: 'Imperial College London',
    location: 'Eko Atlantic, Lagos',
    height: '6\'0" (183 cm)',
    zodiac: 'Aries ♈',
    drinking: 'Socially 🥃',
    smoking: 'Never 🚫',
    workout: 'Competitive Tennis & Gym 🎾',
    tags: ['Tennis 🎾', 'Jazz 🎷', 'Fintech 💳'],
    bio: 'Fintech founder, tennis player, jazz vinyl collector. Looking for a genuine partner in crime for weekend trips.',
    image: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=700&q=80',
    photos: [
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=700&q=80'
    ],
    prompts: [
      { question: 'Teach me something about...', answer: 'Your favorite underground artists, or how you view the world differently than everyone else.' },
      { question: 'My love language is...', answer: 'Acts of service, thoughtful surprise trips, and undivided presence without phones.' },
      { question: 'The hallmark of a great date is...', answer: 'When time completely slips away and the restaurant staff is gently dimming the lights around us.' }
    ],
    voiceIntro: { duration: '0:17', text: "Hey everyone, I'm Emeka. Fintech founder and avid runner. Looking for someone with a great sense of humor who loves traveling and trying new restaurants." },
    distance: '55 km', isVerified: false, intent: 'relationship', mutualChance: true,
    autoReply: 'Hey there! Nice to connect with you. How is your week going?',
    aiPrompt: 'Portrait of a 34 year old handsome African man in tennis gear, clean aesthetic lighting'
  },
  {
    id: 'p8', name: 'Folake', age: 21,
    occupation: 'Visual Brand Designer & Stylist',
    education: 'University of Benin (UNIBEN)',
    location: 'Surulere, Lagos',
    height: '5\'5" (165 cm)',
    zodiac: 'Gemini ♊',
    drinking: 'Cocktails with friends 🍹',
    smoking: 'Non-smoker 🚭',
    workout: 'Dance cardio & Afro-fusion 💃',
    tags: ['Design 🎨', 'Foodie 🍜', 'Afrobeats 💃'],
    bio: 'Design student & foodie. Show me the best suya joint in town and let us vibe to Burna Boy.',
    image: 'https://images.unsplash.com/photo-1523824921871-d6f1a15151f1?auto=format&fit=crop&w=700&q=80',
    photos: [
      'https://images.unsplash.com/photo-1523824921871-d6f1a15151f1?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=700&q=80',
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=700&q=80'
    ],
    prompts: [
      { question: 'The quickest way to my heart...', answer: 'Spicy Asun, ice-cold Chapman, and taking me to a high-energy live Afrobeats concert.' },
      { question: 'Don\'t match with me if...', answer: 'You can\'t handle bad car karaoke or impromptu street photography sessions.' },
      { question: 'I\'m weirdly good at...', answer: 'Guessing people\'s zodiac signs within five minutes of meeting them.' }
    ],
    voiceIntro: { duration: '0:15', text: "Hi! I'm Folake. Brand marketer and live music fan. Catch me at concerts or hosting dinner with friends. Let's make memorable moments together!" },
    distance: '9 km', isVerified: false, intent: 'dating', mutualChance: true,
    autoReply: 'Hey! Your profile caught my eye. What\'s your go-to weekend plan? ✨',
    aiPrompt: 'Portrait of a stylish 21 year old African girl smiling warmly, aesthetic lighting'
  }
];

const PREMIUM_MATCHES = [
  {
    id: 'pm1', name: 'Fifi', age: 23,
    tags: ['Vibe ⚡', 'Music 🎷'],
    bio: 'Aesthetic queen. Already liked you!',
    image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=300&q=80',
    distance: '2 km', mutualChance: true,
    autoReply: 'Wow, we finally matched! I\'ve been waiting for you 😍'
  },
  {
    id: 'pm2', name: 'Kemi', age: 24,
    tags: ['Brunch 🥞', 'Art 🎨'],
    bio: 'Let\'s explore Lagos galleries. Already liked you!',
    image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=300&q=80',
    distance: '4 km', mutualChance: true,
    autoReply: 'Hey! You upgraded to VIP too? Love to see it! 👑'
  }
];

// ==========================================================
// APP STATE
// ==========================================================

const AUTH_SCREENS = ['login', 'signup', 'signupSuccess'];
const MAIN_SCREENS = ['discovery', 'matches', 'chatsList', 'chat', 'profile', 'settings'];

let appState = {
  isLoggedIn: false,
  currentScreen: 'login',
  previousScreen: 'login',
  currentChatId: null,
  isDragging: false,
  startX: 0, startY: 0,
  currentX: 0, currentY: 0,
  activeCard: null,
  lastAction: null,
  isRecording: false,
  signupStep: 1,
  signupGender: '', // chosen by the person; never defaulted
  signupInterests: [],
  selectedPricingTier: 2,
  aiSelectedProfileId: 'p3',
  isVip: false,
  freeRewinds: 1,
  freeAiGens: 1,
  boostSecondsLeft: 0,
  isTypingVisible: false,
  activeSafetyPartner: null,
};

// Blank until a real account (or the demo guest) is loaded: nothing here may read as someone's real profile.
let currentUser = {
  id: 'me',
  name: '',
  username: '',
  email: '',
  age: null,
  bio: '',
  image: '',
  avatar: '',
  location: '',
  gender: '',
  interests: [],
};

let profileStack = [...PROFILES_DATA];
window.profileStack = profileStack;
var _longPressTimer = null;
var _reactionPickerOpen = false;
var _currentReactionSheetData = null;
var _mpxQueue = [];
var _mpxActiveIdx = 0;
var _lightboxCurrentSrc = '';
var _lightboxCurrentMsgId = '';
var _lightboxIsVideo = false;
var _lightboxRotation = 0;
let matchedUsers = [];
let conversations = {};
let blockedUsers = [];
let archivedChatIds = (() => {
  try {
    const saved = localStorage.getItem('hmbs_archived_chats');
    return new Set(saved ? JSON.parse(saved) : []);
  } catch (_) {
    return new Set();
  }
})();
let deletedConvoIds = (() => {
  try {
    const saved = localStorage.getItem('hmbs_deleted_convos');
    return new Set(saved ? JSON.parse(saved) : []);
  } catch (_) {
    return new Set();
  }
})();
// One set of Discover defaults, used for a new account, the filter sheet, Settings and Reset.
const DISCOVERY_DEFAULTS = { maxDistance: 50, minAge: 18, maxAge: 50 };
let settings = {
  maxDistance: DISCOVERY_DEFAULTS.maxDistance,
  minAge: DISCOVERY_DEFAULTS.minAge, maxAge: DISCOVERY_DEFAULTS.maxAge,
  intent: 'all',
  verifiedOnly: false,
  notifMatches: true,
  notifMessages: true,
  notifLikes: false,
  showOnline: true,
  shareLocation: true,
};
window.settings = settings;

// Known dummy / AI demo profile IDs
const DUMMY_USER_IDS = ['p1', 'p2', 'p3', 'p4', 'p5', 'pm1', 'pm2', 's1', 's2', 's3', 's4', 's5'];

// True only for the built-in sample profiles (and demo/guest ids). This used to be guessed
// from the id's shape (shorter than 20 characters, contains "_", or STARTS WITH "p"), so
// any real user whose Firebase uid happened to begin with "p" could never be called: the
// call was simulated locally and their phone never rang, and their online status was hidden.
// Interest labels are shown as words only: emoji in stored labels ("Travel ✈️") are dropped.
function tagLabel(t) {
  return String(t == null ? '' : t).replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, '').replace(/\s+/g, ' ').trim() || String(t || '');
}

function isSampleProfileId(id) {
  if (!id) return true;
  const s = String(id);
  if (DUMMY_USER_IDS.includes(s) || s === 'samantha' || s.startsWith('demo')) return true;
  return typeof PROFILES_DATA !== 'undefined' && PROFILES_DATA.some(p => p.id === s && !p.isRealUser);
}
window.isSampleProfileId = isSampleProfileId;

// ---------- Pictures that fail to load ----------
// A photo that can't load (deleted, offline, bad link) never shows the browser's broken-image
// icon: it quietly becomes a neutral placeholder. Applies to every <img> in the app.
const BROKEN_IMG_PLACEHOLDER = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160"><rect width="120" height="160" fill="#8f8389"/>' +
  '<circle cx="60" cy="62" r="22" fill="#ffffff" fill-opacity=".55"/><path d="M20 140c4-26 22-40 40-40s36 14 40 40" fill="#ffffff" fill-opacity=".55"/></svg>');
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!img || img.tagName !== 'IMG' || img.dataset.fallback === '1') return;
  img.dataset.fallback = '1';
  img.classList.add('img-fallback');
  img.src = BROKEN_IMG_PLACEHOLDER;
}, true);

function isRealUserLoggedIn() {
  return Boolean(
    (typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser) ||
    (appState.isLoggedIn && (
      currentUser.email || currentUser.phone || (currentUser.id && currentUser.id !== 'me' && !currentUser.id.startsWith('demo'))
    ) && !(currentUser.email || '').includes('guest') && !(currentUser.email || '').includes('demo'))
  );
}

function isGuestMode() {
  return !isRealUserLoggedIn();
}
window.isRealUserLoggedIn = isRealUserLoggedIn;
window.isGuestMode = isGuestMode;

// ==========================================================
// AGE GATE — 18+ self-declaration
// ==========================================================

// The gate itself is shown, confirmed and rejected by small inline functions in index.html so it appears before
// the app loads. Here it only joins the shared dialog handling (focus trap, focus return).
setTimeout(function initAgeGate() {
  // deferred so the dialog helpers further down this file are defined
  const overlay = document.getElementById('ageGateOverlay');
  if (!overlay || getComputedStyle(overlay).display === 'none') return;
  dialogOpened(overlay, { focus: '#ageGateConfirmBtn' });
}, 0);

// ==========================================================
// INIT — Fast Instant Boot (no waiting for external assets)
// ==========================================================

function bootApplication() {
    try {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  } catch (e) {}
  // The phone's status and navigation bars are matched to the theme in setTheme() (syncSystemBars).

  loadFromStorage();
  applyThemePreference();
  applyFontPreference();
  try { const bt = document.getElementById('toggleBlurExplicit'); if (bt) bt.checked = nsfwBlurEnabled(); } catch (_) {}

  const isRedirecting = (typeof sessionStorage !== 'undefined') && sessionStorage.getItem('hmbs_google_redirecting') === 'true';

  if (appState.isLoggedIn) {
    showScreen('discovery');
    initMainApp();
  } else if (isRedirecting) {
    showScreen('login');
    updateHeaderForAuth();
    const btn = document.getElementById('googleLoginBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Signing in with Google...';
    }
  } else {
    showScreen('login');
    updateHeaderForAuth();
    if (typeof getLockoutSecondsRemaining === 'function' && getLockoutSecondsRemaining() > 0) {
      startLockoutTimer();
    }
    try {
      const rememberedEmail = localStorage.getItem('hmbs_remember_email');
      if (rememberedEmail) {
        const emailField = document.getElementById('loginEmail');
        if (emailField && !emailField.value) emailField.value = rememberedEmail;
      }
    } catch (_) {}
  }

  // Ensure redirect auth result is processed after page returns from Google
  if (typeof fbAuth !== 'undefined' && fbAuth && typeof fbAuth.getRedirectResult === 'function') {
    // Back from Google with no result: some browsers (installed desktop apps, Chrome blocking
    // third-party storage) drop the session on the way back. Never leave the button stuck on
    // "Signing in…": use a session Firebase did restore, otherwise say so and let them retry.
    let redirectSettled = false;
    const redirectGaveNothing = () => {
      if (redirectSettled) return;
      redirectSettled = true;
      if (!isRedirecting || appState.isLoggedIn) return;
      if (fbAuth.currentUser) { handleGoogleLoginSuccess(fbAuth.currentUser); return; }
      resetGoogleLoginButton('Google sign-in didn’t finish. Please try again, or sign in with email.');
    };
    if (isRedirecting) setTimeout(redirectGaveNothing, 20000);
    fbAuth.getRedirectResult().then((result) => {
      if (result && result.user) {
        redirectSettled = true;
        const resolver = typeof window.resolveGoogleSignIn === 'function' ? window.resolveGoogleSignIn(result) : Promise.resolve(result.user);
        resolver.then(u => handleGoogleLoginSuccess(u));
      } else {
        // Give a restored session a moment to arrive before giving up.
        setTimeout(redirectGaveNothing, fbAuth.currentUser ? 0 : 2500);
      }
    }).catch((err) => {
      redirectSettled = true;
      if (err && err.code) {
        handleGoogleAuthError(err);
      } else {
        resetGoogleLoginButton('Google sign-in didn’t finish. Please try again.');
      }
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApplication);
} else {
  bootApplication();
}

// Android app: the launch logo stays until this says the first screen is drawn, so the app goes
// straight from the logo to Discover. Waits for fonts (briefly) so text appears in the right font.
(function signalAppReady() {
  let sent = false;
  const send = () => {
    if (sent) return;
    sent = true;
    try { const p = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null; if (p && typeof p.appReady === 'function') p.appReady().catch(() => {}); } catch (_) {}
  };
  const afterPaint = () => requestAnimationFrame(() => requestAnimationFrame(send));
  const fontsIn = document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 700))]) : Promise.resolve();
  const start = () => fontsIn.then(afterPaint, afterPaint);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
  else setTimeout(start, 0);
  setTimeout(send, 4000);
})();

// Runs at start-up from saved data, and again once Firebase has restored the session.
// The second run must not blank anything the first one already showed (that was the
// "loads, goes blank, loads again" effect), and one-time setup only happens once.
function initMainApp() {
  if (typeof initUserPresenceTracking === 'function') initUserPresenceTracking();
  const firstRun = !window.__mainAppStarted;
  window.__mainAppStarted = true;
  if (isRealUserLoggedIn()) {
    // Purge any guest/demo dummy AI profiles so the logged-in user only interacts with 100% real users
    matchedUsers = (matchedUsers || []).filter(u => !DUMMY_USER_IDS.includes(u.id));
    DUMMY_USER_IDS.forEach(id => delete conversations[id]);
    profileStack = (profileStack || []).filter(p => p && !DUMMY_USER_IDS.includes(p.id) && !PROFILES_DATA.some(d => d.id === p.id));
    if (!profileStack.length) restoreDiscoveryCache();
    saveToStorage();
  } else {
    // Guest exploration mode: allow playing with demo profiles
    profileStack = [...PROFILES_DATA];
  }

  if (firstRun || !document.querySelector('#cardStack .profile-card')) renderCardStack();
  renderMatchesView();
  renderProfileScreen();
  renderSettingsScreen();
  renderAiLabPicker();
  applyVipUI();
  renderStoriesRow();
  initCommunityStoriesListener();
  updateMatchesNotificationBadge();
  if (typeof checkProfileCompletenessAndAlert === 'function') checkProfileCompletenessAndAlert();

  // Fetch real registered users from Firestore into the card stack
  loadProfilesForDiscovery();
  if (typeof refreshOfficial === 'function') refreshOfficial(true);
  if (typeof scheduleDateCheckIn === 'function') setTimeout(scheduleDateCheckIn, 1500); // a date that's due asks if you're safe

  // Subscribe to real-time matches from Firestore
  if (typeof listenToUserMatches === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    listenToUserMatches(applyMatchesUpdate);
  }
  if (!firstRun) return; // the rest is one-time setup

  // Ask for notification permission after a short delay
  setTimeout(requestNotificationPermission, 3500);

  // Register service worker for FCM push notifications
  if (typeof initPushNotifications === 'function' && isRealUserLoggedIn()) {
    setTimeout(() => initPushNotifications(), 4000);
  }

  // Register service worker for PWA & Push
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      // Periodically check for SW updates
      setInterval(() => { reg.update().catch(() => {}); }, 10 * 60 * 1000);
    }).catch(() => {});
  }

  // Initialize Pull To Refresh for PWA & mobile
  initPullToRefresh();

  // Initialize Hardware/Browser Navigation History (Back & Forward buttons)
  initNavigationHistory();
}

function isContactBlocked(userId) {
  if (!userId) return false;
  if (window.__blockedUserIds && window.__blockedUserIds.has(userId)) return true;
  if (typeof blockedUsers !== 'undefined' && Array.isArray(blockedUsers) && blockedUsers.some(b => b.id === userId)) return true;
  try {
    const raw = localStorage.getItem('hmbs_blocked');
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.some(b => b.id === userId)) return true;
    }
  } catch (_) {}
  return false;
}

// Reusable handler to process matches & messages payload from Firestore
function applyMatchesUpdate(realMatches) {
  if (!Array.isArray(realMatches)) return;
  const currentUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) ? fbAuth.currentUser.uid : (currentUser?.id || null);

  // Authoritatively isolate matches for real users:
  // If the user has 0 matches or only a subset of matches, remove any previous account's stale matches!
  if (currentUid && (typeof isRealUserLoggedIn === 'function' ? isRealUserLoggedIn() : !isGuestMode())) {
    const realIds = new Set(realMatches.map(m => m.id));
    matchedUsers = (matchedUsers || []).filter(u => realIds.has(u.id));

    // Also prune conversation threads that do not belong to this user's authorized matches
    for (const chatId in conversations) {
      if (!realIds.has(chatId)) {
        delete conversations[chatId];
        if (appState.currentChatId === chatId) {
          appState.currentChatId = null;
        }
      }
    }
  }

  if (realMatches.length === 0) {
    window._initialMatchesLoaded = true;
    sortMatchedUsersByLatest();
    renderMatchesView();
    if (typeof renderChatsInbox === 'function') renderChatsInbox();
    updateMatchesNotificationBadge();
    saveToStorage();
    return;
  }

  reportDeliveredFromMatches(realMatches, currentUid);

  let hasNewIncomingMessage = false;
  realMatches.forEach(m => {
    if (!m || !m.id || isContactBlocked(m.id)) {
      // Never process or notify for a blocked contact!
      return;
    }
    if (!DUMMY_USER_IDS.includes(m.id)) {
      const deletedAt = Number(localStorage.getItem('hmbs_deleted_' + m.id) || 0);
      let lastMsgTime = 0;
      if (m.lastUpdated) {
        if (typeof m.lastUpdated === 'number') lastMsgTime = m.lastUpdated;
        else if (m.lastUpdated?.toMillis) lastMsgTime = m.lastUpdated.toMillis();
        else if (m.lastUpdated?.seconds) lastMsgTime = m.lastUpdated.seconds * 1000;
      }
      if (deletedConvoIds.has(m.id)) {
        if (!lastMsgTime || lastMsgTime <= deletedAt) {
          // Conversation was deleted by the user and has no new messages since deletion; do not restore
          return;
        } else {
          // Partner sent a brand-new message after deletion; restore chat
          deletedConvoIds.delete(m.id);
          try { localStorage.setItem('hmbs_deleted_convos', JSON.stringify(Array.from(deletedConvoIds))); } catch (_) {}
        }
      }

      const existingIndex = matchedUsers.findIndex(u => u.id === m.id);
      if (existingIndex === -1) {
        matchedUsers.unshift(m);
        if (window._initialMatchesLoaded) {
          showToast(`New Match with ${m.name || 'someone special'}!`, 'gold');
          triggerSystemNotification(`🎉 New Match with ${m.name || 'someone special'}!`, {
            body: 'You both liked each other! Tap to chat 💕',
            data: { matchId: m.id }
          });
        }
      } else {
        matchedUsers[existingIndex] = { ...matchedUsers[existingIndex], ...m };
      }
      if (!conversations[m.id]) {
        conversations[m.id] = { messages: [] };
      }
      // If match doc has latest message from partner, check if it's genuinely a new incoming message
      if (m.lastMessage && m.lastSender && fbAuth?.currentUser && m.lastSender !== fbAuth.currentUser.uid) {
        const msgs = conversations[m.id].messages;
        const maxExistingTimestamp = msgs.reduce((max, msg) => Math.max(max, msg.timestamp || 0), 0);
        const lastReadTime = conversations[m.id].lastReadTimestamp || 0;
        const msgTime = (typeof m.lastUpdated === 'number') ? m.lastUpdated : (m.lastUpdated?.toMillis ? m.lastUpdated.toMillis() : Date.now());

        // Check if this message already exists in local conversation
        const alreadyExists = msgs.some(existing => 
          (existing.text === m.lastMessage && (existing.sender === 'them' || existing.senderId === m.lastSender)) ||
          (existing.timestamp && msgTime && Math.abs(existing.timestamp - msgTime) < 5000)
        );

        // Check if message is older than existing messages or already read
        const isOlderOrRead = (msgTime <= maxExistingTimestamp) || (msgTime <= lastReadTime);

        if (!alreadyExists && !isOlderOrRead) {
          const isViewing = (appState.currentScreen === 'chat' && appState.currentChatId === m.id);
          const isVoicePreview = m.lastMessage.includes('Voice note') || m.lastMessage.includes('🎤');
          if (!isViewing) {
            msgs.push({
              id: 'remote_' + msgTime,
              sender: 'them',
              senderId: m.lastSender,
              text: m.lastMessage,
              isVoice: isVoicePreview,
              read: false,
              timestamp: msgTime
            });
            msgs.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
            movePartnerToTop(m.id);
          }

          if (!isViewing && !wasAlreadyNotified(m.id, m.lastUpdated ? msgTime : 0, m.lastMessage)) {
            hasNewIncomingMessage = true;
            showToast(`${m.name}: ${m.lastMessage.substring(0, 36)}...`, 'info');
            triggerSystemNotification(`💬 ${m.name}`, {
              body: m.lastMessage,
              data: { matchId: m.id }
            });
          }
          // Announced (or seen in the open chat): never announce this message again.
          markNotified(m.id, m.lastUpdated ? msgTime : 0, m.lastMessage);
        }
      }
    }
  });
  window._initialMatchesLoaded = true;
  sortMatchedUsersByLatest();
  renderMatchesView();
  if (typeof renderChatsInbox === 'function') {
    renderChatsInbox();
  }
  updateMatchesNotificationBadge();
  saveToStorage();
  clearTimeout(window._prefetchChatsTimer);
  window._prefetchChatsTimer = setTimeout(() => { prefetchRecentChats(); }, 1200);
  if (hasNewIncomingMessage) {
    playNotificationSound();
    if (navigator.vibrate) {
      try { navigator.vibrate([30, 50, 30]); } catch (_) {}
    }
  }
}

// Unified auto-refresh & pull-to-refresh runner (WhatsApp/Instagram-style in-place data sync)
async function refreshAppData({ manual = false, background = false } = {}) {
  try {
    if (!isRealUserLoggedIn()) {
      return;
    }

    // 1. Direct one-shot pull of latest matches and messages
    if (typeof fetchUserMatchesDirectly === 'function') {
      const freshMatches = await fetchUserMatchesDirectly();
      if (freshMatches && freshMatches.length > 0) {
        applyMatchesUpdate(freshMatches);
      }
    }

    // 2. Refresh discovery stack if viewing discovery
    if (appState.currentScreen === 'discovery') {
      loadProfilesForDiscovery();
    }

    // 3. Update stories & badges
    if (typeof loadCommunityStories === 'function') {
      loadCommunityStories();
    }
    updateMatchesNotificationBadge();

    if (manual) {
      if (navigator.vibrate) {
        try { navigator.vibrate(15); } catch (_) {}
      }
    }
  } catch (err) {
    console.warn('App refresh error:', err);
  }
}

// PWA Auto-Refresh when returning to app (Instant live sync like WhatsApp)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && isRealUserLoggedIn()) {
    console.log('📱 App resumed in foreground — syncing notifications and matches...');
    refreshAppData({ background: true });
  }
});

window.addEventListener('focus', () => {
  if (isRealUserLoggedIn()) {
    refreshAppData({ background: true });
  }
});

// Periodic live background sync every 15 seconds (auto-updates while using the app)
setInterval(() => {
  if (document.visibilityState === 'visible' && isRealUserLoggedIn()) {
    refreshAppData({ background: true });
  }
}, 15000);

// Smooth Pull-To-Refresh Gesture Controller (Native WhatsApp / Instagram feel)
function initPullToRefresh() {
  const indicator = document.getElementById('ptrIndicator');
  const icon = document.getElementById('ptrIcon');
  if (!indicator) return;

  if (window._ptrBound) return;
  window._ptrBound = true;

  let startY = 0;
  let startX = 0;
  let isPulling = false;
  let isRefreshing = false;
  const PULL_THRESHOLD = 72;
  const MAX_PULL = 92;

  function isPtrAllowed() {
    // Only allow pull-to-refresh on top-level matches or chats list screens, NEVER in chat threads or modals!
    if (appState.currentScreen === 'chat') return false;
    if (document.getElementById('chatImageLightbox')?.style.display === 'flex') return false;
    if (document.getElementById('reactionInfoModal')?.style.display === 'flex') return false;
    if (document.getElementById('storyViewerOverlay')?.style.display === 'flex') return false;
    if (document.querySelector('.modal-overlay[style*="flex"]')) return false;
    return (appState.currentScreen === 'matches' || appState.currentScreen === 'chats');
  }

  function getScrollTop() {
    const activeScreen = document.querySelector('.screen.active');
    if (!activeScreen) return window.scrollY || document.documentElement.scrollTop || 0;
    const scrollContainer = activeScreen.querySelector('.matches-workspace, .inbox');
    if (scrollContainer && scrollContainer.scrollTop !== undefined) {
      return scrollContainer.scrollTop;
    }
    return activeScreen.scrollTop || window.scrollY || document.documentElement.scrollTop || 0;
  }

  document.addEventListener('touchstart', (e) => {
    if (!isPtrAllowed() || isRefreshing || !e.touches || e.touches.length === 0) return;
    if (getScrollTop() <= 2) {
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      isPulling = false;
    } else {
      startY = 0;
    }
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!isPtrAllowed() || !startY || isRefreshing || !e.touches || e.touches.length === 0) return;
    const currentY = e.touches[0].clientY;
    const currentX = e.touches[0].clientX;
    const diffY = currentY - startY;
    const diffX = currentX - startX;

    // Ignore horizontal swipes
    if (Math.abs(diffX) > Math.abs(diffY) * 0.75) {
      startY = 0;
      return;
    }

    // Require deliberate pull (> 22px) and at top of container
    if (diffY > 22 && getScrollTop() <= 2) {
      isPulling = true;
      const pullDistance = Math.min(MAX_PULL, (diffY - 22) * 0.42);
      indicator.classList.add('ptr-pulling');
      indicator.style.transform = `translate3d(-50%, ${pullDistance}px, 0)`;

      const rotation = Math.min(360, (pullDistance / PULL_THRESHOLD) * 360);
      if (icon) icon.style.transform = `rotate(${rotation}deg)`;
    }
  }, { passive: true });

  const endPull = async () => {
    if (!isPulling || isRefreshing) {
      startY = 0;
      isPulling = false;
      return;
    }

    indicator.classList.remove('ptr-pulling');
    const transform = indicator.style.transform || '';
    const match = transform.match(/translate3d\(-50%,\s*([0-9.]+)px/);
    const currentDistance = match ? parseFloat(match[1]) : 0;

    if (currentDistance >= PULL_THRESHOLD) {
      isRefreshing = true;
      indicator.classList.add('ptr-refreshing');
      indicator.style.transform = 'translate3d(-50%, 16px, 0)';
      if (navigator.vibrate) {
        try { navigator.vibrate(10); } catch (_) {}
      }

      const startTime = Date.now();
      await refreshAppData({ manual: true });
      const elapsed = Date.now() - startTime;
      if (elapsed < 450) {
        await new Promise(r => setTimeout(r, 450 - elapsed));
      }

      setTimeout(() => {
        indicator.classList.remove('ptr-refreshing');
        indicator.style.transform = 'translate3d(-50%, -90px, 0)';
        if (icon) icon.style.transform = 'rotate(0deg)';
        isRefreshing = false;
        isPulling = false;
        startY = 0;
      }, 250);
    } else {
      indicator.style.transform = 'translate3d(-50%, -90px, 0)';
      if (icon) icon.style.transform = 'rotate(0deg)';
      isPulling = false;
      startY = 0;
    }
  };

  document.addEventListener('touchend', endPull, { passive: true });
  document.addEventListener('touchcancel', endPull, { passive: true });
}

// ---------- Discovery cards saved on the phone ----------
// The cards left in the stack are saved, so after a restart Discover shows them at once
// while fresh ones load. Only small fields and web photo links are kept.
const DISCOVERY_CACHE_MAX = 30;
function discoveryCacheKey() {
  const uid = typeof resolveCacheUid === 'function' ? resolveCacheUid() : null;
  return uid ? getScopedStorageKey('discovery', uid) : null;
}
let _discoverySaveTimer = null;
function saveDiscoveryCache() {
  clearTimeout(_discoverySaveTimer);
  _discoverySaveTimer = setTimeout(() => {
    try {
      if (!isRealUserLoggedIn()) return;
      const key = discoveryCacheKey();
      if (!key) return;
      const web = (u) => typeof u === 'string' && /^https:\/\//.test(u);
      const keep = (profileStack || []).filter(p => p && p.id && !DUMMY_USER_IDS.includes(p.id)).slice(0, DISCOVERY_CACHE_MAX).map(p => {
        const out = {};
        ['id', 'name', 'displayName', 'age', 'gender', 'city', 'bio', 'intent', 'isVerified', 'isRealUser', 'distance', 'job', 'education', 'height', 'zodiac', 'lastActive'].forEach(k => { if (p[k] !== undefined && typeof p[k] !== 'object') out[k] = typeof p[k] === 'string' ? p[k].slice(0, 600) : p[k]; });
        if (Array.isArray(p.tags)) out.tags = p.tags.slice(0, 12);
        if (Array.isArray(p.interests)) out.interests = p.interests.slice(0, 12);
        out.image = web(p.image) ? p.image : '';
        out.photos = (Array.isArray(p.photos) ? p.photos : []).filter(web).slice(0, 6);
        return out;
      });
      localStorage.setItem(key, JSON.stringify({ at: Date.now(), cards: keep }));
    } catch (_) {}
  }, 400);
}
function restoreDiscoveryCache() {
  try {
    const key = discoveryCacheKey();
    const saved = key ? JSON.parse(localStorage.getItem(key) || 'null') : null;
    if (!saved || !Array.isArray(saved.cards) || !saved.cards.length) return false;
    if (Date.now() - Number(saved.at || 0) > 3 * 24 * 3600 * 1000) return false; // too old to be useful
    const swiped = window._swipedProfileIds || new Set();
    window._masterDiscoveryPool = saved.cards.filter(p => !swiped.has(p.id));
    profileStack = window._masterDiscoveryPool.slice();
    window.profileStack = profileStack;
    return profileStack.length > 0;
  } catch (_) { return false; }
}
window.saveDiscoveryCache = saveDiscoveryCache;
window.restoreDiscoveryCache = restoreDiscoveryCache;

let _discoveryLoading = null;
async function loadProfilesForDiscovery() {
  if (isRealUserLoggedIn()) {
    // REAL LOGGED IN USER: ONLY fetch from Firestore, never fall back to dummy AI users
    if (typeof fetchRealUsersFromFirestore !== 'function' || typeof fbAuth === 'undefined' || !fbAuth?.currentUser) {
      // Still restoring the session: keep showing the saved cards (or the loading shimmer);
      // this runs again once signed in, so there's no "nobody here" flash in between.
      return;
    }
    if (_discoveryLoading) return _discoveryLoading;
    _discoveryLoading = (async () => {
      if (typeof refreshSwipeAllowance === 'function') refreshSwipeAllowance().catch(() => {});
      const realUsers = await fetchRealUsersFromFirestore();
      window._masterDiscoveryPool = realUsers && realUsers.length ? [...realUsers] : [];
      applyDiscoveryFilters({ keepTop: true });
    })().finally(() => { _discoveryLoading = null; });
    return _discoveryLoading;
  }
  // GUEST DEMO MODE: load mock profiles into master discovery pool
  window._masterDiscoveryPool = [...PROFILES_DATA];
  applyDiscoveryFilters();
}

function checkProfileCompletenessAndAlert(targetUser) {
  const u = targetUser || (typeof currentUser !== 'undefined' ? currentUser : window.currentUser) || {};
  const isReal = typeof isRealUserLoggedIn === 'function' ? isRealUserLoggedIn() : false;
  const banner = document.getElementById('incompleteProfileBanner');
  if (!isReal) {
    if (banner) banner.style.display = 'none';
    return true;
  }

  const rawAge = Number(u.age);
  const hasValidAge = Number.isFinite(rawAge) && rawAge >= 18 && rawAge <= 100;
  const hasGender = Boolean(u.gender && typeof u.gender === 'string' && u.gender.trim());

  if (!hasValidAge || !hasGender) {
    if (banner) {
      banner.style.display = 'flex';
      const msg = !hasValidAge && !hasGender
        ? 'Your profile is hidden from Discovery. An adult age (18+) and gender are required.'
        : (!hasValidAge
          ? 'Your profile is hidden from Discovery. An adult profile age (18+) is required.'
          : 'Your profile is hidden from Discovery. Please specify your gender.');
      const textEl = document.getElementById('incompleteProfileBannerText');
      if (textEl) textEl.textContent = msg;
    }
    return false;
  } else {
    if (banner) banner.style.display = 'none';
    return true;
  }
}
window.checkProfileCompletenessAndAlert = checkProfileCompletenessAndAlert;

function openProfileRecovery() {
  const u = (typeof currentUser !== 'undefined' ? currentUser : window.currentUser) || {};
  if (typeof showOnboardingWizard === 'function') {
    showOnboardingWizard(u.name || u.displayName || '');
  }
}
window.openProfileRecovery = openProfileRecovery;

// ==========================================================
// STORAGE
// ==========================================================


// ==========================================================
// UNBREAKABLE OFFLINE STORAGE (IndexedDB Cache)
// Guarantees conversation chats and matches survive offline,
// airplane mode, data-off, or device reboots.
// ==========================================================
const HMBS_IDB_NAME = 'hmbs_offline_v2';
const HMBS_IDB_STORE = 'app_data';

function openOfflineIdb() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) return resolve(null);
    try {
      const req = indexedDB.open(HMBS_IDB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(HMBS_IDB_STORE)) {
          db.createObjectStore(HMBS_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_) {
      resolve(null);
    }
  });
}

async function persistToIndexedDB(key, val) {
  try {
    const db = await openOfflineIdb();
    if (!db) return;
    const tx = db.transaction(HMBS_IDB_STORE, 'readwrite');
    tx.objectStore(HMBS_IDB_STORE).put(val, key);
  } catch (_) {}
}

async function getFromIndexedDB(key) {
  try {
    const db = await openOfflineIdb();
    if (!db) return null;
    return new Promise((resolve) => {
      const tx = db.transaction(HMBS_IDB_STORE, 'readonly');
      const req = tx.objectStore(HMBS_IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    return null;
  }
}

// ----------------------------------------------------------
// PER-USER CACHE ISOLATION
// Every locally cached conversation/match/blocked list belongs to exactly one
// Firebase uid ('hmbs_cache_owner'). When a different uid signs in (or the user
// logs out) all user-specific local state is wiped so it can never leak to the
// next account. Firestore remains the source of truth and repopulates it.
// ----------------------------------------------------------
async function clearOfflineIdbUserData() {
  try {
    const db = await openOfflineIdb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(HMBS_IDB_STORE, 'readwrite');
      tx.objectStore(HMBS_IDB_STORE).clear();
      tx.oncomplete = resolve;
      tx.onerror = resolve;
      tx.onabort = resolve;
    });
  } catch (_) {}
}

function getScopedStorageKey(baseKey, uid) {
  const targetUid = uid || (typeof fbAuth !== 'undefined' && fbAuth?.currentUser ? fbAuth.currentUser.uid : (currentUser?.id || window.__currentAuthUid || null));
  return targetUid ? 'hmbs_' + targetUid + '_' + baseKey : 'hmbs_guest_' + baseKey;
}
window.getScopedStorageKey = getScopedStorageKey;

async function purgeUserScopedData() {
  try {
    if (typeof window._activeMatchesListener === 'function') {
      window._activeMatchesListener();
      window._activeMatchesListener = null;
    }
  } catch (_) {}
  try {
    if (typeof activeRealtimeListener === 'function') {
      activeRealtimeListener();
      activeRealtimeListener = null;
    }
  } catch (_) {}
  try {
    if (typeof _activePresenceListener === 'function') {
      _activePresenceListener();
      _activePresenceListener = null;
    }
  } catch (_) {}
  conversations = {};
  matchedUsers = [];
  blockedUsers = [];
  profileStack = [];
  appState.currentChatId = null;
  appState.isLoggedIn = false;
  appState.isVip = false;
  window.__blockedUserIds = new Set();
  const oldUid = window.__currentAuthUid;
  window.__currentAuthUid = null;
  if (currentUser && typeof currentUser === 'object') {
    const isSigningUp = typeof appState !== 'undefined' && appState.signupStep > 0;
    const preservedSignup = isSigningUp ? {
      name: currentUser.name,
      age: currentUser.age,
      gender: currentUser.gender,
      interests: currentUser.interests,
      bio: currentUser.bio,
      location: currentUser.location,
      image: currentUser.image,
      avatar: currentUser.avatar,
      photos: currentUser.photos
    } : null;
    Object.keys(currentUser).forEach(k => { delete currentUser[k]; });
    if (preservedSignup) Object.assign(currentUser, preservedSignup);
  }
  window.currentUser = currentUser || {};
  try {
    ['hmbs_state', 'hmbs_user', 'hmbs_matches', 'hmbs_convos', 'hmbs_blocked', 'hmbs_cache_owner', 'hmbs_deleted_convos'].forEach(k => localStorage.removeItem(k));
    if (oldUid) {
      ['hmbs_' + oldUid + '_convos', 'hmbs_' + oldUid + '_matches', 'hmbs_' + oldUid + '_blocked', 'hmbs_' + oldUid + '_deleted_convos'].forEach(k => localStorage.removeItem(k));
    }
    Object.keys(localStorage).filter(k => k.startsWith('hmbs_cleared_') || k.startsWith('hmbs_guest_')).forEach(k => localStorage.removeItem(k));
  } catch (_) {}
  await clearOfflineIdbUserData();

  try {
    if (typeof renderConversationList === 'function') renderConversationList();
    if (typeof renderChatsInbox === 'function') renderChatsInbox();
    if (typeof renderMatchesView === 'function') renderMatchesView();
    if (typeof updateMatchesNotificationBadge === 'function') updateMatchesNotificationBadge();
  } catch (_) {}
}
window.purgeUserScopedData = purgeUserScopedData;

// Call as soon as the authenticated uid is known.
async function ensureCacheOwner(uid) {
  if (!uid) return;
  let owner = null;
  try { owner = localStorage.getItem('hmbs_cache_owner'); } catch (_) {}
  if (owner !== uid) {
    console.log('[Isolation] Cache owner changed (' + owner + ' -> ' + uid + '); purging previous user data');
    await purgeUserScopedData();
  }
  try { localStorage.setItem('hmbs_cache_owner', uid); } catch (_) {}
  window.__currentAuthUid = uid;
  loadFromStorage(uid);
}
window.ensureCacheOwner = ensureCacheOwner;

function syncMatchedUsersFromConversations() {
  if (!conversations || typeof conversations !== 'object') return;
  const currentUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) ? fbAuth.currentUser.uid : null;
  if (!currentUid && (typeof isRealUserLoggedIn === 'function' ? isRealUserLoggedIn() : false)) return;
  // Repair entries saved by older versions as "Match" with a stock photo: load the real person.
  if (currentUid) {
    for (const u of matchedUsers) {
      if (!u || !u.id || DUMMY_USER_IDS.includes(u.id) || (typeof isSampleProfileId === 'function' && isSampleProfileId(u.id))) continue;
      if (u.name === 'Match' || String(u.image || '').includes('photo-1534528741775')) {
        if (u.name === 'Match') u.name = 'Loading…';
        if (String(u.image || '').includes('photo-1534528741775')) u.image = '';
        u.placeholder = true;
        refreshPartnerProfile(u.id);
      }
    }
  }
  for (const [partnerId, convo] of Object.entries(conversations)) {
    if (!partnerId || !Array.isArray(convo?.messages) || convo.messages.length === 0) continue;
    if (isContactBlocked(partnerId) || DUMMY_USER_IDS.includes(partnerId)) continue;
    const exists = matchedUsers.some(u => u.id === partnerId);
    if (!exists) {
      const knownProfile = (typeof PROFILES_DATA !== 'undefined' ? PROFILES_DATA : []).find(p => p.id === partnerId);
      const lastMsg = convo.messages[convo.messages.length - 1];
      const knownName = convo.partnerName || convo.partner?.name || knownProfile?.name || '';
      const knownImage = convo.partnerImage || convo.partner?.image || knownProfile?.image || '';
      matchedUsers.push({
        id: partnerId,
        // Until the real profile loads: never a made-up name or a stock photo.
        name: knownName || 'Loading…',
        image: knownImage,
        placeholder: !knownName || !knownImage,
        age: convo.partner?.age || knownProfile?.age || null,
        bio: convo.partner?.bio || knownProfile?.bio || '',
        lastMessage: lastMsg?.text || (lastMsg?.viewOnce ? (lastMsg.viewOnceKind === 'video' ? '📹 Video (view once)' : '📷 Photo (view once)') : null) || (lastMsg?.imageUrl ? '📷 Photo' : (lastMsg?.videoUrl ? '🎥 Video' : (lastMsg?.audioUrl ? '🎵 Voice note' : ''))),
        lastSender: lastMsg?.senderId || lastMsg?.sender || '',
        lastUpdated: lastMsg?.timestamp || Date.now()
      });
      if (!knownName || !knownImage) refreshPartnerProfile(partnerId);
    }
  }
}

// Replaces a temporary chat entry with the person's real name and photo, and updates the
// open chat and call screens if they show this person.
const _partnerRefreshes = new Map();
function refreshPartnerProfile(partnerId) {
  if (!partnerId || typeof resolvePartnerProfile !== 'function') return Promise.resolve(null);
  if (_partnerRefreshes.has(partnerId)) return _partnerRefreshes.get(partnerId);
  const job = (async () => {
    // Before sign-in the lookup cannot work: wait for it (startup from a call or a tap).
    for (let i = 0; i < 80 && !(typeof fbAuth !== 'undefined' && fbAuth?.currentUser && typeof fbDb !== 'undefined' && fbDb); i++) {
      await new Promise(r => setTimeout(r, 250));
    }
    let profile = null;
    for (let attempt = 0; attempt < 3 && !profile; attempt++) {
      if (attempt) await new Promise(r => setTimeout(r, 1500 * attempt));
      profile = await resolvePartnerProfile(partnerId).catch(() => null);
    }
    if (!profile) { _partnerRefreshes.delete(partnerId); return null; }
    const STOCK = 'photo-1534528741775';
    const name = profile.displayName || profile.name;
    const image = profile.image && !String(profile.image).includes(STOCK) ? profile.image : '';
    const entry = matchedUsers.find(u => u.id === partnerId);
    if (entry) {
      if (name && name !== 'Match') entry.name = name;
      if (image) entry.image = image;
      if (profile.age) entry.age = profile.age;
      if (profile.bio) entry.bio = profile.bio;
      entry.placeholder = false;
      try { saveToStorage(); } catch (_) {}
    }
    const shown = entry || { id: partnerId, name, image };
    if (appState.currentChatId === partnerId) {
      const nameEl = document.getElementById('chatPartnerName');
      const avatarEl = document.getElementById('chatPartnerAvatar');
      if (nameEl && shown.name) nameEl.textContent = shown.name;
      if (avatarEl) avatarEl.innerHTML = shown.image ? `<img src="${escHtml(mediaUrl(shown.image, 'thumb'))}" alt="">` : escHtml((shown.name || '?').charAt(0).toUpperCase());
    }
    if (typeof activeCallPartnerId !== 'undefined' && activeCallPartnerId === partnerId) {
      for (const id of ['callName', 'videoCallName']) {
        const el = document.getElementById(id);
        if (el && shown.name) el.textContent = shown.name;
      }
      const callAvatar = document.getElementById('callAvatar');
      if (callAvatar && shown.image) callAvatar.src = mediaUrl(shown.image, 'thumb');
    }
    if (typeof renderMatchesView === 'function' && appState.currentScreen === 'matches') {
      try { renderMatchesView(); } catch (_) {}
    }
    return shown;
  })().finally(() => setTimeout(() => _partnerRefreshes.delete(partnerId), 30000));
  _partnerRefreshes.set(partnerId, job);
  return job;
}
window.refreshPartnerProfile = refreshPartnerProfile;

async function restoreOfflineDataFromIndexedDB() {
  try {
    // Only restore a cache that belongs to the signed-in user (or, before auth resolves, a stamped owner)
    const owner = localStorage.getItem('hmbs_cache_owner');
    const liveUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) ? fbAuth.currentUser.uid : null;
    if (!owner || (liveUid && liveUid !== owner)) return;
    const [cachedConvos, cachedMatches] = await Promise.all([
      getFromIndexedDB('conversations'),
      getFromIndexedDB('matchedUsers')
    ]);
    const nowUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) ? fbAuth.currentUser.uid : null;
    if (localStorage.getItem('hmbs_cache_owner') !== owner || (nowUid && nowUid !== owner)) return;

    let changed = false;
    if (cachedConvos && typeof cachedConvos === 'object') {
      for (const [id, c] of Object.entries(cachedConvos)) {
        if (!conversations[id] || !Array.isArray(conversations[id].messages) || conversations[id].messages.length < (c.messages?.length || 0)) {
          conversations[id] = c;
          changed = true;
        }
      }
    }

    if (Array.isArray(cachedMatches) && cachedMatches.length > 0) {
      cachedMatches.forEach(m => {
        if (!matchedUsers.some(u => u.id === m.id)) {
          matchedUsers.push(m);
          changed = true;
        }
      });
    }

    if (changed) {
      syncMatchedUsersFromConversations();
      sortMatchedUsersByLatest();
      if (appState.currentScreen === 'chat' && appState.currentChatId) {
        renderChatThread();
      } else if (appState.currentScreen === 'chatsList') {
        renderChatsInbox();
      } else if (appState.currentScreen === 'matches') {
        renderMatchesView();
      }
      updateMatchesNotificationBadge();
    }
  } catch (err) {
    console.warn('[OfflineDB] restore error:', err);
  }
}

// Which signed-in account this cache belongs to, known even before Firebase finishes restoring
// the session on a cold start (the owner stamp and the saved profile are written at sign-in).
function resolveCacheUid(scopedUid) {
  if (scopedUid) return scopedUid;
  if (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) return fbAuth.currentUser.uid;
  if (window.__currentAuthUid) return window.__currentAuthUid;
  try {
    const owner = localStorage.getItem('hmbs_cache_owner');
    if (owner) return owner;
    const savedUser = JSON.parse(localStorage.getItem('hmbs_user') || 'null');
    if (savedUser && savedUser.id) return savedUser.id;
  } catch (_) {}
  return (typeof currentUser !== 'undefined' && currentUser?.id) || null;
}
window.resolveCacheUid = resolveCacheUid;

function loadFromStorage(scopedUid) {
  try {
    const currentUid = resolveCacheUid(scopedUid);
    // saveToStorage only overwrites the chat cache once it has been read for this account,
    // so an early save can never replace a full cache with an empty one.
    window.__convosLoadedFor = currentUid || 'guest';
    const convosKey = typeof getScopedStorageKey === 'function' ? getScopedStorageKey('convos', currentUid) : 'hmbs_convos';
    const matchesKey = typeof getScopedStorageKey === 'function' ? getScopedStorageKey('matches', currentUid) : 'hmbs_matches';
    const blockedKey = typeof getScopedStorageKey === 'function' ? getScopedStorageKey('blocked', currentUid) : 'hmbs_blocked';

    // Prune legacy un-namespaced storage keys to avoid unauthenticated leakage
    if (currentUid) {
      try {
        localStorage.removeItem('hmbs_convos');
        localStorage.removeItem('hmbs_matches');
        localStorage.removeItem('hmbs_blocked');
      } catch (_) {}
    }

    const saved = localStorage.getItem('hmbs_state');
    if (saved) {
      const data = JSON.parse(saved);
      if (data.isLoggedIn) appState.isLoggedIn = true;
      if (data.isVip) appState.isVip = data.isVip;
      if (data.freeRewinds !== undefined) appState.freeRewinds = data.freeRewinds;
      if (data.freeAiGens !== undefined) appState.freeAiGens = data.freeAiGens;
    }
    const savedUser = localStorage.getItem('hmbs_user');
    if (savedUser) {
      currentUser = { ...currentUser, ...JSON.parse(savedUser) };
      // Purge any legacy template demo image so user must upload their own real photo
      if (currentUser.image && (currentUser.image.includes('photo-1506794778202') || currentUser.image.includes('photo-1534528741775'))) {
        currentUser.image = '';
        currentUser.avatar = '';
      }
      // Purge legacy hardcoded default username daveemin0
      if (currentUser.username === 'daveemin0' || currentUser.username === '@daveemin0') {
        currentUser.username = '';
      }
    }
    const savedSettings = localStorage.getItem('hmbs_settings');
    if (savedSettings) {
      settings = { ...settings, ...JSON.parse(savedSettings) };
    }
    const savedMatches = localStorage.getItem(matchesKey);
    if (savedMatches) {
      try {
        matchedUsers = JSON.parse(savedMatches);
      } catch (_) { matchedUsers = []; }
    } else {
      matchedUsers = [];
    }
    const savedConvos = localStorage.getItem(convosKey);
    if (savedConvos) {
      try {
        conversations = JSON.parse(savedConvos);
      } catch (_) { conversations = {}; }
    } else {
      conversations = {};
    }
    const savedBlocked = localStorage.getItem(blockedKey);
    if (savedBlocked) {
      try {
        blockedUsers = JSON.parse(savedBlocked);
      } catch (e) { blockedUsers = []; }
    }
    // Guarantee all conversation threads appear in matchedUsers even if data is off
    syncMatchedUsersFromConversations();
    sortMatchedUsersByLatest();
    updateMatchesNotificationBadge();
    // Asynchronously restore from IndexedDB in background
    restoreOfflineDataFromIndexedDB();
  } catch (e) {
    console.warn('Storage load error', e);
  }
}

function saveToStorage() {
  try {
    localStorage.setItem('hmbs_state', JSON.stringify({
      isLoggedIn: appState.isLoggedIn,
      isVip: appState.isVip,
      freeRewinds: appState.freeRewinds,
      freeAiGens: appState.freeAiGens,
    }));
    localStorage.setItem('hmbs_user', JSON.stringify(currentUser));
    if (currentUser && currentUser.email && currentUser.name && !currentUser.name.includes('@')) {
      try {
        const pCache = JSON.parse(localStorage.getItem('hmbs_profile_cache') || '{}');
        pCache[currentUser.email.toLowerCase()] = { ...currentUser };
        localStorage.setItem('hmbs_profile_cache', JSON.stringify(pCache));
      } catch (_) {}
    }
    localStorage.setItem('hmbs_settings', JSON.stringify(settings));
    const currentUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser ? fbAuth.currentUser.uid : (currentUser?.id || window.__currentAuthUid || null));
    const convosKey = typeof getScopedStorageKey === 'function' ? getScopedStorageKey('convos', currentUid) : 'hmbs_convos';
    const matchesKey = typeof getScopedStorageKey === 'function' ? getScopedStorageKey('matches', currentUid) : 'hmbs_matches';
    const blockedKey = typeof getScopedStorageKey === 'function' ? getScopedStorageKey('blocked', currentUid) : 'hmbs_blocked';
    if (window.__convosLoadedFor && window.__convosLoadedFor !== (currentUid || 'guest')) {
      // The chats in memory were read from a different cache than the one we're about to write.
      // If that cache already holds chats, writing now would wipe them, so wait for the real load.
      let storedHasChats = false;
      try {
        const stored = JSON.parse(localStorage.getItem(convosKey) || 'null');
        storedHasChats = Boolean(stored && Object.values(stored).some(c => Array.isArray(c?.messages) && c.messages.length));
      } catch (_) {}
      if (storedHasChats) return;
      window.__convosLoadedFor = currentUid || 'guest';
    }
    localStorage.setItem(matchesKey, JSON.stringify(matchedUsers));
    localStorage.setItem(blockedKey, JSON.stringify(blockedUsers));

    const MAX_MSGS = 60;
    const trimmedConvos = {};
    for (const chatId in conversations) {
      const msgs = conversations[chatId]?.messages;
      if (Array.isArray(msgs)) {
        // Strip large data/blob URLs to protect localStorage quota
        const safeMsgs = msgs.slice(-MAX_MSGS).map(m => {
          if (m.imageUrl && m.imageUrl.length > 500 && m.imageUrl.startsWith('data:')) {
            return { ...m, imageUrl: '' };
          }
          if (m.audioUrl && m.audioUrl.length > 800 * 1024 && m.audioUrl.startsWith('data:')) {
            return { ...m, audioUrl: '' };
          }
          return m;
        });
        trimmedConvos[chatId] = { ...conversations[chatId], messages: safeMsgs };
      }
    }
    localStorage.setItem(convosKey, JSON.stringify(trimmedConvos));
    localStorage.setItem('hmbs_blocked', JSON.stringify(blockedUsers));

    // Persist full conversations and matches to IndexedDB as permanent offline backup
    persistToIndexedDB('conversations', conversations);
    persistToIndexedDB('matchedUsers', matchedUsers);
  } catch (e) {
    if (e.name === 'QuotaExceededError' || e.code === 22) {
      console.warn('Storage quota exceeded; applying emergency trim without wiping conversations');
      try {
        const emergencyConvos = {};
        for (const chatId in conversations) {
          const msgs = conversations[chatId]?.messages;
          emergencyConvos[chatId] = {
            ...conversations[chatId],
            messages: Array.isArray(msgs) ? msgs.slice(-20).map(m => ({
              id: m.id,
              sender: m.sender,
              text: m.text || '',
              timestamp: m.timestamp,
              read: m.read
            })) : []
          };
        }
        localStorage.setItem('hmbs_convos', JSON.stringify(emergencyConvos));
      } catch (innerErr) {
        console.warn('Emergency convos trim save error:', innerErr);
      }
    } else {
      console.warn('Storage save error', e);
    }
  }
}


// ==========================================================
// SCREEN NAVIGATION
// ==========================================================

function showScreen(screenId, { fromHistory = false } = {}) {
  // Dismiss any open action sheets, reaction pickers, lightboxes, or dropdowns when changing screens
  if (typeof closeReactionPicker === 'function') closeReactionPicker();
  if (typeof closeReactionSheet === 'function') closeReactionSheet();
  if (typeof closeImageLightbox === 'function') closeImageLightbox();
  if (typeof closeMediaPreview === 'function') closeMediaPreview();
  document.querySelectorAll('.chat-dropdown-menu, .lightbox-dropdown-menu').forEach(m => { m.style.display = 'none'; });

  if (typeof onRatingMomentLeftChat === 'function') onRatingMomentLeftChat(screenId);

  // Hide all screens
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));

  const target = document.getElementById(`${screenId}Screen`);
  if (target) target.classList.add('active');
  if (screenId === 'profile' && typeof renderProfileScreen === 'function') {
    renderProfileScreen();
  }
  // Settings always shows the current filters (they can change in the Discover filters too).
  if (screenId === 'settings' && typeof renderSettingsScreen === 'function') {
    try { renderSettingsScreen(); } catch (_) {}
  }
  if (screenId === 'discovery' && typeof checkProfileCompletenessAndAlert === 'function') {
    checkProfileCompletenessAndAlert();
    renderProfileNudge();
    setTimeout(maybeShowDiscoverCoach, 600);
  }
  // Coming back to the inbox: refresh it so drafts and the latest messages show.
  if (screenId === 'chatsList' && appState.currentScreen !== 'chatsList' && typeof renderChatsInbox === 'function') {
    try { renderChatsInbox(); } catch (_) {}
    if (typeof refreshOfficial === 'function') refreshOfficial();
  }

  const oldScreen = appState.currentScreen;
  appState.previousScreen = oldScreen;
  appState.currentScreen = screenId;

  // Show/hide nav and header appropriately
  const isAuth = AUTH_SCREENS.includes(screenId);
  const isChat = screenId === 'chat';

  if (isChat) {
    document.body.classList.add('in-chat');
    const shell = document.querySelector('.app-shell');
    if (shell) shell.classList.add('in-chat');
  } else {
    document.body.classList.remove('in-chat');
    const shell = document.querySelector('.app-shell');
    if (shell) shell.classList.remove('in-chat');
  }

  const navEl = document.getElementById('bottomNav');
  const wideLayout = window.matchMedia && window.matchMedia('(min-width: 900px)').matches;
  if (navEl) {
    if (isAuth || (isChat && !wideLayout)) {
      navEl.classList.add('is-hidden');
      navEl.style.setProperty('display', 'none', 'important');
    } else {
      navEl.classList.remove('is-hidden');
      navEl.style.display = 'flex';
    }
  }

  const headerEl = document.getElementById('appHeader');
  if (headerEl) {
    if (isAuth || isChat) {
      headerEl.classList.add('is-hidden');
      headerEl.style.setProperty('display', 'none', 'important');
    } else {
      headerEl.classList.remove('is-hidden');
      headerEl.style.display = 'flex';
    }
  }

  const fab = document.getElementById('globalFloatingSearchBtn');
  if (fab) fab.style.display = (isAuth || screenId === 'chat' || screenId === 'chatsList') ? 'none' : 'flex';

  updateHeader(screenId);
  updateBottomNav(screenId);

  // One navigation stack (see navBack): remember where this screen was opened from.
  if (!fromHistory) navRecord(screenId, appState.currentChatId);
  if (target && oldScreen && oldScreen !== screenId && !isAuth) navAnimate(target, screenId);
  _navDir = '';
  // Keep the address bar in step without adding browser history entries: Back is handled by navBack.
  try {
    const hashStr = '#' + screenId + (screenId === 'chat' && appState.currentChatId ? '/' + appState.currentChatId : '');
    if (location.hash !== hashStr) history.replaceState(history.state, '', hashStr);
  } catch (e) {}
}

/* ---------- Navigation: one stack for every screen ----------
   Tabs (Discover, Matches, Messages, Profile) are roots, and a tab always sits on Discover.
   Other screens (a chat, Settings) go on top of the screen they were opened from.
   Pages and sheets drawn over a screen are in _dialogStack.
   Every Back (Android button or swipe, the browser's Back, the arrow on screen) runs navBack():
   close what's on top, else go back one screen, else (on Discover) leave the app. */
const NAV_TABS = ['discovery', 'matches', 'chatsList', 'profile'];
let _navStack = [];
let _navDir = '';
function navRecord(screenId, chatId) {
  const entry = { screen: screenId, chatId: screenId === 'chat' ? (chatId || null) : null };
  if (AUTH_SCREENS.includes(screenId)) { _navStack = [entry]; return; }
  if (NAV_TABS.includes(screenId)) { _navStack = screenId === 'discovery' ? [entry] : [{ screen: 'discovery', chatId: null }, entry]; return; }
  const i = _navStack.findIndex(e => e.screen === screenId);
  if (i >= 0) _navStack = _navStack.slice(0, i);
  if (!_navStack.length) _navStack = [{ screen: 'discovery', chatId: null }];
  _navStack.push(entry);
}
function navAnimate(el, screenId) {
  const dir = _navDir || (NAV_TABS.includes(screenId) ? 'tab' : 'fwd');
  el.classList.remove('nav-in-fwd', 'nav-in-back', 'nav-in-tab');
  void el.offsetWidth;
  el.classList.add('nav-in-' + dir);
  const done = () => el.classList.remove('nav-in-fwd', 'nav-in-back', 'nav-in-tab');
  el.addEventListener('animationend', done, { once: true });
  setTimeout(done, 450);
}
function navBack() {
  if (closeAnyOpenModal()) return true;
  const scr = appState.currentScreen;
  if (scr === 'signup') { prevSignupStep(); return true; }
  if (scr === 'chat' && document.getElementById('chatSearchBar')?.classList.contains('active') && typeof closeChatSearch === 'function') { closeChatSearch(); return true; }
  const signedIn = isRealUserLoggedIn() || appState.isLoggedIn;
  if (!signedIn || AUTH_SCREENS.includes(scr)) return false;
  if (_navStack.length > 1 && _navStack[_navStack.length - 1].screen === scr) {
    _navStack.pop();
    const prev = _navStack[_navStack.length - 1];
    if (scr === 'chat') appState.currentChatId = null;
    _navDir = 'back';
    if (prev.screen === 'chat' && prev.chatId) openChat(prev.chatId, { fromHistory: true });
    else showScreen(prev.screen, { fromHistory: true });
    return true;
  }
  if (scr && scr !== 'discovery') { if (scr === 'chat') appState.currentChatId = null; _navDir = 'back'; showScreen('discovery'); return true; }
  return false;
}
window.navBack = navBack;

function setHeaderBtnVisible(btn, visible) {
  if (!btn) return;
  if (visible) {
    btn.style.setProperty('display', 'flex', 'important');
    btn.classList.remove('is-hidden');
  } else {
    btn.style.setProperty('display', 'none', 'important');
    btn.classList.add('is-hidden');
  }
}

function updateHeader(screenId) {
  const backBtn = document.getElementById('backBtn');
  const headerTitle = document.getElementById('headerTitle');
  const headerRight = document.getElementById('headerRight');
  const header = document.getElementById('appHeader');

  if (!header) return;

  // STRICTLY HIDE global appHeader on auth screens and on chat screen (chat has its own WhatsApp-style partner bar)
  if (AUTH_SCREENS.includes(screenId) || screenId === 'chat') {
    header.classList.add('is-hidden');
    header.style.setProperty('display', 'none', 'important');
    return;
  } else {
    header.classList.remove('is-hidden');
    header.style.display = 'flex';
  }

  if (!backBtn || !headerTitle) return;

  // Ensure headerRight is visible on main screens
  if (headerRight) headerRight.style.display = 'flex';

  const filterBtn  = document.getElementById('discoveryFilterBtn');
  const searchBtn  = document.getElementById('headerSearchBtn');
  const reportBtn  = document.getElementById('chatReportBtn');
  const upgradeBtn = document.getElementById('upgradeHeaderBtn');
  const matchBtn   = document.getElementById('matchesQuickBtn');
  const settingsBtn = document.getElementById('headerSettingsBtn');

  // Exact icon scoping:
  setHeaderBtnVisible(filterBtn, screenId === 'discovery');
  setHeaderBtnVisible(searchBtn, screenId === 'discovery' || screenId === 'matches');
  setHeaderBtnVisible(matchBtn, screenId === 'discovery');
  // Report lives on each profile (card menu and profile sheet), not in the Discover bar.
  setHeaderBtnVisible(reportBtn, false);
  setHeaderBtnVisible(upgradeBtn, screenId === 'discovery' || screenId === 'matches');
  const showBoost = screenId === 'discovery' && appState.isLoggedIn;
  setHeaderBtnVisible(document.getElementById('boostHeaderBtn'), showBoost);
  document.getElementById('appHeader')?.classList.toggle('has-boost', showBoost);
  if (screenId === 'matches') { refreshLikesYou(); if (typeof renderDailyPicks === 'function') renderDailyPicks(); }
  // Settings live under Profile (four tabs): a gear in Profile's top bar.
  setHeaderBtnVisible(settingsBtn, screenId === 'profile');

  // Demo (guest) mode is always labelled, on every main screen.
  const demoBanner = document.getElementById('demoModeBanner');
  // (A conversation keeps its full height: the chat header already shows who you are talking to.)
  if (demoBanner) demoBanner.style.display = (screenId === 'discovery' && appState.isLoggedIn && String(currentUser?.id || '').startsWith('demo_guest_')) ? 'flex' : 'none';

  // Back button visibility:
  // Main bottom navigation tabs (Discovery, Matches, Messages, Profile) DO NOT have back button beside page name.
  // Only sub-screens (e.g., Settings) have a back button!
  switch (screenId) {
    case 'discovery':
      setHeaderBtnVisible(backBtn, false);
      headerTitle.className = 'main-header-logo';
      headerTitle.innerHTML = '<span class="brand-lockup"><svg class="i i-logo" aria-hidden="true"><use href="#i-logo"/></svg><span class="brand-word">Hook Me <b>by Sam</b></span></span><span class="header-title-alt">Discover</span>';
      headerTitle.style.background = '';
      headerTitle.style.webkitBackgroundClip = '';
      headerTitle.style.webkitTextFillColor = '';
      break;
    case 'matches':
      setHeaderBtnVisible(backBtn, false);
      setHeaderTitle('Matches');
      break;
    case 'chatsList':
      setHeaderBtnVisible(backBtn, false);
      setHeaderTitle('Messages');
      break;
    case 'profile':
      setHeaderBtnVisible(backBtn, false);
      setHeaderTitle('Profile');
      break;
    case 'settings':
      setHeaderBtnVisible(backBtn, true);
      setHeaderTitle('Settings');
      break;
    case 'chat':
      setHeaderBtnVisible(backBtn, false);
      break;
  }
}

function setHeaderTitle(html) {
  const el = document.getElementById('headerTitle');
  if (!el) return;
  el.className = 'screen-header-title';
  el.innerHTML = html;
  el.style.background = '';
  el.style.webkitBackgroundClip = '';
  el.style.webkitTextFillColor = '';
  el.style.color = '';
}

// ==========================================================
// THEME SYSTEM — Dark / Light Mode
// ==========================================================

// Phone status bar (top) and navigation bar (bottom) in the Android app.
// The page draws right up to the screen edges (viewport-fit=cover), so the bars show the app's own
// background. Here we only pick dark or light icons so the clock, battery and buttons stay readable.
// Older Android WebViews can't draw behind the bars; for those the app's window colour is set too.
const SYSTEM_BAR_COLORS = { light: '#FAF6F3', dark: '#0F0F12' };
function nativePlugin(name) {
  const cap = window.Capacitor;
  if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return null;
  if (cap.Plugins && cap.Plugins[name]) return cap.Plugins[name];
  try { return typeof cap.registerPlugin === 'function' ? cap.registerPlugin(name) : null; } catch (_) { return null; }
}
// The page background of the current colour + light/dark, as #RRGGBB, for the phone's bars.
function currentBgColor(theme) {
  try {
    const v = getComputedStyle(document.body || document.documentElement).getPropertyValue('--bg').trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) return v.toUpperCase();
    if (/^#[0-9a-f]{3}$/i.test(v)) return ('#' + v.slice(1).split('').map(c => c + c).join('')).toUpperCase();
  } catch (_) {}
  return theme === 'light' ? SYSTEM_BAR_COLORS.light : SYSTEM_BAR_COLORS.dark;
}

function syncSystemBars(theme) {
  const bars = nativePlugin('SystemBars');
  const hook = nativePlugin('HookPush');
  if (!bars && !hook) return;
  const isLight = theme === 'light';
  const setWindow = () => {
    if (!hook || typeof hook.setWindowBackground !== 'function') return;
    // Only in app builds that have it; older builds just say "not implemented", which is fine.
    Promise.resolve().then(() => hook.setWindowBackground({ color: currentBgColor(theme) })).catch(() => {});
  };
  try {
    if (bars && typeof bars.setStyle === 'function') {
      // Capacitor's names: LIGHT = light background with dark icons, DARK = dark background with light icons.
      // setStyle also resets the window colour, so set ours once it has finished.
      Promise.resolve().then(() => bars.setStyle({ style: isLight ? 'LIGHT' : 'DARK' })).then(setWindow, setWindow);
    } else {
      setWindow();
    }
  } catch (_) {}
}
window.syncSystemBars = syncSystemBars;

function setTheme(theme) {
  if (theme !== 'dark' && theme !== 'light') theme = 'dark';
  appState.theme = theme;
  try {
    localStorage.setItem('hookmebysam_theme', theme);
  } catch (e) {}

  const targets = [document.documentElement, document.body, document.querySelector('.app-shell')].filter(Boolean);
  // Keep data-theme="dark" on <html> (matches the boot script in index.html) so
  // [data-theme="dark"] rules keep applying after a runtime toggle.
  targets.forEach(el => {
    if (theme === 'light') el.setAttribute('data-theme', 'light');
    else if (el === document.documentElement) el.setAttribute('data-theme', 'dark');
    else el.removeAttribute('data-theme');
  });

  const metaTheme = document.getElementById('metaThemeColor');
  if (metaTheme) metaTheme.setAttribute('content', currentBgColor(theme));

  syncSystemBars(theme);
  if (typeof syncPaletteUi === 'function') syncPaletteUi();
  if (typeof applyScene === 'function') applyScene();

  const darkBtn = document.getElementById('themeBtnDark');
  const lightBtn = document.getElementById('themeBtnLight');
  const themeLabel = document.getElementById('themeLabel');

  if (darkBtn && lightBtn) {
    if (theme === 'light') {
      darkBtn.classList.remove('active');
      lightBtn.classList.add('active');
    } else {
      lightBtn.classList.remove('active');
      darkBtn.classList.add('active');
    }
  }

  const pref = getThemePreference();
  document.querySelectorAll('[data-theme-pref]').forEach(btn => {
    const on = btn.getAttribute('data-theme-pref') === pref;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-checked', on ? 'true' : 'false');
  });
  if (themeLabel) {
    themeLabel.textContent = pref === 'system'
      ? `Follows your phone · ${theme === 'light' ? 'light' : 'dark'} now`
      : (theme === 'light' ? 'Always light' : 'Always dark');
  }
}

// ---------- Theme: Automatic (follows the phone's light/dark setting), Light or Dark ----------
const THEME_PREF_KEY = 'hmbs_theme_pref';
function getThemePreference() {
  let pref = null;
  try { pref = localStorage.getItem(THEME_PREF_KEY); } catch (_) {}
  return pref === 'light' || pref === 'dark' ? pref : 'system';
}
function systemPrefersLight() {
  try { return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches); } catch (_) { return false; }
}
function resolveTheme(pref) {
  const forced = typeof forcedThemeMode === 'function' ? forcedThemeMode() : null;
  if (forced && !pref) return forced;
  const p = pref || getThemePreference();
  if (p === 'system') return systemPrefersLight() ? 'light' : 'dark';
  return p;
}
function applyThemePreference() {
  setTheme(resolveTheme());
}
function setThemePreference(pref) {
  if (pref !== 'light' && pref !== 'dark') pref = 'system';
  try { localStorage.setItem(THEME_PREF_KEY, pref); } catch (_) {}
  if (typeof getScene === 'function' && getScene()) clearScene(); // choosing light/dark leaves a Gold theme
  applyThemePreference();
}
// ---------- App colour: Midnight Rose (default), Onyx & Gold, Graphite, Ink Blue ----------
const PALETTES = { midnight: 'Midnight Rose', onyx: 'Onyx & Gold', graphite: 'Graphite', ink: 'Ink Blue' };
function getPalette() {
  let p = null;
  try { p = localStorage.getItem('hmbs_palette'); } catch (_) {}
  return PALETTES[p] ? p : 'midnight';
}
function syncPaletteUi() {
  const p = getPalette();
  document.querySelectorAll('[data-palette-opt]').forEach(b => b.setAttribute('aria-checked', b.dataset.paletteOpt === p ? 'true' : 'false'));
  const label = document.getElementById('paletteLabel');
  if (label) label.textContent = PALETTES[p];
}
function setPalette(p) {
  if (!PALETTES[p]) p = 'midnight';
  try { localStorage.setItem('hmbs_palette', p); } catch (_) {}
  document.documentElement.setAttribute('data-palette', p);
  syncPaletteUi();
  setTheme(resolveTheme()); // repaint the phone's status bar in the new colour
}
window.setPalette = setPalette;

// ---------- App themes (Settings → App theme), like Snapchat's ----------
// Free: the four app colours (each follows light/dark). Gold and Platinum: 24 themes, each
// with its own colours and light-or-dark look: scenes, patterns (Adire, Ankara…) and colours.
// A theme's colours are written into one <style> (and saved, so the next launch starts in it).
const APP_THEMES = [{"id":"lagos","name":"Lagos","group":"scene","mode":"dark","bg":"#070A1E","surface":"#10153A","raised":"#19204F","text":"#FFFFFF","text2":"#D2D6E0","text3":"#A3A9B8","a":"#B8461F","b":"#6B3FD1","on":"#FFFFFF","img":"scenes/lagos.svg"},{"id":"lights","name":"City lights","group":"scene","mode":"dark","bg":"#0A0716","surface":"#160F28","raised":"#22183C","text":"#FFFFFF","text2":"#D2D6E0","text3":"#A3A9B8","a":"#C83F60","b":"#8E3F8C","on":"#FFFFFF","img":"scenes/lights.svg"},{"id":"ocean","name":"Ocean","group":"scene","mode":"dark","bg":"#071330","surface":"#0D1E3D","raised":"#142A50","text":"#FFFFFF","text2":"#D2D6E0","text3":"#A3A9B8","a":"#0B6FB5","b":"#0A6E8A","on":"#FFFFFF","img":"scenes/ocean.svg"},{"id":"savanna","name":"Savanna","group":"scene","mode":"dark","bg":"#1A0816","surface":"#2A0F24","raised":"#3A1632","text":"#FFFFFF","text2":"#D2D6E0","text3":"#A3A9B8","a":"#C8402F","b":"#B2307A","on":"#FFFFFF","img":"scenes/savanna.svg"},{"id":"aurora","name":"Aurora","group":"scene","mode":"dark","bg":"#030712","surface":"#0C1626","raised":"#152238","text":"#FFFFFF","text2":"#D2D6E0","text3":"#A3A9B8","a":"#187A5C","b":"#6B3FD1","on":"#FFFFFF","img":"scenes/aurora.svg"},{"id":"forest","name":"Forest","group":"scene","mode":"dark","bg":"#0B1F1A","surface":"#132C25","raised":"#1C3A31","text":"#FFFFFF","text2":"#D2D6E0","text3":"#A3A9B8","a":"#2E7556","b":"#1F6B4C","on":"#FFFFFF","img":"scenes/forest.svg"},{"id":"reef","name":"Coral reef","group":"scene","mode":"dark","bg":"#04263A","surface":"#0A3550","raised":"#104566","text":"#FFFFFF","text2":"#D2D6E0","text3":"#A9B4C4","a":"#C83F60","b":"#B8461F","on":"#FFFFFF","img":"scenes/reef.svg"},{"id":"desert","name":"Desert","group":"scene","mode":"dark","bg":"#150E30","surface":"#201744","raised":"#2B2058","text":"#FFFFFF","text2":"#D2D6E0","text3":"#A9AEC2","a":"#B04A27","b":"#8E3F8C","on":"#FFFFFF","img":"scenes/desert.svg"},{"id":"shattered","name":"Shattered","group":"art","mode":"dark","bg":"#0A0A0C","surface":"#161618","raised":"#222226","text":"#FFFFFF","text2":"#CFCFD4","text3":"#9A9AA2","a":"#F2F2F4","b":"#C9C9D1","on":"#111111","img":"themes/shattered.webp"},{"id":"pool","name":"Night swim","group":"art","mode":"dark","bg":"#03222B","surface":"#06303B","raised":"#0A3E4B","text":"#FFFFFF","text2":"#C8ECF2","text3":"#9CC9D2","a":"#7FE3F0","b":"#4CCBDD","on":"#02222A","img":"themes/pool.webp"},{"id":"holo","name":"Kintsugi","group":"art","mode":"dark","bg":"#0B0A09","surface":"#171513","raised":"#23201C","text":"#FFFFFF","text2":"#E6DCC8","text3":"#B3A890","a":"#F0CF85","b":"#D4A64A","on":"#1A1206","img":"themes/holo.webp"},{"id":"serpent","name":"Serpent","group":"art","mode":"dark","bg":"#3A0710","surface":"#4E0A16","raised":"#620E1D","text":"#FFFFFF","text2":"#F2CCD3","text3":"#E3B5BF","a":"#D61F3C","b":"#A8122B","on":"#FFFFFF","img":"themes/serpent.webp"},{"id":"web","name":"Spider web","group":"art","mode":"dark","bg":"#120C08","surface":"#1E1610","raised":"#2A2018","text":"#FFFFFF","text2":"#E3D3C2","text3":"#B5A08C","a":"#F08A2E","b":"#D06E14","on":"#1A0E02","img":"themes/web.webp"},{"id":"damask","name":"Silk","group":"art","mode":"dark","bg":"#16060E","surface":"#230B17","raised":"#311221","text":"#FFFFFF","text2":"#EBD0D8","text3":"#C4A3AE","a":"#EBC3B5","b":"#D3A090","on":"#2A0A16","img":"themes/damask.webp"},{"id":"tartan","name":"Rain","group":"art","mode":"dark","bg":"#070B16","surface":"#0F1524","raised":"#172033","text":"#FFFFFF","text2":"#D3DAE8","text3":"#A3ADC2","a":"#F4BE7A","b":"#E59A55","on":"#1A0E02","img":"themes/tartan.webp"},{"id":"galaxy","name":"Eclipse","group":"art","mode":"dark","bg":"#030305","surface":"#111014","raised":"#1C1A20","text":"#FFFFFF","text2":"#E3DED3","text3":"#ABA597","a":"#F6EBD2","b":"#DCC495","on":"#141008","img":"themes/galaxy.webp"},{"id":"palm","name":"Palm","group":"art","mode":"dark","bg":"#08200F","surface":"#0F2E18","raised":"#173D22","text":"#FFFFFF","text2":"#CDE8D3","text3":"#A3C6AB","a":"#13804A","b":"#0F6E3B","on":"#FFFFFF","img":"themes/palm.webp"},{"id":"gingham","name":"Marble","group":"art","mode":"light","bg":"#F4F2EE","surface":"#FFFFFF","raised":"#E9E5DE","text":"#1C1B19","text2":"#4A4740","text3":"#5E5A51","a":"#2A2926","b":"#16150F","on":"#F6E7C1","img":"themes/gingham.webp"},{"id":"adire","name":"Adire","group":"art","mode":"dark","bg":"#07122E","surface":"#0E1C40","raised":"#152654","text":"#FFFFFF","text2":"#CFD9F2","text3":"#A4B2D6","a":"#C9D8FF","b":"#9DB5F0","on":"#0B1A3E","img":"themes/adire.webp"},{"id":"ankara","name":"Embers","group":"art","mode":"dark","bg":"#0A0504","surface":"#170B07","raised":"#24120B","text":"#FFFFFF","text2":"#EBD5C8","text3":"#BFA190","a":"#FF9F45","b":"#F27E25","on":"#1A0A02","img":"themes/ankara.webp"},{"id":"detty","name":"Detty December","group":"pattern","mode":"dark","bg":"#06261A","surface":"#0C3524","raised":"#134631","text":"#FFFFFF","text2":"#CFE6D9","text3":"#A3C2B1","a":"#C8102E","b":"#A50E28","on":"#FFFFFF","img":"scenes/detty.svg"},{"id":"loveletter","name":"Love letter","group":"pattern","mode":"light","bg":"#FFF1F5","surface":"#FFFFFF","raised":"#FFE3EC","text":"#2A0E18","text2":"#6B3A4C","text3":"#835363","a":"#C92D64","b":"#A3285A","on":"#FFFFFF","img":"scenes/loveletter.svg"},{"id":"snow","name":"Snowfall","group":"pattern","mode":"light","bg":"#EAF4FF","surface":"#FFFFFF","raised":"#DDEBFA","text":"#0B1A2E","text2":"#3A4A60","text3":"#53647B","a":"#1E6FD9","b":"#1559B3","on":"#FFFFFF","img":"scenes/snow.svg"},{"id":"morning","name":"Morning dew","group":"colour","mode":"light","bg":"#E8FBF4","surface":"#FFFFFF","raised":"#D6F5EA","text":"#0B2A22","text2":"#2F5A4E","text3":"#466A60","a":"#0F7A66","b":"#0B6B8A","on":"#FFFFFF","img":"grad:#C9F7E6,#D8F0FF"},{"id":"candy","name":"Cotton candy","group":"colour","mode":"light","bg":"#FFEFF7","surface":"#FFFFFF","raised":"#FFDDEE","text":"#2E0E1E","text2":"#6B3552","text3":"#7F4A64","a":"#D61F7A","b":"#A0249C","on":"#FFFFFF","img":"grad:#FFD6EB,#E9D8FF"},{"id":"lemonade","name":"Lemonade","group":"colour","mode":"light","bg":"#FFF8DC","surface":"#FFFFFF","raised":"#FFEFB0","text":"#2B2200","text2":"#5C4D10","text3":"#665615","a":"#F2C230","b":"#E8A317","on":"#2B2200","img":"grad:#FFF1A8,#FFE0B0"},{"id":"lavender","name":"Lavender field","group":"colour","mode":"light","bg":"#F6EEFF","surface":"#FFFFFF","raised":"#EADCFF","text":"#1E0E33","text2":"#4E3A6B","text3":"#5F4C7C","a":"#8A3FD1","b":"#6B2FB8","on":"#FFFFFF","img":"grad:#EBDDFF,#FFE0F3"},{"id":"arctic","name":"Arctic sky","group":"colour","mode":"light","bg":"#EAF6FF","surface":"#FFFFFF","raised":"#D7EDFF","text":"#0A1E33","text2":"#34506E","text3":"#45607D","a":"#1A72C0","b":"#1A63B0","on":"#FFFFFF","img":"grad:#D6EEFF,#E7F7FF"},{"id":"peach","name":"Peach","group":"colour","mode":"light","bg":"#FFF1EA","surface":"#FFFFFF","raised":"#FFDFD0","text":"#2E140A","text2":"#6B4030","text3":"#7A4C3C","a":"#C44A24","b":"#A93C1C","on":"#FFFFFF","img":"grad:#FFE0CF,#FFD3E0"},{"id":"cherry","name":"Black cherry","group":"colour","mode":"dark","bg":"#1A0612","surface":"#2A0B1D","raised":"#3B1029","text":"#FFFFFF","text2":"#EBC9DA","text3":"#BF96AB","a":"#C81D62","b":"#A3124F","on":"#FFFFFF","img":"grad:#2A0B1D,#4A1030"},{"id":"deepsea","name":"Deep sea","group":"colour","mode":"dark","bg":"#04211E","surface":"#0A302B","raised":"#11403A","text":"#FFFFFF","text2":"#C8E6E0","text3":"#98BDB6","a":"#0B7A6A","b":"#0B6E7A","on":"#FFFFFF","img":"grad:#0A302B,#0B4A55"},{"id":"moonlit","name":"Moonlit","group":"colour","mode":"dark","bg":"#071A2E","surface":"#0E2640","raised":"#163454","text":"#FFFFFF","text2":"#C9D8EA","text3":"#9BB0C8","a":"#2277D1","b":"#1A5FAE","on":"#FFFFFF","img":"grad:#0E2640,#1A3A66"},{"id":"electric","name":"Electric violet","group":"colour","mode":"dark","bg":"#170A2E","surface":"#231343","raised":"#2F1B58","text":"#FFFFFF","text2":"#DACCF2","text3":"#AE9DCC","a":"#8A3FD1","b":"#7A2FC2","on":"#FFFFFF","img":"grad:#231343,#3E1C70"},{"id":"zanzibar","name":"Zanzibar","group":"scene","mode":"light","bg":"#E6F6F7","surface":"#FFFFFF","raised":"#D3EEF0","text":"#06323C","text2":"#1F5561","text3":"#2C5E69","a":"#0B7FA3","b":"#086A8A","on":"#FFFFFF","img":"themes/zanzibar.webp"},{"id":"serengeti","name":"Serengeti","group":"scene","mode":"dark","bg":"#160805","surface":"#24100A","raised":"#33170E","text":"#FFFFFF","text2":"#EED8C8","text3":"#C2A08C","a":"#FFB347","b":"#F08A2E","on":"#1A0A02","img":"themes/serengeti.webp"},{"id":"hills","name":"Green hills","group":"scene","mode":"light","bg":"#EAF3FB","surface":"#FFFFFF","raised":"#DCEAF6","text":"#0C1E33","text2":"#34506E","text3":"#45607D","a":"#2E7D32","b":"#256B29","on":"#FFFFFF","img":"themes/hills.webp","free":true},{"id":"lagooncity","name":"Lagoon lights","group":"scene","mode":"dark","bg":"#050818","surface":"#0E1430","raised":"#161E44","text":"#FFFFFF","text2":"#CFD8F0","text3":"#A4B2D6","a":"#FFC870","b":"#F2A93B","on":"#1A0E02","img":"themes/lagooncity.webp"},{"id":"flamingo","name":"Flamingos","group":"scene","mode":"dark","bg":"#2A1736","surface":"#38204A","raised":"#462A5C","text":"#FFFFFF","text2":"#F0D6E6","text3":"#E0C2D6","a":"#FF8FB3","b":"#F46A96","on":"#2A0A16","img":"themes/flamingo.webp"},{"id":"dunes","name":"Desert night","group":"scene","mode":"dark","bg":"#07060D","surface":"#121022","raised":"#1C1932","text":"#FFFFFF","text2":"#D8D4EC","text3":"#A9A4C6","a":"#C9B8FF","b":"#A894F0","on":"#130B2E","img":"themes/dunes.webp"},{"id":"bougainvillea","name":"Bougainvillea","group":"scene","mode":"light","bg":"#F6EBDD","surface":"#FFFFFF","raised":"#EEDFCB","text":"#2A0E18","text2":"#5E3346","text3":"#6E4253","a":"#C2185B","b":"#A3144C","on":"#FFFFFF","img":"themes/bougainvillea.webp"},{"id":"zebra","name":"Zebra","group":"art","mode":"dark","bg":"#0A0A0A","surface":"#171717","raised":"#232323","text":"#FFFFFF","text2":"#D6D6D6","text3":"#A3A3A3","a":"#F2F2F2","b":"#CFCFCF","on":"#111111","img":"themes/zebra.webp"},{"id":"deco","name":"Art deco","group":"art","mode":"dark","bg":"#0A0908","surface":"#171512","raised":"#221F1A","text":"#FFFFFF","text2":"#E6DCC8","text3":"#B3A890","a":"#F3D58C","b":"#C9A04A","on":"#1A1206","img":"themes/deco.webp"},{"id":"mango","name":"Mango","group":"colour","mode":"light","bg":"#FFE6CC","surface":"#FFFFFF","raised":"#FFD9B5","text":"#2E1305","text2":"#5C3018","text3":"#6B3A1F","a":"#B4235A","b":"#9C1C4D","on":"#FFFFFF","img":"themes/mango.webp","free":true},{"id":"bluelagoon","name":"Blue lagoon","group":"colour","mode":"dark","bg":"#0A2A5E","surface":"#0F3570","raised":"#154282","text":"#FFFFFF","text2":"#DCE8F9","text3":"#BCD0EE","a":"#7FE3F0","b":"#5CCFE3","on":"#04203A","img":"themes/bluelagoon.webp","free":true},{"id":"rosegold","name":"Rose gold","group":"colour","mode":"light","bg":"#F7E1DC","surface":"#FFFFFF","raised":"#F0D2CB","text":"#2E1410","text2":"#5E3A33","text3":"#6E463E","a":"#8E4A52","b":"#7A3B44","on":"#FFFFFF","img":"themes/rosegold.webp","free":true}];
const SCENES = Object.fromEntries(APP_THEMES.map(t => [t.id, t.name]));
function themeById(id) { return APP_THEMES.find(t => t.id === id) || null; }
// Light text means a dark bubble (light read ticks); dark text means a light bubble (dark blue ticks).
function hexLight(h) { const n = parseInt(String(h).slice(1, 7), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; }
function canUseScenes() { return typeof hasVipLevel === 'function' && hasVipLevel('gold'); }
// A few themes are free for everyone; the rest come with Gold.
function canUseTheme(t) { return Boolean(t && (t.free || canUseScenes())); }
function getScene() {
  let v = null;
  try { v = localStorage.getItem('hmbs_scene'); } catch (_) {}
  return themeById(v) ? v : '';
}
function _hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }
function themeCss(t) {
  const light = t.mode === 'light';
  const img = t.img.startsWith('grad:') ? `linear-gradient(160deg, ${t.img.slice(5)})` : `url("/img/${t.img}")`;
  const vars = {
    '--bg': t.bg, '--surface': t.surface, '--surface-raised': t.raised, '--surface-sunken': light ? t.raised : t.bg,
    '--border': light ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.10)', '--border-strong': light ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.18)',
    '--text': t.text, '--text-2': t.text2, '--text-3': t.text3,
    '--primary': t.a, '--primary-text': light ? t.b : t.text, '--primary-soft': _hexA(t.a, light ? .12 : .18), '--on-primary': t.on,
    '--glow': `linear-gradient(135deg, ${t.a}, ${t.b})`, '--glow-shadow': `0 8px 22px ${_hexA(t.a, .35)}`,
    '--scene-img': img, '--scene-tint': _hexA(t.a, light ? .16 : .26),
    // Blue "read" ticks that show on this theme's sent bubbles (dark blue on light bubbles).
    '--read-tick': hexLight(t.on) ? '#A8E6FF' : '#062A5E',
    // Busy art is dimmed more behind chats and lists so messages and names stay easy to read.
    '--scene-chat-dim': (t.group === 'pattern' || t.group === 'art') ? (light ? 'rgba(255,255,255,.42)' : 'rgba(0,0,0,.42)') : (light ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.22)'),
    '--scene-dim': _hexA(t.bg, t.group === 'colour' ? (light ? .5 : .3) : ((t.group === 'pattern' || t.group === 'art') ? .62 : (light ? .66 : .66)))
  };
  const body = Object.entries(vars).map(([k, v]) => `${k}:${v} !important`).join(';');
  let css = `html[data-scene],html[data-scene] body,html[data-scene] .app-shell,html[data-scene] [data-theme]{${body}}`;
  if (t.on !== '#FFFFFF') css += `html[data-scene] :is(.msg-bubble.sent,.msg-bubble.sent .msg-text,.msg-bubble.sent .msg-link,.btn-primary,.nav-tab.active .nav-icon-wrap,.chat-mic-btn,.chat-send-btn,.circ-btn.btn-like,.count-badge:not(.count-badge-quiet),.pe-save,.detail-message-btn){color:${t.on} !important}html[data-scene] .msg-bubble.sent .msg-time-badge,html[data-scene] .msg-bubble.sent .msg-time-badge *{color:${_hexA(t.on, .92)} !important}`;
  return css;
}
function applyScene() {
  const sc0 = getScene();
  const sc = canUseTheme(themeById(sc0)) ? sc0 : '';
  const t = themeById(sc);
  let tag = document.getElementById('appThemeVars');
  if (t) {
    if (!tag) { tag = document.createElement('style'); tag.id = 'appThemeVars'; document.head.appendChild(tag); }
    const css = themeCss(t);
    if (tag.textContent !== css) tag.textContent = css;
    document.documentElement.setAttribute('data-scene', sc);
    try { localStorage.setItem('hmbs_theme_css', css); localStorage.setItem('hmbs_theme_mode', t.mode); } catch (_) {}
  } else {
    document.documentElement.removeAttribute('data-scene');
    if (tag) tag.textContent = '';
  }
  syncThemesPage();
  const label = document.getElementById('appThemeLabel');
  if (label) label.textContent = t ? `${t.name}${t.free ? '' : ' (Gold)'}` : `${PALETTES[getPalette()]} · ${getThemePreference() === 'system' ? 'follows your phone' : (getThemePreference() === 'light' ? 'light' : 'dark')}`;
}
// A Gold theme brings its own light or dark look.
function forcedThemeMode() { const t = themeById(getScene()); return canUseTheme(t) ? t.mode : null; }
function setScene(sc) {
  if (sc && !canUseTheme(themeById(sc))) {
    showToast('Gold themes come with Gold and Platinum', 'gold');
    if (typeof openPaywall === 'function') openPaywall();
    return;
  }
  const next = themeById(sc) ? sc : '';
  try { if (next) localStorage.setItem('hmbs_scene', next); else localStorage.removeItem('hmbs_scene'); } catch (_) {}
  applyScene();
  setTheme(resolveTheme());
}
function clearScene() {
  try { localStorage.removeItem('hmbs_scene'); } catch (_) {}
  applyScene();
}
window.setScene = setScene;
window.applyScene = applyScene;

// ---------- The App themes page ----------
function _themePreviewHtml(v) {
  return `<span class="tp-card" style="--p-bg:${v.bg};--p-img:${v.img};--p-in:${v.raised};--p-acc:${v.acc};--p-line:${v.line}">
    <span class="tp-top"><span class="tp-av"></span><span class="tp-name"></span></span>
    <span class="tp-bub tp-in"></span><span class="tp-bub tp-out"></span><span class="tp-bub tp-in tp-short"></span><span class="tp-bub tp-out tp-short"></span>
    <span class="tp-bar"><span class="tp-pill"></span><span class="tp-mic"></span></span></span>`;
}
function _goldPreview(t) {
  const light = t.mode === 'light';
  const thumb = t.img.endsWith('.webp') ? t.img.replace('.webp', '-thumb.webp') : t.img;
  const img = t.img.startsWith('grad:') ? `linear-gradient(160deg, ${t.img.slice(5)})` : `url('/img/${thumb}')`;
  return _themePreviewHtml({ bg: t.bg, img, raised: t.raised, acc: `linear-gradient(135deg, ${t.a}, ${t.b})`, line: light ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.16)' });
}
const FREE_PREVIEWS = {
  midnight: { dark: ['#000000', '#1C1C1F'], light: ['#FFFFFF', '#F2F2F7'], acc: 'linear-gradient(135deg,#D6305A,#B8287A)' },
  onyx: { dark: ['#080808', '#1F1F1F'], light: ['#FFFFFF', '#F4F4F4'], acc: 'linear-gradient(135deg,#F6D27A,#C98F2E)' },
  graphite: { dark: ['#1B1B1F', '#303036'], light: ['#F2F2F3', '#FFFFFF'], acc: '#D12A55' },
  ink: { dark: ['#0B1222', '#1C2742'], light: ['#EEF2FA', '#FFFFFF'], acc: 'linear-gradient(135deg,#D62F63,#6E3FD6)' },
};
function _freePreview(id, mode) {
  const f = FREE_PREVIEWS[id], [bg, raised] = f[mode];
  return _themePreviewHtml({ bg, img: 'none', raised, acc: f.acc, line: mode === 'light' ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.16)' });
}
function _themeOpt(attrs, previewHtml, name, locked) {
  return `<button type="button" role="radio" class="theme-opt" ${attrs} aria-checked="false">${previewHtml}${locked ? '<span class="theme-lock" aria-hidden="true"><svg class="i"><use href="#i-lock"/></svg></span>' : ''}<span class="theme-name">${escHtml(name)}</span></button>`;
}
function openThemesPage() {
  document.getElementById('themesPage')?.remove();
  const unlocked = canUseScenes();
  const mode = resolveTheme();
  const groups = [['art', 'Art and textures'], ['scene', 'Scenes'], ['pattern', 'Patterns'], ['colour', 'Colours']];
  const goldHtml = groups.map(([g, title]) => `
      <h3 class="themes-sub">${title}</h3>
      <div class="themes-grid" role="radiogroup" aria-label="Gold ${title.toLowerCase()}">
        ${APP_THEMES.filter(t => t.group === g && !t.free).map(t => _themeOpt(`data-gold-theme="${t.id}"`, _goldPreview(t), t.name, !unlocked)).join('')}
      </div>`).join('');
  const page = document.createElement('div');
  page.id = 'themesPage';
  page.className = 'themes-page';
  page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-labelledby', 'themesTitle');
  page.innerHTML = `
    <header class="themes-head">
      <button type="button" class="header-btn" data-act="close" aria-label="Back"><svg class="i" aria-hidden="true"><use href="#i-arrow-left"/></svg></button>
      <h2 id="themesTitle">App themes</h2><span class="themes-head-gap"></span>
    </header>
    <div class="themes-body">
      <section>
        <h2 class="themes-sec">Free</h2>
        <p class="themes-note">Follow your phone's light or dark setting.</p>
        <div class="themes-grid" role="radiogroup" aria-label="Free app colours">
          ${Object.keys(FREE_PREVIEWS).map(id => _themeOpt(`data-free-theme="${id}"`, _freePreview(id, mode), PALETTES[id], false)).join('')}
        </div>
        <h3 class="themes-sub">Free backgrounds</h3>
        <div class="themes-grid" role="radiogroup" aria-label="Free backgrounds">
          ${APP_THEMES.filter(t => t.free).map(t => _themeOpt(`data-gold-theme="${t.id}"`, _goldPreview(t), t.name, false)).join('')}
        </div>
      </section>
      <section>
        <h2 class="themes-sec"><svg class="i" aria-hidden="true"><use href="#i-crown"/></svg>Gold themes</h2>
        ${unlocked ? '<p class="themes-note">Each brings its own colours and chat background.</p>'
          : `<div class="themes-unlock"><span>${APP_THEMES.filter(t => !t.free).length} themes, with Gold and Platinum.</span><button type="button" class="btn btn-primary btn-sm" data-act="upgrade">Get Gold</button></div>`}
        ${goldHtml}
      </section>
      <section>
        <h2 class="themes-sec">Light or dark</h2>
        <div class="themes-grid" role="radiogroup" aria-label="Light or dark">
          ${_themeOpt('data-mode-opt="system"', `<span class="tp-split">${_freePreview(getPalette(), 'light')}${_freePreview(getPalette(), 'dark')}</span>`, 'Match phone', false)}
          ${_themeOpt('data-mode-opt="light"', _freePreview(getPalette(), 'light'), 'Light', false)}
          ${_themeOpt('data-mode-opt="dark"', _freePreview(getPalette(), 'dark'), 'Dark', false)}
        </div>
      </section>
    </div>`;
  const close = () => { if (typeof dialogClosed === 'function') dialogClosed(page); page.remove(); };
  page.addEventListener('click', e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') return close();
    if (act === 'upgrade') { close(); if (typeof openPaywall === 'function') openPaywall(); return; }
    const free = e.target.closest('[data-free-theme]');
    if (free) { clearScene(); setPalette(free.dataset.freeTheme); return; }
    const gold = e.target.closest('[data-gold-theme]');
    if (gold) { setScene(gold.dataset.goldTheme); return; }
    const m = e.target.closest('[data-mode-opt]');
    if (m) { clearScene(); setThemePreference(m.dataset.modeOpt); }
  });
  document.body.appendChild(page);
  if (typeof dialogOpened === 'function') dialogOpened(page, { close });
  syncThemesPage();
  page.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: 'center' });
}
function syncThemesPage() {
  const page = document.getElementById('themesPage');
  if (!page) return;
  const sc = canUseTheme(themeById(getScene())) ? getScene() : '';
  const pal = getPalette(), pref = getThemePreference();
  page.querySelectorAll('[data-gold-theme]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.goldTheme === sc)));
  page.querySelectorAll('[data-free-theme]').forEach(b => b.setAttribute('aria-checked', String(!sc && b.dataset.freeTheme === pal)));
  page.querySelectorAll('[data-mode-opt]').forEach(b => b.setAttribute('aria-checked', String(!sc && b.dataset.modeOpt === pref)));
}
/* Text font: 'phone' (default, follows the phone's font setting) or 'app' (Hook Me's own fonts). */
function getAppFont() { return 'phone'; } // the app always follows the phone's font now
function setAppFont(v) {
  const font = v === 'app' ? 'app' : 'phone';
  try { localStorage.setItem('hmbs_font', font); } catch (_) {}
  document.documentElement.setAttribute('data-font', font);
  if (font === 'phone') { _phoneFontLoaded = false; loadNativePhoneFont(); }
  syncThemesPage();
}
window.getAppFont = getAppFont;
window.setAppFont = setAppFont;

/* The phone's font, everywhere in the app (like WhatsApp). In the Android app a font chosen in
   the phone's settings (e.g. a Samsung font) doesn't reach the WebView by itself, so the app
   hands it over: the font file when it can be read, otherwise a copy traced from the letters
   the phone draws. It is kept on the phone so the next launch shows it at once. */
var _phoneFontLoaded = false;
const PHONE_FONT_CACHE = 'hmbs_phone_font_v2';
function _b64ToBuffer(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
var _phoneFontKey = window.__phoneFontKeyEarly || '';
function _phoneFontKeyOf(r) { return r.regular.length + ':' + r.regular.slice(-48) + ':' + (r.bold ? r.bold.length : 0); }
async function _applyPhoneFont(r) {
  if (!r || !r.found || !r.regular || typeof FontFace === 'undefined') return false;
  const key = _phoneFontKeyOf(r);
  if (key === _phoneFontKey && document.documentElement.classList.contains('has-phone-font')) return true;
  // A different font than the one put in at start (the phone's font was changed): replace it.
  document.getElementById('phoneFontFace')?.remove();
  const loadFace = async (b64, weight) => { const f = new FontFace('HMPhoneFont', _b64ToBuffer(b64), { weight }); await f.load(); return f; };
  let regular, bold = null;
  try { regular = await loadFace(r.regular, r.bold ? '100 549' : '100 900'); } catch (_) { return false; }
  if (r.bold) {
    try { bold = await loadFace(r.bold, '550 900'); }
    catch (_) { try { regular = await loadFace(r.regular, '100 900'); } catch (e) { return false; } }
  }
  document.fonts.forEach(f => { if (f.family === 'HMPhoneFont' || f.family === '"HMPhoneFont"') document.fonts.delete(f); });
  document.fonts.add(regular);
  if (bold) document.fonts.add(bold);
  document.documentElement.classList.add('has-phone-font');
  _phoneFontKey = key;
  return true;
}
async function loadNativePhoneFont() {
  if (_phoneFontLoaded) return;
  _phoneFontLoaded = true;
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(PHONE_FONT_CACHE) || 'null'); } catch (_) {}
  // Usually already in from the start (index.html puts the saved font in before anything is drawn).
  if (cached && !window.__phoneFontKeyEarly) _applyPhoneFont(cached);
  const p = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null;
  if (!p || typeof p.getPhoneFont !== 'function') return;
  try {
    let r = await p.getPhoneFont();
    // A big font file can't be kept on the phone for the next start: use the small traced copy.
    if (r && r.found && r.source === 'file' && (r.regular.length + (r.bold || '').length) > 1500000) {
      try { const t = await p.getPhoneFont({ traced: true }); if (t && t.found) r = t; } catch (_) {}
    }
    let ok = await _applyPhoneFont(r);
    if (!ok && r && r.source === 'file') { r = await p.getPhoneFont({ traced: true }); ok = await _applyPhoneFont(r); }
    window.__phoneFontStatus = ok ? ('Using ' + (r.name || 'your phone font') + (r.source ? ' (' + r.source + ')' : '')) : ((r && r.why) || 'not available');
    if (ok) {
      const keep = { found: true, regular: r.regular, bold: r.bold || '', name: r.name || '', source: r.source || '' };
      const same = cached && cached.regular === keep.regular && (cached.bold || '') === keep.bold;
      if (!same) { try { localStorage.setItem(PHONE_FONT_CACHE, JSON.stringify(keep)); } catch (_) { try { localStorage.removeItem(PHONE_FONT_CACHE); } catch (e) {} } }
    } else {
      // The phone is back on its standard font: stop using the old one.
      try { localStorage.removeItem(PHONE_FONT_CACHE); } catch (_) {}
      if (cached && r && r.found === false) { document.documentElement.classList.remove('has-phone-font'); document.getElementById('phoneFontFace')?.remove(); _phoneFontKey = ''; }
    }
  } catch (e) {
    window.__phoneFontStatus = 'error: ' + (e && e.message);
  }
}
window.loadNativePhoneFont = loadNativePhoneFont;
loadNativePhoneFont();
// Changing the font in the phone's settings while the app is open: pick it up on return.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { _phoneFontLoaded = false; setTimeout(loadNativePhoneFont, 400); } });

/* Text size: Small / Medium / Large, like WhatsApp. Every size in the app follows it. */
const TEXT_SIZES = [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']];
function getTextSize() { try { const v = localStorage.getItem('hmbs_text_size'); return v === 'small' || v === 'large' ? v : 'medium'; } catch (_) { return 'medium'; } }
function setTextSize(v) {
  const size = v === 'small' || v === 'large' ? v : 'medium';
  try { localStorage.setItem('hmbs_text_size', size); } catch (_) {}
  document.documentElement.setAttribute('data-text-size', size);
  const label = document.getElementById('textSizeLabel');
  if (label) label.textContent = (TEXT_SIZES.find(t => t[0] === size) || [0, 'Medium'])[1];
}
function openTextSizeSheet() {
  document.getElementById('textSizeSheet')?.remove();
  const before = getTextSize();
  const ov = document.createElement('div');
  ov.id = 'textSizeSheet';
  ov.className = 'ts-wrap';
  ov.innerHTML = `
    <div class="ts-dialog" role="dialog" aria-modal="true" aria-labelledby="tsTitle">
      <h2 id="tsTitle">Text size</h2>
      <div class="ts-preview" aria-hidden="true">
        <span class="ts-bubble in">How far? You don land?</span>
        <span class="ts-bubble out">I don land o 😄</span>
      </div>
      <div class="ts-opts" role="radiogroup" aria-label="Text size">
        ${TEXT_SIZES.map(([v, l]) => `<button type="button" role="radio" class="ts-opt" data-ts="${v}" aria-checked="${v === before}"><span class="ts-radio"></span><span>${l}</span></button>`).join('')}
      </div>
      <div class="ts-acts"><button type="button" class="ts-btn" data-ts-act="cancel">Cancel</button><button type="button" class="ts-btn is-primary" data-ts-act="ok">OK</button></div>
    </div>`;
  const close = (keep) => { if (!keep) setTextSize(before); if (typeof dialogClosed === 'function') dialogClosed(ov); ov.remove(); };
  ov.addEventListener('click', (e) => {
    const o = e.target.closest('[data-ts]');
    if (o) { setTextSize(o.dataset.ts); ov.querySelectorAll('[data-ts]').forEach(b => b.setAttribute('aria-checked', String(b === o))); return; }
    const a = e.target.closest('[data-ts-act]');
    if (a) return close(a.dataset.tsAct === 'ok');
    if (e.target === ov) close(false);
  });
  document.body.appendChild(ov);
  if (typeof dialogOpened === 'function') dialogOpened(ov, { close: () => close(false), focus: '.ts-opt[aria-checked="true"]' });
}
window.getTextSize = getTextSize;
window.setTextSize = setTextSize;
window.openTextSizeSheet = openTextSizeSheet;
setTimeout(() => setTextSize(getTextSize()), 0);
window.openThemesPage = openThemesPage;
window.getPalette = getPalette;

window.getThemePreference = getThemePreference;
window.setThemePreference = setThemePreference;
window.applyThemePreference = applyThemePreference;

// ==========================================================
// DATA SAVER: photos and videos come from Cloudinary at the size the screen needs,
// in the lightest format the phone supports (WebP/AVIF), instead of the full original.
// Data saver (on, or automatic on slow or "save data" connections) goes smaller still
// and stops videos loading until they're tapped.
// ==========================================================
var DATA_SAVER_KEY = 'hmbs_data_saver';
// A few fixed widths, so each photo has at most a handful of resized copies on Cloudinary.
var MEDIA_WIDTHS = { thumb: [240, 160], card: [1080, 640], full: [1600, 1080], video: [720, 480] };

function getDataSaverPreference() {
  try { const v = localStorage.getItem(DATA_SAVER_KEY); return v === 'on' || v === 'off' ? v : 'auto'; } catch (_) { return 'auto'; }
}
function isSlowConnection() {
  const c = typeof navigator !== 'undefined' && (navigator.connection || navigator.mozConnection || navigator.webkitConnection);
  if (!c) return false;
  return Boolean(c.saveData) || /(^|-)(2g|3g)$/.test(String(c.effectiveType || ''));
}
function dataSaverActive() {
  const pref = getDataSaverPreference();
  return pref === 'on' || (pref === 'auto' && isSlowConnection());
}
function setDataSaverPreference(pref) {
  if (pref !== 'on' && pref !== 'off') pref = 'auto';
  try { localStorage.setItem(DATA_SAVER_KEY, pref); } catch (_) {}
  applyDataSaverUI();
}
function applyDataSaverUI() {
  if (typeof document === 'undefined') return;
  const pref = getDataSaverPreference();
  document.documentElement.classList.toggle('data-saver', dataSaverActive());
  document.querySelectorAll('[data-saver-pref]').forEach(b => { const on = b.dataset.saverPref === pref; b.classList.toggle('active', on); b.setAttribute('aria-checked', String(on)); });
  const label = document.getElementById('dataSaverLabel');
  if (label) label.textContent = pref === 'on' ? 'Smaller photos, videos load when you tap'
    : pref === 'off' ? 'Full quality on any connection'
    : (isSlowConnection() ? 'On now: your connection is slow' : 'Turns on by itself when the connection is slow');
}
window.getDataSaverPreference = getDataSaverPreference;
window.setDataSaverPreference = setDataSaverPreference;
window.dataSaverActive = dataSaverActive;
window.applyDataSaverUI = applyDataSaverUI;
(function watchConnection() {
  try {
    const c = navigator.connection;
    if (c && typeof c.addEventListener === 'function') c.addEventListener('change', applyDataSaverUI);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyDataSaverUI);
    else applyDataSaverUI();
  } catch (_) {}
})();

// Our own Cloudinary uploads, untouched (no resize already in the link): add a resize.
// Anything else (Firebase, data:, blob:, other sites, links already resized) comes back as it was.
function mediaUrl(url, size) {
  const u = String(url || '');
  const m = u.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/(image|video)\/upload\/)([^?#]+)$/i);
  if (!m) return u;
  const rest = m[3];
  // Upload links start with the version ("v1712345678/…"). Anything else already carries a
  // transformation (or isn't a plain upload link): leave it as it is.
  if (!/^v\d+\//.test(rest)) return u;
  const saver = dataSaverActive() ? 1 : 0;
  if (m[2].toLowerCase() === 'video') {
    const w = MEDIA_WIDTHS.video[saver];
    return `${m[1]}${saver ? 'q_auto:low' : 'q_auto'},vc_auto,w_${w},c_limit/${rest}`;
  }
  const w = (MEDIA_WIDTHS[size] || MEDIA_WIDTHS.card)[saver];
  return `${m[1]}f_auto,${saver ? 'q_auto:eco' : 'q_auto'},w_${w},c_limit/${rest}`;
}
window.mediaUrl = mediaUrl;
// When the phone switches between day and night (or the user flips dark mode), follow it straight away.
(function watchSystemTheme() {
  try {
    const mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)');
    if (!mq) return;
    const onChange = () => { if (getThemePreference() === 'system') applyThemePreference(); };
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onChange);
    else if (typeof mq.addListener === 'function') mq.addListener(onChange);
    // Some Android WebViews only report the change once the app is back on screen.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) onChange(); });
  } catch (_) {}
})();

// The app always uses the phone's font (see loadNativePhoneFont). This used to remove the
// attribute, which silently switched the phone font off at every start.
function applyFontPreference() {
  document.documentElement.setAttribute('data-font', 'phone');
  try { localStorage.removeItem('hmbs_font_pref'); } catch (_) {}
}
window.applyFontPreference = applyFontPreference;

function updateHeaderForAuth() {
  const header = document.getElementById('appHeader');
  if (header) header.style.display = 'none';
  const nav = document.getElementById('bottomNav');
  if (nav) nav.style.display = 'none';
}
window.updateHeader = updateHeader;

function updateBottomNav(screenId) {
  // An open conversation belongs to the Messages tab.
  // Settings belongs to the Profile tab.
  const tabId = screenId === 'chat' ? 'chatsList' : (screenId === 'settings' ? 'profile' : screenId);
  document.querySelectorAll('.nav-tab').forEach(t => {
    t.classList.remove('active');
    t.removeAttribute('aria-current');
  });
  const activeTab = document.querySelector(`.nav-tab[data-tab="${tabId}"]`);
  if (activeTab) {
    activeTab.classList.add('active');
    activeTab.setAttribute('aria-current', 'page');
  }
  syncNavPill();
}

// Tap pill glide: one highlight pill under the bottom bar that slides to the tab you tap.
// Phones only (the wide-screen side rail keeps its own highlight). It moves with transform
// alone, and jumps straight there when the bar was hidden or the phone asks for less motion.
function syncNavPill() {
  const nav = document.getElementById('bottomNav');
  if (!nav) return;
  let pill = nav.querySelector('.nav-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'nav-pill';
    pill.setAttribute('aria-hidden', 'true');
    nav.prepend(pill);
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => syncNavPill()).observe(nav);
    }
  }
  const tab = nav.querySelector('.nav-tab.active');
  const wrap = tab && tab.querySelector('.nav-icon-wrap');
  if (!wrap || !wrap.offsetWidth) { nav._pillShown = false; return; } // bar hidden: place it when it shows
  // offsetLeft/Top ignore the tap's press-in scale, so the pill always lands on the resting spot.
  const x = tab.offsetLeft + wrap.offsetLeft;
  const y = tab.offsetTop + wrap.offsetTop - 1;
  const w = wrap.offsetWidth, h = wrap.offsetHeight;
  const instant = !nav._pillShown || !motionAllowed();
  if (instant) nav.classList.add('pill-instant');
  pill.style.width = w + 'px';
  pill.style.height = h + 'px';
  pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  nav.classList.add('has-pill');
  if (instant) { void pill.offsetWidth; nav.classList.remove('pill-instant'); }
  nav._pillShown = true;
}

function closeAnyOpenModal() {
  // Back closes the top-most open dialog first (profile sheet, contact page, photo viewer,
  // sticker sheet, text size...): anything opened with dialogOpened() knows how to close itself.
  try {
    _pruneDialogStack();
    while (_dialogStack.length) {
      const top = _dialogStack[_dialogStack.length - 1];
      const el = top.overlay;
      const shown = el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none';
      if (!shown || typeof top.close !== 'function') { _dialogStack.pop(); continue; } // hidden without telling us
      top.close();
      return true;
    }
  } catch (_) {}
  // Photo editor over the send preview: back leaves the editor, keeping the photo as it was.
  if (window.PhotoEditor && window.PhotoEditor._state()) { window.PhotoEditor.close(); return true; }
  if (typeof _selectMode !== 'undefined' && _selectMode) { exitSelectMode(); return true; }
  const _tp = document.getElementById('themesPage'); if (_tp) { _tp.querySelector('[data-act="close"]')?.click(); return true; }
  // 0. Reaction picker / action sheet popup
  if (document.getElementById('reactionPickerPopup') || document.querySelector('.msg-action-backdrop') || (typeof _reactionPickerOpen !== 'undefined' && _reactionPickerOpen)) {
    if (typeof closeReactionPicker === 'function') closeReactionPicker();
    return true;
  }

  // 0.1 WhatsApp reaction bottom sheet
  const reactionModal = document.getElementById('reactionInfoModal');
  if (reactionModal && (reactionModal.style.display === 'flex' || reactionModal.style.display === 'block')) {
    if (typeof closeReactionSheet === 'function') closeReactionSheet();
    return true;
  }

  // 0.2 Image / Video Lightbox
  const lbModal = document.getElementById('chatImageLightbox');
  if (lbModal && lbModal.style.display !== 'none') {
    if (typeof closeImageLightbox === 'function') closeImageLightbox();
    return true;
  }

  // 0.3 In-chat 3-dots menus
  const chatMenu = document.getElementById('chatDropdownMenu');
  if (chatMenu && chatMenu.style.display === 'block') {
    chatMenu.style.display = 'none';
    return true;
  }
  const lbMenu = document.getElementById('lightboxDropdownMenu');
  if (lbMenu && lbMenu.style.display === 'block') {
    lbMenu.style.display = 'none';
    return true;
  }

  // 1. Stories viewer
  const storyOverlay = document.getElementById('storyViewerOverlay');
  if (storyOverlay && storyOverlay.style.display !== 'none') {
    if (typeof closeStoryViewer === 'function') { closeStoryViewer(); return true; }
    storyOverlay.style.display = 'none';
    return true;
  }

  // 2. VIP Paywall
  const paywall = document.getElementById('paywallModal');
  if (paywall && (paywall.classList.contains('open') || paywall.classList.contains('active'))) {
    if (typeof closePaywall === 'function') { closePaywall(); return true; }
    paywall.classList.remove('open', 'active');
    return true;
  }

  // 3. User search modal
  const searchOverlay = document.getElementById('searchModalOverlay');
  if (searchOverlay && searchOverlay.style.display !== 'none') {
    if (typeof closeSearchModal === 'function') { closeSearchModal(); return true; }
    searchOverlay.style.display = 'none';
    return true;
  }

  // 4. Match popup modal
  const matchPopup = document.getElementById('matchPopup') || document.getElementById('matchModal');
  if (matchPopup && matchPopup.style.display !== 'none' && matchPopup.style.display !== '') {
    if (typeof closeMatchPopup === 'function') { closeMatchPopup(); return true; }
    matchPopup.style.display = 'none';
    return true;
  }

  // 5. Legal modal
  const legalModal = document.getElementById('legalModal');
  if (legalModal && legalModal.style.display !== 'none' && legalModal.style.display !== '') {
    if (typeof closeLegalModal === 'function') { closeLegalModal(); return true; }
    legalModal.style.display = 'none';
    return true;
  }

  // 6. Edit profile modal
  const editModal = document.getElementById('editProfileModal');
  if (editModal && editModal.style.display !== 'none' && editModal.style.display !== '') {
    if (typeof closeEditProfileModal === 'function') { closeEditProfileModal(); return true; }
    editModal.style.display = 'none';
    return true;
  }

  // 7. Phone verification modal
  const phoneModal = document.getElementById('phoneVerifyModal');
  if (phoneModal && phoneModal.style.display !== 'none' && phoneModal.style.display !== '') {
    if (typeof closePhoneVerificationModal === 'function') { closePhoneVerificationModal(); return true; }
    phoneModal.style.display = 'none';
    return true;
  }

  // 9. Blocked users modal
  const blockedModal = document.getElementById('blockedUsersModalOverlay');
  if (blockedModal && blockedModal.style.display !== 'none' && blockedModal.style.display !== '') {
    if (typeof closeBlockedUsersModal === 'function') { closeBlockedUsersModal(); return true; }
    blockedModal.style.display = 'none';
    return true;
  }

  // 10. Forgot password modal
  const forgotModal = document.getElementById('forgotPasswordModal');
  if (forgotModal && forgotModal.style.display !== 'none' && forgotModal.style.display !== '') {
    if (typeof closeForgotPasswordModal === 'function') { closeForgotPasswordModal(); return true; }
    forgotModal.style.display = 'none';
    return true;
  }

  // 11. Forward modal
  const fwdModal = document.getElementById('forwardModal');
  if (fwdModal && fwdModal.style.display !== 'none' && fwdModal.style.display !== '') {
    if (typeof closeForwardModal === 'function') { closeForwardModal(); return true; }
    fwdModal.style.display = 'none';
    return true;
  }

  // 12. Any generic modal overlay currently visible
  const overlays = document.querySelectorAll('.modal-overlay');
  for (const m of overlays) {
    if (m.style.display === 'flex' || m.style.display === 'block') {
      m.style.display = 'none';
      return true;
    }
  }

  // 13. Safety net: any other full-screen page or sheet still showing (one added later and not
  // registered above). Back presses its own Back/Close button, so Back never closes the app
  // while something is open on top. A ringing call is left alone.
  if (closeTopVisibleOverlay()) return true;

  return false;
}

function closeTopVisibleOverlay() {
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none';
  const all = [...document.querySelectorAll('[aria-modal="true"], .official-screen, .fullpage, .verify-screen, .ci-page, .themes-page')]
    .filter(el => !el.closest('#incomingCallPrompt') && shown(el));
  for (let i = all.length - 1; i >= 0; i--) {
    // The outermost piece that is a direct overlay (a sheet's panel sits inside its backdrop).
    const el = all[i].closest('.sheet-overlay, .emoji-sheet-overlay') || all[i];
    const btn = el.querySelector('[data-act="close"], [aria-label="Back"], [aria-label="Close"], .modal-close, .sheet-close');
    if (btn) { btn.click(); return true; }
  }
  return false;
}

let _lastBackPressTime = 0;

function handleBackBtn() {
  navBack();
}

// Website only: Back on Discover asks once, then leaves the site.
function handleAppExitAttempt() {
  const now = Date.now();
  if (now - _lastBackPressTime < 2200) {
    _navLeaving = true;
    window.history.back();
  } else {
    _lastBackPressTime = now;
    try { history.pushState({ hmbs: 'top' }, '', location.hash); } catch (e) {}
    showToast('Press back again to exit', 'info');
  }
}
let _navLeaving = false;

/* Android Back (button or edge-swipe gesture). The app asks this what Back means before doing
   anything itself; only when it answers false (Discover, or the sign-in page) does the app go to
   the background, the way WhatsApp does. Order: close what's open on top, then go back one screen. */
function hmbsHandleBack() {
  try {
    return navBack();
  } catch (e) { console.warn('back:', e && e.message); }
  return false;
}
window.hmbsHandleBack = hmbsHandleBack;

// Settings footer: "Version 1.0.4 (5)" in the app (from the APK), the web build on the website.
async function showAppVersion() {
  const el = document.getElementById('appVersionLine');
  if (!el) return;
  const web = ((document.querySelector('script[src*="script.js"]')?.getAttribute('src') || '').split('v=')[1] || '');
  let app = '';
  try { const p = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null; if (p) app = (await p.getDiagnostics())?.appVersion || ''; } catch (_) {}
  el.textContent = app ? `Version ${app} · web ${web}` : (web ? `Version ${web}` : '');
}
setTimeout(showAppVersion, 1500);

function initNavigationHistory() {
  if (window._navHistoryInitialized) return;
  window._navHistoryInitialized = true;

  // One spare history entry sits on top. The browser's Back lands on the entry below it,
  // runs navBack, and puts the spare back, so the website behaves exactly like the app.
  try {
    const cur = appState.currentScreen || 'discovery';
    history.replaceState({ hmbs: 'base' }, '', '#' + cur);
    history.pushState({ hmbs: 'top' }, '', '#' + cur);
  } catch (e) {}

  window.addEventListener('popstate', () => {
    if (_navLeaving) return;
    let handled = false;
    try { handled = navBack(); } catch (e) { console.warn('back:', e && e.message); }
    if (handled) { try { history.pushState({ hmbs: 'top' }, '', location.hash); } catch (e) {} return; }
    handleAppExitAttempt();
  });

  // Handle deep-link hash on page load if applicable
  try {
    const hash = window.location.hash.replace('#', '');
    if (hash && (isRealUserLoggedIn() || appState.isLoggedIn)) {
      const parts = hash.split('/');
      const screen = parts[0];
      const param = parts[1];
      if (MAIN_SCREENS.includes(screen)) {
        if (screen === 'chat' && param) {
          setTimeout(() => openChat(param), 300);
        } else {
          setTimeout(() => showScreen(screen), 100);
        }
      }
    }
  } catch (e) {}
}

function switchTab(tabId) {
  if (tabId === 'search') {
    openSearchModal();
    return;
  }
  if (appState.currentScreen === 'chat') {
    appState.currentChatId = null;
  }
  if (tabId === 'matches') {
    renderMatchesView();
  } else if (tabId === 'chatsList') {
    renderChatsInbox();
  } else if (tabId === 'profile') {
    renderProfileScreen();
  }
  showScreen(tabId);
}

// ==========================================================
// AUTH — LOGIN, PHONE AUTH & SECURITY INFRASTRUCTURE
// ==========================================================

// Rate-limiting / Brute-force protection
let _rateLimitTimer = null;

function getLockoutSecondsRemaining() {
  const until = parseInt(sessionStorage.getItem('auth_lockout_until') || '0', 10);
  const now = Date.now();
  if (until > now) {
    return Math.ceil((until - now) / 1000);
  }
  return 0;
}

function recordFailedLoginAttempt() {
  let attempts = parseInt(sessionStorage.getItem('auth_failed_attempts') || '0', 10) + 1;
  sessionStorage.setItem('auth_failed_attempts', attempts);
  if (attempts >= 5) {
    const lockoutDuration = 60 * 1000; // 60-second lockout
    const lockoutUntil = Date.now() + lockoutDuration;
    sessionStorage.setItem('auth_lockout_until', lockoutUntil);
    startLockoutTimer();
  }
}

function resetFailedLoginAttempts() {
  sessionStorage.removeItem('auth_failed_attempts');
  sessionStorage.removeItem('auth_lockout_until');
  if (_rateLimitTimer) {
    clearInterval(_rateLimitTimer);
    _rateLimitTimer = null;
  }
  const banner = document.getElementById('loginRateLimitBanner');
  if (banner) banner.style.display = 'none';
  const btn = document.getElementById('loginBtn');
  if (btn) btn.disabled = false;
  const phoneBtn = document.getElementById('loginPhoneBtn');
  if (phoneBtn) phoneBtn.disabled = false;
}

function startLockoutTimer() {
  if (_rateLimitTimer) clearInterval(_rateLimitTimer);
  const banner = document.getElementById('loginRateLimitBanner');
  const msg = document.getElementById('loginRateLimitMsg');
  const btn = document.getElementById('loginBtn');
  const phoneBtn = document.getElementById('loginPhoneBtn');

  const update = () => {
    const remaining = getLockoutSecondsRemaining();
    if (remaining > 0) {
      if (banner) banner.style.display = 'flex';
      if (msg) msg.textContent = `Too many failed attempts. Security lockout active: please wait ${remaining}s.`;
      if (btn) btn.disabled = true;
      if (phoneBtn) phoneBtn.disabled = true;
    } else {
      if (banner) banner.style.display = 'none';
      if (btn) btn.disabled = false;
      if (phoneBtn) phoneBtn.disabled = false;
      sessionStorage.removeItem('auth_failed_attempts');
      sessionStorage.removeItem('auth_lockout_until');
      clearInterval(_rateLimitTimer);
      _rateLimitTimer = null;
    }
  };
  update();
  _rateLimitTimer = setInterval(update, 1000);
}

// Local registered accounts store (prevents random fake emails from signing in)
function getRegisteredUsers() {
  try {
    return JSON.parse(localStorage.getItem('hookme_registered_users') || '[]');
  } catch (_) {
    return [];
  }
}

// Local-only accounts (no Firebase available) keep a salted PBKDF2 hash of the password,
// never the password itself. Accounts created through Firebase keep no password locally.
const LOCAL_PASSWORD_ITERATIONS = 150000;

function _bytesToB64(bytes) {
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

async function hashLocalPassword(password, saltB64 = null, iterations = LOCAL_PASSWORD_ITERATIONS) {
  if (!window.crypto?.subtle) throw new Error('Secure password hashing is not available in this browser.');
  const salt = saltB64
    ? Uint8Array.from(atob(saltB64), c => c.charCodeAt(0))
    : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return { salt: _bytesToB64(salt), hash: _bytesToB64(new Uint8Array(bits)), iterations };
}

async function verifyLocalPassword(record, password) {
  const kdf = record && record.passwordKdf;
  if (!kdf || !kdf.salt || !kdf.hash) return false;
  const { hash } = await hashLocalPassword(password, kdf.salt, kdf.iterations || LOCAL_PASSWORD_ITERATIONS);
  if (hash.length !== kdf.hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ kdf.hash.charCodeAt(i);
  return diff === 0;
}

// Older versions stored the password base64-encoded, which anyone with the phone could decode.
// Replace each with a PBKDF2 hash and remove the recoverable copy.
async function migrateLegacyLocalPasswords() {
  const users = getRegisteredUsers();
  if (!users.some(u => u && u.passwordHash)) return;
  for (const u of users) {
    if (!u || !u.passwordHash) continue;
    try {
      if (!u.passwordKdf && window.crypto?.subtle) u.passwordKdf = await hashLocalPassword(atob(u.passwordHash));
    } catch (_) { /* undecodable: the account just loses offline sign-in */ }
    delete u.passwordHash;
  }
  try { localStorage.setItem('hookme_registered_users', JSON.stringify(users)); } catch (_) {}
}
try { migrateLegacyLocalPasswords().catch(() => {}); } catch (_) {}

function saveRegisteredUser(record) {
  const users = getRegisteredUsers();
  const existingIdx = users.findIndex(u => (record.email && u.email && u.email.toLowerCase() === record.email.toLowerCase()) || (record.phone && u.phone === record.phone));
  if (existingIdx >= 0) {
    users[existingIdx] = Object.assign({}, users[existingIdx], record);
  } else {
    users.push(record);
  }
  localStorage.setItem('hookme_registered_users', JSON.stringify(users));
}

// Toggle between Email and Phone login tabs
function switchLoginMethod(method) {
  const emailTab = document.getElementById('loginTabEmail');
  const phoneTab = document.getElementById('loginTabPhone');
  const emailSection = document.getElementById('loginEmailSection');
  const phoneSection = document.getElementById('loginPhoneSection');
  const errEmail = document.getElementById('loginError');
  const errPhone = document.getElementById('loginPhoneError');

  if (errEmail) errEmail.textContent = '';
  if (errPhone) errPhone.textContent = '';

  if (method === 'phone') {
    if (emailTab) { emailTab.classList.remove('active'); emailTab.setAttribute('aria-selected', 'false'); }
    if (phoneTab) { phoneTab.classList.add('active'); phoneTab.setAttribute('aria-selected', 'true'); }
    if (emailSection) emailSection.style.display = 'none';
    if (phoneSection) phoneSection.style.display = '';
  } else {
    if (phoneTab) { phoneTab.classList.remove('active'); phoneTab.setAttribute('aria-selected', 'false'); }
    if (emailTab) { emailTab.classList.add('active'); emailTab.setAttribute('aria-selected', 'true'); }
    if (phoneSection) phoneSection.style.display = 'none';
    if (emailSection) emailSection.style.display = '';
  }
}

// Toggle between Email and Phone in Forgot Password modal
function switchForgotMethod(method) {
  const emailTab = document.getElementById('fpTabEmail');
  const phoneTab = document.getElementById('fpTabPhone');
  const emailSec = document.getElementById('fpEmailSection');
  const phoneSec = document.getElementById('fpPhoneSection');

  if (method === 'phone') {
    if (emailTab) emailTab.classList.remove('active');
    if (phoneTab) phoneTab.classList.add('active');
    if (emailSec) emailSec.style.display = 'none';
    if (phoneSec) phoneSec.style.display = 'flex';
  } else {
    if (phoneTab) phoneTab.classList.remove('active');
    if (emailTab) emailTab.classList.add('active');
    if (phoneSec) phoneSec.style.display = 'none';
    if (emailSec) emailSec.style.display = 'flex';
  }
}

// Real-time password strength validation rules
function evaluatePasswordStrength(password) {
  const pwd = password || '';
  const hasLength = pwd.length >= 8;
  const hasUpper = /[A-Z]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasSymbol = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(pwd);

  const reqLength = document.getElementById('reqLength');
  const reqUpper = document.getElementById('reqUpper');
  const reqNumber = document.getElementById('reqNumber');
  const reqSymbol = document.getElementById('reqSymbol');

  const updateReq = (el, met, text) => {
    if (!el) return;
    el.classList.toggle('met', met);
    el.innerHTML = `<svg class="i i-sm" aria-hidden="true"><use href="#i-${met ? 'check' : 'circle'}"/></svg><span>${text}</span><span class="sr-only">${met ? ' (met)' : ' (not met yet)'}</span>`;
  };

  updateReq(reqLength, hasLength, '8 or more characters');
  updateReq(reqUpper, hasUpper, 'An uppercase letter (A-Z)');
  updateReq(reqNumber, hasNumber, 'A number (0-9)');
  updateReq(reqSymbol, hasSymbol, 'A symbol (! @ # $ ...)');

  const score = [hasLength, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;
  const label = document.getElementById('pwStrengthLabel');
  const container = document.getElementById('pwStrengthContainer');
  const labels = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];

  // Bars and colours come from CSS via data-score (see css/auth.css).
  if (container) container.dataset.score = String(score);
  if (label) label.textContent = labels[score];

  return score === 4;
}

function checkPasswordMatch() {
  const pwd = document.getElementById('signupPassword')?.value || '';
  const confirmPwd = document.getElementById('signupConfirmPassword')?.value || '';
  const feedback = document.getElementById('pwMatchFeedback');
  if (!feedback) return;
  if (!confirmPwd) {
    feedback.style.display = 'none';
    return;
  }
  const ok = pwd === confirmPwd;
  feedback.style.display = 'flex';
  feedback.className = ok ? 'field-hint is-ok' : 'field-error';
  feedback.innerHTML = `<svg class="i i-sm" aria-hidden="true"><use href="#i-${ok ? 'check' : 'x'}"/></svg>${ok ? 'Passwords match' : 'Passwords do not match'}`;
}
window.checkPasswordMatch = checkPasswordMatch;

// EMAIL LOGIN HANDLER
async function handleLogin() {
  const remaining = getLockoutSecondsRemaining();
  if (remaining > 0) {
    startLockoutTimer();
    return;
  }

  const email = (document.getElementById('loginEmail')?.value || '').trim();
  const password = document.getElementById('loginPassword')?.value || '';

  // Remember Me support
  const rememberMe = document.getElementById('loginRememberMe')?.checked;
  if (rememberMe && email) {
    try { localStorage.setItem('hmbs_remember_email', email); } catch (_) {}
  } else {
    try { localStorage.removeItem('hmbs_remember_email'); } catch (_) {}
  }
  const errorEl = document.getElementById('loginError');
  if (errorEl) errorEl.textContent = '';
  const googleErrEl = document.getElementById('googleLoginError');
  if (googleErrEl) googleErrEl.textContent = '';

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!email || !password) {
    if (errorEl) errorEl.textContent = 'Please fill in all fields.';
    return;
  }
  if (!emailRegex.test(email)) {
    if (errorEl) errorEl.textContent = 'Please enter a valid email address (e.g. name@domain.com).';
    return;
  }
  if (password.length < 8) {
    if (errorEl) errorEl.textContent = 'Password must be at least 8 characters.';
    return;
  }

  const btn = document.getElementById('loginBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Signing in…';
    btn.setAttribute('aria-busy', 'true');
  }

  // Generic error message for security (prevents user account enumeration)
  const genericErrorMessage = 'Invalid email or password. Please check your credentials and try again.';

  // ---- FIREBASE LIVE MODE ----
  if (typeof fbAuth !== 'undefined' && fbAuth) {
    try {
      const userCredential = await fbAuth.signInWithEmailAndPassword(email, password);
      resetFailedLoginAttempts();
      currentUser.email = userCredential.user.email;
      currentUser.id = userCredential.user.uid;
      await ensureCacheOwner(userCredential.user.uid);

      if (typeof fbDb !== 'undefined' && fbDb) {
        try {
          const userDoc = await fbDb.collection('users').doc(userCredential.user.uid).get();
          if (userDoc && userDoc.exists) {
            const uData = userDoc.data();
            if (uData.name || uData.displayName) currentUser.name = uData.displayName || uData.name;
            if (uData.age) currentUser.age = uData.age;
            if (uData.bio) currentUser.bio = uData.bio;
            if (uData.gender) currentUser.gender = uData.gender;
            if (uData.interests) currentUser.interests = uData.interests;
            if (uData.location) currentUser.location = uData.location;
            if (uData.phone) currentUser.phone = uData.phone;
            if (uData.image || uData.avatar) {
              currentUser.image = uData.image || uData.avatar;
              currentUser.avatar = currentUser.image;
            }
            const vipExpiryMs = uData.vipExpiry?.toMillis ? uData.vipExpiry.toMillis() : 0;
            // Same rule as the server: a membership needs an end date that hasn't passed.
            appState.isVip = Boolean(uData.isVip && vipExpiryMs > Date.now());
            appState.vipExpiryMs = appState.isVip ? vipExpiryMs : 0;
            appState.incognito = appState.isVip && uData.incognito === true;
            appState.vipSource = uData.vipSource || '';
            appState.vipLevel = appState.isVip ? (['plus', 'gold', 'platinum'].includes(uData.vipLevel) ? uData.vipLevel : 'gold') : null;
            // A renewed Platinum plan gets a new end date; turning Incognito on again once a
            // session moves its end date along with the plan, so it doesn't lapse at the old one.
            if (appState.incognito && appState.vipLevel === 'platinum' && !window._incognitoRefreshed && typeof setIncognitoInBackend === 'function') {
              window._incognitoRefreshed = true;
              setIncognitoInBackend(true).catch(() => {});
            }
            if (typeof applyScene === 'function') { applyScene(); applyThemePreference(); } // a Gold theme switches off if the membership ended
            currentUser.isVerified = uData.isVerified === true;
            currentUser.photoVerification = uData.photoVerification || '';
            currentUser.photoVerificationNote = uData.photoVerificationNote || '';
          }
        } catch (e) {
          console.warn("Could not fetch user profile from Firestore:", e);
        }
      }

      appState.isLoggedIn = true;
      saveToStorage();
      resetLoginButton();
      showScreen('discovery');
      initMainApp();

      const rawAge = Number(currentUser.age);
      const isAdultAge = Number.isFinite(rawAge) && rawAge >= 18 && rawAge <= 100;
      const hasGender = Boolean(currentUser.gender && typeof currentUser.gender === 'string' && currentUser.gender.trim());
      if (!isAdultAge || !hasGender) {
        setTimeout(() => {
          showOnboardingWizard(currentUser.name || currentUser.displayName || '');
          showToast('Please complete your age (18+) and gender to appear in Discovery.', 'info');
        }, 400);
      }
      return;
    } catch (err) {
      console.warn("Firebase sign-in error:", err.code);
      recordFailedLoginAttempt();
      if (err.code === 'auth/too-many-requests') {
        if (errorEl) errorEl.textContent = 'Too many attempts. Please wait a moment or reset your password.';
      } else if (err.code === 'auth/user-disabled') {
        if (errorEl) errorEl.textContent = 'This account has been disabled. Please contact support.';
      } else {
        if (errorEl) errorEl.textContent = genericErrorMessage;
      }
      if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = 'Sign in'; }
      return;
    }
  }

  // ---- LOCAL VERIFIED STORAGE MODE ----
  // NEVER blindly log in an unknown/random email!
  const registeredUsers = getRegisteredUsers();
  const matchedUser = registeredUsers.find(u => u.email && u.email.toLowerCase() === email.toLowerCase());

  // Accounts created through Firebase have no local password, so they can only be signed in
  // to online. (Previously such an account accepted any password here.)
  if (matchedUser && !matchedUser.passwordKdf && !matchedUser.passwordHash) {
    if (errorEl) errorEl.textContent = "Can't reach the server to sign you in. Check your internet connection and try again.";
    if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = 'Sign in'; }
    return;
  }

  let passwordOk = false;
  try {
    if (matchedUser && !matchedUser.passwordKdf && matchedUser.passwordHash) await migrateLegacyLocalPasswords();
    const fresh = matchedUser ? getRegisteredUsers().find(u => u.email && u.email.toLowerCase() === email.toLowerCase()) : null;
    passwordOk = Boolean(fresh) && await verifyLocalPassword(fresh, password);
  } catch (_) { passwordOk = false; }

  if (matchedUser && passwordOk) {
    resetFailedLoginAttempts();
    currentUser.email = email;
    currentUser.name = matchedUser.name || currentUser.name || 'User';
    currentUser.phone = matchedUser.phone || '';
    appState.isLoggedIn = true;
    saveToStorage();
    showScreen('discovery');
    initMainApp();
  } else {
    recordFailedLoginAttempt();
    if (errorEl) errorEl.textContent = genericErrorMessage;
  }

  if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = 'Sign in'; }
}

// The sign-in button goes back to "Sign in" once a sign-in has finished, so it never shows
// "Signing in…" again if the session later ends and the sign-in screen comes back.
function resetLoginButton() {
  const btn = document.getElementById('loginBtn');
  if (!btn) return;
  btn.disabled = false;
  btn.removeAttribute('aria-busy');
  btn.textContent = 'Sign in';
}
window.resetLoginButton = resetLoginButton;

// PHONE NUMBER SIGN-IN HANDLER
let _loginPendingPhone = '';
let _loginPhoneOtpSent = false;

async function handlePhoneLogin() {
  const remaining = getLockoutSecondsRemaining();
  if (remaining > 0) {
    startLockoutTimer();
    return;
  }

  const phoneInput = document.getElementById('loginPhoneNumber');
  const otpInput = document.getElementById('loginPhoneOtp');
  const otpGroup = document.getElementById('loginPhoneOtpGroup');
  const btn = document.getElementById('loginPhoneBtn');
  const errEl = document.getElementById('loginPhoneError');
  if (errEl) errEl.textContent = '';

  const rawPhone = ngLocalDigits(phoneInput?.value || '');

  if (rawPhone.length !== 10) {
    if (errEl) errEl.textContent = 'Please enter a valid 10-digit Nigerian phone number.';
    return;
  }

  const fullPhone = '+234' + rawPhone;

  // STEP 1: SEND CODE
  if (!_loginPhoneOtpSent) {
    if (btn) { btn.disabled = true; btn.textContent = 'Sending code...'; }
    _loginPendingPhone = rawPhone;

    let sent = false;
    if (typeof sendOtpToPhone === 'function') {
      try {
        sent = await sendOtpToPhone(fullPhone, { purpose: 'login' });
      } catch (_) {
        sent = false;
      }
    }

    if (btn) btn.disabled = false;

    if (sent) {
      _loginPhoneOtpSent = true;
      if (otpGroup) otpGroup.style.display = '';
      if (phoneInput) phoneInput.readOnly = true;
      if (btn) btn.textContent = 'Verify and sign in';
      const sentTo = document.getElementById('loginOtpSentTo');
      if (sentTo) sentTo.textContent = 'Sent to +234 ' + rawPhone.replace(/(\d{3})(\d{3})(\d+)/, '$1 $2 $3');
      _startLoginResendCountdown();
      if (otpInput) {
        otpInput.value = '';
        setTimeout(() => otpInput.focus(), 150);
      }
    } else {
      if (btn) btn.textContent = 'Send login code';
      if (errEl) errEl.textContent = window._otpSendError || 'We couldn’t send a code to that number. Check it and try again.';
    }
    return;
  }

  // STEP 2: VERIFY CODE
  const otpCode = (otpInput?.value || '').trim();
  if (!/^\d{4,6}$/.test(otpCode)) {
    if (errEl) errEl.textContent = 'Please enter the verification code received via SMS.';
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }

  let verified = false, verifyError = '';
  if (typeof verifyOtp === 'function') {
    try {
      const res = await verifyOtp(fullPhone, otpCode);
      verified = res && res.success;
      verifyError = (res && res.error) || '';
    } catch (_) {
      verified = false;
    }
  }

  if (btn) btn.disabled = false;

  if (verified) {
    resetFailedLoginAttempts();
    _loginPhoneOtpSent = false;
    currentUser.phone = _loginPendingPhone;
    currentUser.phoneVerified = true;
    appState.isLoggedIn = true;
    saveToStorage();
    showScreen('discovery');
    initMainApp();
  } else {
    recordFailedLoginAttempt();
    if (errEl) errEl.textContent = verifyError || 'That code is not right. Check your SMS or tap Resend.';
    if (btn) btn.textContent = 'Verify and sign in';
  }
}

let _loginResendTimer = null;
function _startLoginResendCountdown(seconds = 30) {
  const b = document.getElementById('loginOtpResendBtn');
  if (!b) return;
  clearInterval(_loginResendTimer);
  let left = seconds;
  b.disabled = true;
  b.textContent = `Resend in ${left}s`;
  _loginResendTimer = setInterval(() => {
    left -= 1;
    if (left <= 0) { clearInterval(_loginResendTimer); b.disabled = false; b.textContent = 'Resend code'; return; }
    b.textContent = `Resend in ${left}s`;
  }, 1000);
}

// Back to the number step, e.g. after a typo.
function resetPhoneLogin() {
  _loginPhoneOtpSent = false;
  clearInterval(_loginResendTimer);
  const phoneInput = document.getElementById('loginPhoneNumber');
  const group = document.getElementById('loginPhoneOtpGroup');
  const btn = document.getElementById('loginPhoneBtn');
  const err = document.getElementById('loginPhoneError');
  if (group) group.style.display = 'none';
  if (phoneInput) { phoneInput.readOnly = false; phoneInput.focus(); }
  if (btn) { btn.disabled = false; btn.textContent = 'Send login code'; }
  if (err) err.textContent = '';
}
window.resetPhoneLogin = resetPhoneLogin;

function resendLoginCode() {
  _loginPhoneOtpSent = false;
  handlePhoneLogin();
}
window.resendLoginCode = resendLoginCode;

// Phone sign-in needs the SMS service on the backend. Only offer it when that service
// is switched on, so nobody meets a "Phone" tab that can never send a code.
const SMS_READY_KEY = 'hmbs_sms_ready';
function _applySmsReady(ok) {
  document.documentElement.classList.toggle('sms-ready', Boolean(ok));
  if (!ok) {
    const phoneTab = document.getElementById('loginTabPhone');
    if (phoneTab && phoneTab.classList.contains('active')) switchLoginMethod('email');
    const fpPhoneTab = document.getElementById('fpTabPhone');
    if (fpPhoneTab && fpPhoneTab.classList.contains('active') && typeof switchForgotMethod === 'function') switchForgotMethod('email');
  }
}
async function checkSmsAvailability() {
  try { _applySmsReady(localStorage.getItem(SMS_READY_KEY) === '1'); } catch (_) {}
  if (typeof BACKEND_URL === 'undefined') return;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 45000); // Render's free tier can take a while to wake
    const res = await fetch(`${BACKEND_URL}/health`, { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!res.ok) return; // unknown: keep the last known answer
    const data = await res.json();
    const ok = Boolean(data && data.dependencies && data.dependencies.sms);
    _applySmsReady(ok);
    try { localStorage.setItem(SMS_READY_KEY, ok ? '1' : '0'); } catch (_) {}
  } catch (_) { /* offline or asleep: keep the last known answer */ }
}
window.checkSmsAvailability = checkSmsAvailability;
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => checkSmsAvailability());
  else setTimeout(() => checkSmsAvailability(), 0);
}

// GOOGLE AUTH & ACCOUNT LINKING HANDLERS
window.__pendingGoogleCredential = null;
window.__pendingGoogleEmail = '';

window.handleAccountExistsWithDifferentCredential = handleAccountExistsWithDifferentCredential;

window.closeAccountLinkModal = closeAccountLinkModal;

window.confirmAccountLink = confirmAccountLink;

window.sendAccountLinkResetEmail = sendAccountLinkResetEmail;

async function handleGoogleLoginSuccess(user, credential) {
  if (!user) return;
  try { sessionStorage.removeItem('hmbs_google_redirecting'); } catch (_) {}
  resetFailedLoginAttempts();
  if (user.uid) await ensureCacheOwner(user.uid);

  const userEmail = (user.email || '').toLowerCase();
  window.__currentAuthUid = user.uid;

  let docData = null;

  // 1. Authoritative check: Query Firestore users/{uid}
  if (typeof fbDb !== 'undefined' && fbDb) {
    try {
      const doc = await fbDb.collection('users').doc(user.uid).get();
      if (doc && doc.exists) {
        docData = doc.data();
      }
    } catch (e) {
      console.warn('Error reading Firestore users doc in handleGoogleLoginSuccess:', e.message);
    }
  }

  // 2. Query backend /profiles/me
  if (!docData) {
    try {
      if (typeof fetchUserProfileFromBackend === 'function') {
        const p = await fetchUserProfileFromBackend();
        if (p) docData = p;
      }
    } catch (_) {}
  }

  // 3. Fallback to localStorage profile cache
  if (!docData && userEmail) {
    try {
      const cache = JSON.parse(localStorage.getItem('hmbs_profile_cache') || '{}');
      const cached = cache[userEmail];
      if (cached && cached.name && !cached.name.includes('@')) {
        docData = cached;
      }
    } catch (_) {}
  }

  // Account suspension check
  if (docData && (docData.suspended === true || docData.accountStatus === 'suspended')) {
    if (typeof showToast === 'function') showToast('Your account has been suspended by an administrator.', 'error');
    if (typeof fbAuth !== 'undefined' && fbAuth && typeof fbAuth.signOut === 'function') fbAuth.signOut();
    if (typeof handleLogout === 'function') handleLogout();
    return;
  }

  // Determine completeness
  const rawAge = Number(docData?.age);
  const hasAdultAge = Number.isFinite(rawAge) && rawAge >= 18 && rawAge <= 100;
  const hasGender = Boolean(docData?.gender && String(docData.gender).trim().length > 0);
  const hasUsername = Boolean(docData?.username && String(docData.username).trim().length >= 3 && !docData.username.includes('@'));
  const hasName = Boolean((docData?.name || docData?.displayName) && String(docData?.name || docData?.displayName).trim().length > 0 && !String(docData?.name || docData?.displayName).includes('@'));
  const isComplete = Boolean(docData && hasAdultAge && hasGender && hasUsername && hasName && docData.onboardingComplete !== false);

  if (isComplete) {
    // Case A — Existing Google user with complete profile:
    currentUser.id = user.uid;
    currentUser.email = userEmail;
    currentUser.name = docData.name || docData.displayName;
    currentUser.displayName = currentUser.name;
    currentUser.username = docData.username;
    currentUser.age = Math.floor(rawAge);
    currentUser.gender = docData.gender;
    currentUser.bio = docData.bio || '';
    currentUser.interests = Array.isArray(docData.interests) ? docData.interests : [];
    currentUser.photos = Array.isArray(docData.photos) ? docData.photos : [];
    currentUser.image = docData.image || docData.avatar || (currentUser.photos[0] || user.photoURL || '');
    currentUser.avatar = currentUser.image;
    if (currentUser.image && (!currentUser.photos.length)) currentUser.photos = [currentUser.image];
    currentUser.isVip = Boolean(docData.isVip);
    currentUser.onboardingComplete = true;

    // Cache profile
    try {
      const cache = JSON.parse(localStorage.getItem('hmbs_profile_cache') || '{}');
      cache[userEmail] = { ...currentUser };
      localStorage.setItem('hmbs_profile_cache', JSON.stringify(cache));
    } catch (_) {}

    appState.isLoggedIn = true;
    saveToStorage();
    _obCloseWizard();
    showScreen('discovery');
    initMainApp();

    // Sync public profile
    if (typeof syncPublicProfileToBackend === 'function') {
      syncPublicProfileToBackend().catch(() => {});
    }
    return;
  }

  // Case B — New Google user OR Incomplete legacy user:
  // Must NOT enter normal Discovery with missing required fields!
  appState.isLoggedIn = false;

  const rawGName = (docData?.name || docData?.displayName || user.displayName || '').trim();
  const safeName = (rawGName && !rawGName.includes('@')) ? rawGName : '';
  const photo = docData?.image || docData?.avatar || user.photoURL || '';

  currentUser.id = user.uid;
  currentUser.email = userEmail;
  currentUser.name = safeName;
  currentUser.displayName = safeName;
  currentUser.username = (docData?.username && !docData.username.includes('@')) ? docData.username : '';
  currentUser.age = hasAdultAge ? Math.floor(rawAge) : null;
  currentUser.gender = docData?.gender || '';
  currentUser.bio = docData?.bio || '';
  currentUser.interests = Array.isArray(docData?.interests) ? docData.interests : [];
  currentUser.image = photo;
  currentUser.avatar = photo;
  currentUser.photos = photo ? [photo] : [];
  currentUser.authProvider = 'google';
  currentUser.onboardingComplete = false;

  // Persist pending-onboarding state to Firestore
  if (typeof fbDb !== 'undefined' && fbDb) {
    try {
      const pendingData = {
        id: user.uid,
        email: userEmail,
        name: safeName,
        displayName: safeName,
        accountStatus: 'pending_onboarding',
        onboardingComplete: false,
        authProvider: 'google',
        image: photo,
        avatar: photo,
        photos: photo ? [photo] : [],
        updatedAt: (typeof firebase !== 'undefined' && firebase.firestore?.FieldValue?.serverTimestamp)
          ? firebase.firestore.FieldValue.serverTimestamp()
          : Date.now()
      };
      if (currentUser.username) pendingData.username = currentUser.username;
      if (currentUser.age) pendingData.age = currentUser.age;
      if (currentUser.gender) pendingData.gender = currentUser.gender;
      await fbDb.collection('users').doc(user.uid).set(pendingData, { merge: true });
    } catch (err) {
      console.warn('Could not persist pending Google account state:', err.message);
    }
  }

  saveToStorage();

  // Hide login screen and old signup screen
  document.getElementById('loginScreen')?.classList.remove('active');
  document.getElementById('signupScreen')?.classList.remove('active');

  // Launch onboarding wizard immediately
  if (typeof showOnboardingWizard === 'function') {
    showOnboardingWizard(safeName);
  }
  showToast('Please complete your profile to activate Discovery.', 'info');
}
window.handleGoogleLoginSuccess = handleGoogleLoginSuccess;

// Puts "Continue with Google" back after a sign-in that didn't complete, with a reason.
function resetGoogleLoginButton(message) {
  try { sessionStorage.removeItem('hmbs_google_redirecting'); } catch (_) {}
  const btn = document.getElementById('googleLoginBtn');
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 4.5C13.8 4.5 15.4 5.2 16.6 6.3L19.9 3C17.9 1.1 15.1 0 12 0C7.4 0 3.4 2.6 1.4 6.4L5.2 9.3C6.2 6.5 8.8 4.5 12 4.5Z" fill="#EA4335"/><path d="M23.5 12.3C23.5 11.4 23.4 10.6 23.3 9.8H12V14.5H18.5C18.2 16 17.4 17.2 16.2 18L19.9 20.8C22.1 18.8 23.5 15.8 23.5 12.3Z" fill="#4285F4"/><path d="M5.2 14.7C4.9 13.9 4.8 13 4.8 12C4.8 11 5 10.1 5.2 9.3L1.4 6.4C0.5 8.1 0 10 0 12C0 14 0.5 15.9 1.4 17.6L5.2 14.7Z" fill="#FBBC05"/><path d="M12 24C15.1 24 17.8 23 19.9 20.8L16.2 18C15.1 18.7 13.7 19.2 12 19.2C8.8 19.2 6.2 17.2 5.2 14.4L1.4 17.3C3.4 21.4 7.4 24 12 24Z" fill="#34A853"/></svg> Continue with Google';
  }
  const errEl = document.getElementById('googleLoginError') || document.getElementById('loginError');
  if (errEl && message) errEl.textContent = message;
}
window.resetGoogleLoginButton = resetGoogleLoginButton;

function handleGoogleAuthError(err) {
  console.warn("Google Auth Error:", err);
  try { sessionStorage.removeItem('hmbs_google_redirecting'); } catch (_) {}
  const code = err ? err.code : '';
  const currentHost = window.location.hostname || 'localhost';
  let message = 'Google sign-in failed. Please try again.';

  if (code === 'auth/account-exists-with-different-credential') {
    handleAccountExistsWithDifferentCredential(err);
    return;
  } else if (code === 'auth/unauthorized-domain') {
    message = `Google Sign-in failed: domain "${currentHost}" is not authorized in Firebase Console. Please add "${currentHost}" under Firebase Console > Authentication > Settings > Authorized domains.`;
  } else if (code === 'auth/operation-not-allowed') {
    message = 'Google sign-in is not enabled in Firebase Console. Enable "Google" under Authentication > Sign-in method.';
  } else if (code === 'auth/popup-blocked') {
    message = 'Popup was blocked by your browser. Redirecting to Google sign-in...';
    showToast(message, 'info');
    if (fbAuth && typeof firebase !== 'undefined') {
      try { sessionStorage.setItem('hmbs_google_redirecting', 'true'); } catch (_) {}
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      fbAuth.signInWithRedirect(provider).catch(e => {
        try { sessionStorage.removeItem('hmbs_google_redirecting'); } catch (_) {}
        const errEl = document.getElementById('googleLoginError') || document.getElementById('loginError');
        if (errEl) errEl.textContent = e.message || 'Redirect failed.';
      });
      return;
    }
  } else if (code === 'auth/popup-closed-by-user') {
    message = 'Google sign-in window was closed.';
  } else if (code === 'auth/network-request-failed') {
    message = 'Network connection problem. Please verify your internet connection.';
  } else if (err && err.message) {
    message = err.message;
  }

  const errEl = document.getElementById('googleLoginError') || document.getElementById('loginError') || document.getElementById('loginPhoneError');
  if (errEl) errEl.textContent = message;
  showToast(message, 'error');
}
window.handleGoogleAuthError = handleGoogleAuthError;

function handleAccountExistsWithDifferentCredential(err) {
  const pendingCred = err?.credential || null;
  const email = (err?.email || err?.customData?.email || '').trim().toLowerCase();
  window._pendingAccountLinkCredential = pendingCred;
  window._pendingAccountLinkEmail = email;

  const promptEl = document.getElementById('accountLinkPrompt');
  if (promptEl) {
    promptEl.textContent = email
      ? `An account with the email "${email}" already exists. Enter your password to verify ownership and link your Google account.`
      : 'An account already exists for your email. Enter your password to verify ownership and link your Google account.';
  }

  const passInput = document.getElementById('accountLinkPassword');
  if (passInput) passInput.value = '';
  const errEl = document.getElementById('accountLinkError');
  if (errEl) errEl.textContent = '';

  const overlay = document.getElementById('accountLinkModalOverlay');
  if (overlay) {
    overlay.style.display = 'flex';
    if (typeof dialogOpened === 'function') dialogOpened(overlay, { close: closeAccountLinkModal, focus: '#accountLinkPassword' });
  }
  setTimeout(() => passInput?.focus(), 100);
}
window.handleAccountExistsWithDifferentCredential = handleAccountExistsWithDifferentCredential;

function closeAccountLinkModal() {
  const overlay = document.getElementById('accountLinkModalOverlay');
  if (overlay) { overlay.style.display = 'none'; if (typeof dialogClosed === 'function') dialogClosed(overlay); }
  window._pendingAccountLinkCredential = null;
  window._pendingAccountLinkEmail = null;
  const errEl = document.getElementById('accountLinkError');
  if (errEl) errEl.textContent = '';
}
window.closeAccountLinkModal = closeAccountLinkModal;

async function confirmAccountLink() {
  const passInput = document.getElementById('accountLinkPassword');
  const errEl = document.getElementById('accountLinkError');
  const submitBtn = document.getElementById('accountLinkSubmitBtn');
  const password = (passInput?.value || '').trim();
  const email = (window._pendingAccountLinkEmail || '').trim().toLowerCase();
  const credential = window._pendingAccountLinkCredential;

  if (errEl) errEl.textContent = '';

  if (!email) {
    if (errEl) errEl.textContent = 'Missing email for account linking. Please try logging in with Google again.';
    return;
  }
  if (!password) {
    if (errEl) errEl.textContent = 'Please enter your password.';
    passInput?.focus();
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Verifying…';
  }

  try {
    if (!fbAuth) throw new Error('Authentication is unavailable.');
    const userCredential = await fbAuth.signInWithEmailAndPassword(email, password);
    const existingUser = userCredential.user;

    if (credential && typeof existingUser.linkWithCredential === 'function') {
      try {
        await existingUser.linkWithCredential(credential);
      } catch (linkErr) {
        if (linkErr?.code !== 'auth/credential-already-in-use') {
          console.warn('linkWithCredential notice:', linkErr.message);
        }
      }
    }

    closeAccountLinkModal();
    showToast('Google account linked successfully!', 'gold');

    if (typeof handleGoogleLoginSuccess === 'function') {
      await handleGoogleLoginSuccess(existingUser, credential);
    }
  } catch (err) {
    console.warn('Account linking error:', err);
    let msg = err.message || 'Could not verify account password.';
    if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
      msg = 'Incorrect password. Please try again or use "Forgot password?".';
    } else if (err.code === 'auth/user-not-found') {
      msg = 'No existing account found with this email.';
    }
    if (errEl) errEl.textContent = msg;
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Verify and link';
    }
  }
}
window.confirmAccountLink = confirmAccountLink;

async function sendAccountLinkResetEmail() {
  const email = (window._pendingAccountLinkEmail || '').trim().toLowerCase();
  const errEl = document.getElementById('accountLinkError');
  if (!email) {
    if (errEl) errEl.textContent = 'No email specified for reset.';
    return;
  }
  try {
    if (fbAuth && typeof fbAuth.sendPasswordResetEmail === 'function') {
      await fbAuth.sendPasswordResetEmail(email);
      showToast('Password reset link sent to ' + email, 'info');
      if (errEl) errEl.textContent = 'Reset link sent. Check your inbox to reset your password, then return here to link.';
    }
  } catch (err) {
    if (errEl) errEl.textContent = err.message || 'Failed to send reset email.';
  }
}
window.sendAccountLinkResetEmail = sendAccountLinkResetEmail;

function handleGoogleLogin() {
  const gErr = document.getElementById('googleLoginError');
  if (gErr) gErr.textContent = '';
  const loginErr = document.getElementById('loginError');
  if (loginErr) loginErr.textContent = '';

  const btn = document.getElementById('googleLoginBtn');
  if (btn) btn.disabled = true;
  const googleIconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 4.5C13.8 4.5 15.4 5.2 16.6 6.3L19.9 3C17.9 1.1 15.1 0 12 0C7.4 0 3.4 2.6 1.4 6.4L5.2 9.3C6.2 6.5 8.8 4.5 12 4.5Z" fill="#EA4335"/><path d="M23.5 12.3C23.5 11.4 23.4 10.6 23.3 9.8H12V14.5H18.5C18.2 16 17.4 17.2 16.2 18L19.9 20.8C22.1 18.8 23.5 15.8 23.5 12.3Z" fill="#4285F4"/><path d="M5.2 14.7C4.9 13.9 4.8 13 4.8 12C4.8 11 5 10.1 5.2 9.3L1.4 6.4C0.5 8.1 0 10 0 12C0 14 0.5 15.9 1.4 17.6L5.2 14.7Z" fill="#FBBC05"/><path d="M12 24C15.1 24 17.8 23 19.9 20.8L16.2 18C15.1 18.7 13.7 19.2 12 19.2C8.8 19.2 6.2 17.2 5.2 14.4L1.4 17.3C3.4 21.4 7.4 24 12 24Z" fill="#34A853"/></svg>`;
  if (btn) btn.innerHTML = `${googleIconSvg} Signing in...`;

  if (typeof fbAuth !== 'undefined' && fbAuth && typeof firebase !== 'undefined') {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    // Try popup first (fast, works on desktop and modern mobile browsers when initiated by click)
    fbAuth.signInWithPopup(provider)
      .then(async (result) => {
        const u = typeof window.resolveGoogleSignIn === 'function' ? await window.resolveGoogleSignIn(result) : result.user;
        handleGoogleLoginSuccess(u, result.credential);
      })
      .catch((err) => {
        console.warn("signInWithPopup result code:", err.code, err.message);
        if (err.code === 'auth/account-exists-with-different-credential') {
          handleAccountExistsWithDifferentCredential(err);
          return;
        }
        // A second tap while the window is opening: the first window is still going, so wait for it.
        if (err.code === 'auth/cancelled-popup-request') return;
        if (err.code === 'auth/popup-blocked') {
          try { sessionStorage.setItem('hmbs_google_redirecting', 'true'); } catch (_) {}
          fbAuth.signInWithRedirect(provider).catch(e => handleGoogleAuthError(e));
          return;
        }
        handleGoogleAuthError(err);
      })
      .finally(() => {
        if (btn) { btn.disabled = false; btn.innerHTML = `${googleIconSvg} Continue with Google`; }
      });
    return;
  }

  showToast('Firebase Authentication is not available. Please verify your internet connection.', 'error');
  if (btn) { btn.disabled = false; btn.innerHTML = `${googleIconSvg} Continue with Google`; }
}

function handleGuestLogin() {
  appState.isLoggedIn = true;
  currentUser = {
    id: 'demo_guest_' + Date.now(),
    name: 'Guest Explorer',
    age: 24,
    email: 'guest@demo.local',
    gender: 'female',
    interests: ['Music 🎵', 'Travel ✈️', 'Foodie 🍕'],
    bio: 'Exploring Hook Me by Sam in guest mode',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    location: 'Lagos, Nigeria',
    shareLocation: true,
  };
  saveToStorage();
  // The demo banner under the top bar already says this; no second notice on top of it.
  showScreen('discovery');
  initMainApp();
}

function togglePasswordVisibility(inputId, btnEl) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const nowVisible = input.type === 'password';
  input.type = nowVisible ? 'text' : 'password';
  btnEl.setAttribute('aria-pressed', String(nowVisible));
  btnEl.setAttribute('aria-label', nowVisible ? 'Hide password' : 'Show password');
  btnEl.innerHTML = `<svg class="i" aria-hidden="true"><use href="#i-${nowVisible ? 'eye-off' : 'eye'}"/></svg>`;
}

// ==========================================================
// AUTH — SIGN UP
// ==========================================================

function goToSignup() {
  appState.signupStep = 1;
  showScreen('signup');
  renderSignupStep();
}

function goToLogin() {
  showScreen('login');
}

function selectGender(gender, el) {
  appState.signupGender = gender;
  document.querySelectorAll('.gender-option').forEach(o => { o.classList.remove('selected'); o.setAttribute('aria-checked', 'false'); });
  el.classList.add('selected');
  el.setAttribute('aria-checked', 'true');
}


window.normalizeInterestedIn = normalizeInterestedIn;
function selectSignupInterestedIn(value, el) {
  appState.signupInterestedIn = normalizeInterestedIn(value);
  document.querySelectorAll('.meet-option').forEach(o => { o.classList.remove('selected'); o.setAttribute('aria-checked', 'false'); });
  el.classList.add('selected');
  el.setAttribute('aria-checked', 'true');
}
window.selectSignupInterestedIn = selectSignupInterestedIn;

function toggleInterest(tag, el) {
  if (el.classList.contains('selected')) {
    el.classList.remove('selected');
    el.setAttribute('aria-pressed', 'false');
    appState.signupInterests = appState.signupInterests.filter(i => i !== tag);
  } else {
    if (appState.signupInterests.length >= 5) {
      showToast('You can pick up to 5 interests.', 'info');
      return;
    }
    el.classList.add('selected');
    el.setAttribute('aria-pressed', 'true');
    appState.signupInterests.push(tag);
  }
}

// Edit profile: the same tap-to-pick chips as sign-up instead of a comma-separated text box.
const MAX_INTERESTS = 5;
function _interestLabel(tag) { return String(tag).replace(/[^\p{L}\p{N}&' -]/gu, '').trim(); }
function renderEditInterestChips() {
  const wrap = document.getElementById('editInterestChips');
  const hidden = document.getElementById('editInterests');
  if (!wrap || !hidden) return;
  const chosen = hidden.value.split(',').map(t => t.trim()).filter(Boolean);
  const options = [...document.querySelectorAll('#signupScreen .interest-tags-grid [onclick*="toggleInterest"]')]
    .map(b => (b.getAttribute('onclick').match(/toggleInterest\('([^']+)'/) || [])[1]).filter(Boolean);
  const all = [...chosen];
  options.forEach(o => { if (!all.some(c => _interestLabel(c).toLowerCase() === _interestLabel(o).toLowerCase())) all.push(o); });
  wrap.innerHTML = all.map(tag => {
    const on = chosen.includes(tag);
    return `<button type="button" class="chip chip-choice${on ? ' selected' : ''}" aria-pressed="${on}" data-tag="${escHtml(tag)}">${escHtml(_interestLabel(tag))}</button>`;
  }).join('');
  wrap.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    const tag = b.dataset.tag;
    let list = hidden.value.split(',').map(t => t.trim()).filter(Boolean);
    if (list.includes(tag)) list = list.filter(t => t !== tag);
    else if (list.length >= MAX_INTERESTS) { showToast(`You can pick up to ${MAX_INTERESTS} interests.`, 'info'); return; }
    else list.push(tag);
    hidden.value = list.join(', ');
    const on = list.includes(tag);
    b.classList.toggle('selected', on);
    b.setAttribute('aria-pressed', String(on));
  }));
}
window.renderEditInterestChips = renderEditInterestChips;

function renderSignupStep() {
  const steps = document.querySelectorAll('.signup-step');
  steps.forEach((s, i) => {
    s.classList.toggle('active', i + 1 === appState.signupStep);
  });

  const dots = document.querySelectorAll('.progress-dot');
  dots.forEach((d, i) => {
    d.classList.remove('active', 'done');
    if (i + 1 === appState.signupStep) d.classList.add('active');
    if (i + 1 < appState.signupStep) d.classList.add('done');
  });

  const count = document.getElementById('signupStepCount');
  if (count) count.textContent = `Step ${appState.signupStep} of 4`;
  // The last step creates the account, so the button must say so.
  const nextBtn = document.getElementById('signupCompleteBtn');
  if (nextBtn && !nextBtn.disabled) nextBtn.textContent = appState.signupStep === 4 ? 'Create account' : 'Continue';
  const screen = document.getElementById('signupScreen');
  if (screen) screen.scrollTop = 0;
}

function nextSignupStep() {
  const errorEl = document.getElementById(`signupError${appState.signupStep}`);
  if (errorEl) errorEl.textContent = '';

  if (appState.signupStep === 1) {
    const name = document.getElementById('signupName').value.trim();
    const age = parseInt(document.getElementById('signupAge').value);
    if (!name || name.length < 2) {
      if (errorEl) errorEl.textContent = 'Please enter your first name.';
      return;
    }
    if (isNaN(age) || age < 18 || age > 99) {
      if (errorEl) errorEl.textContent = 'Enter an age from 18 to 99.';
      return;
    }
    if (!appState.signupGender) {
      if (errorEl) errorEl.textContent = 'Please choose how you identify.';
      return;
    }
    if (!appState.signupInterestedIn) {
      if (errorEl) errorEl.textContent = 'Choose who you want to meet.';
      return;
    }
    currentUser.interestedIn = appState.signupInterestedIn;
    currentUser.name = name;
    currentUser.age = age;
    currentUser.gender = appState.signupGender;
  }

  if (appState.signupStep === 2) {
    currentUser.interests = [...appState.signupInterests];
  }

  if (appState.signupStep === 3) {
    const bio = document.getElementById('signupBio').value.trim();
    const location = document.getElementById('signupLocation').value.trim();
    if (!bio || bio.length < 10) {
      if (errorEl) errorEl.textContent = 'Write a short bio (at least 10 characters).';
      return;
    }
    if (!currentUser.image && !currentUser.avatar) {
      if (errorEl) errorEl.textContent = 'Add a photo of yourself to continue. Every profile needs a real photo.';
      return;
    }
    currentUser.bio = bio;
    // Location is optional: a blank answer stays blank rather than becoming Lagos.
    currentUser.location = location;
    currentUser.intent = appState.signupIntent || 'relationship';
    if (typeof calculateProfileCompleteness === 'function') {
      calculateProfileCompleteness();
    }
  }

  if (appState.signupStep < 4) {
    appState.signupStep++;
    renderSignupStep();
  } else {
    completeSignup().catch(err => console.warn("Signup failed:", err));
  }
}

function prevSignupStep() {
  if (appState.signupStep > 1) {
    appState.signupStep--;
    renderSignupStep();
  } else {
    goToLogin();
  }
}

async function syncPublicProfileToFirestore(fields = {}) {
  // Backward-compatible name retained for existing UI callers. Publication is
  // now performed by the authenticated backend, which reads the private user
  // record with Admin SDK and controls the public field set.
  if (!fbAuth?.currentUser) return false;
  return syncPublicProfileToBackend(fields);
}

// Email sign-up does not ask for a username, so one is made from the first name plus four
// digits (ade_4821). Many people share a first name, and a 2-letter name alone is too short.
// They can change it any time in Settings.
function makeStarterUsername(name) {
  const base = String(name || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20) || 'user';
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return `${base}_${digits}`;
}
window.makeStarterUsername = makeStarterUsername;

async function completeSignup() {
  const email = (document.getElementById('signupEmail')?.value || '').trim();
  let phone = (document.getElementById('signupPhone')?.value || '').replace(/\D/g, '');
  if (phone.startsWith('0')) phone = phone.slice(1);
  const password = document.getElementById('signupPassword')?.value || '';
  const errorEl = document.getElementById('signupError4');
  const signupAge = Number(currentUser?.age);
  if (!Number.isFinite(signupAge) || signupAge < 18 || signupAge > 100) {
    if (errorEl) errorEl.textContent = 'You must be 18 or older to join.';
    return;
  }
  if (errorEl) errorEl.textContent = '';

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!email || !emailRegex.test(email)) {
    if (errorEl) errorEl.textContent = 'Enter a valid email address, e.g. name@gmail.com.';
    return;
  }

  // Reject keyboard mashing or junk emails (e.g., hhhhhhwhw@gmail.com with repeated letters)
  const usernamePart = email.split('@')[0];
  if (/(.)\1{3,}/i.test(usernamePart)) {
    if (errorEl) errorEl.textContent = 'That email doesn’t look real. Please use an address you can open.';
    return;
  }

  // The phone number is optional until text-message codes are switched on; if one is given
  // it must still look like a Nigerian number.
  if (phone && phone.length !== 10) {
    if (errorEl) errorEl.textContent = 'Enter a 10-digit Nigerian number after +234, or leave it blank.';
    return;
  }

  const isStrong = evaluatePasswordStrength(password);
  if (!isStrong) {
    if (errorEl) errorEl.textContent = 'Use 8+ characters with a capital letter, a number and a symbol.';
    return;
  }

  const confirmPassword = document.getElementById('signupConfirmPassword')?.value || '';
  if (password !== confirmPassword) {
    if (errorEl) errorEl.textContent = 'The two passwords don’t match.';
    return;
  }

  const userPhoto = currentUser.image || currentUser.avatar;
  if (!userPhoto) {
    if (errorEl) errorEl.textContent = 'Add a photo first. Go back to step 3.';
    return;
  }

  const btn = document.getElementById('signupCompleteBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Creating account…'; }

  // One phone number, one account: a number already on another account can't open a new one.
  // Checked before the account is made, so the person can fix it right here.
  if (phone && typeof fbAuth !== 'undefined' && fbAuth && typeof checkPhoneAvailable === 'function') {
    const check = await checkPhoneAvailable('+234' + phone);
    if (!check.ok) {
      if (errorEl) errorEl.textContent = check.taken
        ? (check.error || 'This phone number is already used on another Hook Me by Sam account. Sign in to that account, or use a different number.')
        : 'We couldn’t check your phone number just now. Try again, or leave it blank for now.';
      if (btn) { btn.disabled = false; btn.textContent = 'Create account'; }
      return;
    }
  }

  const signupName = (currentUser.name || document.getElementById('signupName')?.value || '').trim();
  const finalSignupAge = (Number.isFinite(signupAge) && signupAge >= 18) ? signupAge : (parseInt(document.getElementById('signupAge')?.value) || 18);
  const signupGender = currentUser.gender || appState.signupGender || '';
  const signupInterests = [...(currentUser.interests || appState.signupInterests || [])];
  const signupBio = (currentUser.bio || document.getElementById('signupBio')?.value || '').trim();
  const signupLocation = (currentUser.location || document.getElementById('signupLocation')?.value || '').trim();
  const signupPhotos = (window._signupPhotos || []).filter(Boolean).length
    ? (window._signupPhotos || []).filter(Boolean)
    : (userPhoto ? [userPhoto] : []);

  currentUser.email = email;
  currentUser.phone = phone;

  // ---- FIREBASE LIVE SIGNUP ----
  if (typeof fbAuth !== 'undefined' && fbAuth) {
    fbAuth.createUserWithEmailAndPassword(email, password)
      .then(async (userCredential) => {
        const user = userCredential.user;
        const userName = signupName || currentUser.name || currentUser.displayName || email.split('@')[0];
        currentUser.id = user.uid;
        currentUser.name = userName;
        currentUser.displayName = userName;
        currentUser.age = finalSignupAge;
        currentUser.gender = signupGender;
        currentUser.bio = signupBio;
        currentUser.interests = signupInterests;
        currentUser.location = signupLocation;
        currentUser.image = userPhoto;
        currentUser.avatar = userPhoto;
        currentUser.photos = signupPhotos;
        appState.isLoggedIn = true;

        // Dispatch real Firebase email verification
        try {
          await user.sendEmailVerification();
          showToast('Verification email sent. Check your inbox and spam folder.', 'info');
        } catch (e) {
          console.warn("Could not dispatch email verification:", e);
        }

        const profileData = {
          id: user.uid,
          email: email,
          // The phone number is saved by the server (claimAccountPhone below), which makes sure
          // no other account has it. The app can't write it to the account itself.
          phoneVerified: false,
          name: userName,
          displayName: userName,
          username: currentUser.username || makeStarterUsername(userName),
          age: finalSignupAge,
          bio: signupBio,
          gender: signupGender,
          interests: signupInterests,
          location: signupLocation,
          // Who they want to meet and what they are looking for are saved to the account, so
          // Discover and matching use them on every phone, not only this one.
          interestedIn: normalizeInterestedIn(currentUser.interestedIn || appState.signupInterestedIn) || 'everyone',
          intent: normalizeIntent(currentUser.intent || appState.signupIntent) || '',
          image: userPhoto,
          avatar: userPhoto,
          photos: signupPhotos,
          isVip: false,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        if (typeof fbDb !== 'undefined' && fbDb) {
          await fbDb.collection('users').doc(user.uid).set(profileData);
          await syncPublicProfileToFirestore(profileData);
        }

        // After the account record exists (a later full write would otherwise drop the number).
        if (phone && typeof claimAccountPhone === 'function') {
          const claim = await claimAccountPhone('+234' + phone);
          if (claim.ok) {
            profileData.phone = '+234' + phone;
          } else {
            phone = '';
            currentUser.phone = '';
            showToast(claim.taken
              ? 'That phone number is already on another account, so we didn’t add it to this one.'
              : 'We couldn’t save your phone number just now. Your account is ready without it.', 'info', 6000);
          }
        }

        // Firebase Auth owns the credentials. Never keep a (base64 = recoverable) copy of the password in the browser.
        saveRegisteredUser({
          ...profileData,
          email: email.toLowerCase(),
          phone: phone,
          uid: user.uid,
          createdAt: Date.now()
        });

        saveToStorage();
        if (btn) { btn.disabled = false; btn.textContent = 'Create account'; }
        showScreen('signupSuccess');
        initMainApp();
      })
      .catch((err) => {
        console.warn("Signup error code:", err.code, err.message);
        const msgs = {
          'auth/email-already-in-use': 'An account with this email address already exists. Sign in instead.',
          'auth/weak-password': 'Password is too weak. Please use at least 8 characters with uppercase, numbers, and symbols.',
          'auth/invalid-email': 'Please enter a valid, real email address.'
        };
        if (errorEl) errorEl.textContent = msgs[err.code] || err.message || 'Signup failed. Please try again.';
        if (btn) { btn.disabled = false; btn.textContent = 'Create account'; }
      });
    return;
  }

  // ---- LOCAL VERIFIED STORAGE MODE ----
  let passwordKdf;
  try {
    passwordKdf = await hashLocalPassword(password);
  } catch (_) {
    if (errorEl) errorEl.textContent = "Can't create an account right now. Check your internet connection and try again.";
    if (btn) { btn.disabled = false; btn.textContent = 'Create account'; }
    return;
  }
  saveRegisteredUser({
    email: email.toLowerCase(),
    phone: phone,
    passwordKdf,
    name: currentUser.name || 'User',
    uid: 'local_' + Date.now(),
    createdAt: Date.now()
  });

  appState.isLoggedIn = true;
  saveToStorage();
  setTimeout(() => {
    if (btn) { btn.disabled = false; btn.textContent = 'Create account'; }
    showScreen('signupSuccess');
    initMainApp();
  }, 600);
}


// ==========================================================
// INTELLIGENT MATCHMAKING & COMPATIBILITY ENGINE
// ==========================================================

// What two people actually have in common, from their profiles. Nothing here is
// invented: no percentage, no "chemistry" score. `rank` is an internal ordering
// used only to pick which profile to suggest first; it is never shown.
const INTENT_LABELS = {
  'relationship': 'a serious relationship',
  'long-term dating': 'something long-term',
  'casual dating': 'casual dating',
  'friendship': 'new friends',
  'figuring it out': 'seeing where things go',
  'marriage': 'marriage'
};
// Sign-up, onboarding, Edit profile and the Discover filter each used their own words for the
// same answer ("friends" and "friendship", "longterm" and "long-term dating"). This turns any of
// them into one of the keys above, so the answer shows, matches and filters the same everywhere.
const INTENT_ALIASES = {
  'longterm': 'long-term dating', 'long-term': 'long-term dating', 'long term': 'long-term dating',
  'dating': 'casual dating', 'casual': 'casual dating',
  'friends': 'friendship',
  'figuring_out': 'figuring it out', 'figuring out': 'figuring it out'
};
function normalizeIntent(value) {
  const v = String(value || '').trim().toLowerCase();
  return INTENT_ALIASES[v] || (INTENT_LABELS[v] ? v : '');
}
// "I want to meet" decides who Discover shows. It is saved to the account in the same three
// words the server understands: men, women or everyone.
function normalizeInterestedIn(value) {
  const v = String(value || '').trim().toLowerCase();
  if (v === 'men' || v === 'man' || v === 'male') return 'men';
  if (v === 'women' || v === 'woman' || v === 'female') return 'women';
  if (v === 'everyone' || v === 'anyone' || v === 'both' || v === 'all') return 'everyone';
  return '';
}
// The Discover filter offers the same five answers as sign-up and Edit profile, in short words.
const FILTER_INTENT_LABELS = {
  all: 'Open to all', 'relationship': 'Serious', 'long-term dating': 'Long-term',
  'casual dating': 'Casual', 'friendship': 'Friends', 'figuring it out': 'Not sure yet'
};
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu;
const stripEmoji = (str) => String(str || '').replace(EMOJI_RE, '').trim();
function joinList(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

// A first message about one of their prompts. Known questions get a matching reply; any other
// question gets a general one that still names it.
function promptIcebreaker(question) {
  const q = String(question || '').trim();
  const l = q.toLowerCase();
  if (l.includes('sunday')) return 'Your ideal Sunday sounds good. Brunch out or a day at home?';
  if (l.includes('green flag') || l.includes('boundary')) return 'Your green flag answer caught my eye. What earns your respect straight away?';
  if (l.includes('pleasures')) return 'What is next on your list of simple pleasures?';
  if (l.includes('first date')) return 'I like your first date idea. Where would we go after?';
  if (l.includes('jollof')) return 'Bold jollof claim. What makes that spot the best?';
  if (l.includes('two truths')) return 'Okay, I have my guess for the lie. Want to hear it?';
  if (l.includes('known for')) return 'I need the story behind what you are known for.';
  const short = q.replace(/(\.\.\.|…)$/, '').trim();
  return short ? `Your answer to "${short}" caught my eye. Tell me more?` : 'What made you smile today?';
}

function calculateCompatibility(me, partner) {
  const generic = [
    'What made you smile today?',
    'What is your favourite way to spend a weekend?'
  ];
  if (!partner) {
    return { rank: 0, headline: '', reasons: [], icebreakers: generic, sharedTags: [], sameIntent: false };
  }

  const toList = (v) => Array.isArray(v) ? v : (typeof v === 'string' ? v.split(',').map(x => x.trim()) : []);
  const myInterests = toList(me?.interests);
  const theirInterests = Array.isArray(partner?.tags) && partner.tags.length ? partner.tags : toList(partner?.interests);

  const norm = (str) => stripEmoji(str).toLowerCase();
  const myNorm = myInterests.map(norm).filter(Boolean);
  const shared = theirInterests.filter(item => {
    const ni = norm(item);
    return ni && myNorm.some(m => m === ni || m.includes(ni) || ni.includes(m));
  });

  const myIntent = normalizeIntent(me?.intent);
  const theirIntent = normalizeIntent(partner?.intent);
  const sameIntent = Boolean(myIntent && theirIntent && myIntent === theirIntent && INTENT_LABELS[theirIntent]);
  const verified = Boolean(partner?.isVerified || partner?.verified);

  const reasons = [];
  if (shared.length) reasons.push(`You both like ${joinList(shared.slice(0, 3).map(stripEmoji))}`);
  if (sameIntent) reasons.push(`You are both looking for ${INTENT_LABELS[theirIntent]}`);
  if (verified) reasons.push('Photo verified');

  const headline = shared.length
    ? `${shared.length} ${shared.length === 1 ? 'interest' : 'interests'} in common`
    : (sameIntent ? 'Looking for the same thing' : '');

  // Conversation starters grounded in the profile, with generic fallbacks. Plain text, no quote marks,
  // so they can go straight into the message box.
  const pName = String(partner?.name || '').trim().split(/\s+/)[0] || '';
  const icebreakers = [];
  if (shared.length > 0) {
    const topic = stripEmoji(shared[0]);
    const t = topic.toLowerCase();
    if (t.includes('music') || t.includes('afrobeat') || t.includes('amapiano')) icebreakers.push('We both like music. What are you playing on repeat right now?');
    else if (t.includes('travel')) icebreakers.push('What is the best trip you have taken?');
    else if (t.includes('food') || t.includes('brunch')) icebreakers.push('What is your most underrated food spot in town?');
    else icebreakers.push(`What do you like most about ${topic.toLowerCase()}?`);
  }
  const answered = (Array.isArray(partner?.prompts) ? partner.prompts : []).filter(p => p && p.question && String(p.answer || '').trim());
  if (answered.length) icebreakers.push(promptIcebreaker(answered[0].question));
  if (icebreakers.length < 3) icebreakers.push(pName ? `Hi ${pName}, what made you smile today?` : 'Hi, what made you smile today?');
  if (icebreakers.length < 3) icebreakers.push('What do you do to unwind after a busy week?');

  const rank = 50 + shared.length * 8 + (sameIntent ? 15 : 0) + (verified ? 3 : 0) + (partner?.voiceIntro ? 2 : 0);

  return { rank, headline, reasons: reasons.slice(0, 3), icebreakers: icebreakers.slice(0, 3), sharedTags: shared, sameIntent };
}
window.calculateCompatibility = calculateCompatibility;

// ==========================================================
// VOICE INTRODUCTION PLAYBACK ENGINE
// ==========================================================

let _currentVoiceIntroProfileId = null;
let _introAudio = null;

function playProfileVoiceIntro(profileId, event) {
  if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
  const profile = (typeof profileStack !== 'undefined' ? profileStack.find(p => p.id === profileId) : null) ||
                  (typeof PROFILES_DATA !== 'undefined' ? PROFILES_DATA.find(p => p.id === profileId) : null) ||
                  (typeof matchedUsers !== 'undefined' ? matchedUsers.find(p => p.id === profileId) : null);

  if (!profile || !profile.voiceIntro) {
    if (typeof showToast === 'function') showToast('Voice intro unavailable for this profile', 'info');
    return;
  }

  const pName = profile.name || 'them';

  // Real people: play their actual recording.
  if (profile.isRealUser || profile.voiceIntro.hasAudio) {
    if (_introAudio && _currentVoiceIntroProfileId === profileId) {
      _introAudio.pause();
      _introAudio = null;
      _resetVoiceIntroUI(profileId);
      _currentVoiceIntroProfileId = null;
      return;
    }
    if (_introAudio) { _introAudio.pause(); _introAudio = null; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (_currentVoiceIntroProfileId) _resetVoiceIntroUI(_currentVoiceIntroProfileId);
    _currentVoiceIntroProfileId = profileId;
    _setVoiceIntroUIPlaying(profileId);
    const done = () => { _resetVoiceIntroUI(profileId); if (_currentVoiceIntroProfileId === profileId) _currentVoiceIntroProfileId = null; _introAudio = null; };
    getVoiceIntroAudioUrl(profileId).then(url => {
      if (_currentVoiceIntroProfileId !== profileId) return;
      if (!url) throw new Error('missing');
      const audio = new Audio(url);
      _introAudio = audio;
      audio.onended = done;
      audio.onerror = () => { done(); showToast('Could not play this voice intro', 'error'); };
      return audio.play();
    }).then(() => { if (typeof haptic === 'function') haptic('light'); }).catch(() => {
      done();
      showToast('Voice intro unavailable for this profile', 'info');
    });
    return;
  }

  const text = profile.voiceIntro.text || `Hey! I'm ${pName}. Looking forward to connecting on Hook Me by Sam!`;

  // Toggle off if currently speaking
  if (_currentVoiceIntroProfileId === profileId && window.speechSynthesis && window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    _resetVoiceIntroUI(profileId);
    _currentVoiceIntroProfileId = null;
    return;
  }

  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  if (_currentVoiceIntroProfileId) {
    _resetVoiceIntroUI(_currentVoiceIntroProfileId);
  }

  _currentVoiceIntroProfileId = profileId;
  _setVoiceIntroUIPlaying(profileId);

  if ('speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.pitch = 1.04;

    const voices = window.speechSynthesis.getVoices();
    const voiceMatch = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha')));
    if (voiceMatch) utterance.voice = voiceMatch;

    utterance.onend = () => {
      _resetVoiceIntroUI(profileId);
      _currentVoiceIntroProfileId = null;
    };
    utterance.onerror = () => {
      _resetVoiceIntroUI(profileId);
      _currentVoiceIntroProfileId = null;
    };

    window.speechSynthesis.speak(utterance);
    if (typeof haptic === 'function') haptic('light');
  } else {
    if (typeof showToast === 'function') showToast(`${pName}: "${text}"`, 'gold', 5000);
    setTimeout(() => {
      _resetVoiceIntroUI(profileId);
      _currentVoiceIntroProfileId = null;
    }, 4000);
  }
}
window.playProfileVoiceIntro = playProfileVoiceIntro;

function _setVoiceIntroUIPlaying(profileId) {
  const cardWaves = document.getElementById(`cardVoiceWaves_${profileId}`);
  if (cardWaves) cardWaves.classList.add('playing');
  const cardBtn = document.getElementById(`cardVoiceBtn_${profileId}`);
  if (cardBtn) cardBtn.classList.add('playing');
  const detailPill = document.getElementById(`detailVoicePlayPill_${profileId}`);
  if (detailPill) detailPill.classList.add('playing');
  const detailText = document.getElementById(`detailVoiceBtnText_${profileId}`);
  if (detailText) detailText.textContent = 'Pause Intro';
}

function _resetVoiceIntroUI(profileId) {
  const cardWaves = document.getElementById(`cardVoiceWaves_${profileId}`);
  if (cardWaves) cardWaves.classList.remove('playing');
  const cardBtn = document.getElementById(`cardVoiceBtn_${profileId}`);
  if (cardBtn) cardBtn.classList.remove('playing');
  const detailPill = document.getElementById(`detailVoicePlayPill_${profileId}`);
  if (detailPill) detailPill.classList.remove('playing');
  const detailText = document.getElementById(`detailVoiceBtnText_${profileId}`);
  const profile = (typeof profileStack !== 'undefined' ? profileStack.find(p => p.id === profileId) : null) ||
                  (typeof PROFILES_DATA !== 'undefined' ? PROFILES_DATA.find(p => p.id === profileId) : null) ||
                  (typeof matchedUsers !== 'undefined' ? matchedUsers.find(p => p.id === profileId) : null);
  if (detailText) detailText.textContent = `Listen to ${profile?.name || 'them'}`;
}

// A reply to one of a match's prompts opens the chat with the prompt named, ready to finish.
function replyToPrompt(partnerId, prompt) {
  if (!prompt || !partnerId) return;
  const q = String(prompt.question || '').replace(/(\.\.\.|…)$/, '').trim();
  startChatWithIcebreaker(partnerId, q ? `Re "${q}": ` : '');
}
window.replyToPrompt = replyToPrompt;

function startChatWithIcebreaker(partnerId, text) {
  text = String(text || '').replace(/^["“]+|["”]+$/g, '');
  if (typeof closeProfileDetailSheet === 'function') closeProfileDetailSheet();
  if (typeof openChat === 'function') {
    openChat(partnerId);
    setTimeout(() => {
      const input = document.getElementById('chatInput');
      if (input) {
        input.value = text;
        input.focus();
        if (typeof onChatInputChange === 'function') onChatInputChange();
        if (typeof haptic === 'function') haptic('light');
      }
    }, 240);
  }
}
window.startChatWithIcebreaker = startChatWithIcebreaker;

// ==========================================================
// SWIPE ENGINE
// ==========================================================

// ==========================================================
// TODAY'S TOP PICK (DAILY CURATED RECOMMENDATION)
// ==========================================================
window._currentTopPickId = null;

function renderTodayTopPick() {
  const cardEl = document.getElementById('todayTopPickCard');
  if (!cardEl) return;

  const pool = (Array.isArray(profileStack) && profileStack.length > 0)
    ? profileStack
    : (Array.isArray(PROFILES_DATA) ? PROFILES_DATA : []);

  if (pool.length === 0) {
    cardEl.style.display = 'none';
    return;
  }

  const matchedIds = new Set(Array.isArray(matchedUsers) ? matchedUsers.map(u => u.id) : []);
  const validCandidates = pool.filter(p => {
    if (!p || !p.id) return false;
    if (isContactBlocked(p.id)) return false;
    if (window._swipedProfileIds && window._swipedProfileIds.has(p.id)) return false;
    if (matchedIds.has(p.id)) return false;
    return true;
  });
  if (validCandidates.length === 0) {
    cardEl.style.display = 'none';
    return;
  }

  let bestCandidate = null;
  let bestRank = -1;
  let bestCompat = null;

  validCandidates.forEach(p => {
    const compat = calculateCompatibility(currentUser, p);
    if (compat.rank > bestRank) {
      bestRank = compat.rank;
      bestCandidate = p;
      bestCompat = compat;
    }
  });

  // Only recommend someone when there is a real reason to (shared interests or the same goal).
  if (!bestCandidate || !bestCompat || (!bestCompat.sharedTags.length && !bestCompat.sameIntent)) {
    cardEl.style.display = 'none';
    return;
  }

  window._currentTopPickId = bestCandidate.id;

  const avatarImg = document.getElementById('topPickAvatarImg');
  const nameEl = document.getElementById('topPickName');
  const compatPill = document.getElementById('topPickCompatPill');
  const reasonEl = document.getElementById('topPickReason');
  const verifiedEl = document.getElementById('topPickVerified');

  const photo = bestCandidate.photos?.[0] || bestCandidate.image || bestCandidate.avatar || '';
  if (avatarImg && photo) avatarImg.src = mediaUrl(photo, 'thumb');
  if (nameEl) nameEl.textContent = `${bestCandidate.name || 'Someone'}${bestCandidate.age ? ', ' + bestCandidate.age : ''}`;
  if (compatPill) {
    const n = bestCompat.sharedTags.length;
    compatPill.textContent = n ? `${n} in common` : '';
    compatPill.style.display = n ? 'inline-flex' : 'none';
  }
  if (reasonEl) reasonEl.textContent = bestCompat.reasons[0] || '';
  if (verifiedEl) verifiedEl.style.display = (bestCandidate.isVerified || bestCandidate.verified) ? 'inline-block' : 'none';

  cardEl.style.display = 'flex';
}
window.renderTodayTopPick = renderTodayTopPick;

function openTopPickDetail(event) {
  if (event) event.stopPropagation();
  if (!window._currentTopPickId) return;
  if (typeof openProfileDetailSheet === 'function') {
    openProfileDetailSheet(window._currentTopPickId, event);
  }
}
window.openTopPickDetail = openTopPickDetail;

function renderCardStack() {
  const stack = document.getElementById('cardStack');
  const emptyState = document.getElementById('stackEmpty');
  const controls = document.getElementById('actionRow');
  const topPickEl = document.getElementById('todayTopPickCard');

  if (!stack) return;
  // Grey placeholder cards still showing: keep them for a moment and fade them off the real cards.
  const leavingSkeletons = motionAllowed() ? Array.from(stack.querySelectorAll('.skeleton-card:not(.sk-leaving)')) : [];
  stack.innerHTML = '';

  if (profileStack.length === 0) {
    if (emptyState) emptyState.style.display = 'flex';
    renderDiscoverEmptyNext();
    if (controls) { controls.style.opacity = '0.25'; controls.style.pointerEvents = 'none'; }
    if (topPickEl) topPickEl.style.display = 'none';
    return;
  }

  if (emptyState) emptyState.style.display = 'none';
  if (controls) { controls.style.opacity = '1'; controls.style.pointerEvents = 'auto'; }

  for (let i = profileStack.length - 1; i >= 0; i--) {
    const p = profileStack[i];
    const card = buildProfileCard(p, i);

    if (i === 0) {
      card.style.zIndex = '10';
      appState.activeCard = card;
      attachDragListeners(card);
    } else {
      const depth = Math.min(i, 2);
      card.style.transform = `scale(${1 - depth * 0.04}) translateY(${-depth * 10}px)`;
      card.style.zIndex = String(10 - depth);
      card.style.pointerEvents = 'none';
    }

    stack.appendChild(card);
  }
  handOffSkeletons(stack, leavingSkeletons);

  if (typeof renderTodayTopPick === 'function') {
    renderTodayTopPick();
  }
}

// Skeleton handoff: the placeholders sit on top of the real cards and fade away,
// so the grey shapes turn into profiles instead of blinking out.
function handOffSkeletons(stack, skeletons) {
  if (!stack || !skeletons || !skeletons.length) return;
  skeletons.forEach(sk => {
    sk.classList.add('sk-leaving');
    sk.setAttribute('aria-hidden', 'true');
    stack.appendChild(sk);
  });
  setTimeout(() => skeletons.forEach(sk => sk.remove()), 380);
}

// "Product Designer @ Paystack · Lekki Phase 1": what they do and where, one short line.
function cardMetaLine(p) {
  const work = String(p.occupation || p.job || '').trim();
  const area = String(p.location || '').split(',')[0].trim();
  const parts = [work, area].filter(Boolean);
  return parts.length ? `<p class="card-meta">${parts.map(escHtml).join(' · ')}</p>` : '';
}

// When there's no one left: the next useful things to do, not just "come back later".
function renderDiscoverEmptyNext() {
  const box = document.getElementById('emptyNext');
  if (!box) return;
  const rows = [];
  if (settings.verifiedOnly) rows.push(['badge-check', 'Showing verified people only', 'Show everyone', 'showEveryoneInDiscover()']);
  const liked = (typeof _likesYou !== 'undefined' && _likesYou.count) || 0;
  if (liked > 0) rows.push(['heart', `${liked} ${liked === 1 ? 'person likes' : 'people like'} you`, 'See who', "switchTab('matches')"]);
  const dist = parseInt(settings.maxDistance || DISCOVERY_DEFAULTS.maxDistance, 10);
  if (dist < 200) rows.push(['map-pin', `Look further than ${dist} km`, `Up to ${Math.min(dist + 50, 200)} km`, 'widenDiscoveryDistance()']);
  rows.push(['user-plus', 'Bring your friends to Hook Me', 'Invite', 'openInviteSheet()']);
  box.innerHTML = rows.map(([icon, text, cta, act]) => `<button type="button" class="empty-next-row" onclick="${act}">
      <span class="empty-next-icon" aria-hidden="true"><svg class="i"><use href="#i-${icon}"/></svg></span>
      <span class="empty-next-text">${escHtml(text)}</span><span class="empty-next-cta">${escHtml(cta)}</span></button>`).join('');
}
function showEveryoneInDiscover() {
  settings.verifiedOnly = false;
  const vo = document.getElementById('filterVerifiedOnly'); if (vo) vo.checked = false;
  try { if (typeof saveToStorage === 'function') saveToStorage(); } catch (_) {}
  if (typeof updateFilterActiveDot === 'function') updateFilterActiveDot();
  refreshStack();
}
window.showEveryoneInDiscover = showEveryoneInDiscover;
function widenDiscoveryDistance() {
  settings.maxDistance = Math.min(parseInt(settings.maxDistance || DISCOVERY_DEFAULTS.maxDistance, 10) + 50, 200);
  try { if (typeof saveToStorage === 'function') saveToStorage(); } catch (_) {}
  ['distanceSlider', 'filterDistanceSlider'].forEach(id => { const el = document.getElementById(id); if (el) { el.value = settings.maxDistance; if (typeof updateSliderGradient === 'function') updateSliderGradient(el); } });
  ['distanceLabel', 'filterDistanceVal'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = `${settings.maxDistance} km`; });
  showToast(`Showing people up to ${settings.maxDistance} km away`, 'info');
  if (typeof updateFilterActiveDot === 'function') updateFilterActiveDot();
  refreshStack();
}
window.widenDiscoveryDistance = widenDiscoveryDistance;

// One tip at a time that makes a profile stronger. Hidden for 3 days when closed.
function profileNudge(u) {
  if (!u) return null;
  const photos = (Array.isArray(u.photos) ? u.photos.filter(Boolean).length : 0) || (u.image || u.avatar ? 1 : 0);
  const tags = Array.isArray(u.tags) ? u.tags.length : 0;
  if (photos < 3) return { text: photos ? `Add ${3 - photos} more photo${3 - photos === 1 ? '' : 's'} to get noticed.` : 'Add a photo so people can see you.', cta: 'Add photos', act: () => openEditProfileModal() };
  if (!String(u.bio || '').trim()) return { text: 'A short bio gives people something to reply to.', cta: 'Write bio', act: () => openEditProfileModal() };
  if (tags < 3) return { text: 'Add a few interests to find people who like what you like.', cta: 'Add interests', act: () => openEditProfileModal() };
  if (!(u.isVerified || u.verified) && typeof openPhotoVerification === 'function') return { text: 'Verified profiles get more trust. It takes a minute.', cta: 'Verify', act: () => openPhotoVerification() };
  return null;
}
function renderProfileNudge() {
  const el = document.getElementById('profileNudge');
  if (!el) return;
  let until = 0;
  try { until = Number(localStorage.getItem('hmbs_nudge_until') || 0); } catch (_) {}
  const real = typeof isRealUserLoggedIn === 'function' && isRealUserLoggedIn();
  const n = real && Date.now() > until ? profileNudge(typeof currentUser !== 'undefined' ? currentUser : window.currentUser) : null;
  el.hidden = !n;
  if (!n) return;
  document.getElementById('profileNudgeText').textContent = n.text;
  const btn = document.getElementById('profileNudgeBtn');
  btn.textContent = n.cta;
  btn.onclick = n.act;
}
function dismissProfileNudge() {
  try { localStorage.setItem('hmbs_nudge_until', String(Date.now() + 3 * 24 * 60 * 60 * 1000)); } catch (_) {}
  const el = document.getElementById('profileNudge');
  if (el) el.hidden = true;
}
window.dismissProfileNudge = dismissProfileNudge;

// First time on Discover: a one-screen how-to over the first card. Closes with "Got it" or Back.
function maybeShowDiscoverCoach() {
  try { if (localStorage.getItem('hmbs_coach_discover_v1')) return; } catch (_) { return; }
  if (appState.currentScreen !== 'discovery' || !profileStack.length || document.getElementById('discoverCoach')) return;
  const host = document.getElementById('cardStack');
  if (!host) return;
  const el = document.createElement('div');
  el.id = 'discoverCoach'; el.className = 'discover-coach';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'How Discover works');
  el.innerHTML = `
    <div class="coach-row coach-left"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg><span>Swipe left to pass</span></div>
    <div class="coach-row coach-right"><span>Swipe right to like</span><svg class="i i-fill" aria-hidden="true"><use href="#i-heart"/></svg></div>
    <div class="coach-row coach-tap"><svg class="i" aria-hidden="true"><use href="#i-images"/></svg><span>Tap the sides of a photo to see more photos</span></div>
    <div class="coach-row coach-info"><svg class="i" aria-hidden="true"><use href="#i-info"/></svg><span>Tap the i for their full profile</span></div>
    <button type="button" class="btn btn-primary coach-ok" data-act="close">Got it</button>`;
  const close = () => { try { localStorage.setItem('hmbs_coach_discover_v1', '1'); } catch (_) {} if (typeof dialogClosed === 'function') dialogClosed(el); el.remove(); };
  el.addEventListener('click', (e) => { if (e.target.closest('[data-act="close"]')) close(); });
  host.parentElement.appendChild(el);
  if (typeof dialogOpened === 'function') dialogOpened(el, { close, focus: '.coach-ok' });
}

function buildProfileCard(p, idx) {
  const card = document.createElement('div');
  card.className = 'profile-card';
  card.id = `card_${p.id}`;

  // Build photos array: use p.photos[] if available, else fall back to p.image
  const photos = [];
  if (Array.isArray(p.photos) && p.photos.length > 0) {
    p.photos.forEach(url => { if (url) photos.push(url); });
  }
  if (photos.length === 0 && p.image) photos.push(p.image);
  if (photos.length === 0 && p.avatar) photos.push(p.avatar);

  card._photoIndex = 0;
  card._photos = photos;

  const allTags = Array.isArray(p.tags) ? p.tags : [];
  const shownTags = allTags.slice(0, 3);
  const tagsHTML = shownTags.map(t => `<span class="chip chip-static">${escHtml(tagLabel(t))}</span>`).join('')
    + (allTags.length > shownTags.length ? `<span class="chip chip-static">+${allTags.length - shownTags.length}</span>` : '');

  const dotsHTML = photos.length > 1
    ? photos.map((_, i) => `<div class="photo-dot${i === 0 ? ' active' : ''}"></div>`).join('')
    : '';

  const compat = calculateCompatibility(currentUser, p);
  const commonLine = compat.reasons[0] || '';

  const voiceIntroBtnHtml = p.voiceIntro ? `
    <button type="button" class="card-voice-intro-btn" id="cardVoiceBtn_${p.id}" onclick="event.stopPropagation();playProfileVoiceIntro('${p.id}', event)" aria-label="Play voice introduction">
      <svg class="i i-sm" aria-hidden="true"><use href="#i-mic"/></svg>
      <span class="card-voice-label">Voice intro</span>
      <span class="card-voice-waves" id="cardVoiceWaves_${p.id}"><span></span><span></span><span></span></span>
    </button>
  ` : '';

  const distance = typeof getDynamicProfileDistance === 'function' ? getDynamicProfileDistance(p) : (p.distance || '');
  const isVerified = Boolean(p.isVerified || p.verified);

  card.innerHTML = `
    <div class="card-photo-area">
      ${dotsHTML ? `<div class="card-photo-dots" aria-hidden="true">${dotsHTML}</div>` : ''}
      ${distance ? `<div class="card-distance-badge"><svg class="i i-sm" aria-hidden="true"><use href="#i-map-pin"/></svg>${escHtml(distance)}</div>` : ''}
      ${voiceIntroBtnHtml}
      <div class="stamp stamp-like" aria-hidden="true">LIKE</div>
      <div class="stamp stamp-nope" aria-hidden="true">PASS</div>
      ${photos.length > 1 ? '<div class="card-photo-tap-prev"></div><div class="card-photo-tap-next"></div>' : ''}
    </div>
    <div class="card-info">
      <div class="card-name-row">
        <h2>${escHtml(p.name || 'User')}${p.age ? `, ${escHtml(p.age)}` : ''}</h2>
        ${isVerified ? '<svg class="i verified-icon" role="img" aria-label="Photo verified"><use href="#i-badge-check"/></svg>' : ''}
        <button type="button" class="card-info-btn" aria-label="View ${escHtml(p.name || 'profile')}'s full profile" onclick="event.stopPropagation();openProfileDetailSheet('${p.id}', event)">
          <svg class="i" aria-hidden="true"><use href="#i-info"/></svg>
        </button>
      </div>
      ${cardMetaLine(p)}
      ${p.priorityLike ? `<p class="card-priority-like${p.superLiked ? ' is-super' : ''}"><svg class="i i-sm" aria-hidden="true"><use href="#i-${p.superLiked ? 'star' : 'gem'}"/></svg><span>${p.likeNote ? `“${escHtml(p.likeNote)}”` : (p.superLiked ? 'Super liked you' : 'Liked you with Platinum')}</span></p>` : ''}
      ${commonLine ? `<p class="card-common"><svg class="i i-sm" aria-hidden="true"><use href="#i-sparkles"/></svg>${escHtml(commonLine)}</p>` : ''}
      ${p.bio ? `<p class="card-bio">${escHtml(p.bio)}</p>` : ''}
      ${tagsHTML ? `<div class="card-tags">${tagsHTML}</div>` : ''}
    </div>
  `;

  const photoArea = card.querySelector('.card-photo-area');
  if (photoArea && photos.length > 0) {
    photoArea.style.backgroundImage = `url("${safeCssUrl(mediaUrl(photos[0], 'card'))}")`;
    photoArea.style.backgroundSize = 'cover';
    photoArea.style.backgroundPosition = 'center';
  }

  if (photos.length > 1) {
    const prevZone = card.querySelector('.card-photo-tap-prev');
    const nextZone = card.querySelector('.card-photo-tap-next');
    const setCardPhoto = (newIdx) => {
      const i = (newIdx + photos.length) % photos.length;
      card._photoIndex = i;
      if (photoArea) photoArea.style.backgroundImage = `url("${safeCssUrl(mediaUrl(photos[i], 'card'))}")`;
      card.querySelectorAll('.photo-dot').forEach((dot, di) => dot.classList.toggle('active', di === i));
      if (typeof haptic === 'function') haptic('light');
    };

    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;

    // One tap = one photo. On phones a tap fires touchend AND click; acting on both flipped
    // two photos (with two photos it flipped forward and straight back, so nothing changed).
    let lastFlipAt = 0;
    const handleTap = (zone, dir, e) => {
      if (e) e.stopPropagation();
      const now = Date.now();
      if (now - lastFlipAt < 450) return;
      lastFlipAt = now;
      setCardPhoto((card._photoIndex || 0) + dir);
    };

    if (prevZone) {
      prevZone.addEventListener('touchstart', (e) => {
        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        touchStartTime = Date.now();
      }, { passive: true });

      prevZone.addEventListener('touchend', (e) => {
        const dt = Date.now() - touchStartTime;
        const t = e.changedTouches ? e.changedTouches[0] : null;
        if (t && dt < 450) {
          const dist = Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY);
          if (dist < 22) {
            handleTap(prevZone, -1, e);
          }
        }
      });

      prevZone.addEventListener('click', (e) => {
        if (Math.hypot(appState.currentX - appState.startX, appState.currentY - appState.startY) > 22) return;
        handleTap(prevZone, -1, e);
      });
    }

    if (nextZone) {
      nextZone.addEventListener('touchstart', (e) => {
        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        touchStartTime = Date.now();
      }, { passive: true });

      nextZone.addEventListener('touchend', (e) => {
        const dt = Date.now() - touchStartTime;
        const t = e.changedTouches ? e.changedTouches[0] : null;
        if (t && dt < 450) {
          const dist = Math.hypot(t.clientX - touchStartX, t.clientY - touchStartY);
          if (dist < 22) {
            handleTap(nextZone, 1, e);
          }
        }
      });

      nextZone.addEventListener('click', (e) => {
        if (Math.hypot(appState.currentX - appState.startX, appState.currentY - appState.startY) > 22) return;
        handleTap(nextZone, 1, e);
      });
    }
  }

  const cardInfo = card.querySelector('.card-info');
  if (cardInfo) {
    cardInfo.addEventListener('click', (e) => {
      if (e.target.closest('.card-info-btn')) return;
      if (Math.hypot(appState.currentX - appState.startX, appState.currentY - appState.startY) > 16) return;
      openProfileDetailSheet(p.id, e);
    });
  }

  return card;
}

function attachDragListeners(card) {
  card.addEventListener('touchstart', onDragStart, { passive: true });
  card.addEventListener('touchmove', onDragMove, { passive: true });
  card.addEventListener('touchend', onDragEnd);
  card.addEventListener('mousedown', onDragStart);
  document.addEventListener('mousemove', onDragMove);
  document.addEventListener('mouseup', onDragEnd);
}

function onDragStart(e) {
  appState.isDragging = true;
  const pt = e.touches ? e.touches[0] : e;
  appState.startX = pt.clientX;
  appState.startY = pt.clientY;
  appState.currentX = pt.clientX;
  appState.currentY = pt.clientY;
  if (appState.activeCard) {
    appState.activeCard.style.transition = 'none';
  }
}

function onDragMove(e) {
  if (!appState.isDragging || !appState.activeCard) return;
  const pt = e.touches ? e.touches[0] : e;
  appState.currentX = pt.clientX;
  appState.currentY = pt.clientY;

  const dx = appState.currentX - appState.startX;
  const dy = appState.currentY - appState.startY;
  const rot = dx / 14;

  appState.activeCard.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg)`;

  const stampLike = appState.activeCard.querySelector('.stamp-like');
  const stampNope = appState.activeCard.querySelector('.stamp-nope');
  const norm = Math.min(Math.abs(dx) / 90, 1);

  if (dx > 0) {
    if (stampLike) stampLike.style.opacity = norm;
    if (stampNope) stampNope.style.opacity = 0;
  } else {
    if (stampNope) stampNope.style.opacity = norm;
    if (stampLike) stampLike.style.opacity = 0;
  }

  // Smooth Card Stack Depth: Interpolate the card directly behind forward!
  const cardStack = document.getElementById('cardStack');
  if (cardStack) {
    const cards = cardStack.querySelectorAll('.profile-card');
    if (cards.length > 1) {
      const nextCard = cards[cards.length - 2];
      if (nextCard && nextCard !== appState.activeCard) {
        const nextScale = 0.96 + norm * 0.04;
        const nextTy = -10 + norm * 10;
        nextCard.style.transform = `scale(${nextScale}) translateY(${nextTy}px)`;
      }
    }
  }
}

function onDragEnd() {
  if (!appState.isDragging || !appState.activeCard) return;
  appState.isDragging = false;

  const dx = appState.currentX - appState.startX;

  if (dx > 110) {
    playLiquidHeart(document.querySelector('#actionRow .btn-like'));
    doSwipe('right');
  } else if (dx < -110) {
    doSwipe('left');
  } else {
    appState.activeCard.style.transition = 'transform 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    appState.activeCard.style.transform = 'translate3d(0,0,0) rotate(0deg)';
    const stampLike = appState.activeCard.querySelector('.stamp-like');
    const stampNope = appState.activeCard.querySelector('.stamp-nope');
    if (stampLike) stampLike.style.opacity = 0;
    if (stampNope) stampNope.style.opacity = 0;

    // Reset card behind back to rest depth
    const cardStack = document.getElementById('cardStack');
    if (cardStack) {
      const cards = cardStack.querySelectorAll('.profile-card');
      if (cards.length > 1) {
        const nextCard = cards[cards.length - 2];
        if (nextCard) {
          nextCard.style.transition = 'transform 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
          nextCard.style.transform = 'scale(0.96) translateY(-10px)';
        }
      }
    }
  }

  document.removeEventListener('mousemove', onDragMove);
  document.removeEventListener('mouseup', onDragEnd);
}

// ==========================================================
// DIALOG FOCUS MANAGEMENT (shared by every sheet / dialog)
//   dialogOpened(overlay, {close, focus}) once the dialog is visible,
//   dialogClosed(overlay) once it is hidden. Gives: focus moved inside, Tab kept
//   inside, Esc closes the top dialog, focus returned to what opened it.
// ==========================================================
const _dialogStack = [];
const _FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
function _visibleFocusables(root) {
  return [...root.querySelectorAll(_FOCUSABLE)].filter(el => el.offsetParent !== null || el === document.activeElement);
}
function _pruneDialogStack() {
  for (let i = _dialogStack.length - 1; i >= 0; i--) if (!_dialogStack[i].overlay.isConnected) _dialogStack.splice(i, 1);
}
function dialogOpened(overlay, opts = {}) {
  if (!overlay) return;
  _pruneDialogStack();
  if (_dialogStack.some(d => d.overlay === overlay)) return;
  _dialogStack.push({ overlay, opener: document.activeElement, close: opts.close });
  setTimeout(() => {
    const target = (opts.focus && overlay.querySelector(opts.focus)) || _visibleFocusables(overlay)[0];
    // A text box gets focus so you can type. Otherwise the dialog itself takes it: screen readers
    // land inside it and Tab goes on from there, but no focus ring is drawn round its Close button
    // or a photo just because the dialog opened.
    if (target && target.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, select, [contenteditable="true"]')) {
      target.focus({ preventScroll: true });
      return;
    }
    const panel = overlay.querySelector('[role="dialog"]') || overlay;
    if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
    panel.setAttribute('data-dialog-focus', '');
    panel.focus({ preventScroll: true });
  }, 60);
}
function dialogClosed(overlay) {
  const i = _dialogStack.findIndex(d => d.overlay === overlay);
  if (i < 0) return;
  const [{ opener }] = _dialogStack.splice(i, 1);
  if (opener && document.contains(opener) && typeof opener.focus === 'function') opener.focus({ preventScroll: true });
}
document.addEventListener('keydown', (e) => {
  _pruneDialogStack();
  const top = _dialogStack[_dialogStack.length - 1];
  if (!top) return;
  if (e.key === 'Escape' && typeof top.close === 'function') { e.preventDefault(); top.close(); return; }
  if (e.key !== 'Tab') return;
  const items = _visibleFocusables(top.overlay);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (!top.overlay.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

// Static dialogs are opened by setting style.display; this gives all of them the same behaviour
// (fade in, focus moves in and is trapped, Escape closes, focus returns to the opener) without touching each opener.
(function watchStaticDialogs() {
  const SEL = '.sheet-overlay[id], .modal-overlay[id]';
  const shown = (el) => el.style.display !== '' && el.style.display !== 'none';
  const sync = (el) => {
    if (shown(el)) {
      requestAnimationFrame(() => el.classList.add('open'));
      dialogOpened(el, {
        close: () => {
          const btn = el.querySelector('[data-close], [aria-label="Close"]');
          if (btn) btn.click(); else el.click();
        }
      });
    } else {
      el.classList.remove('open');
      dialogClosed(el);
    }
  };
  const label = (el) => {
    const panel = el.querySelector('.sheet');
    if (!panel) return;
    if (!panel.hasAttribute('role')) panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    const title = panel.querySelector('.sheet-title');
    if (title && !panel.hasAttribute('aria-labelledby') && !panel.hasAttribute('aria-label')) {
      if (!title.id) title.id = (el.id || 'dlg') + 'Title';
      panel.setAttribute('aria-labelledby', title.id);
    }
  };
  const obs = new MutationObserver((list) => {
    list.forEach((m) => { if (m.target.matches && m.target.matches(SEL)) sync(m.target); });
  });
  const start = () => document.querySelectorAll(SEL).forEach((el) => {
    label(el);
    obs.observe(el, { attributes: true, attributeFilter: ['style'] });
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// In-app replacement for window.confirm()/alert(). Resolves true when confirmed.
function confirmDialog({ title, message = '', confirmLabel = 'Confirm', cancelLabel = 'Cancel', danger = false, hold = false }) {
  return new Promise((resolve) => {
    document.getElementById('confirmDialog')?.remove();
    const ov = document.createElement('div');
    ov.id = 'confirmDialog';
    ov.className = 'sheet-overlay confirm-overlay open';
    ov.style.display = 'flex';
    ov.innerHTML = `
      <div class="sheet confirm-sheet" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle" aria-describedby="confirmMsg">
        <div class="sheet-body">
          <h2 class="sheet-title" id="confirmTitle"></h2>
          <p class="confirm-msg" id="confirmMsg"></p>
        </div>
        <div class="sheet-foot">
          ${cancelLabel ? '<button type="button" class="btn btn-secondary" data-r="0"></button>' : ''}
          <button type="button" class="btn ${danger ? 'btn-danger-fill' : 'btn-primary'}" ${hold ? 'data-hold' : 'data-r="1"'}></button>
        </div>
      </div>`;
    ov.querySelector('#confirmTitle').textContent = title;
    const msgEl = ov.querySelector('#confirmMsg');
    msgEl.textContent = message;
    msgEl.style.whiteSpace = 'pre-line';
    if (!message) msgEl.remove();
    if (cancelLabel) ov.querySelector('[data-r="0"]').textContent = cancelLabel;
    const okBtn = ov.querySelector(hold ? '[data-hold]' : '[data-r="1"]');
    okBtn.textContent = confirmLabel;
    const done = (v) => { dialogClosed(ov); ov.remove(); resolve(v); };
    if (hold) setupHoldToConfirm(okBtn, () => done(true));
    ov.addEventListener('click', (e) => {
      if (e.target === ov) return done(false);
      const b = e.target.closest('[data-r]');
      if (b) done(b.dataset.r === '1');
    });
    document.body.appendChild(ov);
    dialogOpened(ov, { close: () => done(false), focus: cancelLabel ? '[data-r="0"]' : (hold ? '[data-hold]' : '[data-r="1"]') });
  });
}

// Builds a sheet dialog from parts and returns { overlay, close }. Used by every dialog that is created on demand.
//   title (text), sub (text, optional), body (HTML string or Node), foot (HTML string, optional),
//   alert: true for urgent confirmations (role=alertdialog, no close button), onClose: called once on any close.
function openSheetDialog({ id, title, sub = '', body = '', foot = '', alert = false, narrow = false, onClose, onEscape, focus }) {
  document.getElementById(id)?.remove();
  const ov = document.createElement('div');
  ov.id = id;
  ov.className = 'sheet-overlay open' + (narrow ? ' confirm-overlay' : '');
  ov.style.display = 'flex';
  ov.innerHTML = `
    <div class="sheet${narrow ? ' confirm-sheet' : ''}" role="${alert ? 'alertdialog' : 'dialog'}" aria-modal="true" aria-labelledby="${id}Title">
      ${narrow ? '' : '<div class="sheet-grabber" aria-hidden="true"></div>'}
      <div class="sheet-head">
        <div class="sheet-head-text"><h2 class="sheet-title" id="${id}Title"></h2><p class="sheet-sub" hidden></p></div>
        ${alert ? '' : '<button type="button" class="btn btn-ghost btn-icon" data-sheet-close aria-label="Close"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button>'}
      </div>
      <div class="sheet-body"></div>
      ${foot ? '<div class="sheet-foot"></div>' : ''}
    </div>`;
  ov.querySelector('.sheet-title').textContent = title;
  if (sub) { const el = ov.querySelector('.sheet-sub'); el.textContent = sub; el.hidden = false; }
  const bodyEl = ov.querySelector('.sheet-body');
  if (typeof body === 'string') bodyEl.innerHTML = body; else if (body) bodyEl.appendChild(body);
  if (foot) ov.querySelector('.sheet-foot').innerHTML = foot;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    dialogClosed(ov);
    ov.remove();
    if (typeof onClose === 'function') onClose();
  };
  ov._close = close;
  ov.addEventListener('click', (e) => {
    if ((e.target === ov && !alert) || e.target.closest('[data-sheet-close]')) close();
  });
  document.body.appendChild(ov);
  dialogOpened(ov, { close: alert ? onEscape : close, focus });
  return { overlay: ov, close };
}
function closeSheetDialog(id) {
  const ov = document.getElementById(id);
  if (!ov) return;
  if (ov._close) ov._close(); else { dialogClosed(ov); ov.remove(); }
}

// Keyboard: arrow keys pass / like on the discovery screen (never while typing or with a dialog open).
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  if (appState.currentScreen !== 'discovery' || !appState.activeCard) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  if (document.querySelector('.sheet-overlay.open, .modal-overlay.active, #matchPopup[style*="flex"]')) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); triggerManualSwipe('left'); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); triggerManualSwipe('right'); }
});

function pulseClick(el) {
  if (!el) return;
  el.classList.remove('btn-clicked');
  // Force reflow so the animation restarts even on rapid repeat clicks
  void el.offsetWidth;
  el.classList.add('btn-clicked');
}

function motionAllowed() {
  try { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return true; }
}

// Liquid heart: the heart on a like button squashes, pops and fills up like liquid.
// Only transform and opacity move, so it stays smooth on low-end phones.
function playLiquidHeart(btn) {
  if (!btn || !motionAllowed()) return;
  btn.classList.remove('lh-go');
  void btn.offsetWidth; // restart on a quick second tap
  btn.classList.add('lh-go');
  clearTimeout(btn._lhTimer);
  btn._lhTimer = setTimeout(() => btn.classList.remove('lh-go'), 720);
}
window.playLiquidHeart = playLiquidHeart;

// Hold to confirm: for steps that can't be undone (unmatch, block, delete account).
// A finger or mouse has to stay on the button while it fills; letting go early empties it.
// Keyboard and screen readers (a click with no press before it) confirm at once, because
// the button already sits in a confirmation dialog.
const HOLD_CONFIRM_MS = 1200;
function setupHoldToConfirm(btn, onConfirm, ms = HOLD_CONFIRM_MS) {
  if (!btn) return;
  btn._holdConfirm = onConfirm;
  btn._holdDone = false;
  btn.style.setProperty('--hold', '0');
  btn.classList.remove('holding', 'hold-nudge');
  if (btn._holdReady) return;
  btn._holdReady = true;
  btn.classList.add('hold-btn');
  if (!btn.title) btn.title = 'Press and hold';
  const fill = document.createElement('span');
  fill.className = 'hold-fill';
  fill.setAttribute('aria-hidden', 'true');
  btn.prepend(fill);

  let pressed = false, raf = 0, start = 0, sx = 0, sy = 0, lastPress = 0;
  const finish = () => {
    if (btn._holdDone) return;
    btn._holdDone = true;
    if (typeof haptic === 'function') haptic('medium');
    try { if (typeof btn._holdConfirm === 'function') btn._holdConfirm(); } catch (err) { console.warn('hold confirm failed', err); }
  };
  const tick = (now) => {
    if (!pressed) return;
    if (!btn.isConnected) { pressed = false; return; }
    const p = Math.min(1, (now - start) / ms);
    btn.style.setProperty('--hold', p.toFixed(3));
    if (p >= 1) { pressed = false; btn.classList.remove('holding'); finish(); return; }
    raf = requestAnimationFrame(tick);
  };
  const release = () => {
    if (!pressed) return;
    pressed = false;
    cancelAnimationFrame(raf);
    const heldFor = performance.now() - start;
    btn.classList.remove('holding');
    btn.style.setProperty('--hold', '0');
    if (heldFor < 450 && motionAllowed()) { // a quick tap: a small shake says "keep holding"
      btn.classList.remove('hold-nudge'); void btn.offsetWidth; btn.classList.add('hold-nudge');
    }
  };
  btn.addEventListener('pointerdown', (e) => {
    if ((e.button && e.button !== 0) || btn.disabled || btn._holdDone) return;
    pressed = true;
    lastPress = Date.now();
    start = performance.now();
    sx = e.clientX; sy = e.clientY;
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    btn.classList.remove('hold-nudge');
    btn.classList.add('holding');
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  });
  btn.addEventListener('pointermove', (e) => {
    if (pressed && Math.hypot(e.clientX - sx, e.clientY - sy) > 24) release(); // slid off: cancel
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => btn.addEventListener(t, release));
  btn.addEventListener('contextmenu', (e) => e.preventDefault()); // no long-press menu on Android
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    if (btn._holdDone || btn.disabled) return;
    if (Date.now() - lastPress < 1500) return; // finger or mouse: it has to be held
    finish(); // keyboard or screen reader
  });
}
window.setupHoldToConfirm = setupHoldToConfirm;

function triggerManualSwipe(dir) {
  if (!appState.activeCard) return;
  if (dir === 'right') playLiquidHeart(document.querySelector('#actionRow .btn-like'));
  appState.activeCard.style.transition = 'transform 0.45s ease-in-out, opacity 0.4s';
  const stamp = appState.activeCard.querySelector(dir === 'right' ? '.stamp-like' : '.stamp-nope');
  if (stamp) stamp.style.opacity = 1;
  appState.activeCard.style.transform = dir === 'right'
    ? 'translate3d(350px, 30px, 0) rotate(22deg)'
    : 'translate3d(-350px, 30px, 0) rotate(-22deg)';
  setTimeout(() => doSwipe(dir), 320);
}

async function doSwipe(dir, opts = {}) {
  if (profileStack.length === 0) return;
  const profile = profileStack[0];
  const superLike = Boolean(opts.superLike) && dir === 'right';
  const lastAction = { profile, dir, done: null };
  appState.lastAction = lastAction;

  // Smooth Card Stack Depth: Animate top card flying off and next card springing forward
  const cardStack = document.getElementById('cardStack');
  if (cardStack) {
    const cards = cardStack.querySelectorAll('.profile-card');
    const topCard = appState.activeCard || cards[cards.length - 1];
    const nextCard = cards.length > 1 ? cards[cards.length - 2] : null;

    if (topCard) {
      topCard.style.transition = 'transform 0.34s cubic-bezier(0.2, 0.8, 0.4, 1), opacity 0.3s ease';
      topCard.style.transform = `translate3d(${dir === 'right' ? '130%' : '-130%'}, 10px, 0) rotate(${dir === 'right' ? 24 : -24}deg)`;
      topCard.style.opacity = '0';
    }
    if (nextCard && nextCard !== topCard) {
      nextCard.style.transition = 'transform 0.34s cubic-bezier(0.2, 0.9, 0.3, 1.2)';
      nextCard.style.transform = 'scale(1) translateY(0px)';
    }
  }

  setTimeout(() => {
    if (!window._swipedProfileIds) window._swipedProfileIds = new Set();
    if (profile?.id) window._swipedProfileIds.add(profile.id);
    profileStack.shift();
    if (typeof updateEmptyStateFeedback === 'function') updateEmptyStateFeedback();
    renderCardStack();
    saveDiscoveryCache();
  }, 260);

  // Record swipe through the authenticated backend so limits and blocks are enforced server-side.
  // (A swipe in the first second after opening waits for the session to be restored.)
  if (typeof recordSwipeInBackend === 'function' && typeof fbAuth !== 'undefined' && fbAuth && isRealUserLoggedIn()) {
    // A Platinum note travels with the like it was written for.
    const pendingNote = window._pendingLikeNote && window._pendingLikeNote.profileId === profile.id && dir === 'right' ? window._pendingLikeNote.note : '';
    window._pendingLikeNote = null;
    lastAction.done = recordSwipeInBackend(profile.id, superLike ? 'superlike' : (dir === 'right' ? 'like' : 'pass'), pendingNote);
    const result = await lastAction.done;
    if (!result.success) {
      if (appState.lastAction === lastAction) appState.lastAction = null; // nothing to rewind
      if (profile?.id && window._swipedProfileIds) window._swipedProfileIds.delete(profile.id);
      // The card may not have left yet (the removal waits for the animation).
      setTimeout(() => {
        if (!profileStack.some(p => p && p.id === profile.id)) profileStack.unshift(profile);
        renderCardStack();
      }, 280);
      // Only the free daily limit opens the paywall.
      if (result.limited) {
        setTimeout(() => openPaywall('swipe_limit'), 350);
      } else if (result.superLikesUsed) {
        appState.superLikesLeft = 0;
        updateLimitBadges();
        setTimeout(() => superLikesUsedUp(), 350);
      }
      return;
    }
    // Free accounts: show how many likes are left today.
    if (typeof result.swipesRemaining === 'number') {
      updateSwipeCounter(result.swipesRemaining);
    }
    if (typeof result.superLikesLeft === 'number') {
      appState.superLikesLeft = result.superLikesLeft;
      updateLimitBadges();
    }
    if (result.matched && dir === 'right') {
      triggerMatchPopup(profile);

      // Notify both matched users through authenticated backend FCM.
      fbAuth.currentUser.getIdToken().then(token => {
        fetch(BACKEND_URL + '/fcm/new-match', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + token
          },
          body: JSON.stringify({
            matchedUserId: profile.id,
            matchedUserName: profile.name || 'your new match'
          })
        }).catch(() => {});
      }).catch(() => {});
    }
  } else {
    // Local prototype mode
    if (dir === 'right' && profile.mutualChance) {
      setTimeout(() => triggerMatchPopup(profile), 400);
    }
  }
}

// Update the swipe counter badge on the discover screen
function updateSwipeCounter(remaining) {
  const badge = document.getElementById('swipeCounterBadge');
  const text = document.getElementById('swipeCounterText');
  if (!badge || !text) return;
  if (remaining === null || remaining === undefined) {
    badge.style.display = 'none';
    return;
  }
  // Show it once it matters: the last 20 free likes of the day.
  if (remaining > 20) { badge.style.display = 'none'; return; }
  badge.style.display = 'flex';
  text.textContent = remaining === 1 ? '1 free like left today' : remaining + ' free likes left today';
  badge.classList.toggle('low', remaining <= 10);
}

async function undoSwipe() {
  const last = appState.lastAction;
  // Signed in: the rewind is saved on the server, so the person stays back in Discover.
  if (isRealUserLoggedIn() && typeof undoSwipeInBackend === 'function') {
    if (!last) { showToast('Pass on someone first, then you can rewind it.', 'info'); return; }
    if (last.dir === 'right') { showToast('Rewind takes back a pass. A like can’t be taken back.', 'info'); return; }
    if (appState.rewindsAllowance && !appState.rewindsAllowance.unlimited && appState.rewindsAllowance.left <= 0) {
      openPaywall('rewind');
      return;
    }
    if (_rewindBusy) return;
    _rewindBusy = true;
    try {
      if (last.done) await last.done; // the pass must be saved before it can be taken back
      const r = await undoSwipeInBackend(last.profile.id);
      if (!r.success) {
        if (r.code === 'rewinds_used') { appState.rewindsAllowance = { unlimited: false, left: 0 }; updateLimitBadges(); openPaywall('rewind'); }
        else showToast(r.error || 'Couldn’t rewind just now. Please try again.', 'error');
        return;
      }
      if (appState.rewindsAllowance && !appState.rewindsAllowance.unlimited) {
        appState.rewindsAllowance.left = Math.max(0, appState.rewindsAllowance.left - 1);
      }
      appState.lastAction = null;
      if (window._swipedProfileIds) window._swipedProfileIds.delete(last.profile.id);
      if (!profileStack.some(p => p && p.id === last.profile.id)) profileStack.unshift(last.profile);
      if (typeof updateEmptyStateFeedback === 'function') updateEmptyStateFeedback();
      renderCardStack();
      saveDiscoveryCache();
      updateLimitBadges();
    } finally {
      _rewindBusy = false;
    }
    return;
  }

  // Demo mode: the rewind stays on this phone.
  if (!appState.isVip && appState.freeRewinds <= 0) {
    openPaywall('rewind');
    return;
  }
  if (!last) return;

  if (!appState.isVip) {
    appState.freeRewinds--;
    updateLimitBadges();
  }

  if (last.profile?.id && window._swipedProfileIds) {
    window._swipedProfileIds.delete(last.profile.id);
  }

  profileStack.unshift(last.profile);
  appState.lastAction = null;
  if (typeof updateEmptyStateFeedback === 'function') updateEmptyStateFeedback();
  renderCardStack();
  saveToStorage();
}
var _rewindBusy = false;

// This week's Super Likes and today's free rewind, from the server.
async function refreshSwipeAllowance() {
  if (!isRealUserLoggedIn() || typeof fetchSwipeAllowance !== 'function') return;
  const a = await fetchSwipeAllowance();
  if (!a) return;
  if (a.superLikes) { appState.superLikesLeft = a.superLikes.left; appState.superLikesPerWeek = a.superLikes.perWeek; appState.superLikesResetAt = a.superLikes.resetsAt; }
  if (a.rewinds) appState.rewindsAllowance = a.rewinds;
  updateLimitBadges();
}
window.refreshSwipeAllowance = refreshSwipeAllowance;

function superLikeTopCard() {
  if (!profileStack.length) return;
  window.triggerSuperLike();
}
window.superLikeTopCard = superLikeTopCard;

// Out of Super Likes for this week: paid levels above them can show more; Platinum waits for Monday.
function superLikesUsedUp() {
  if (!hasVipLevel('platinum')) { openPaywall('super_like'); return; }
  showToast('You’ve used this week’s Super Likes. New ones come on Monday.', 'info');
}
window.superLikesUsedUp = superLikesUsedUp;

function refreshStack() {
  if (isRealUserLoggedIn()) {
    loadProfilesForDiscovery();
  } else {
    if (window._swipedProfileIds) window._swipedProfileIds.clear();
    applyDiscoveryFilters();
    appState.lastAction = null;
  }
}

// ==========================================================
// REAL-TIME NOTIFICATIONS & CONVERSATION ORDERING HELPERS
// ==========================================================

// Pinned chats (up to 3, top of Messages) and "Mark as unread", like WhatsApp. Kept on this phone.
var PIN_LIMIT = 3;
function _loadIdSet(key) { try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch (_) { return new Set(); } }
function _saveIdSet(key, set) { try { localStorage.setItem(key, JSON.stringify([...set])); } catch (_) {} }
var pinnedChatIds = _loadIdSet('hmbs_pinned_chats');
var markedUnreadIds = _loadIdSet('hmbs_marked_unread');
function togglePinConversation(partnerId) {
  const id = String(partnerId);
  if (pinnedChatIds.has(id)) { pinnedChatIds.delete(id); showToast('Chat unpinned', 'info'); }
  else {
    if (pinnedChatIds.size >= PIN_LIMIT) { showToast(`You can pin up to ${PIN_LIMIT} chats`, 'info'); return; }
    pinnedChatIds.add(id); showToast('Chat pinned', 'success');
  }
  _saveIdSet('hmbs_pinned_chats', pinnedChatIds);
  if (typeof renderChatsInbox === 'function') renderChatsInbox();
}
function toggleMarkUnread(partnerId) {
  const id = String(partnerId);
  if (markedUnreadIds.has(id) || getUnreadMessagesCount(id) > 0) {
    markedUnreadIds.delete(id);
    if (getUnreadMessagesCount(id) > 0 && typeof markConversationAsRead === 'function') markConversationAsRead(id);
  } else markedUnreadIds.add(id);
  _saveIdSet('hmbs_marked_unread', markedUnreadIds);
  if (typeof renderChatsInbox === 'function') renderChatsInbox();
  if (typeof updateMatchesNotificationBadge === 'function') updateMatchesNotificationBadge();
}
function clearMarkedUnread(partnerId) {
  if (markedUnreadIds.delete(String(partnerId))) _saveIdSet('hmbs_marked_unread', markedUnreadIds);
}
window.togglePinConversation = togglePinConversation;
window.toggleMarkUnread = toggleMarkUnread;

function getUnreadMessagesCount(partnerId) {
  const msgs = conversations[partnerId]?.messages || [];
  return msgs.filter(m => m.sender === 'them' && m.read === false).length;
}

/* App icon number (Android app): leaving the app hands the phone every chat with unread
   messages, so the icon shows them (and drops as chats are opened), like WhatsApp. Muted
   chats don't count. */
function syncAppIconBadge() {
  try {
    const p = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null;
    if (!p || typeof p.syncUnread !== 'function') return;
    const uid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || '';
    if (!uid) return;
    const chats = [];
    for (const partnerId in conversations) {
      if (typeof mutedChatIds !== 'undefined' && mutedChatIds.has && mutedChatIds.has(partnerId)) continue;
      const msgs = conversations[partnerId]?.messages || [];
      const unread = msgs.filter(m => m.sender === 'them' && m.read === false && !m.deleted && !m.hiddenForMe);
      const prof = conversations[partnerId]?.partner || (Array.isArray(matchedUsers) && matchedUsers.find(u => u && u.id === partnerId)) || {};
      const last = unread[unread.length - 1];
      chats.push({
        key: [uid, partnerId].sort().join('_'), partnerId, count: unread.length,
        title: prof.name || 'Hook Me by Sam',
        text: last ? (last.sticker ? 'Sticker' : last.isVoice ? 'Voice message' : last.imageUrl ? 'Photo' : last.videoUrl ? 'Video' : String(last.text || '').slice(0, 120)) : ''
      });
    }
    p.syncUnread({ chats }).catch(() => {});
  } catch (_) {}
}
window.syncAppIconBadge = syncAppIconBadge;
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') syncAppIconBadge(); });
window.addEventListener('pagehide', syncAppIconBadge);

function getTotalUnreadCount() {
  let total = 0;
  for (const partnerId in conversations) {
    total += getUnreadMessagesCount(partnerId);
  }
  return total;
}

function updateMatchesNotificationBadge() {
  // Unread messages are shown on the Messages tab only (the Matches tab used to
  // mirror the same number, which was confusing).
  const chatsBadge = document.getElementById('chatsNavBadge');
  const count = getTotalUnreadCount() + (typeof officialUnreadCount === 'function' ? officialUnreadCount() : 0);
  if (chatsBadge) {
    if (count > 0) {
      chatsBadge.textContent = count > 99 ? '99+' : count;
      chatsBadge.style.display = 'inline-block';
      chatsBadge.setAttribute('aria-label', `${count} unread`);
    } else {
      chatsBadge.style.display = 'none';
      chatsBadge.textContent = '0';
    }
  }
}

function getLatestChatTimestamp(user) {
  if (!user || !user.id) return 0;
  const hist = conversations[user.id]?.messages;
  let latestMsgTime = 0;
  if (Array.isArray(hist) && hist.length > 0) {
    for (let i = hist.length - 1; i >= 0; i--) {
      const m = hist[i];
      if (m && m.timestamp) {
        let t = 0;
        if (typeof m.timestamp === 'number') {
          t = m.timestamp;
        } else if (m.timestamp?.toMillis && typeof m.timestamp.toMillis === 'function') {
          t = m.timestamp.toMillis();
        } else if (m.timestamp?.seconds) {
          t = m.timestamp.seconds * 1000;
        } else if (typeof m.timestamp === 'string') {
          t = new Date(m.timestamp).getTime();
        }
        if (!isNaN(t) && t > 0) {
          latestMsgTime = t;
          break;
        }
      }
    }
  }

  let fallbackTime = 0;
  const rawPTime = user.lastUpdated || user.matchedAt || user.timestamp || 0;
  if (rawPTime) {
    if (typeof rawPTime === 'number') {
      fallbackTime = rawPTime;
    } else if (rawPTime?.toMillis && typeof rawPTime.toMillis === 'function') {
      fallbackTime = rawPTime.toMillis();
    } else if (rawPTime?.seconds) {
      fallbackTime = rawPTime.seconds * 1000;
    } else if (typeof rawPTime === 'string') {
      fallbackTime = new Date(rawPTime).getTime();
    }
    if (isNaN(fallbackTime)) fallbackTime = 0;
  }

  return Math.max(latestMsgTime, fallbackTime);
}

function sortMatchedUsersByLatest() {
  matchedUsers.sort((a, b) => {
    const aTime = getLatestChatTimestamp(a);
    const bTime = getLatestChatTimestamp(b);
    return bTime - aTime;
  });
}

function movePartnerToTop(partnerId) {
  if (!partnerId) return;
  const index = matchedUsers.findIndex(u => u.id === partnerId);
  if (index === -1) {
    const p = PROFILES_DATA.find(u => u.id === partnerId) || (typeof PREMIUM_MATCHES !== 'undefined' ? PREMIUM_MATCHES.find(u => u.id === partnerId) : null);
    if (p) {
      matchedUsers.push({ ...p });
    }
  }
  // Order strictly by latest message / activity timestamp (WhatsApp style)
  sortMatchedUsersByLatest();
}

function markConversationAsRead(partnerId) {
  if (conversations[partnerId]) {
    conversations[partnerId].lastReadTimestamp = Date.now();
    if (conversations[partnerId].messages) {
      let changed = false;
      conversations[partnerId].messages.forEach(m => {
        if (m.sender === 'them' && m.read === false) {
          m.read = true;
          changed = true;
        }
      });
      if (changed) {
        saveToStorage();
        updateMatchesNotificationBadge();
      }
    }
  }
}

function playNotificationSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.32);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.1); // A5
    gain2.gain.setValueAtTime(0.14, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.52);
  } catch (e) {
    // Audio context auto-play fallback
  }
}

// ==========================================================
// MATCH POPUP CELEBRATION & ICEBREAKERS
// ==========================================================

function triggerMatchPopup(profile) {
  if (!profile) return;
  appState.activeMatchProfile = profile;

  if (!matchedUsers.find(u => u.id === profile.id)) {
    matchedUsers.unshift(profile);
    if (!conversations[profile.id]) {
      conversations[profile.id] = { messages: [] };
    }
    saveToStorage();
    updateMatchesNotificationBadge();
  }

  renderMatchesView();

  const popup = document.getElementById('matchPopup');
  const mePhoto = document.getElementById('matchMePhoto');
  const themPhoto = document.getElementById('matchThemPhoto');
  const matchName = document.getElementById('matchPopupName');
  const matchDesc = document.getElementById('matchPopupDesc');
  const compatBadge = document.getElementById('matchCompatBadge');
  const chatBtn = document.getElementById('matchChatBtn');
  const input = document.getElementById('matchQuickInput');
  const chipsContainer = document.getElementById('matchIcebreakerChips');

  const myImg = currentUser?.image || currentUser?.avatar || '';
  const themImg = profile.image || (Array.isArray(profile.photos) && profile.photos[0]) || '';
  const fillAvatar = (el, img) => {
    if (!el) return;
    el.style.backgroundImage = img ? `url("${safeCssUrl(img)}")` : '';
    el.innerHTML = img ? '' : '<svg class="i i-lg" aria-hidden="true"><use href="#i-user"/></svg>';
  };
  fillAvatar(mePhoto, myImg);
  fillAvatar(themPhoto, themImg);

  const pName = profile.name || 'your match';
  if (matchName) matchName.textContent = pName;
  if (matchDesc) matchDesc.textContent = `You and ${pName} liked each other.`;
  if (chatBtn) chatBtn.textContent = 'Open chat';
  if (input) {
    input.value = '';
    input.placeholder = `Message ${pName}`;
  }

  const compat = calculateCompatibility(currentUser, profile);

  if (compatBadge) {
    const line = compat.reasons[0] || '';
    compatBadge.textContent = line;
    compatBadge.hidden = !line;
  }

  if (chipsContainer) {
    const icebreakers = (compat && compat.icebreakers && compat.icebreakers.length > 0)
      ? compat.icebreakers
      : (typeof generateIcebreakers === 'function' ? generateIcebreakers(profile) : [
          `Hi ${pName}, glad we matched.`,
          'What is your go-to weekend plan?',
          'What is the story behind your favourite photo?'
        ]);
    chipsContainer.innerHTML = icebreakers.map(line => `
      <button type="button" class="chip" onclick="selectIcebreakerInMatch(this.textContent.trim())">${escHtml(String(line).replace(/^"|"$/g, ''))}</button>
    `).join('');
  }

  if (typeof haptic === 'function') haptic('match');
  if (typeof launchMatchConfetti === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) launchMatchConfetti();

  try {
    const mc = parseInt(localStorage.getItem('hmbs_match_count') || '0', 10) + 1;
    localStorage.setItem('hmbs_match_count', mc.toString());
  } catch (_) {}

  if (popup) popup.style.display = 'flex';

  updateMatchesNotificationBadge();
}
window.triggerMatchPopup = triggerMatchPopup;

function closeMatchPopup() {
  const popup = document.getElementById('matchPopup');
  if (!popup) return;
  const wasOpen = popup.style.display === 'flex';
  popup.style.display = 'none';
  appState.activeMatchProfile = null;
  // Just after a match is a good moment to ask for a rating, if it's due.
  if (wasOpen && typeof checkShowRatingPrompt === 'function') setTimeout(checkShowRatingPrompt, 1500);
}
window.closeMatchPopup = closeMatchPopup;

function goToChatFromMatch() {
  const profile = appState.activeMatchProfile || (matchedUsers.length > 0 ? matchedUsers[0] : null);
  closeMatchPopup();
  if (profile && typeof openChat === 'function') {
    setTimeout(() => openChat(profile.id), 120);
  }
}
window.goToChatFromMatch = goToChatFromMatch;

function selectIcebreakerInMatch(text) {
  const input = document.getElementById('matchQuickInput');
  if (input) {
    input.value = text;
    input.focus();
    if (typeof haptic === 'function') haptic('light');
  }
}
window.selectIcebreakerInMatch = selectIcebreakerInMatch;

// Opens the chat with the new match and sends the typed line through the normal send path,
// so it is delivered (or visibly fails) exactly like any other message.
function sendQuickMessageFromMatch() {
  const input = document.getElementById('matchQuickInput');
  const text = input ? input.value.trim() : '';
  const profile = appState.activeMatchProfile || (matchedUsers.length > 0 ? matchedUsers[0] : null);

  if (!profile) {
    closeMatchPopup();
    return;
  }
  if (!text) {
    input?.focus();
    return;
  }
  if (typeof haptic === 'function') haptic('medium');

  closeMatchPopup();
  if (typeof openChat !== 'function') return;
  openChat(profile.id);
  setTimeout(() => {
    const chatInput = document.getElementById('chatInput');
    if (!chatInput || appState.currentChatId !== profile.id) return;
    chatInput.value = text;
    sendMessage();
  }, 150);
}
window.sendQuickMessageFromMatch = sendQuickMessageFromMatch;

// ==========================================================
// MATCHES & CONVERSATIONS
// ==========================================================

function renderMatchesView() {
  renderMatchesConnectionsGrid();
  if (typeof renderDailyPicks === 'function') renderDailyPicks();
  renderNewMatchesBubbles();
  renderConversationList();
  renderChatsInbox(); // keep chat inbox in sync
  if (typeof syncMatchesPresenceListeners === 'function') {
    syncMatchesPresenceListeners();
  }
}

function renderMatchesConnectionsGrid() {
  const grid = document.getElementById('matchesGrid');
  const countEl = document.getElementById('matchesCount');
  if (countEl) countEl.textContent = (matchedUsers || []).length;
  if (!grid) return;

  // First load with nothing saved on this phone: grey match cards until the list arrives.
  const stillLoading = (typeof isRealUserLoggedIn === 'function' && isRealUserLoggedIn()) &&
    !window._initialMatchesLoaded && !window._matchesSkeletonTimedOut && (!matchedUsers || matchedUsers.length === 0);
  if (stillLoading) {
    if (!grid.querySelector('.match-card-skeleton')) {
      grid.innerHTML = Array.from({ length: 4 }, () => `
        <div class="match-card match-card-skeleton" aria-hidden="true">
          <span class="match-card-photo sk-shimmer"></span>
          <span class="mc-sk-lines"><span class="mc-sk-line"></span><span class="mc-sk-line short"></span></span>
        </div>`).join('');
      grid.setAttribute('aria-busy', 'true');
      // Never wait forever: after 10 s show whatever is there.
      clearTimeout(renderMatchesConnectionsGrid._giveUp);
      renderMatchesConnectionsGrid._giveUp = setTimeout(() => {
        window._matchesSkeletonTimedOut = true;
        renderMatchesConnectionsGrid();
      }, 10000);
    }
    return;
  }
  const hadSkeleton = !!grid.querySelector('.match-card-skeleton');
  if (hadSkeleton) {
    clearTimeout(renderMatchesConnectionsGrid._giveUp);
    grid.removeAttribute('aria-busy');
    if (motionAllowed()) {
      grid.classList.add('mc-handoff');
      setTimeout(() => grid.classList.remove('mc-handoff'), 700);
    }
  }

  if (!matchedUsers || matchedUsers.length === 0) {
    grid.innerHTML = `
      <div class="empty">
        <svg class="i" aria-hidden="true"><use href="#i-heart-handshake"/></svg>
        <div class="empty-title">No matches yet</div>
        <p class="empty-text">When you and someone else both like each other, they show up here and you can start talking.</p>
        <button type="button" class="btn btn-primary" onclick="switchTab('discovery')">Go to Discover</button>
      </div>`;
    return;
  }

  grid.innerHTML = matchedUsers.map((u, idx) => {
    const online = typeof getUserOnlineStatus === 'function' ? Boolean(getUserOnlineStatus(u).isOnline) : false;
    const compat = calculateCompatibility(currentUser, u);
    const inCommon = compat.sharedTags.length;
    const idArg = escHtml(JSON.stringify(String(u.id)));
    const subtitle = u.location || (Array.isArray(u.tags) && u.tags[0]) || '';
    return `
      <article class="match-card" style="--i:${Math.min(idx, 7)}">
        <button type="button" class="match-card-open" onclick="openChat(${idArg})" aria-label="Message ${escHtml(u.name)}">
          <span class="match-card-photo">
            ${u.image ? `<img src="${escHtml(mediaUrl(u.image, 'thumb'))}" alt="" loading="lazy">` : '<svg class="i" aria-hidden="true"><use href="#i-user"/></svg>'}
            ${online ? '<span class="match-card-online"><span class="dot" aria-hidden="true"></span>Online</span>' : ''}
          </span>
          <span class="match-card-body">
            <span class="match-card-name">${escHtml(u.name)}${u.age ? `, ${escHtml(u.age)}` : ''}${u.verified ? '<svg class="i verified-icon" role="img" aria-label="Verified"><use href="#i-badge-check"/></svg>' : ''}</span>
            ${subtitle ? `<span class="match-card-sub">${escHtml(subtitle)}</span>` : ''}
            ${inCommon ? `<span class="match-card-sub match-card-common">${inCommon} interest${inCommon === 1 ? '' : 's'} in common</span>` : '<span class="match-card-sub match-card-common is-empty" aria-hidden="true">&nbsp;</span>'}
          </span>
        </button>
      </article>`;
  }).join('');
}

function newMatchesTilesHtml() {
  // People you matched with but have not messaged yet come first; everyone is reachable.
  return matchedUsers.map(u => {
    const idArg = escHtml(JSON.stringify(String(u.id)));
    const unread = typeof getUnreadMessagesCount === 'function' ? getUnreadMessagesCount(u.id) > 0 : false;
    return `
      <button type="button" class="tile" role="listitem" onclick="openChat(${idArg})" aria-label="Message ${escHtml(u.name)}">
        <span class="tile-avatar ${unread ? 'is-unseen' : 'is-seen'}">
          ${u.image ? `<img src="${escHtml(mediaUrl(u.image, 'thumb'))}" alt="" loading="lazy">` : '<svg class="i" aria-hidden="true"><use href="#i-user"/></svg>'}
        </span>
        <span class="tile-name">${escHtml(u.name)}</span>
      </button>`;
  }).join('');
}

function renderNewMatchesBubbles() {
  const row = document.getElementById('chatsNewMatchesRow');
  const section = document.getElementById('chatsNewMatchesSection');
  if (!row) return;
  const has = matchedUsers.length > 0;
  if (section) section.hidden = !has;
  row.innerHTML = has ? newMatchesTilesHtml() : '';
}

// ==========================================================
// REAL PRESENCE & ONLINE STATUS TRACKING
// ==========================================================
const _presenceCache = {};
let _activePresenceListener = null;
const _matchesPresenceListeners = {};

function formatLastSeen(timestampMs) {
  if (!timestampMs || timestampMs <= 0) return ''; // unknown: show nothing, like WhatsApp
  const diffSec = Math.floor((Date.now() - timestampMs) / 1000);
  if (diffSec < 90) return 'Active just now';
  if (diffSec < 3600) return `Active ${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `Active ${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 172800) return 'Active yesterday';
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `Active ${days}d ago`;
  // Older: the date, like WhatsApp ("Last seen 12 Nov", with the year if it isn't this year).
  try {
    const d = new Date(timestampMs);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return 'Last seen ' + d.toLocaleDateString('en-GB', sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  } catch (_) { return ''; }
}

// ---------- Privacy: last seen & online, read receipts ----------
// Fair both ways, like WhatsApp: hide yours and you don't see other people's either.
var PRIVACY_KEY = 'hmbs_privacy';
function getPrivacy() {
  let p = {};
  try { p = JSON.parse(localStorage.getItem(PRIVACY_KEY) || '{}') || {}; } catch (_) {}
  const fromAccount = (typeof currentUser !== 'undefined' && currentUser && currentUser.privacy) || {};
  return {
    lastSeen: (p.lastSeen || fromAccount.lastSeen) === 'nobody' ? 'nobody' : 'matches',
    onlyVerified: (p.onlyVerified !== undefined ? p.onlyVerified : fromAccount.onlyVerified) === true,
    readReceipts: (p.readReceipts !== undefined ? p.readReceipts : fromAccount.readReceipts) !== false
  };
}
function lastSeenHidden() { return getPrivacy().lastSeen === 'nobody'; }
function readReceiptsEnabled() { return getPrivacy().readReceipts; }
function setPrivacy(patch) {
  const next = { ...getPrivacy(), ...(patch || {}) };
  try { localStorage.setItem(PRIVACY_KEY, JSON.stringify(next)); } catch (_) {}
  if (typeof currentUser !== 'undefined' && currentUser) currentUser.privacy = next;
  if (typeof fbDb !== 'undefined' && fbDb && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    fbDb.collection('users').doc(fbAuth.currentUser.uid).set({ privacy: next }, { merge: true }).catch(() => {});
  }
  _presenceHiddenWritten = false;
  updateUserPresence(typeof document === 'undefined' || document.visibilityState !== 'hidden');
  applyPrivacyUI();
  // Show the change straight away in an open chat (header and ticks).
  if (appState.currentChatId) {
    const statusEl = document.getElementById('chatPartnerStatus');
    if (statusEl) {
      const st = getUserOnlineStatus(appState.currentChatId);
      statusEl.className = 'chat-partner-status' + (st.isOnline ? ' is-online' : '');
      statusEl.innerHTML = st.isOnline ? '<span class="presence-dot" aria-hidden="true"></span>Active now' : escHtml(st.label);
    }
    if (typeof renderChatThread === 'function') renderChatThread();
  }
}
function applyPrivacyUI() {
  if (typeof document === 'undefined') return;
  const p = getPrivacy();
  document.querySelectorAll('[data-lastseen]').forEach(b => { const on = b.dataset.lastseen === p.lastSeen; b.classList.toggle('active', on); b.setAttribute('aria-checked', String(on)); });
  const ov = document.getElementById('toggleOnlyVerified');
  if (ov) ov.checked = p.onlyVerified === true;
  const rr = document.getElementById('toggleReadReceipts');
  if (rr) rr.checked = p.readReceipts;
  const inc = document.getElementById('toggleIncognito');
  if (inc) inc.checked = appState.incognito === true && hasVipLevel('platinum');
  const sub = document.getElementById('lastSeenSub');
  if (sub) sub.textContent = p.lastSeen === 'nobody' ? 'Hidden. You won’t see other people’s either' : 'Your matches see when you’re online and last active';
}
// Incognito (Platinum): only people you like can see you. Saved on the server, which hides you.
async function toggleIncognito(el) {
  const on = Boolean(el && el.checked);
  if (on && !hasVipLevel('platinum')) { if (el) el.checked = false; openPaywall('incognito'); return; }
  if (typeof setIncognitoInBackend !== 'function') { if (el) el.checked = !on; return; }
  if (el) el.disabled = true;
  const r = await setIncognitoInBackend(on);
  if (el) el.disabled = false;
  if (!r.success) {
    if (el) el.checked = !on;
    if (r.code === 'platinum_required') openPaywall('incognito');
    else showToast(r.error || 'Couldn’t change Incognito just now.', 'error');
    return;
  }
  appState.incognito = on;
  showToast(on ? 'Incognito is on. Only people you like can see you.' : 'Incognito is off. Everyone can see you in Discover again.', 'success');
}
window.toggleIncognito = toggleIncognito;
window.getPrivacy = getPrivacy;
window.setPrivacy = setPrivacy;
window.readReceiptsEnabled = readReceiptsEnabled;
window.lastSeenHidden = lastSeenHidden;
window.applyPrivacyUI = applyPrivacyUI;
var _presenceHiddenWritten = false;

function getUserOnlineStatus(partnerOrId) {
  let partner = null;
  let id = '';
  if (typeof partnerOrId === 'string') {
    id = partnerOrId;
    partner = (typeof matchedUsers !== 'undefined' ? matchedUsers : []).find(u => u.id === id) ||
              (typeof PROFILES_DATA !== 'undefined' ? PROFILES_DATA : []).find(u => u.id === id) ||
              {};
  } else if (partnerOrId && typeof partnerOrId === 'object') {
    partner = partnerOrId;
    id = partner.id || '';
  }

  // Hidden: you chose not to share yours, or they chose not to share theirs.
  if (lastSeenHidden() || (id && _presenceCache[id] && _presenceCache[id].hidden)) {
    return { isOnline: false, label: '', lastSeen: 0, hidden: true };
  }

  // 1. Live presence cache from Firestore (written by real active clients)
  if (id && _presenceCache[id]) {
    const cached = _presenceCache[id];
    const lastActivity = cached.lastSeen || cached.updatedAt || 0;
    // Considered active if marked online and updated within the last 3.5 minutes
    const isRecentlyActive = lastActivity && (Date.now() - lastActivity < 3.5 * 60 * 1000);
    const isOnline = Boolean(cached.isOnline && (isRecentlyActive || !cached.lastSeen));
    return {
      isOnline,
      label: isOnline ? 'Active now' : formatLastSeen(lastActivity),
      lastSeen: lastActivity
    };
  }

  // 2. Real Firestore user profile document if available
  if (partner && (partner.lastSeen || partner.isOnline !== undefined)) {
    let lastSeenMs = 0;
    if (typeof partner.lastSeen === 'number') lastSeenMs = partner.lastSeen;
    else if (partner.lastSeen?.toMillis) lastSeenMs = partner.lastSeen.toMillis();
    else if (partner.lastSeen?.seconds) lastSeenMs = partner.lastSeen.seconds * 1000;
    else if (typeof partner.lastSeen === 'string') lastSeenMs = new Date(partner.lastSeen).getTime();

    const isRecentlyActive = lastSeenMs && (Date.now() - lastSeenMs < 3.5 * 60 * 1000);
    const isOnline = Boolean(partner.isOnline && isRecentlyActive);
    return {
      isOnline,
      label: isOnline ? 'Active now' : formatLastSeen(lastSeenMs),
      lastSeen: lastSeenMs
    };
  }

  // 3. Genuine fallback: offline (NEVER generate fake online or fake random hours ago)
  return {
    isOnline: false,
    label: '',
    lastSeen: 0
  };
}

function updateUserPresence(isOnline) {
  if (typeof fbDb === 'undefined' || !fbDb || typeof fbAuth === 'undefined' || !fbAuth?.currentUser) return;
  const uid = fbAuth.currentUser.uid;
  const now = Date.now();
  if (lastSeenHidden()) {
    // Nothing about when you're around is shared: remove it, once (not every heartbeat).
    if (_presenceHiddenWritten) return;
    _presenceHiddenWritten = true;
    const del = firebase.firestore.FieldValue.delete();
    fbDb.collection('presence').doc(uid).set({ hidden: true, isOnline: false, lastSeen: del, updatedAt: del }, { merge: true }).catch(() => { _presenceHiddenWritten = false; });
    fbDb.collection('users').doc(uid).set({ isOnline: false, lastSeen: del }, { merge: true }).catch(() => {});
    return;
  }
  const payload = {
    isOnline: Boolean(isOnline),
    hidden: false,
    lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: now
  };

  // Write to public presence collection (allowed for all signed-in users to read)
  fbDb.collection('presence').doc(uid).set(payload, { merge: true }).catch(() => {});

  // Mirror to user profile doc
  fbDb.collection('users').doc(uid).set({
    isOnline: Boolean(isOnline),
    lastSeen: firebase.firestore.FieldValue.serverTimestamp(),
    updatedAt: now
  }, { merge: true }).catch(() => {});

  // Update in-memory presence cache for self
  _presenceCache[uid] = {
    isOnline: Boolean(isOnline),
    lastSeen: now,
    updatedAt: now
  };
}

let _lastPresenceActivityPing = 0;
function pingUserPresenceActivity() {
  const now = Date.now();
  if (now - _lastPresenceActivityPing > 35000) {
    _lastPresenceActivityPing = now;
    if (document.visibilityState === 'visible') {
      updateUserPresence(true);
    }
  }
}

function syncMatchesPresenceListeners() {
  if (typeof fbDb === 'undefined' || !fbDb || typeof fbAuth === 'undefined' || !fbAuth?.currentUser) return;
  // Only listen for real Firebase Auth UIDs (20+ chars, no underscore/demo prefixes)
  const matchIds = new Set((matchedUsers || []).map(u => u.id).filter(id => !isSampleProfileId(id)));

  // Unsubscribe listeners for removed matches
  for (const [id, unsub] of Object.entries(_matchesPresenceListeners)) {
    if (!matchIds.has(id)) {
      try { unsub(); } catch (_) {}
      delete _matchesPresenceListeners[id];
    }
  }

  // Subscribe to live presence changes for every match
  matchIds.forEach(id => {
    if (_matchesPresenceListeners[id]) return;
    try {
      const unsub = fbDb.collection('presence').doc(id).onSnapshot(doc => {
        if (doc && doc.exists && doc.data() && doc.data().hidden === true) {
          _presenceCache[id] = { hidden: true };
          if (appState.currentChatId === id) {
            const statusEl = document.getElementById('chatPartnerStatus');
            if (statusEl) { statusEl.className = 'chat-partner-status'; statusEl.textContent = ''; }
          }
          document.querySelector(`.convo-item[data-partner-id="${id}"] .convo-online-dot`)?.remove();
        } else if (doc && doc.exists) {
          const pd = doc.data();
          let lastSeenMs = 0;
          if (typeof pd.lastSeen === 'number') lastSeenMs = pd.lastSeen;
          else if (pd.lastSeen?.toMillis) lastSeenMs = pd.lastSeen.toMillis();
          else if (pd.lastSeen?.seconds) lastSeenMs = pd.lastSeen.seconds * 1000;
          else if (pd.updatedAt) lastSeenMs = pd.updatedAt;

          const isRecentlyActive = pd.isOnline && (Date.now() - (lastSeenMs || pd.updatedAt || Date.now()) < 3.5 * 60 * 1000);
          _presenceCache[id] = {
            isOnline: Boolean(pd.isOnline && (isRecentlyActive || !lastSeenMs)),
            lastSeen: lastSeenMs || pd.updatedAt || Date.now(),
            updatedAt: pd.updatedAt || Date.now()
          };

          // Update chat header if active
          if (appState.currentChatId === id) {
            const statusEl = document.getElementById('chatPartnerStatus');
            if (statusEl) {
              const status = getUserOnlineStatus(id);
              if (status.isOnline) {
                statusEl.className = 'chat-partner-status is-online';
                statusEl.innerHTML = '<span class="presence-dot" aria-hidden="true"></span>Active now';
              } else {
                statusEl.className = 'chat-partner-status';
                statusEl.textContent = status.label;
              }
            }
          }

          // Live update dot in conversation list
          const convoWrapper = document.querySelector(`.convo-item[data-partner-id="${id}"] .convo-avatar-wrap`);
          if (convoWrapper) {
            const existingDot = convoWrapper.querySelector('.convo-online-dot');
            const status = getUserOnlineStatus(id);
            if (status.isOnline && !existingDot) {
              const dot = document.createElement('span');
              dot.className = 'convo-online-dot';
              dot.setAttribute('role', 'img');
              dot.setAttribute('aria-label', 'Online');
              convoWrapper.appendChild(dot);
            } else if (!status.isOnline && existingDot) {
              existingDot.remove();
            }
          }
        }
      }, err => {
        if (err.code === 'permission-denied') {
          if (_matchesPresenceListeners[id]) {
            try { _matchesPresenceListeners[id](); } catch (_) {}
            delete _matchesPresenceListeners[id];
          }
        }
      });
      _matchesPresenceListeners[id] = unsub;
    } catch (_) {}
  });
}
window.syncMatchesPresenceListeners = syncMatchesPresenceListeners;

function initUserPresenceTracking() {
  if (typeof fbAuth === 'undefined' || !fbAuth) return;
  fbAuth.onAuthStateChanged(user => {
    if (user) {
      // Privacy chosen on another phone wins over this phone's copy.
      if (typeof fbDb !== 'undefined' && fbDb) {
        fbDb.collection('users').doc(user.uid).get().then(d => {
          if (d && d.exists && typeof applyAccountMutes === 'function') applyAccountMutes((d.data() || {}).mutedChats);
          const pv = d && d.exists ? (d.data() || {}).privacy : null;
          if (pv && typeof pv === 'object') {
            try { localStorage.setItem(PRIVACY_KEY, JSON.stringify(pv)); } catch (_) {}
            if (typeof currentUser !== 'undefined' && currentUser) currentUser.privacy = pv;
            _presenceHiddenWritten = false;
            applyPrivacyUI();
            updateUserPresence(document.visibilityState === 'visible');
          }
        }).catch(() => {});
      }
      updateUserPresence(true);
      if (!window.__presenceHeartbeat) {
        // Fast 45s heartbeat to ensure real-time accuracy across devices
        window.__presenceHeartbeat = setInterval(() => {
          if (document.visibilityState === 'visible') {
            updateUserPresence(true);
          }
        }, 45000);
      }
      syncMatchesPresenceListeners();
    } else {
      if (window.__presenceHeartbeat) {
        clearInterval(window.__presenceHeartbeat);
        window.__presenceHeartbeat = null;
      }
      for (const [id, unsub] of Object.entries(_matchesPresenceListeners)) {
        try { unsub(); } catch (_) {}
      }
    }
  });

  // User activity listeners: throttle to 35s
  ['pointerdown', 'keydown', 'touchstart'].forEach(evt => {
    window.addEventListener(evt, pingUserPresenceActivity, { passive: true });
  });

  // App visibility & unload
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      updateUserPresence(true);
      // Back to an open chat: what arrived meanwhile is read now (not while it was hidden).
      const chatOpen = appState.currentChatId && document.getElementById('chatScreen')?.classList.contains('active');
      if (chatOpen && fbAuth?.currentUser && typeof markMessagesReadInFirestore === 'function') {
        markMessagesReadInFirestore([fbAuth.currentUser.uid, appState.currentChatId].sort().join('_'));
      }
      if (chatOpen) clearChatNotifications(appState.currentChatId);
    } else {
      updateUserPresence(false);
    }
  });

  window.addEventListener('pagehide', () => {
    updateUserPresence(false);
  });

  window.addEventListener('beforeunload', () => {
    updateUserPresence(false);
  });
}
window.initUserPresenceTracking = initUserPresenceTracking;
window.getUserOnlineStatus = getUserOnlineStatus;

// The match document keeps a short summary of the newest message (lastMessage / lastSender /
// lastUpdated). The inbox falls back to it whenever this phone has no local copy of the chat.
function matchLastMessagePreview(u) {
  const text = String((u && u.lastMessage) || '').trim();
  if (!text) return null;
  let at = 0;
  const t = u.lastUpdated;
  if (typeof t === 'number') at = t;
  else if (t && typeof t.toMillis === 'function') at = t.toMillis();
  else if (t && t.seconds) at = t.seconds * 1000;
  // Respect "Clear chat" done on this phone.
  let clearedAt = 0;
  try { clearedAt = parseInt(localStorage.getItem('hmbs_cleared_' + u.id) || '0', 10) || 0; } catch (_) {}
  if (clearedAt && (!at || at <= clearedAt)) return null;
  // The newest message was deleted on this phone: don't bring it back from the summary.
  let hiddenUpTo = 0;
  try { hiddenUpTo = parseInt(localStorage.getItem('hmbs_previewhide_' + u.id) || '0', 10) || 0; } catch (_) {}
  if (hiddenUpTo && (!at || at <= hiddenUpTo + 5000)) return null;
  const myUid = (typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser) ? fbAuth.currentUser.uid
    : ((typeof currentUser !== 'undefined' && currentUser && currentUser.id) || window.__currentAuthUid || '');
  const mine = Boolean(myUid && u.lastSender && u.lastSender === myUid);
  let icon = '';
  const low = text.toLowerCase();
  if (/^(📷\s*)?photo$/.test(low)) icon = 'image';
  else if (/^(🎥\s*|📹\s*)?video$/.test(low)) icon = 'video';
  else if (/^(🎤\s*)?voice (note|message)$/.test(low)) icon = 'mic';
  else if (low === 'sticker') icon = 'sticker';
  else if (/(voice|video) call/.test(low)) icon = /video/.test(low) ? 'video' : 'phone';
  return { text: text.replace(/^(📷|🎥|📹|🎤|📞)\s*/u, ''), icon, mine, at };
}
window.matchLastMessagePreview = matchLastMessagePreview;

function _hidePreviewUpTo(partnerId, atMs) {
  try { localStorage.setItem('hmbs_previewhide_' + partnerId, String(Math.max(atMs, Date.now()))); } catch (_) {}
}

function _buildConvoItemHtml(u, filterQuery) {
  const hist = conversations[u.id]?.messages || [];
  const last = hist[hist.length - 1];
  let lastMsgRaw = 'No messages yet. Say hello.';
  let previewIcon = '';
  if (last) {
    if (last.isCall) {
      const isVideo = last.callType === 'video';
      const isMissed = last.callStatus === 'missed' || last.callStatus === 'declined';
      previewIcon = isVideo ? 'video' : 'phone';
      if (last.callStatus === 'failed') {
        lastMsgRaw = `${isVideo ? 'Video' : 'Voice'} call didn't connect`;
      } else {
        const durSec = last.durationSeconds || parseCallDuration(last.duration);
        lastMsgRaw = `${isMissed ? 'Missed ' : ''}${isVideo ? 'video' : 'voice'} call${!isMissed && durSec ? ` (${formatCallDuration(durSec)})` : ''}`;
        lastMsgRaw = lastMsgRaw.charAt(0).toUpperCase() + lastMsgRaw.slice(1);
      }
    } else if (last.viewOnce) {
      previewIcon = last.viewOnceKind === 'video' ? 'video' : 'image'; lastMsgRaw = (last.viewOnceKind === 'video' ? 'Video' : 'Photo') + ' (view once)';
    } else if (last.isVoice) {
      // Like WhatsApp: the mic and how long it is.
      const vd = String(last.duration || '').trim();
      previewIcon = 'mic'; lastMsgRaw = /^\d{1,2}:\d{2}$/.test(vd) && vd !== '0:00' ? `Voice note (${vd})` : 'Voice note';
    } else if (last.sticker) {
      previewIcon = 'sticker'; lastMsgRaw = 'Sticker';
    } else if (last.videoUrl || last.isVideo) {
      previewIcon = 'video'; lastMsgRaw = 'Video';
    } else if (last.imageUrl) {
      previewIcon = 'image'; lastMsgRaw = 'Photo';
    } else {
      lastMsgRaw = last.text || '';
    }
  }
  // No local copy yet (fresh install, cleared cache, or the chat was never opened on this phone):
  // use the latest-message summary stored on the match itself, like WhatsApp does.
  // Also when the match has a newer message than the saved copy (it arrived while the app was closed).
  let matchPreview = matchLastMessagePreview(u);
  if (matchPreview && last) {
    const lastTs = typeof last.timestamp === 'number' ? last.timestamp : (last.timestamp?.toMillis ? last.timestamp.toMillis() : 0);
    if (!(matchPreview.at > lastTs + 2000)) matchPreview = null;
  }
  if (matchPreview) {
    lastMsgRaw = matchPreview.text;
    previewIcon = matchPreview.icon;
  }
  const lastText = matchPreview ? (matchPreview.mine ? `You: ${lastMsgRaw}` : lastMsgRaw) : (last && last.sender === 'me' && !last.isCall)
    ? `You: ${lastMsgRaw}` : lastMsgRaw;
  // Unsent text for this chat shows as "Draft: …", like WhatsApp.
  const draftText = getChatDraft(u.id).replace(/\s+/g, ' ').trim();

  if (filterQuery) {
    const q = filterQuery.toLowerCase();
    if (!u.name.toLowerCase().includes(q) && !lastText.toLowerCase().includes(q)) return '';
  }

  const unreadCount = getUnreadMessagesCount(u.id);
  const markedUnread = unreadCount === 0 && markedUnreadIds.has(String(u.id));
  const isUnread = unreadCount > 0 || markedUnread;
  const isPinned = pinnedChatIds.has(String(u.id));
  const isOnline = getUserOnlineStatus(u).isOnline;

  let timeDisplay = '';
  let lastTimeMs = 0;
  if (last?.timestamp) {
    if (typeof last.timestamp === 'number') lastTimeMs = last.timestamp;
    else if (last.timestamp?.toMillis) lastTimeMs = last.timestamp.toMillis();
    else if (last.timestamp?.seconds) lastTimeMs = last.timestamp.seconds * 1000;
    else if (typeof last.timestamp === 'string') lastTimeMs = new Date(last.timestamp).getTime();
  }
  if (lastTimeMs > 0) {
    const diffSec = Math.floor((Date.now() - lastTimeMs) / 1000);
    if (diffSec < 60) timeDisplay = 'Now';
    else if (diffSec < 3600) timeDisplay = `${Math.floor(diffSec / 60)}m`;
    else if (diffSec < 86400) timeDisplay = `${Math.floor(diffSec / 3600)}h`;
    else timeDisplay = `${Math.floor(diffSec / 86400)}d`;
  } else if (hist.length > 0) {
    timeDisplay = 'Now';
  }
  if (matchPreview && matchPreview.at > 0) {
    const diffSec = Math.max(0, Math.floor((Date.now() - matchPreview.at) / 1000));
    if (diffSec < 60) timeDisplay = 'Now';
    else if (diffSec < 3600) timeDisplay = `${Math.floor(diffSec / 60)}m`;
    else if (diffSec < 86400) timeDisplay = `${Math.floor(diffSec / 3600)}h`;
    else timeDisplay = `${Math.floor(diffSec / 86400)}d`;
  }

  const isArchived = Boolean(archivedChatIds.has(u.id));
  const isMuted = Boolean(typeof mutedChatIds !== 'undefined' && mutedChatIds && mutedChatIds.has(u.id));
  const idArg = escHtml(JSON.stringify(String(u.id)));
  const nameArg = escHtml(JSON.stringify(String(u.name || '')));
  const unreadLabel = unreadCount > 99 ? '99+' : String(unreadCount);
  return `
    <div class="convo-swipe-wrapper" id="convoSwipe_${escHtml(u.id)}" data-partner-id="${escHtml(u.id)}">
      <div class="convo-swipe-actions">
        <button type="button" class="convo-action-btn" onclick="event.stopPropagation();toggleArchiveConversation(${idArg})">
          <svg class="i" aria-hidden="true"><use href="#i-${isArchived ? 'archive-restore' : 'archive'}"/></svg>
          <span>${isArchived ? 'Unarchive' : 'Archive'}</span>
        </button>
        <button type="button" class="convo-action-btn is-danger" onclick="event.stopPropagation();confirmDeleteConversation(${idArg}, ${nameArg})">
          <svg class="i" aria-hidden="true"><use href="#i-trash-2"/></svg>
          <span>Delete</span>
        </button>
      </div>
      <div class="convo-item ${isUnread ? 'convo-unread' : ''}"
        data-partner-id="${escHtml(u.id)}"
        onclick="handleConvoClick(event, ${idArg})"
        ontouchstart="handleConvoTouchStart(event, ${idArg})"
        ontouchmove="handleConvoTouchMove(event, ${idArg})"
        ontouchend="handleConvoTouchEnd(event, ${idArg})"
        onmousedown="handleConvoMouseDown(event, ${idArg}, ${nameArg})"
        oncontextmenu="event.preventDefault();openConvoActionSheet(${idArg}, ${nameArg});">
        <button type="button" class="convo-open">
          <span class="convo-avatar-wrap">
            ${u.image ? `<img class="convo-avatar" src="${escHtml(mediaUrl(u.image, 'thumb'))}" alt="" loading="lazy">` : '<span class="convo-avatar convo-avatar-empty"><svg class="i" aria-hidden="true"><use href="#i-user"/></svg></span>'}
            ${isOnline ? '<span class="convo-online-dot" role="img" aria-label="Online"></span>' : ''}
          </span>
          <span class="convo-body">
            <span class="convo-name ${isUnread ? 'convo-name-unread' : ''}">${escHtml(u.name)}</span>
            ${draftText && !isUnread
              ? `<span class="convo-preview"><span class="convo-preview-text"><b class="convo-draft">Draft:</b> ${escHtml(draftText.slice(0, 120))}</span></span>`
              : `<span class="convo-preview ${isUnread ? 'convo-preview-unread' : ''}">${previewIcon ? `<svg class="i" aria-hidden="true"><use href="#i-${previewIcon}"/></svg>` : ''}<span class="convo-preview-text">${escHtml(String(lastText).slice(0, 120))}</span></span>`}
          </span>
          <span class="convo-meta">
            <span class="convo-time ${isUnread ? 'convo-time-unread' : ''}">${isMuted ? '<svg class="i" role="img" aria-label="Muted"><use href="#i-bell-off"/></svg>' : ''}${timeDisplay}</span>
            <span class="convo-badges">
              ${isPinned ? '<svg class="i convo-pin" role="img" aria-label="Pinned" viewBox="0 0 24 24"><path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}
              ${unreadCount > 0 ? `<span class="count-badge" aria-label="${unreadLabel} unread">${unreadLabel}</span>` : (markedUnread ? '<span class="count-badge count-badge-dot" aria-label="Marked unread"></span>' : '')}
            </span>
          </span>
        </button>
        <button type="button" class="convo-more" aria-label="Options for ${escHtml(u.name)}" aria-haspopup="dialog" onclick="event.stopPropagation();openConvoActionSheet(${idArg}, ${nameArg})">
          <svg class="i" aria-hidden="true"><use href="#i-ellipsis-vertical"/></svg>
        </button>
      </div>
    </div>`;
}

// Swipe & Long-Press State
let _convoSwipeState = null;
let _convoLongPressTimer = null;
let _convoLongPressFired = false;
let _activeSwipedEl = null;

function resetAllSwipedConvos() {
  document.querySelectorAll('.convo-swipe-wrapper .convo-item').forEach(el => {
    el.style.transform = 'translateX(0px)';
  });
  _activeSwipedEl = null;
}

function handleConvoClick(e, partnerId) {
  if (_convoLongPressFired) {
    _convoLongPressFired = false;
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  if (_activeSwipedEl) {
    resetAllSwipedConvos();
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  closeArchivedChatsModal();
  openChat(partnerId);
}

function handleConvoTouchStart(e, partnerId) {
  if (!e.touches || e.touches.length === 0) return;
  const touch = e.touches[0];
  const itemEl = e.currentTarget;
  _convoLongPressFired = false;

  if (_activeSwipedEl && _activeSwipedEl !== itemEl) {
    resetAllSwipedConvos();
  }

  const partner = matchedUsers.find(u => u.id === partnerId) || {};
  const partnerName = partner.name || 'Chat';

  _convoSwipeState = {
    partnerId,
    startX: touch.clientX,
    startY: touch.clientY,
    el: itemEl,
    swiping: false,
    currentX: 0
  };

  clearTimeout(_convoLongPressTimer);
  _convoLongPressTimer = setTimeout(() => {
    if (_convoSwipeState && !_convoSwipeState.swiping) {
      _convoLongPressFired = true;
      try { navigator.vibrate?.(45); } catch (_) {}
      openConvoActionSheet(partnerId, partnerName);
    }
  }, 450);
}

function handleConvoTouchMove(e, partnerId) {
  if (!_convoSwipeState || !e.touches || e.touches.length === 0) return;
  const touch = e.touches[0];
  const dx = touch.clientX - _convoSwipeState.startX;
  const dy = touch.clientY - _convoSwipeState.startY;

  if (!_convoSwipeState.swiping) {
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      _convoSwipeState.swiping = true;
      clearTimeout(_convoLongPressTimer);
    } else if (Math.abs(dy) > 10) {
      clearTimeout(_convoLongPressTimer);
      _convoSwipeState = null;
      return;
    }
  }

  if (_convoSwipeState.swiping) {
    const clampDx = Math.max(-144, Math.min(0, dx));
    _convoSwipeState.currentX = clampDx;
    _convoSwipeState.el.style.transition = 'none';
    _convoSwipeState.el.style.transform = `translateX(${clampDx}px)`;
  }
}

function handleConvoTouchEnd(e, partnerId) {
  clearTimeout(_convoLongPressTimer);
  if (!_convoSwipeState) return;

  if (_convoSwipeState.swiping) {
    const finalX = _convoSwipeState.currentX;
    _convoSwipeState.el.style.transition = 'transform 0.22s cubic-bezier(0.25, 1, 0.5, 1)';
    if (finalX < -65) {
      _convoSwipeState.el.style.transform = 'translateX(-144px)';
      _activeSwipedEl = _convoSwipeState.el;
    } else {
      _convoSwipeState.el.style.transform = 'translateX(0px)';
      if (_activeSwipedEl === _convoSwipeState.el) _activeSwipedEl = null;
    }
  }
  _convoSwipeState = null;
}

function handleConvoMouseDown(e, partnerId, partnerName) {
  _convoLongPressFired = false;
  clearTimeout(_convoLongPressTimer);
  _convoLongPressTimer = setTimeout(() => {
    _convoLongPressFired = true;
    openConvoActionSheet(partnerId, partnerName);
  }, 500);

  const onMouseUp = () => {
    clearTimeout(_convoLongPressTimer);
    window.removeEventListener('mouseup', onMouseUp);
  };
  window.addEventListener('mouseup', onMouseUp, { once: true });
}

function openConvoActionSheet(partnerId, partnerName) {
  document.getElementById('convoActionSheetOverlay')?.remove();
  const partner = matchedUsers.find(u => u.id === partnerId) || {};
  const isArchived = archivedChatIds.has(partnerId);
  const isMuted = Boolean(typeof mutedChatIds !== 'undefined' && mutedChatIds && mutedChatIds.has(partnerId));
  const name = partnerName || partner.name || 'Chat';
  const isPinned = pinnedChatIds.has(String(partnerId));
  const hasUnread = getUnreadMessagesCount(partnerId) > 0 || markedUnreadIds.has(String(partnerId));

  const overlay = document.createElement('div');
  overlay.id = 'convoActionSheetOverlay';
  overlay.className = 'sheet-overlay open';
  overlay.style.display = 'flex';
  overlay.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="convoSheetTitle">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="sheet-head">
        <h2 class="sheet-title" id="convoSheetTitle"></h2>
        <button type="button" class="btn btn-icon btn-ghost" data-act="close" aria-label="Close"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button>
      </div>
      <div class="sheet-actions">
        <button type="button" class="sheet-action" data-act="open"><svg class="i" aria-hidden="true"><use href="#i-message-circle"/></svg>Open chat</button>
        <button type="button" class="sheet-action" data-act="pin"><svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>${isPinned ? 'Unpin chat' : 'Pin chat'}</button>
        <button type="button" class="sheet-action" data-act="unread"><svg class="i" aria-hidden="true"><use href="#i-${hasUnread ? 'check-check' : 'message-square'}"/></svg>${hasUnread ? 'Mark as read' : 'Mark as unread'}</button>
        <button type="button" class="sheet-action" data-act="mute"><svg class="i" aria-hidden="true"><use href="#i-${isMuted ? 'bell' : 'bell-off'}"/></svg>${isMuted ? 'Unmute notifications' : 'Mute notifications'}</button>
        <button type="button" class="sheet-action" data-act="archive"><svg class="i" aria-hidden="true"><use href="#i-${isArchived ? 'archive-restore' : 'archive'}"/></svg>${isArchived ? 'Unarchive chat' : 'Archive chat'}</button>
        <button type="button" class="sheet-action is-danger" data-act="delete"><svg class="i" aria-hidden="true"><use href="#i-trash-2"/></svg>Delete chat</button>
      </div>
    </div>`;
  overlay.querySelector('#convoSheetTitle').textContent = name;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) return closeConvoActionSheet();
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    closeConvoActionSheet();
    if (act === 'open') openChat(partnerId);
    else if (act === 'pin') togglePinConversation(partnerId);
    else if (act === 'unread') toggleMarkUnread(partnerId);
    else if (act === 'mute') toggleMuteConversation(partnerId);
    else if (act === 'archive') toggleArchiveConversation(partnerId);
    else if (act === 'delete') confirmDeleteConversation(partnerId, name);
  });
  document.body.appendChild(overlay);
  dialogOpened(overlay, { close: closeConvoActionSheet });
}

function closeConvoActionSheet() {
  const overlay = document.getElementById('convoActionSheetOverlay');
  if (!overlay) return;
  dialogClosed(overlay);
  overlay.remove();
}

async function confirmDeleteConversation(partnerId, partnerName) {
  if (!partnerId) return;
  const name = partnerName || 'this chat';
  const ok = await confirmDialog({
    title: `Delete chat with ${name}?`,
    message: 'This removes the match and all messages for both of you. It cannot be undone.',
    confirmLabel: 'Delete chat', danger: true
  });
  if (ok) deleteConversation(partnerId);
}

async function deleteConversation(partnerId) {
  if (!partnerId) return;
  const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || currentUser?.uid || '';
  const matchId = myUid ? [myUid, partnerId].sort().join('_') : null;

  deletedConvoIds.add(partnerId);
  try {
    localStorage.setItem('hmbs_deleted_convos', JSON.stringify(Array.from(deletedConvoIds)));
    localStorage.setItem('hmbs_deleted_' + partnerId, String(Date.now()));
    localStorage.setItem('hmbs_cleared_' + partnerId, String(Date.now()));
  } catch (_) {}

  if (matchId && typeof endMatchOnServer === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    endMatchOnServer(partnerId, 'delete').then(ok => {
      if (!ok) showToast("Couldn't delete the chat for both of you. It's hidden on this device only; try again when you're online.", 'error');
    });
  }

  matchedUsers = (matchedUsers || []).filter(u => u.id !== partnerId);
  delete conversations[partnerId];
  archivedChatIds.delete(partnerId);

  try {
    localStorage.setItem('hmbs_archived_chats', JSON.stringify(Array.from(archivedChatIds)));
  } catch (_) {}

  if (appState.currentChatId === partnerId) {
    appState.currentChatId = null;
    showScreen('chatsList');
  }

  saveToStorage();
  resetAllSwipedConvos();
  renderConversationList();
  renderChatsInbox();
  updateMatchesNotificationBadge();
}

function toggleArchiveConversation(partnerId) {
  if (!partnerId) return;
  if (archivedChatIds.has(partnerId)) {
    archivedChatIds.delete(partnerId);
    showToast('Chat moved back to Messages', 'info');
  } else {
    archivedChatIds.add(partnerId);
    showToast('Chat archived', 'info');
  }
  try {
    localStorage.setItem('hmbs_archived_chats', JSON.stringify(Array.from(archivedChatIds)));
  } catch (_) {}
  resetAllSwipedConvos();
  renderConversationList();
  renderChatsInbox();
  if (document.getElementById('archivedChatsModal')) openArchivedChatsModal();
}

// Persisted muted chat IDs
let mutedChatIds = (function() {
  try { return new Set(JSON.parse(localStorage.getItem('hmbs_muted_chats') || '[]')); } catch(_) { return new Set(); }
})();

function toggleMuteConversation(partnerId) {
  if (!partnerId) return;
  if (mutedChatIds.has(partnerId)) {
    mutedChatIds.delete(partnerId);
  } else {
    mutedChatIds.add(partnerId);
  }
  try { localStorage.setItem('hmbs_muted_chats', JSON.stringify(Array.from(mutedChatIds))); } catch(_) {}
  syncChatMuteToAccount(partnerId, mutedChatIds.has(partnerId));
  renderConversationList();
  renderChatsInbox();
}

// The server only skips notifications for chats muted on the account, so the phone's choice is
// saved there too (-1 = until you unmute). Mute from a notification lasts 8 hours.
function syncChatMuteToAccount(partnerId, muted) {
  if (typeof fbDb === 'undefined' || !fbDb || typeof fbAuth === 'undefined' || !fbAuth?.currentUser || !partnerId) return;
  const val = muted ? -1 : firebase.firestore.FieldValue.delete();
  fbDb.collection('users').doc(fbAuth.currentUser.uid).set({ mutedChats: { [partnerId]: val } }, { merge: true }).catch(() => {});
}
// Mutes made elsewhere (another phone, a notification's Mute button) show here too.
function applyAccountMutes(map) {
  if (!map || typeof map !== 'object') return;
  const now = Date.now();
  let changed = false;
  for (const [pid, until] of Object.entries(map)) {
    const on = Number(until) === -1 || Number(until) > now;
    if (on && !mutedChatIds.has(pid)) { mutedChatIds.add(pid); changed = true; }
    if (!on && mutedChatIds.has(pid)) { mutedChatIds.delete(pid); changed = true; }
  }
  if (changed) {
    try { localStorage.setItem('hmbs_muted_chats', JSON.stringify(Array.from(mutedChatIds))); } catch(_) {}
    if (typeof renderChatsInbox === 'function') renderChatsInbox();
  }
}
window.applyAccountMutes = applyAccountMutes;

function closeArchivedChatsModal() {
  const m = document.getElementById('archivedChatsModal');
  if (!m) return;
  dialogClosed(m);
  m.remove();
}

function openArchivedChatsModal() {
  closeArchivedChatsModal();
  const archivedUsers = matchedUsers.filter(u => archivedChatIds.has(u.id));

  const modal = document.createElement('div');
  modal.id = 'archivedChatsModal';
  modal.className = 'fullpage';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'archivedTitle');
  modal.innerHTML = `
    <header class="fullpage-bar">
      <button type="button" class="header-btn" onclick="closeArchivedChatsModal()" aria-label="Back to messages"><svg class="i" aria-hidden="true"><use href="#i-arrow-left"/></svg></button>
      <h2 class="screen-header-title" id="archivedTitle">Archived chats${archivedUsers.length ? ` <span class="count-badge count-badge-quiet">${archivedUsers.length}</span>` : ''}</h2>
    </header>
    <div class="fullpage-body convo-list">
      ${archivedUsers.length === 0
        ? '<div class="empty"><svg class="i" aria-hidden="true"><use href="#i-archive"/></svg><div class="empty-title">No archived chats</div><p class="empty-text">Press and hold a chat in Messages, then tap Archive chat. It moves here and stays quiet.</p></div>'
        : archivedUsers.map(u => _buildConvoItemHtml(u, '')).join('')}
    </div>`;
  document.body.appendChild(modal);
  dialogOpened(modal, { close: closeArchivedChatsModal });
}

function renderConversationList() {
  const col = document.getElementById('convoList');
  if (!col) return;

  if (matchedUsers.length === 0) {
    col.innerHTML = '<div class="empty"><div class="empty-title">No conversations yet</div></div>';
    return;
  }

  sortMatchedUsersByLatest();
  col.innerHTML = matchedUsers.map(u => _buildConvoItemHtml(u, '')).join('');
}

// ==========================================================
// CHAT INBOX (chatsListScreen)
// ==========================================================

function renderChatsInbox(filterQuery) {
  // Ensure every partner with existing messages is present in matchedUsers even when offline
  syncMatchedUsersFromConversations();
  sortMatchedUsersByLatest();

  // --- SKELETON STATE: shimmer only on a first-ever load with nothing saved on this phone.
  // When chats are saved, show them at once (like WhatsApp) and let the live data update them.
  const isRealUser = typeof isRealUserLoggedIn === 'function' ? isRealUserLoggedIn() : false;
  if (isRealUser && !window._initialMatchesLoaded && !filterQuery && matchedUsers.length === 0) {
    const col = document.getElementById('chatsConvoList');
    if (col && col.children.length === 0) {
      const skeletonItem = () => `
        <div class="convo-skeleton-item" aria-hidden="true">
          <div class="convo-skeleton-avatar skeleton"></div>
          <div class="convo-skeleton-body">
            <div class="convo-skeleton-line convo-skeleton-name skeleton"></div>
            <div class="convo-skeleton-line convo-skeleton-preview skeleton"></div>
          </div>
        </div>`;
      col.innerHTML = skeletonItem() + skeletonItem() + skeletonItem() + skeletonItem();
    }
    return; // Don't overwrite skeleton with empty state — wait for real data
  }
  // ---

  // New matches row (hidden while searching, and when there are no matches)
  const matchesRow = document.getElementById('chatsNewMatchesRow');
  const matchesSection = document.getElementById('chatsNewMatchesSection');
  if (matchesRow) {
    const show = matchedUsers.length > 0 && !filterQuery;
    if (matchesSection) matchesSection.hidden = !show;
    matchesRow.innerHTML = show ? newMatchesTilesHtml() : '';
  }

  // Conversations list in inbox
  const col = document.getElementById('chatsConvoList');
  if (!col) return;

  if (matchedUsers.length === 0) {
    col.innerHTML = officialRowHtml(filterQuery || '') + `
      <div class="empty">
        <svg class="i" aria-hidden="true"><use href="#i-message-circle"/></svg>
        <div class="empty-title">No chats with matches yet</div>
        <p class="empty-text">When you match with someone, you can message them here.</p>
        <button type="button" class="btn btn-primary" onclick="switchTab('discovery')">Go to Discover</button>
      </div>`;
    return;
  }

  const unarchivedUsers = matchedUsers.filter(u => !archivedChatIds.has(u.id));
  const archivedCount = matchedUsers.filter(u => archivedChatIds.has(u.id)).length;

  let archivedBannerHtml = '';
  if (archivedCount > 0 && !filterQuery) {
    archivedBannerHtml = `
      <button type="button" class="convo-archived-row" onclick="openArchivedChatsModal()">
        <svg class="i" aria-hidden="true"><use href="#i-archive"/></svg>
        <span class="convo-archived-label">Archived</span>
        <span class="count-badge count-badge-quiet">${archivedCount}</span>
        <svg class="i" aria-hidden="true"><use href="#i-chevron-right"/></svg>
      </button>`;
  }

  const listToRender = (filterQuery ? matchedUsers : unarchivedUsers).slice()
    .sort((a, b) => (pinnedChatIds.has(String(b.id)) ? 1 : 0) - (pinnedChatIds.has(String(a.id)) ? 1 : 0));
  // The official Hook Me by Sam chat isn't pinned: like any chat (and WhatsApp's official
  // account), it sits by the time of its newest message.
  const officialRow = officialRowHtml(filterQuery || '');
  const officialAt = officialLatestAt();
  const rows = [];
  let officialPlaced = !officialRow;
  for (const u of listToRender) {
    if (!officialPlaced && !pinnedChatIds.has(String(u.id)) && officialAt >= getLatestChatTimestamp(u)) { rows.push(officialRow); officialPlaced = true; }
    const html = _buildConvoItemHtml(u, filterQuery || '');
    if (html) rows.push(html);
  }
  if (!officialPlaced) rows.push(officialRow);

  if (rows.length === 0 && !archivedBannerHtml) {
    col.innerHTML = officialRowHtml(filterQuery || '') + `
      <div class="empty">
        <svg class="i" aria-hidden="true"><use href="#i-search"/></svg>
        <div class="empty-title">${filterQuery ? 'No conversations match your search' : 'Nothing here'}</div>
      </div>`;
  } else {
    col.innerHTML = archivedBannerHtml + rows.join('');
  }
}

// ==========================================================
// OFFICIAL "Hook Me by Sam" CHANNEL
// A verified, read-only chat pinned at the top of Messages. The team posts announcements
// (safety tips, new features, offers) from the admin page; members can read but not reply,
// so nobody can pretend to be Hook Me in it.
// ==========================================================
// `var` (not const/let): start-up code can call these before this part of the file has run.
var OFFICIAL_WELCOME = {
  id: 'welcome', createdAt: 1,
  title: 'Welcome to Hook Me by Sam 👋',
  body: 'This is our official chat. We’ll post safety tips, new features and offers here.\n\nStaying safe:\n• Never send money, airtime or gift cards to someone you haven’t met.\n• Meet in a public place and tell a friend where you’re going.\n• Report anyone who makes you uncomfortable: open the chat, tap ⋮, then Report.\n\nWe will never ask for your password, codes or bank details. Anyone who does is not us.',
  ctaLabel: 'Get verified', ctaAction: 'verify'
};
var _official = { items: [], loadedAt: 0 };
function _officialKey(name) {
  const uid = typeof resolveCacheUid === 'function' ? resolveCacheUid() : null;
  return getScopedStorageKey(name, uid || 'guest');
}
function officialItems() {
  if (!_official) _official = { items: [], loadedAt: 0 };
  const list = (_official.items || []).slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  return OFFICIAL_WELCOME ? [OFFICIAL_WELCOME, ...list] : list;
}
function officialLastRead() {
  try { return Number(localStorage.getItem(_officialKey('official_read')) || 0); } catch (_) { return 0; }
}
// Time of the newest official message (the built-in welcome counts as very old).
function officialLatestAt() {
  return Math.max(0, ...officialItems().map(a => Number(a.createdAt) || 0));
}
function officialUnreadCount() {
  const read = officialLastRead();
  return officialItems().filter(a => (a.createdAt || 0) > read).length;
}
function restoreOfficial() {
  try {
    const saved = JSON.parse(localStorage.getItem(_officialKey('official')) || 'null');
    if (saved && Array.isArray(saved.items)) _official = { items: saved.items, loadedAt: 0 };
  } catch (_) {}
  try { updateMatchesNotificationBadge(); } catch (_) {}
}
async function refreshOfficial(force = false) {
  if (!_official) _official = { items: [], loadedAt: 0 };
  if (!_official.items.length) restoreOfficial();
  if (!force && Date.now() - _official.loadedAt < 60 * 1000) return;
  if (typeof isRealUserLoggedIn === 'function' && !isRealUserLoggedIn()) return;
  if (typeof BACKEND_URL === 'undefined' || typeof getBackendAuthHeaders !== 'function') return;
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(`${BACKEND_URL}/announcements`, { headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) return;
    const before = JSON.stringify(_official.items);
    _official = { items: Array.isArray(data.items) ? data.items : [], loadedAt: Date.now() };
    try { localStorage.setItem(_officialKey('official'), JSON.stringify({ items: _official.items })); } catch (_) {}
    if (JSON.stringify(_official.items) !== before) {
      if (appState.currentScreen === 'chatsList' && typeof renderChatsInbox === 'function') renderChatsInbox();
      if (document.getElementById('officialScreen')) renderOfficialThread();
      updateMatchesNotificationBadge();
    }
  } catch (_) {}
}
window.refreshOfficial = refreshOfficial;

function officialRowHtml(filterQuery) {
  const items = officialItems();
  if (!items.length) return '';
  const last = items[items.length - 1];
  const name = 'Hook Me by Sam';
  if (filterQuery) {
    const q = filterQuery.toLowerCase();
    if (!name.toLowerCase().includes(q) && !items.some(a => `${a.title} ${a.body}`.toLowerCase().includes(q))) return '';
  }
  const unread = officialUnreadCount();
  const preview = (last.title || last.body || '').replace(/\s+/g, ' ').slice(0, 120);
  let when = '';
  if (last.createdAt > 1) {
    const d = new Date(last.createdAt), now = new Date();
    when = d.toDateString() === now.toDateString() ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  }
  return `<button type="button" class="convo-item convo-official${unread ? ' is-unread' : ''}" onclick="openOfficialChannel()" aria-label="Hook Me by Sam, official account${unread ? `, ${unread} new` : ''}">
      <span class="convo-official-avatar" aria-hidden="true"><img src="/icons/icon-192.png" alt=""></span>
      <span class="convo-official-body">
        <span class="convo-official-top"><b>${name}</b><svg class="i convo-official-badge" aria-label="Official"><use href="#i-badge-check"/></svg><span class="convo-official-time">${escHtml(when)}</span></span>
        <span class="convo-official-bottom"><span class="convo-official-preview">${escHtml(preview)}</span>${unread ? `<span class="count-badge">${unread}</span>` : ''}</span>
      </span>
    </button>`;
}

function runOfficialAction(action, url) {
  closeOfficialChannel();
  if (action === 'verify' && typeof openPhotoVerification === 'function') return openPhotoVerification();
  if (action === 'upgrade' && typeof openPaywall === 'function') return openPaywall('announcement');
  if (action === 'invite' && typeof openInviteSheet === 'function') return openInviteSheet();
  if (action === 'discover' && typeof switchTab === 'function') return switchTab('discovery');
  if (action === 'profile') return showScreen('profile');
  if (action === 'url' && /^https:\/\//.test(url || '')) window.open(url, '_blank', 'noopener');
}
window.runOfficialAction = runOfficialAction;

function renderOfficialThread() {
  const list = document.querySelector('#officialScreen .official-thread');
  if (!list) return;
  let lastDay = '';
  list.innerHTML = officialItems().map(a => {
    const t = a.createdAt > 1 ? new Date(a.createdAt) : null;
    const day = t ? t.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
    const sep = day && day !== lastDay ? `<div class="official-day"><span>${escHtml(day)}</span></div>` : '';
    if (day) lastDay = day;
    const time = t ? t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
    return `${sep}<article class="official-card">
        <div class="official-from">Hook Me by Sam <svg class="i" aria-hidden="true"><use href="#i-badge-check"/></svg></div>
        ${a.imageUrl ? `<img class="official-img" src="${escHtml(mediaUrl(a.imageUrl, 'card'))}" alt="" loading="lazy">` : ''}
        ${a.title ? `<h3>${escHtml(a.title)}</h3>` : ''}
        <p>${escHtml(a.body || '')}</p>
        ${time ? `<span class="official-time">${escHtml(time)}</span>` : ''}
        ${a.ctaAction && a.ctaLabel ? `<button type="button" class="official-cta" data-action="${escHtml(a.ctaAction)}" data-url="${escHtml(a.ctaUrl || '')}">${escHtml(a.ctaLabel)}</button>` : ''}
      </article>`;
  }).join('');
}

function openOfficialChannel() {
  document.getElementById('officialScreen')?.remove();
  const ov = document.createElement('div');
  ov.id = 'officialScreen';
  ov.className = 'official-screen';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', 'Hook Me by Sam, official account');
  ov.innerHTML = `<header class="official-head">
      <button type="button" class="btn btn-icon btn-ghost" data-act="close" aria-label="Back"><svg class="i" aria-hidden="true"><use href="#i-arrow-left"/></svg></button>
      <span class="convo-official-avatar" aria-hidden="true"><img src="/icons/icon-192.png" alt=""></span>
      <span class="official-head-text"><b>Hook Me by Sam <svg class="i convo-official-badge" aria-hidden="true"><use href="#i-badge-check"/></svg></b><span>Official account</span></span>
    </header>
    <div class="official-thread" aria-live="polite"></div>
    <footer class="official-foot">Only Hook Me by Sam can send messages</footer>`;
  (document.querySelector('.app-shell') || document.body).appendChild(ov);
  renderOfficialThread();
  const thread = ov.querySelector('.official-thread');
  // Open at the newest message, also once pictures have loaded and changed the height.
  const toEnd = () => { thread.scrollTop = thread.scrollHeight; };
  requestAnimationFrame(toEnd);
  thread.querySelectorAll('img').forEach(img => img.addEventListener('load', toEnd, { once: true }));
  ov.addEventListener('click', (e) => {
    if (e.target.closest('[data-act="close"]')) return closeOfficialChannel();
    const cta = e.target.closest('.official-cta');
    if (cta) runOfficialAction(cta.dataset.action, cta.dataset.url);
  });
  // Opened = read.
  const newest = Math.max(...officialItems().map(a => a.createdAt || 0));
  try { localStorage.setItem(_officialKey('official_read'), String(newest)); } catch (_) {}
  updateMatchesNotificationBadge();
  if (typeof renderChatsInbox === 'function') renderChatsInbox();
  // Registered like every other page on top, so Android Back closes it instead of the app.
  dialogOpened(ov, { close: closeOfficialChannel });
  refreshOfficial(true);
}
function closeOfficialChannel() {
  const ov = document.getElementById('officialScreen');
  if (!ov) return;
  dialogClosed(ov);
  ov.remove();
}
window.openOfficialChannel = openOfficialChannel;
window.closeOfficialChannel = closeOfficialChannel;
setInterval(() => { if (!document.hidden) refreshOfficial(); }, 10 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshOfficial(); });

// ==========================================================
// NUDITY PROTECTION (on this phone)
// Photos you receive in chats and stories are checked on your phone with an open-source
// model (NSFWJS, MIT). A photo that looks explicit is blurred with "May contain nudity ·
// Tap to view", so you choose whether to look, like Bumble's Private Detector. Nothing is
// sent anywhere for this. Profile photos are also checked on the server before they're shown.
// ==========================================================
var NSFW_BLUR_AT = 0.5;      // chats/stories: blur (cheap to undo)
var NSFW_BLOCK_AT = 0.7;     // posting a story: refuse
var NSFW_CACHE_KEY = 'hmbs_nsfw_v1';
var _nsfwModelPromise = null;
function nsfwBlurEnabled() { try { return localStorage.getItem('hmbs_blur_explicit') !== '0'; } catch (_) { return true; } }
function setNsfwBlurEnabled(on) {
  try { localStorage.setItem('hmbs_blur_explicit', on ? '1' : '0'); } catch (_) {}
  const sw = document.getElementById('toggleBlurExplicit'); if (sw) sw.checked = on;
  if (!on) document.querySelectorAll('.nsfw-blurred, .nsfw-checking').forEach(el => el.classList.remove('nsfw-blurred', 'nsfw-checking'));
  else scanForExplicitPhotos(document);
}
window.setNsfwBlurEnabled = setNsfwBlurEnabled;
function _nsfwKey(url) { let h = 0; const s = String(url); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h) + ':' + s.length; }
function _nsfwCache() { try { return JSON.parse(localStorage.getItem(NSFW_CACHE_KEY) || '{}') || {}; } catch (_) { return {}; } }
function nsfwCachedScore(url) { const v = _nsfwCache()[_nsfwKey(url)]; return typeof v === 'number' ? v : null; }
function _nsfwRemember(url, score) {
  const c = _nsfwCache(); c[_nsfwKey(url)] = Math.round(score * 1000) / 1000;
  const keys = Object.keys(c); if (keys.length > 400) keys.slice(0, keys.length - 400).forEach(k => delete c[k]);
  try { localStorage.setItem(NSFW_CACHE_KEY, JSON.stringify(c)); } catch (_) {}
}
function loadNsfwModel() {
  if (_nsfwModelPromise) return _nsfwModelPromise;
  _nsfwModelPromise = (async () => {
    if (!window.tf) {
      await new Promise((resolve, reject) => {
        const sc = document.createElement('script');
        sc.src = '/vendor/tfjs/tf.es2017.min.js'; sc.async = true; sc.onload = resolve; sc.onerror = () => reject(new Error('tfjs'));
        document.head.appendChild(sc);
      });
    }
    const tf = window.tf;
    try { await tf.setBackend('webgl'); } catch (_) { await tf.setBackend('cpu'); }
    await tf.ready();
    const model = await tf.loadLayersModel('/vendor/nsfw/model.json');
    tf.tidy(() => model.predict(tf.zeros([1, 224, 224, 3])));
    return { tf, model };
  })().catch((e) => { _nsfwModelPromise = null; throw e; });
  return _nsfwModelPromise;
}
// Porn + Hentai probability for a photo (0 to 1).
async function nsfwScore(url) {
  const cached = nsfwCachedScore(url);
  if (cached !== null) return cached;
  // Never leave a photo blurred because the check is slow or the model can't load: give up after 12s.
  const { tf, model } = await Promise.race([
    loadNsfwModel(),
    new Promise((_, reject) => setTimeout(() => reject(new Error('nsfw timeout')), 12000))
  ]);
  const img = await new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error('image timeout')), 8000);
    const i = new Image();
    if (!/^(data:|blob:)/.test(url)) i.crossOrigin = 'anonymous';
    i.onload = () => resolve(i); i.onerror = () => reject(new Error('image'));
    i.src = url;
  });
  const out = tf.tidy(() => model.predict(tf.expandDims(tf.image.resizeBilinear(tf.div(tf.cast(tf.browser.fromPixels(img), 'float32'), 255), [224, 224], true), 0)));
  const p = await out.data(); out.dispose();
  const score = (p[1] || 0) + (p[3] || 0); // Hentai + Porn
  _nsfwRemember(url, score);
  return score;
}
window.nsfwScore = nsfwScore;

function _revealedSet() { try { return new Set(JSON.parse(sessionStorage.getItem('hmbs_nsfw_revealed') || '[]')); } catch (_) { return new Set(); } }
function _rememberRevealed(url) { const s = _revealedSet(); s.add(_nsfwKey(url)); try { sessionStorage.setItem('hmbs_nsfw_revealed', JSON.stringify([...s].slice(-200))); } catch (_) {} }
function _blurBox(box, url) {
  box.classList.remove('nsfw-checking');
  if (_revealedSet().has(_nsfwKey(url))) return;
  box.classList.add('nsfw-blurred');
  if (!box.querySelector('.nsfw-cover') && !(box.parentElement && box.parentElement.querySelector(':scope > .nsfw-cover'))) {
    const cover = document.createElement('button');
    cover.type = 'button';
    cover.className = 'nsfw-cover';
    cover.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-eye-off"/></svg><b>May contain nudity</b><span>Tap to view</span>';
    cover.addEventListener('click', (e) => {
      e.stopPropagation(); e.preventDefault();
      box.classList.remove('nsfw-blurred'); cover.remove(); _rememberRevealed(url);
    });
    // A photo element gets the cover inside it; a background-image element (story) next to it,
    // so the cover itself isn't blurred.
    (box.querySelector('img, video') ? box : (box.parentElement || box)).appendChild(cover);
  }
}
// Check every received photo in an area of the page (chat thread, story viewer).
function scanForExplicitPhotos(root) {
  if (!nsfwBlurEnabled() || !root) return;
  root.querySelectorAll('.msg-image-card-container.received img.msg-chat-img:not([data-nsfw])').forEach(img => {
    const url = img.currentSrc || img.src;
    const box = img.closest('.msg-image-wrap');
    if (!url || !box) return;
    img.dataset.nsfw = '1';
    const cached = nsfwCachedScore(url);
    if (cached !== null) { if (cached >= NSFW_BLUR_AT) _blurBox(box, url); return; }
    box.classList.add('nsfw-checking');   // soft blur for the moment it takes
    nsfwScore(url).then(score => { if (score >= NSFW_BLUR_AT) _blurBox(box, url); else box.classList.remove('nsfw-checking'); })
      .catch(() => box.classList.remove('nsfw-checking')); // can't check: show it (reports still work)
  });
}
window.scanForExplicitPhotos = scanForExplicitPhotos;
(function watchChatForPhotos() {
  const start = () => {
    const el = document.getElementById('chatMessages');
    if (!el) return;
    let t = null;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => scanForExplicitPhotos(el), 60); }).observe(el, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

function filterChatsInbox(query) {
  renderChatsInbox(query);
}


// ==========================================================
// CHAT
// ==========================================================

let activeRealtimeListener = null;

// ==========================================================
// FULL UNICODE EMOJIS (Categorized WhatsApp/iOS Style)
// ==========================================================
const CATEGORIZED_EMOJIS = {
  smileys: [
    '😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','😉','😊','😇','🥰','😍','🤩',
    '😘','😗','😚','😙','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🫢','🫣','🤫','🤔',
    '🫡','🤐','🤨','😐','😑','😶','🫥','😏','😒','🙄','😬','😮‍💨','🤥','🫨','😌','😔',
    '😪','🤤','😴','😷','🤒','🤕','🤢','🤮','🤧','🥵','🥶','🥴','😵','😵‍💫','🤯','🤠',
    '🥳','🥸','😎','🤓','🧐','😕','🫤','😟','🙁','😮','😯','😲','😳','🥺','🥹','😦',
    '😧','😨','😰','😥','😢','😭','😱','😖','😣','😞','😓','😩','😫','🥱','😤','😡',
    '😠','🤬','😈','👿','💀','☠️','💩','🤡','👻','👽','🤖','😺','😸','😹','😻','😼',
    '😽','🙀','😿','😾'
  ],
  gestures: [
    '👋','🤚','🖐️','✋','🖖','🫱','🫲','🫸','🫷','👌','🤌','🤏','✌️','🤞','🫰','🤟',
    '🤘','🤙','👈','👉','👆','🖕','👇','☝️','🫵','👍','👎','✊','👊','🤛','🤜','👏',
    '🙌','🫶','👐','🤲','🤝','🙏','✍️','💅','🤳','💪','🦾','🦿','🦵','🦶','👂','🦻',
    '👃','🧠','🫀','🫁','🦷','🦴','👀','👁️','👅','👄','🫦'
  ],
  love: [
    '❤️','🩷','🧡','💛','💚','💙','🩵','💜','🤎','🖤','🩶','🤍','💔','❤️‍🔥','❤️‍🩹','❣️',
    '💕','💞','💓','💗','💖','💘','💝','💟','💌','🫀','💋','🫂','👩‍❤️‍👨','👩‍❤️‍👩','👨‍❤️‍👨','👩‍❤️‍💋‍👨',
    '💏','💑','💍','💎','💐','🌹','🥀','🌺','🌸','🌼','🌻','🌷','🪷','💮','🪻','✨',
    '💫','⭐','🌟','🔥'
  ],
  animals: [
    '🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐻‍❄️','🐨','🐯','🦁','🐮','🐷','🐽','🐸',
    '🐵','🙈','🙉','🙊','🐒','🐔','🐧','🐦','🐤','🦆','🦅','🦉','🦇','🐺','🐗','🐴',
    '🦄','🐝','🪱','🐛','🦋','🐌','🐞','🐜','🪲','🦟','🦗','🕷️','🦂','🐢','🐍','🦎',
    '🐙','🦑','🦐','🦞','🦀','🐡','🐠','🐟','🐬','🐳','🐋','🦈','🐊','🐅','🐆','🦓',
    '🦍','🦧','🐘','🦛','🦏','🐪','🦒','🦘','🐎','🐖','🐑','🐐','🦌','🐕','🐩','🐈'
  ],
  food: [
    '🍏','🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍈','🍒','🍑','🥭','🍍','🥥',
    '🥝','🍅','🥑','🥦','🥒','🌶️','🌽','🥕','🥔','🥐','🥖','🍞','🥨','🥯','🧀','🥚',
    '🍳','🥞','🧇','🥓','🍗','🍖','🌭','🍔','🍟','🍕','🥪','🌮','🌯','🥗','🍲','🍛',
    '🍜','🍝','🍣','🍱','🥟','🍤','🍙','🍚','🍘','🍢','🍡','🍧','🍨','🍦','🎂','🍰',
    '🧁','🥧','🍫','🍬','🍭','🍮','🍩','🍪','🥜','🍯','🥛','☕','🍵','🧃','🥤','🧋',
    '🍺','🍻','🥂','🍷','🥃','🍸','🍹','🍾'
  ],
  activities: [
    '⚽','🏀','🏈','⚾','🥎','🎾','🏐','🏉','🥏','🎱','🪀','🏓','🏸','🏒','🏑','🥍',
    '🏏','🪃','🥅','⛳','🪁','🏹','🎣','🤿','🥊','🥋','🎽','🛹','🛼','🛷','⛸️','🥌',
    '🎿','⛷️','🏂','🪂','🏋️','🤼','🤸','🤺','⛹️','🤾','🧗','🧘','🏄','🏊','🤽','🚣',
    '🚴','🚵','🏆','🥇','🥈','🥉','🎯','🎮','🎲','🎳','🚗','🚕','✈️','🚀','🏖️','🏝️'
  ],
  objects: [
    '⌚','📱','📲','💻','⌨️','🖥️','🖨️','🖱️','🕹️','💾','💿','📼','📷','📸','📹','🎥',
    '📽️','📞','☎️','📺','📻','🎙️','⏱️','⏰','🕰️','⏳','📡','🔋','🔌','💡','🔦','🕯️',
    '💸','💵','💶','💷','🪙','💰','💳','💎','⚖️','🪜','🧰','🔧','🔨','🛠️','🪚','🔩',
    '⚙️','🧱','⛓️','🧲','💣','🧨','🔪','🗡️','⚔️','🛡️','🚬','⚰️','🔮','🧿','💈','🔬'
  ],
  symbols: [
    '❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖',
    '💘','💝','💟','☮️','✝️','☪️','🕉️','☸️','✡️','🔯','🕎','☯️','☦️','🛐','⛎','♈',
    '♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓','🆔','💯','💢','♨️','❗','❕',
    '❓','❔','‼️','⁉️','⚠️','🔱','⚜️','🔰','♻️','✅','❌','⭕','🛑','⛔','🚫','🌐',
    'Ⓜ️','💤','🏧','🚾','♿','🅿️','📶','🈁','🆖','🆗','🆙','🆒','🆕','🆓','🔢','🔟'
  ]
};

// Rich English keyword search mapping for full interactive emoji search
const EMOJI_KEYWORDS = {
  '😀': 'grinning face happy smile laugh teeth joyful cheerful',
  '😃': 'smiling face open mouth joyful happy haha cheerful',
  '😄': 'smiling face eyes open smile happy haha joy',
  '😁': 'beaming face grinning smile eye teeth happy',
  '😆': 'laughing squinteyed face haha lol funny hilarious rofl',
  '😅': 'sweat smile phew whew nervous relief awkward laughing',
  '🤣': 'rolling on the floor laughing rofl lol haha funny hilarious dead',
  '😂': 'face with tears of joy crying laughing lol haha fun hilarious dead',
  '🙂': 'slightly smiling face smile fine happy ok chill',
  '🙃': 'upside-down face sarcastic ironic silly crazy goofy',
  '😉': 'winking face wink flirt secret cheeky teasing playful',
  '😊': 'smiling blush face warm happy kind sweet love gentle',
  '😇': 'halo angel innocent blessed saint holy good pure',
  '🥰': 'smiling face hearts love romantic in love crush sweet adored',
  '😍': 'heart eyes romantic love crush amazing gorgeous attractive obsessed',
  '🤩': 'star-struck excited wow amazed celebrity stunned stars impressed',
  '😘': 'blowing kiss romance love mwah pout lips flirt date',
  '😗': 'kissing face kiss sweet flirt whistle tender',
  '😚': 'kissing closed eyes blush sweet tender affection love',
  '😙': 'kissing smiling eyes kiss love sweet happy friendly',
  '😋': 'yum delicious tasty food licking lips savoring hungry yummy',
  '😛': 'tongue out cheeky silly playful teasing joke',
  '😜': 'winking tongue playful crazy joke silly funny wacky',
  '🤪': 'zany face goofy crazy wild silly eccentric psycho funny',
  '😝': 'squinting tongue cheeky silly joke hilarious prank',
  '🤑': 'money mouth rich cash dollar bag wealthy green gold profit',
  '🤗': 'hugging face hugs hug embrace welcome friendly warm cuddle',
  '🤭': 'hand over mouth giggle oops teehee secret chuckle covert',
  '🫢': 'face open eyes hand over mouth shock surprise gasp ooh',
  '🫣': 'peeking eye scared nervous look shy peekaboo curious',
  '🤫': 'shushing face quiet shh hush silence secret whisper silent',
  '🤔': 'thinking face think wonder curious ponder hmm idea puzzle consider',
  '🫡': 'saluting face salute respect yes sir honor military ok understood',
  '🤐': 'zipper mouth shut secret quiet silenced silence silent hush secret',
  '🤨': 'raised eyebrow skeptic suspicious doubt really sure hmm suspicious',
  '😐': 'neutral face poker face blank meh emotionless straight face',
  '😑': 'expressionless face deadpan meh annoyed bored tired speechless',
  '😶': 'face without mouth mute silent speechless blank quiet invisible',
  '🫥': 'dotted line face invisible disappear hidden ghosted introverted vanished',
  '😏': 'smirking smirk cheeky flirt smug sly sensual provocative naughty',
  '😒': 'unamused face bored annoyed unimpressed side eye whatever grumpy',
  '🙄': 'rolling eyes eye roll whatever annoyed bored duh exasperated dismissive',
  '😬': 'grimacing grimace awkward cringe nervous tension yikes teeth oops',
  '😮‍💨': 'face exhaling sigh relief tired exhausted puff breath whew',
  '🤥': 'lying face pinocchio lie fake dishonest truth deceit nose long',
  '🫨': 'shaking face quake shock vibration dizzy tremble terrified tremor',
  '😌': 'relieved face calm peace relaxed zen content mindful serene smooth',
  '😔': 'pensive face sad regretful sorry down dejected melancholy depressed sorrow',
  '😪': 'sleepy tired snot bubble nap fatigue exhausted resting droopy',
  '🤤': 'drooling drool crave hungry tasty yummy asleep thirst appetizing',
  '😴': 'sleeping sleep snoring zzz tired bed dream slumber night rest',
  '😷': 'face mask sick illness doctor medical covid virus cold flu quarantine',
  '🤒': 'thermometer ill sick fever hospital health unwell temperature disease',
  '🤕': 'head bandage injured hurt accident ache concussion pain wound hospital',
  '🤢': 'nauseated vomit sick disgust gross yuck green ill puking nauseous',
  '🤮': 'vomiting puke throw up gross disgust sick ill barf regurgitate',
  '🤧': 'sneezing sneeze tissue allergies cold flu sick bless you tissue runny',
  '🥵': 'hot face sweating red heat summer dehydration thirsty spicy sunburn fever',
  '🥶': 'cold face freezing blue ice frost shivering winter cold hypothermia',
  '🥴': 'woozy drunk tipsy dizzy high disoriented spinning hangover wasted hammered',
  '😵': 'dizzy dead stunned unconscious knocked out faint stars shock ko',
  '😵‍💫': 'face spiral eyes hypnotic dizzy confused vertigo spinning trance illusion',
  '🤯': 'exploding head mind blown shock stunned wow unbelievable crazy insane boom',
  '🤠': 'cowboy hat yeehaw western sheriff texas cool fun rodeo',
  '🥳': 'partying face party celebrate birthday celebration confetti hat trumpet yay',
  '🥸': 'disguised glasses mustache detective undercover incognito funny spy disguise',
  '😎': 'sunglasses cool stylish shades confidence dope awesome chill rad boss',
  '🤓': 'nerd face smart geek glasses brainy intelligent scholar study coder tech',
  '🧐': 'monocle classy inquisitive curious inspect detective examine rich posh formal',
  '😕': 'confused face puzzle uncertain puzzled lost unsure question doubtful',
  '🫤': 'diagonal mouth unsure skeptic meh hesitant ambivalent shrug so-so',
  '😟': 'worried face worry anxious concern trouble nervous apprehension unease',
  '🙁': 'slightly frowning face unhappy sad disappointed gloom bummed glum',
  '😮': 'open mouth wow surprise shock gasp amazed whoa',
  '😯': 'hushed face surprise wow quiet startled dumbfounded stunned speech',
  '😲': 'astonished face stunned shocked amazed incredible oh my god whoa speechless',
  '😳': 'flushed blushing red shock embarrassed shy stunned nervous flustered',
  '🥺': 'pleading face puppy eyes please beg cute sad help forgive mercy',
  '🥹': 'holding back tears emotional proud touched gratitude grateful watery cry tearful',
  '😦': 'frowning face open mouth gasp shock scared dismay startled',
  '😧': 'anguished face pain sorrow agony grief terrified stressed shocked',
  '😨': 'fearful face scared frightened anxiety panic afraid horror terrified',
  '😰': 'anxious sweat cold sweat nervous dread worry stress panic frightened',
  '😥': 'sad relieved sweat whew close call disappointment pity nervous tears',
  '😢': 'crying cry tear sad sorrow weeping weep unhappy mourn depressed grief',
  '😭': 'loudly crying sobbing weeping tear despair heartbroken waah devastation bawl tears',
  '😱': 'screaming fear scream horror scared shocked terror home alone scream shout',
  '😖': 'confounded face frustrated annoyed painful struggling helpless cringe twitch',
  '😣': 'persevering face endure struggle trying hard pain distress effort stubborn',
  '😞': 'disappointed sad dejected let down depressed sorrow low disappointed',
  '😓': 'downcast sweat defeated tired stressed exhausted depressed bummed',
  '😩': 'weary face tired frustrated exhausted fed up helpless done tired',
  '😫': 'tired face exhausted weary whine groan frustrated sleepy bedtime drained',
  '🥱': 'yawning yawn sleepy bored tired bedtime waking fatigue yawn',
  '😤': 'triumph huff proud steaming angry fume arrogant determined snort puff',
  '😡': 'pouting angry red rage mad furious annoyed fury wrath irritated rage',
  '😠': 'angry face mad irritated furious annoyance temper grumpy pissed upset',
  '🤬': 'cursing swearing swear profanity expletive censor mad angry rage rage',
  '😈': 'smiling devil horns evil mischievous naughty bad cheeky devil demon',
  '👿': 'angry imp devil purple horned demon angry mad vicious evil wicked',
  '💀': 'skull dead skeleton death rip dying dying laughing rofl funny skeleton dead',
  '☠️': 'skull crossbones poison danger danger toxic pirate deadly death hazard',
  '💩': 'poop poo crap turd silly stinky bathroom dump funny pile stool',
  '🤡': 'clown circus joke fool foolish goofy scary funny circus joker clown',
  '👻': 'ghost spooky halloween booo phantom haunt spirit silly creepy haunt',
  '👽': 'alien extraterrestrial ufo space sci-fi martian invader galaxy cosmos',
  '🤖': 'robot bot artificial intelligence cyber tech android machine ai future',
  '😺': 'cat smiling grin kitten meow pet animal happy cheerful feline',
  '😸': 'cat grinning eyes kitty meow funny haha pet animal feline laugh',
  '😹': 'cat tears joy laughing crying cat lol haha meow hilarious rofl',
  '😻': 'cat heart eyes love romance crush cat kitten sweet adoration beauty',
  '😼': 'cat wry smirk sly mischievous cat meow smug feline sarcastic',
  '😽': 'cat kissing kiss affection romance cat pet tender mwah',
  '🙀': 'cat weary scream shocked terror scared cat surprise startled ooh',
  '😿': 'crying cat tear sad kitten mourn grief weep meow teardrop unhappy',
  '😾': 'pouting cat mad angry furious grumpy irritated cat pissed grumpy',
  '👋': 'waving hand wave hello hi goodbye bye greeting see ya ciao hey',
  '🤚': 'raised back of hand stop wait halt high five five backhand pause',
  '🖐️': 'hand splayed five fingers stop high five greeting open talk to hand',
  '✋': 'raised hand stop halt high five wait pause greeting permission highfive',
  '🖖': 'vulcan salute spock star trek live long and prosper sci-fi alien nerd',
  '🫱': 'rightwards hand reach grab touch offer give hold shake palm',
  '🫲': 'leftwards hand reach offer grab welcome hold receive shake',
  '🫸': 'pushing hand right refuse block stop barrier reject halt shield',
  '🫷': 'pushing hand left refuse push stop halt wait barrier prevent',
  '👌': 'ok hand gesture perfect nice approved zero correct alright got it fine deal',
  '🤌': 'pinched fingers italian chef kiss what do you want gesture mama mia perfection',
  '🤏': 'pinching hand tiny small little bit minute just a bit pinch microscopic',
  '✌️': 'victory hand peace two sign win success celebrate triumph deuces',
  '🤞': 'crossed fingers luck wish hope promise lucky fingers superstition fingerscrossed',
  '🫰': 'hand heart finger heart k-pop love money korean snap saranghae cute',
  '🤟': 'love you gesture sign language ily rock love hand affection peace',
  '🤘': 'sign of the horns rock on heavy metal rock concert party punk devilhorns',
  '🤙': 'call me hand phone shaka hang loose hawaii surf surfer chill aloha',
  '👈': 'backhand index pointing left point that way direction left look here',
  '👉': 'backhand index pointing right point direction right look see this',
  '👆': 'backhand index pointing up look above direction top up ceiling headline',
  '🖕': 'middle finger rude offensive insult f off bird flip rage curse angry',
  '👇': 'backhand index pointing down look below direction bottom down scroll floor',
  '☝️': 'index pointing up finger one attention wait point question listen remark idea',
  '🫵': 'index pointing at viewer you point user target direct blame select chosen',
  '👍': 'thumbs up good like approve yes agree great positive correct awesome perfect ok',
  '👎': 'thumbs down bad dislike disapprove no hate reject wrong negative boo trash',
  '✊': 'raised fist punch power solidarity protest fight strength unity blacklives',
  '👊': 'oncoming fist fist bump punch hit bro brofist strike knuckle boom salute',
  '🤛': 'left-facing fist bump fist fight punch greeting strike touch',
  '🤜': 'right-facing fist bump fist fight punch greeting bro partner strike',
  '👏': 'clapping hands applause bravo praise good job celebrate congrats clap cheers standingovation',
  '🙌': 'raising hands celebrate praise hooray hallelujah cheer huzzah blessing worship yay',
  '🫶': 'heart hands love affection caring cute support couple romance warm love',
  '👐': 'open hands hug butterfly honesty openness care kindness warmth welcome',
  '🤲': 'palms up together pray prayer supplication offering open donate islam charity amen',
  '🤝': 'handshake agreement deal partner business meeting welcome friends agreed shake partner',
  '🙏': 'folded hands please pray thank you namaste gratitude hope blessing apologize thanks mercy',
  '✍️': 'writing hand pen write note test letter author pencil exam document contract',
  '💅': 'nail polish manicure sassy nails glam chic diva nonchalant drama petty polish',
  '🤳': 'selfie camera photo phone picture capture pose snap instagram vlog',
  '💪': 'flexed biceps muscle strong strength fitness gym workout power flex athletic beast',
  '🦾': 'mechanical arm bionic prosthetic robot cyborg prosthetic strong muscle metal',
  '🦿': 'mechanical leg prosthetic limb robot cyborg walking artificial tech runner',
  '🦵': 'leg kick limb foot run walk knee calf hamstring thigh limb human',
  '🦶': 'foot stomp walk kick toes sole barefoot reflexology step pedis sole',
  '👂': 'ear listen hear sound audio eavesdrop hearing acoustic auditory ears hear',
  '🦻': 'ear with hearing aid accessibility deaf hearing impaired listen deaf aid',
  '👃': 'nose smell sniff scent aroma fragrance breathe breathing smell snout',
  '🧠': 'brain smart intelligent mind think psychology neurology genius brainpower memory iq',
  '🫀': 'anatomical heart cardiology cardio medical organ biology beat pulse hospital doctor',
  '🫁': 'lungs respiration respiratory breathing breath medical chest organ oxygen breath covid',
  '🦷': 'tooth teeth dental dentist smile brushing enamel molar dentistry chew bite',
  '🦴': 'bone skeleton anatomy dog treat calcium fossil skull paleontology dogbone',
  '👀': 'eyes look look at see watch glance spying curious wide looking shifty suspicious',
  '👁️': 'eye see look vision watcher sight pupil eyeball look view observe',
  '👅': 'tongue taste lick mouth cheeky silly flavor delicious spit saliva sexy',
  '👄': 'mouth lips kiss sensual lipstick beauty speak talk voice pout red sexy',
  '🫦': 'biting lip flirt nervous anxious sexy attraction anticipation bite kiss desire',
  '❤️': 'red heart love romance passion true love romantic lovers heart sweet classic',
  '🩷': 'pink heart cute love sweet affection pastel girly romantic tender darling',
  '🧡': 'orange heart care friendship warm love autumn sunny energy cozy flame',
  '💛': 'yellow heart joy happiness friendship bright pure sunshine gold warmth friend',
  '💚': 'green heart nature organic environmental eco healing money health life vegan',
  '💙': 'blue heart loyalty trust peace calm friendship water cool ocean deep',
  '🩵': 'light blue heart baby blue sky calm serenity peace soothing fresh aqua',
  '💜': 'purple heart royalty luxury passion magical glam mysterious sweet regal',
  '🤎': 'brown heart chocolate earthy cozy comfort grounding warm autumn coffee',
  '🖤': 'black heart dark grunge emo sorrow mourning chic black rock gothic dead',
  '🩶': 'gray heart silver neutral metal dull cold balanced simple minimal steel',
  '🤍': 'white heart pure innocent clean peace holy angel true serene wedding pure',
  '💔': 'broken heart heartbroken sadness grief pain break up separation dumped alone hurt',
  '❤️‍🔥': 'heart on fire burning passion desire lust flame burning love energy fiery ablaze',
  '❤️‍🩹': 'mending heart healing recovery better bandage repair broken heart convalesce fix',
  '❣️': 'heart exclamation mark exclamation love passion emphatic heart point attention',
  '💕': 'two hearts pink hearts love affection sweetness floating romance crush sweet',
  '💞': 'revolving hearts pink love romance swirling circling mutual bond sweethearts',
  '💓': 'beating heart pulsing heart rate flutter love affection excitement thumping pulse',
  '💗': 'growing heart expanding excitement love adoration affection bigger larger pulse',
  '💖': 'sparkling heart love magic star dazzle glitter shiny glitz cute sparkle shimmer',
  '💘': 'heart with arrow cupid romance struck fall in love valentine crush target arrow',
  '💝': 'heart with ribbon gift love valentine present surprise birthday romance package bow',
  '💟': 'heart decoration square white purple badge ornament love cute sticker',
  '💌': 'love letter envelope message post romance secret admirer note valentine postcard mail',
  '💋': 'kiss mark lips red lipstick romance makeup love sensual sexy smacker mwah',
  '🫂': 'people hugging embrace comfort support love friend hug empathy warm cuddle',
  '👩‍❤️‍👨': 'couple with heart love romance relationship woman man girlfriend boyfriend partners',
  '👩‍❤️‍👩': 'couple with heart lesbian love romance relationship women partners girls',
  '👨‍❤️‍👨': 'couple with heart gay love romance relationship men partners boys',
  '👩‍❤️‍💋‍👨': 'kiss couple love romance woman man kiss lips girlfriend boyfriend date',
  '💏': 'kiss couple romantic kissing lovers intimacy love affair romance date',
  '💑': 'couple love dating partners companion together soulmates romance lovers',
  '💍': 'ring diamond jewelry wedding marriage engage engagement propose promise golden bride',
  '💎': 'gem stone diamond jewelry precious luxury shiny expensive crystal sapphire carat rich',
  '💐': 'bouquet flowers floral gift present valentine wedding romance roses celebration bunch',
  '🌹': 'rose red flower petal romance love beauty valentine date floral scent bloom',
  '🥀': 'wilted flower dying rose dead drooping sad wilt faded grief romance sorrow',
  '🌺': 'hibiscus flower tropical hawaii exotic floral blossom pink bloom spring aloha',
  '🌸': 'cherry blossom sakura flower spring japan bloom floral pink petal petals hanami',
  '🌼': 'blossom flower yellow daisy spring floral nature sunny summer garden cheerful',
  '🌻': 'sunflower yellow sunny flower summer nature floral tall field cheerful bright van gogh',
  '🌷': 'tulip flower spring floral bulb holland amsterdam garden blossom pink petal',
  '🪷': 'lotus flower water lily spiritual buddhism yoga purity zen serenity meditation pond',
  '💮': 'white flower blossom rosette japanese stamp floral sweet cute reward cherry',
  '🪻': 'hyacinth lavender purple flower lilac spring bloom floral fragrant garden bloom',
  '✨': 'sparkles stars magic shiny shine clean glitter shimmer aesthetic glowing new twinkle',
  '💫': 'dizzy star shooting star spark cosmic sparkle swoosh dazzle spin space galaxy',
  '⭐': 'star yellow shiny sky gold stellar favorite rate rating astronomy night review',
  '🌟': 'glowing star bright shining sparkle glow celebration winner champion night burst',
  '🔥': 'fire lit flame hot burn heat campfire trending hype popular cool fire blaze',
  '🐶': 'dog puppy canine pet animal hound friend cute golden bark doggy woof',
  '🐱': 'cat kitten kitty pet animal feline meow purr cute paws whiskers purr',
  '🐭': 'mouse rodent rat animal cheese squeak cute whiskers mousey',
  '🐹': 'hamster pet rodent cute cheeks animal fluff hamster cage',
  '🐰': 'rabbit bunny hare easter cute pet animal carrot hopper ears fluffy',
  '🦊': 'fox wild animal cunning clever orange red fur canine tail vixen',
  '🐻': 'bear grizzly teddy animal brown predator forest roar fur teddybear',
  '🐼': 'panda bear giant bamboo china cute animal zoo black white endangered',
  '🐻‍❄️': 'polar bear arctic white ice cold animal north pole predator snow winter',
  '🐨': 'koala australia eucalyptus marsupial cute animal sleepy bear outback wildlife',
  '🐯': 'tiger head cat predator wild strip animal jungle roar ferocious bengal',
  '🦁': 'lion king head pride savanna predator wild animal roar mane safari simba',
  '🐮': 'cow farm dairy milk beef animal moo agriculture cattle meadow calf',
  '🐷': 'pig snout oink pork bacon farm animal pink mud ham piggy',
  '🐽': 'pig nose snout oink farm animal pork smell sniff truffle',
  '🐸': 'frog toad amphibian green croak ribbit pond lilypad prince kermit',
  '🐵': 'monkey ape primate jungle chimp banana zoo animal playful curious',
  '🙈': 'see no evil monkey shy cover eyes embarrassed ignore secretly look unseen oops',
  '🙉': 'hear no evil monkey ear silence noise deaf loud ignore loud cover',
  '🙊': 'speak no evil monkey secret quiet gossip silent hush whisper mute secret',
  '🐒': 'monkey climbing tail ape primate animal zoo jungle macaque baboon',
  '🐔': 'chicken hen farm bird poultry rooster egg coop cluck fowl livestock',
  '🐧': 'penguin bird antarctica cold ice arctic tuxedo waddle cute flightless',
  '🐦': 'bird avian fly wings sky chirp songbird nature tweet feathers robin',
  '🐤': 'baby chick baby bird yellow cute hatched farm chirp nestling peeper',
  '🦆': 'duck bird quack pond mallard waterfowl feathers lake swimming duckling',
  '🦅': 'eagle bird bald raptor predator america freedom soar hunt fly talon',
  '🦉': 'owl bird nocturnal wise wisdom hoot night raptor eyes forest predator',
  '🦇': 'bat vampire nocturnal cave spooky halloween radar mammal flying wings dracula',
  '🐺': 'wolf howl moon alpha pack canine predator wild dog forest winter lone',
  '🐗': 'boar wild pig hog tusks forest wild aggressive swine hunting',
  '🐴': 'horse head stallion pony equestrian equine ride farm gallop racing mane',
  '🦄': 'unicorn magical fantasy horn rainbow horse magical horse dream fairy myth pony',
  '🐝': 'bee honeybee honey insect bug buzz sting yellow pollen hive queen bumblebee',
  '🪱': 'worm earthworm bug bait soil dirt crawl garden wriggle fishing',
  '🐛': 'caterpillar bug insect larva crawl garden nature metamorphosis butterfly',
  '🦋': 'butterfly wings beautiful insect transformation cocoon blossom nature colorful fly monarch',
  '🐌': 'snail shell slow slime gastropod garden crawl nature escargot spiral mollusk',
  '🐞': 'ladybug insect beetle lucky dots red garden nature aphid bug ladybird',
  '🐜': 'ant insect worker bug colony hill tiny sugar team crawl picnic',
  '🪲': 'beetle bug insect carapace green scarab nature crawl exoskeleton bug',
  '🦟': 'mosquito insect bug malaria bite pest itchy blood swat parasite zika',
  '🦗': 'cricket insect bug grasshopper chirp jump green night lawn noise pest',
  '🕷️': 'spider arachnid web creepy halloween eight legs venom spooky fang crawl tarantula',
  '🦂': 'scorpion arachnid sting venom desert tail dangerous pincers claw pinch scorpio',
  '🐢': 'turtle tortoise reptile shell slow marine ocean swim green reptile terrapin',
  '🐍': 'snake serpent reptile venom cobra viper slither python hiss scales bite serpent',
  '🦎': 'lizard gecko reptile iguana chameleon tail scales desert basking green anole',
  '🐙': 'octopus sea creature ocean tentacle kraken marine eight arms underwater squid cephalopod',
  '🦑': 'squid calamari ocean marine underwater sea monster kraken tentacle sushi tentacles',
  '🦐': 'shrimp prawn seafood crustacean shellfish ocean food tempura scampi jumbo',
  '🦞': 'lobster shellfish seafood red marine crustacean claw butter luxury meal dinner',
  '🦀': 'crab seafood crustacean beach ocean pinch claw cancer zodiac sand crabs',
  '🐡': 'blowfish pufferfish venom fugu spike swell ocean marine aquarium fish poisonous',
  '🐠': 'tropical fish nemo ocean aquarium underwater reef exotic swim coral saltwater',
  '🐟': 'fish seafood swimming river lake lake trout salmon marine ocean tuna cod',
  '🐬': 'dolphin ocean marine mammal intelligent jump swim sea aquarium friend flipper',
  '🐳': 'spouting whale ocean giant spout marine mammal sea sea world blowhole ocean',
  '🐋': 'whale blue whale leviathan giant ocean creature mammal deep sea sea humpback',
  '🦈': 'shark predator jaws ocean teeth fin danger apex marine predator hammerhead',
  '🐊': 'crocodile alligator swamp reptile predator jaws reptile danger teeth scales gator',
  '🐅': 'tiger cat wild predator stripe safari jungle hunter feline bengal roar',
  '🐆': 'leopard cheetah spots safari wild cat fast predator agile feline jaguar',
  '🦓': 'zebra stripes safari africa savanna equine horse zoo black white wild stripes',
  '🦍': 'gorilla ape silverback primate jungle zoo king kong strong primate harambe',
  '🦧': 'orangutan ape primate red hair jungle borneo tree zoo smart primate',
  '🐘': 'elephant trunk ivory tusks giant mammal africa safari zoo memory india herd',
  '🦛': 'hippo hippopotamus river wild safari heavy huge dangerous mammal water behemoth',
  '🦏': 'rhinoceros rhino horn safari africa wild endangered armor animal heavy safari',
  '🐪': 'camel dromedary desert hump egypt nomad caravan ride dry oasis sahara',
  '🦒': 'giraffe tall neck savanna safari africa zoo tall spots yellow leaves wildlife',
  '🦘': 'kangaroo australia pouch hop jump joey marsupial outback roo boxing downunder',
  '🐕': 'dog pet canine domestic best friend loyal hound paws bark tail puppy',
  '🐈': 'cat pet feline kitty domestic meow whiskers purr paws tail kitten',
  '🍏': 'green apple fruit sour granny smith healthy food snack orchard cider organic',
  '🍎': 'red apple fruit sweet healthy food harvest orchard teacher doctor juice sweet',
  '🍐': 'pear fruit sweet healthy juicy orchard fruit green garden food fresh',
  '🍊': 'orange tangerine citrus fruit vitamin c juicy peeled mandarin healthy clementine',
  '🍋': 'lemon citrus sour yellow fruit lemonade slice juice vitamin acidic sour',
  '🍌': 'banana yellow fruit potassium peel monkey snack smoothie tropical ripe healthy',
  '🍉': 'watermelon slice melon summer juicy fruit red seeds picnic refreshing beach',
  '🍇': 'grapes vineyard wine fruit purple bunch fruit wine harvest raisins sweet vineyard',
  '🍓': 'strawberry berry red sweet fruit shortcake jam summer dessert seeds berries',
  '🫐': 'blueberries blueberry berry fruit antioxidant pancakes healthy sweet muffin fresh',
  '🍒': 'cherries cherry pair red fruit sweet dessert topping blossom pie sweet pair',
  '🍑': 'peach fruit juicy sweet fuzzy butt booty dessert summer nectar cobbler ripe',
  '🥭': 'mango tropical fruit juicy sweet orange caribbean asian exotic smooth fruit',
  '🍍': 'pineapple tropical fruit sweet spike colada pizza hawaiian yellow juicy ananas',
  '🥥': 'coconut tropical fruit palm tree milk water pina colada nutty brown island',
  '🥝': 'kiwi fruit fruit fuzzy green slices juicy new zealand healthy tart kiwi',
  '🍅': 'tomato vegetable fruit red salad sauce ketchup salsa pasta garden vine',
  '🥑': 'avocado guacamole toast keto healthy fat green pit salad brunch vegan superfood',
  '🥦': 'broccoli green vegetable tree healthy vegan diet steamed dinner veggie florets',
  '🥒': 'cucumber pickle green vegetable salad crunchy spa gherkin cooling fresh pickle',
  '🌶️': 'hot pepper chili spicy seasoning mexican red spicy burn mexican fire jalapeno',
  '🌽': 'corn on the cob maize sweetcorn harvest vegetable yellow buttery bbq farm popcorn',
  '🥕': 'carrot vegetable orange bunny vitamin root vegetable salad rabbit healthy beta',
  '🥔': 'potato vegetable russet french fries mashed spud potato chips root farm baked',
  '🥐': 'croissant pastry french bakery breakfast buttery flaky bread cafe croissant morning',
  '🍞': 'bread loaf bakery toast sandwich carbs wheat dough sliced breakfast slice crust',
  '🥖': 'baguette french bread loaf long bakery crust sandwich bread crispy bakery paris',
  '🥨': 'pretzel salted snack german bakery twist bavarian beer mustard knot dough oktoberfest',
  '🥯': 'bagel breakfast bakery round cream cheese lox toast bread dough cafe newyork',
  '🧀': 'cheese wedge swiss cheddar gouda dairy mouse yellow snack cracker slice fondue',
  '🍳': 'egg sunny side up frying pan breakfast cooking protein yolk bacon skillet cooked',
  '🥞': 'pancakes hotcakes flapjacks maple syrup butter breakfast stack brunch sweet flapjack',
  '🧇': 'waffle belgian breakfast maple syrup butter dessert grid batter brunch waffle syrup',
  '🥓': 'bacon pork breakfast meat rashers crispy fried strips brunch savory sizzling rashers',
  '🍗': 'chicken poultry leg drumstick fried chicken meat bbq roasted crispy wing kfc',
  '🍖': 'meat on bone roast ribs anime meat primal steak savory prehistoric dinner bbq',
  '🌭': 'hot dog sausage bun frankfurter mustard ketchup fast food bbq baseball snack weiner',
  '🍔': 'hamburger burger cheeseburger fast food beef bun fries diner grill meal patty',
  '🍟': 'french fries chips mcdonalds potato snack fast food salty crispy ketchup sides potato',
  '🍕': 'pizza slice pepperoni cheese italian mozzarella pie fast food delivery slice slice',
  '🥪': 'sandwich lunch deli sub bread turkey lettuce tomato blt snack meal toast',
  '🌮': 'taco mexican street food shell meat salsa fiesta tuesday tortilla lime carne',
  '🌯': 'burrito mexican wrap tortilla beans rice chipotle carnitas lunch dinner wrap',
  '🥗': 'green salad bowl healthy vegetables lettuce vegan diet vegetarian dressing fresh greens',
  '🍿': 'popcorn movie cinema theater snack butter kernel salty corn film entertainment movie',
  '🍜': 'ramen noodles steaming bowl broth chopsticks soup japanese asian comfort meal pho',
  '🍝': 'spaghetti pasta italian bolognese meatball marinara noodles dinner savory tomato carbonara',
  '🍣': 'sushi japanese sashimi salmon tuna rice roll chopsticks wasabi seaweed dinner maki',
  '🍱': 'bento box japanese lunch meal rice dish assortment takeout dinner set boxed',
  '🥟': 'dumpling gyoza potsticker dim sum asian chinese dough meat steamed dipping wonton',
  '🍤': 'fried shrimp tempura prawn seafood crispy breaded japanese sushi appetizer snack',
  '🎂': 'birthday cake celebration frosted party candles dessert sweet bakery slice wish party',
  '🍰': 'shortcake strawberry cake slice dessert bakery sweet bakery pastry dessert berry slice',
  '🧁': 'cupcake frosting muffin dessert sweet bakery birthday treat sprinkles icing party',
  '🥧': 'pie baked apple pie pastry crust thanksgiving dessert slice sweet bakery warm pastry',
  '🍫': 'chocolate bar candy sweet cocoa dessert treat snack milk chocolate cacao sugar choc',
  '🍬': 'candy sweet bonbon wrapper sugary confection halloween treat sugar snack chew sweet',
  '🍭': 'lollipop candy suck sucker swirl colorful sweet confection treat sugar chupa',
  '🍮': 'custard flan pudding dessert caramel sweet japanese bakery soft caramel sauce creme',
  '🍩': 'doughnut donut glazed chocolate sprinkles pastry bakery sweet fried coffee breakfast dunkin',
  '🍪': 'cookie chocolate chip baked bakery sweet treat milk biscuit snack dough crunch chips',
  '🍺': 'beer mug ale lager draft foam pub alcohol bar drink pint cheers brew pint',
  '🍻': 'clinking beer mugs cheers toast pub celebration bar drinks friends toast brew party',
  '🥂': 'clinking glasses champagne toast cheers celebration wedding party sparkling wine cheers',
  '🍷': 'wine glass red wine cabernet vineyard alcohol romance dinner beverage sip grape merlot',
  '🥃': 'tumbler whiskey bourbon scotch on the rocks liquor liquor drink alcohol bar rye',
  '🍸': 'cocktail martini olive lounge alcohol bar drink dry cosmopolitan glass classic gin',
  '🍹': 'tropical drink cocktail tiki beach vacation straw island fruity rum mai tai colada party',
  '🍾': 'bottle popping cork champagne prosecco sparkling wine celebration new year celebrate party bubbly',
  '☕': 'coffee hot beverage cafe espresso latte cappuccino tea morning mug brew roast decaf',
  '🍵': 'teacup tea green tea matcha hot drink beverage herbal zen morning leaves mug oolong',
  '🧋': 'boba bubble tea tapioca pearls milk tea taiwanese straw sweet drink milky sip pearls',
  '🥤': 'cup with straw soda soft drink beverage fast food takeout milkshake iced cup drink',
  '⚽': 'soccer football ball sport goal pitch game kick athlete tournament fifa match premier',
  '🏀': 'basketball hoop court dunk ball nba sport athlete dribble game slam jump basket',
  '🏈': 'american football gridiron nfl superbowl sport touchdown leather ball goal field tailgate',
  '⚾': 'baseball sport bat glove pitch strike ball home run mlb field game catch strike',
  '🎾': 'tennis ball racket court match game sport wimbledon green serve ace volley tournament',
  '🏐': 'volleyball court net beach ball spike sport sand game bump setter rally sand',
  '🥊': 'boxing glove punch fighter bout ring training combat spar bout champion round glove',
  '🥋': 'martial arts uniform karate judo taekwondo black belt dojo fight combat training gi sensei',
  '🛹': 'skateboard skate board skatepark ollie street kickflip grind ride wheels skater tony',
  '🎮': 'video game controller joystick gamepad playstation xbox nintendo gaming gamer arcade play steam',
  '🎲': 'game die dice rolling board game gambling chance casino luck tabletop random roll vegas',
  '🎯': 'bullseye direct hit target dart archery arrow accuracy goal precision score center accurate',
  '🎳': 'bowling pins strike alley sport ball spare lane game roll frame pins strike',
  '🚗': 'car automobile red vehicle drive transportation road auto motor sedan trip engine wheels',
  '🚕': 'taxi cab yellow ride hail uber lyft transport vehicle city fare meter airport cabby',
  '✈️': 'airplane aeroplane flight travel vacation journey wings sky airport airport trip fly boarding',
  '🚀': 'rocket ship space launch shuttle blast off speed to the moon fast starship orbit nasa',
  '🏖️': 'beach umbrella sand ocean sea summer vacation resort tropical sun island shore coast sunny',
  '🏝️': 'desert island solitary palm tree vacation tropical beach sea paradise escape shore castaway',
  '📱': 'mobile phone smartphone cell apple iphone android screen device call text app message dial',
  '💻': 'laptop computer personal macbook pc portable work code program screen keyboard tech laptop',
  '📷': 'camera photo photography picture snapshot lens shutter portrait vintage capture flash shoot',
  '📸': 'camera flash taking photo snapshot picture capture shutter photographer memory selfie lens picture',
  '📹': 'video camera camcorder recording film footage movie broadcast tape recorder visual lens video',
  '🎥': 'movie camera cinema film hollywood recording studio motion picture director cinematography screening theater',
  '💡': 'light bulb idea inspiration think bright electricity lamp energy concept solution invent insight',
  '💸': 'money with wings flying away spent cash dollar lost waste extravagant shopping wealth bill cash',
  '💵': 'dollar banknote paper currency money cash payment purchase greenback bill wallet capital bucks',
  '💰': 'money bag sack wealth rich coins dollars jackpot treasury fortune cash gold profit loot',
  '💳': 'credit card payment visa mastercard debit shopping transaction checkout swipe debt plastic bank purchase',
  '💎': 'gem stone diamond jewel sapphire precious crystal expensive rich sparkly jewelry luxury gem'
};

const SMILEY_SVG = `<svg class="i" aria-hidden="true"><use href="#i-smile"/></svg>`;
const KEYBOARD_SVG = `<svg class="i" aria-hidden="true"><use href="#i-keyboard"/></svg>`;

let currentEmojiCategory = 'recent';

// ==========================================================
// CHAT NAVIGATION & HEADER (WhatsApp Style)
// ==========================================================
// Quietly fetch the newest messages of the top chats in the background, so opening a chat shows
// the whole recent conversation straight away instead of waiting for the network (WhatsApp-style).
// Only chats whose saved copy is behind the match's latest message are fetched, at most a few
// at a time, so this stays light on data and on database reads.
const PREFETCH_CHAT_LIMIT = 8;
const PREFETCH_MESSAGES = 40;
function chatNeedsPrefetch(u) {
  if (!u || !u.id || !u.isRealUser) return false;
  const preview = matchLastMessagePreview(u);
  if (!preview) return false;
  const msgs = conversations[u.id]?.messages || [];
  const real = msgs.filter(m => m && !String(m.id || '').startsWith('remote_'));
  if (real.length === 0) return true;
  const lastLocal = real.reduce((max, m) => Math.max(max, Number(m.timestamp) || 0), 0);
  return preview.at > lastLocal + 2000;
}

function mergePrefetchedMessages(profileId, remoteMsgs) {
  const convo = conversations[profileId] || (conversations[profileId] = { messages: [] });
  const local = Array.isArray(convo.messages) ? convo.messages : [];
  const hadLocal = local.some(m => m && !String(m.id || '').startsWith('remote_'));
  const lastLocal = local.reduce((max, m) => Math.max(max, Number(m?.timestamp) || 0), 0);
  const lastRead = Number(convo.lastReadTimestamp) || 0;
  const byId = new Map();
  local.forEach(m => { if (m) byId.set(String(m.firestoreId || m.id || ('t' + m.timestamp)), m); });
  let added = 0;
  for (const rm of remoteMsgs) {
    const key = String(rm.firestoreId || rm.id);
    if (byId.has(key)) continue;
    // A placeholder made from the match summary ("remote_<time>") stands for this same message.
    let placeholderKey = null;
    for (const [k, lm] of byId) {
      if (!String(lm.id || '').startsWith('remote_') || lm.sender !== rm.sender) continue;
      const near = Math.abs((lm.timestamp || 0) - (rm.timestamp || 0)) < 10000;
      if ((rm.text && rm.text === lm.text) || (!rm.text && near)) { placeholderKey = k; break; }
    }
    const isNewSinceLastSeen = hadLocal && rm.timestamp > Math.max(lastLocal, lastRead);
    const placeholder = placeholderKey ? byId.get(placeholderKey) : null;
    if (placeholderKey) byId.delete(placeholderKey);
    byId.set(key, {
      ...rm,
      read: rm.sender === 'me' ? true : (placeholder ? placeholder.read !== false : !isNewSinceLastSeen)
    });
    added++;
  }
  if (!added) return false;
  convo.messages = Array.from(byId.values()).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  return true;
}

let _prefetchRunning = false;
async function prefetchRecentChats() {
  if (_prefetchRunning) return;
  if (typeof fbDb === 'undefined' || !fbDb || typeof fbAuth === 'undefined' || !fbAuth?.currentUser) return;
  if (navigator.connection && navigator.connection.saveData) return;
  const uid = fbAuth.currentUser.uid;
  const targets = matchedUsers.filter(chatNeedsPrefetch).slice(0, PREFETCH_CHAT_LIMIT);
  if (!targets.length) return;
  _prefetchRunning = true;
  let changed = false;
  try {
    await Promise.all(targets.map(async (u) => {
      if (appState.currentScreen === 'chat' && appState.currentChatId === u.id) return; // live listener has it
      try {
        const matchId = [uid, u.id].sort().join('_');
        const snap = await fbDb.collection('matches').doc(matchId).collection('messages')
          .orderBy('timestamp', 'asc').limitToLast(PREFETCH_MESSAGES).get();
        if (fbAuth?.currentUser?.uid !== uid) return;
        let clearedAt = 0;
        try { clearedAt = parseInt(localStorage.getItem('hmbs_cleared_' + u.id) || '0', 10) || 0; } catch (_) {}
        const msgs = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(m => !m.deleted && m.timestamp) // skip half-written docs with no server time yet
          .map(m => mapRemoteChatMessage(m, uid, u.id))
          .filter(m => (m.timestamp || 0) > clearedAt && !m.hiddenForMe &&
            !(typeof isMessageHiddenForMe === 'function' && isMessageHiddenForMe(m)));
        if (msgs.length && mergePrefetchedMessages(u.id, msgs)) changed = true;
      } catch (err) {
        console.warn('[Prefetch] chat ' + u.id + ' skipped:', err.message);
      }
    }));
  } finally {
    _prefetchRunning = false;
  }
  if (!changed) return;
  sortMatchedUsersByLatest();
  if (appState.currentScreen === 'chatsList' && typeof renderChatsInbox === 'function') renderChatsInbox();
  updateMatchesNotificationBadge();
  saveToStorage();
}
window.prefetchRecentChats = prefetchRecentChats;

// ---------- Ticks, like WhatsApp ----------
// clock: still on this phone · one tick: saved on our server · two grey: reached their phone ·
// two coloured: they opened the chat. Read is only shown when both people have read receipts on.
window.addEventListener('hmbs-send-failed', (e) => {
  const { localId, partnerId, code } = (e && e.detail) || {};
  const me = (typeof currentUser !== 'undefined' && currentUser) || {};
  if (code === 'permission-denied' && !(me.isVerified || me.verified) && !window._verifyAskShown) {
    window._verifyAskShown = true;
    setTimeout(() => { window._verifyAskShown = false; }, 60000);
    const name = (matchedUsers || []).find(u => u && u.id === partnerId)?.name || 'This person';
    confirmDialog({ title: 'Verify to message', message: `${name} only gets messages from verified people. Verifying your photo takes a minute, then your message can go through.`, confirmLabel: 'Verify now', cancelLabel: 'Not now' })
      .then(ok => { if (ok && typeof openPhotoVerification === 'function') openPhotoVerification(); });
  }
  const m = localId && partnerId && conversations[partnerId]?.messages?.find(x => x.id === localId);
  if (!m) return;
  m._uploadFailed = true;
  if (appState.currentChatId === partnerId) renderChatThread();
  saveToStorage();
});
function messageReceiptState(msg, hist) {
  if (!msg || msg._uploadFailed || msg._failed) return '';
  const syncs = typeof isRealUserLoggedIn !== 'function' || isRealUserLoggedIn();
  if (msg._uploading || msg.pending || (syncs && String(msg.id || '').startsWith('local_') && !msg.firestoreId)) return 'pending';
  const mineOn = typeof readReceiptsEnabled !== 'function' || readReceiptsEnabled();
  if (msg.read === true && mineOn) return 'read';
  // They wrote after it, so it certainly reached them (not proof they read it).
  const answered = Array.isArray(hist) && hist.some(m => m.sender !== 'me' && (m.timestamp || 0) > (msg.timestamp || 0));
  if (msg.delivered || msg.read === true || answered) return 'delivered';
  return 'sent';
}
function messageReceiptHtml(msg, hist) {
  const st = messageReceiptState(msg, hist);
  const tap = msg && msg.id ? ` onclick="event.stopPropagation();showMessageInfo('${String(msg.id).replace(/[^A-Za-z0-9_.-]/g, '')}')"` : '';
  if (st === 'pending') return `<span class="msg-receipt-ticks msg-receipt-pending" role="img" aria-label="Sending"><svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>`;
  if (st === 'sent') return `<span class="msg-receipt-ticks" role="img" aria-label="Sent"${tap}><svg class="i" aria-hidden="true"><use href="#i-check"/></svg></span>`;
  if (st === 'delivered') return `<span class="msg-receipt-ticks" role="img" aria-label="Delivered"${tap}><svg class="i" aria-hidden="true"><use href="#i-check-check"/></svg></span>`;
  if (st === 'read') return `<span class="msg-receipt-ticks read" role="img" aria-label="Read"${tap}><svg class="i" aria-hidden="true"><use href="#i-check-check"/></svg></span>`;
  return '';
}
window.messageReceiptState = messageReceiptState;

// Message info, like WhatsApp: when it was sent, reached their phone, and was read.
function showMessageInfo(msgId) {
  const pid = appState.currentChatId;
  const hist = (pid && conversations[pid]?.messages) || [];
  const msg = hist.find(m => m.id === msgId || m.firestoreId === msgId);
  if (!msg) return;
  const st = messageReceiptState(msg, hist);
  const when = (ms) => {
    if (!ms) return '';
    const d = new Date(ms); const today = new Date();
    const time = d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true });
    if (d.toDateString() === today.toDateString()) return 'Today, ' + time;
    const y = new Date(today); y.setDate(today.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'Yesterday, ' + time;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' }) + ', ' + time;
  };
  const mineOn = readReceiptsEnabled();
  const readLine = st === 'read' ? (when(msg.readAtMs) || 'Yes') : (!mineOn ? 'Hidden: your read receipts are off' : 'Not yet');
  const delivered = st === 'read' || st === 'delivered';
  const deliveredLine = delivered ? (when(msg.deliveredAtMs) || (msg.readAtMs ? when(msg.readAtMs) : 'Yes')) : (st === 'pending' ? 'Not yet' : 'Not yet: their phone hasn’t received it');
  const sentLine = st === 'pending' ? 'Waiting for a connection…' : when(msg.timestamp) || 'Yes';
  const row = (icon, cls, label, value) => `<div class="row msg-info-row"><span class="row-icon msg-info-ic ${cls}">${icon}</span><span class="row-body"><span class="row-title">${label}</span><span class="row-sub">${escHtml(value)}</span></span></div>`;
  const tick = (n, cls = '') => `<span class="msg-receipt-ticks ${cls}"><svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg></span>`;
  const preview = msg.viewOnce ? 'View once ' + (msg.viewOnceKind === 'video' ? 'video' : 'photo') : msg.isVoice ? 'Voice note' : (msg.text || (msg.videoUrl ? 'Video' : msg.imageUrl ? 'Photo' : ''));
  openSheetDialog({
    id: 'msgInfoSheet',
    title: 'Message info',
    sub: preview.length > 80 ? preview.slice(0, 80) + '…' : preview,
    body: `<div class="list">
      ${row(tick('check-check', 'read'), 'is-read', 'Read', readLine)}
      ${row(tick('check-check'), '', 'Delivered', deliveredLine)}
      ${row(st === 'pending' ? tick('clock') : tick('check'), '', 'Sent', sentLine)}
    </div>`,
    foot: '<button type="button" class="btn btn-secondary btn-block" data-sheet-close>Done</button>'
  });
}
window.showMessageInfo = showMessageInfo;

// Two grey ticks for the sender: tell the server which chats have new messages on this phone.
var _deliveredQueue = new Set();
var _deliveredTimer = null;
var _deliveredReported = {};
function reportMessagesDelivered(matchIds) {
  if (typeof fbAuth === 'undefined' || !fbAuth?.currentUser || typeof BACKEND_URL === 'undefined') return;
  (matchIds || []).forEach(id => { if (id) _deliveredQueue.add(String(id)); });
  if (!_deliveredQueue.size || _deliveredTimer) return;
  _deliveredTimer = setTimeout(async () => {
    _deliveredTimer = null;
    const ids = [..._deliveredQueue].slice(0, 20);
    ids.forEach(id => _deliveredQueue.delete(id));
    try {
      const headers = typeof getBackendAuthHeaders === 'function' ? await getBackendAuthHeaders()
        : { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await fbAuth.currentUser.getIdToken() };
      await fetch(`${BACKEND_URL}/messages/delivered`, { method: 'POST', headers, body: JSON.stringify({ matchIds: ids }) });
    } catch (_) { ids.forEach(id => { delete _deliveredReported[id]; }); }
    if (_deliveredQueue.size) reportMessagesDelivered([]);
  }, 1200);
}
window.reportMessagesDelivered = reportMessagesDelivered;
// From the chat list: a chat whose newest message is from the other person, newer than last reported.
function reportDeliveredFromMatches(realMatches, uid) {
  if (!uid || !Array.isArray(realMatches)) return;
  const ids = [];
  realMatches.forEach(m => {
    if (!m || !m.id || !m.lastSender || m.lastSender === uid) return;
    const t = m.lastUpdated;
    const at = typeof t === 'number' ? t : (t && typeof t.toMillis === 'function' ? t.toMillis() : (t && t.seconds ? t.seconds * 1000 : 0));
    const matchId = [uid, m.id].sort().join('_');
    if (at && _deliveredReported[matchId] >= at) return;
    _deliveredReported[matchId] = at || Date.now();
    ids.push(matchId);
  });
  if (ids.length) reportMessagesDelivered(ids);
}
window.reportDeliveredFromMatches = reportDeliveredFromMatches;

// The chat with this person is on screen and the app is in front: only then is a message read.
function isChatOnScreen(partnerId) {
  if (!partnerId || appState.currentChatId !== partnerId) return false;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
  const scr = typeof document !== 'undefined' ? document.getElementById('chatScreen') : null;
  return scr ? scr.classList.contains('active') : appState.currentScreen === 'chat';
}
window.isChatOnScreen = isChatOnScreen;

// A push/message for the chat that's open on screen: it appears right there, no pop-up needed.
function isForOpenChat(data) {
  if (!data) return false;
  const me = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || '';
  let pid = data.fromUserId || data.callerId || '';
  if (!pid && data.matchId) {
    const parts = String(data.matchId).split('_');
    pid = parts.length === 2 && me && parts.includes(me) ? parts.find(x => x !== me) : String(data.matchId);
  }
  return isChatOnScreen(pid);
}
window.isForOpenChat = isForOpenChat;

function mapRemoteChatMessage(m, uid, profileId) {
          const senderId = m.sender || m.senderId;
            let isMe = false;
            if (m.isCall) {
              if (senderId) {
                isMe = (senderId === uid);
              } else if (m.recipientId) {
                isMe = (m.recipientId !== uid);
              } else if (m.sender === 'me') {
                isMe = true;
              } else if (m.sender === 'them') {
                isMe = false;
              } else if (m.callDirection) {
                isMe = (m.callDirection === 'outgoing');
              }
            } else {
              isMe = (senderId === uid) || (m.sender === 'me');
            }
            return {
              id: m.id || null,
              localId: m.localId || null,
              sender: isMe ? 'me' : 'them',
              senderId: senderId || (isMe ? uid : profileId),
              recipientId: m.recipientId || (isMe ? profileId : uid),
              text: m.text || '',
              isVoice: m.isVoice || false,
              isCall: m.isCall || false,
              callType: m.callType || 'audio',
              callDirection: isMe ? 'outgoing' : 'incoming',
              callStatus: m.callStatus || 'completed',
              replyTo: m.replyTo || null,
              audioUrl: m.audioUrl || '',
              imageUrl: m.imageUrl || '',
              sticker: m.sticker === true,
              videoUrl: m.videoUrl || '',
              isVideo: Boolean(m.isVideo || m.videoUrl),
              duration: m.duration || '0:05',
              durationSeconds: Number(m.durationSeconds) || 0,
              callId: m.callId || '',
              // Mine: what the other person's phone reported. Theirs: read once you've had the
              // chat open (on screen, or before the last time you left it), not just loaded.
              read: isMe ? m.read === true : (m.read === true || isChatOnScreen(profileId) ||
                ((m.timestamp?.toMillis ? m.timestamp.toMillis() : 0) <= (conversations[profileId]?.lastReadTimestamp || 0))),
              delivered: isMe ? Boolean(m.deliveredAt || m.read === true) : true,
              pending: Boolean(m._pending),
              deliveredAtMs: m.deliveredAt?.toMillis ? m.deliveredAt.toMillis() : (typeof m.deliveredAt === 'number' ? m.deliveredAt : 0),
              readAtMs: m.readAt?.toMillis ? m.readAt.toMillis() : (typeof m.readAt === 'number' ? m.readAt : 0),
              viewOnce: m.viewOnce === true,
              viewOnceId: m.viewOnceId || '',
              viewOnceKind: m.viewOnceKind || '',
              viewOnceOpened: m.viewOnceOpened === true,
              viewOnceExpired: m.viewOnceExpired === true,
              timestamp: m.timestamp?.toMillis ? m.timestamp.toMillis() : (typeof m.timestamp === 'number' ? m.timestamp : Date.now()),
              reactions: m.reactions || {},
              firestoreId: m.id || null,
              hiddenForMe: Array.isArray(m.hiddenFor) && m.hiddenFor.includes(uid)
            };
}
window.mapRemoteChatMessage = mapRemoteChatMessage;

// Opening a chat clears its notifications from the phone's notification panel, like WhatsApp:
// the Android app's own ones, and browser ones on the website.
function clearChatNotifications(partnerId) {
  if (!partnerId) return;
  const uid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || '';
  const matchId = uid ? [uid, partnerId].sort().join('_') : '';
  const keys = [matchId, partnerId].filter(Boolean);
  try {
    const p = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null;
    if (p && typeof p.cancelChatNotifications === 'function') p.cancelChatNotifications({ keys }).catch?.(() => {});
  } catch (_) {}
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(reg => {
        if (!reg.getNotifications) return;
        reg.getNotifications().then(list => list.forEach(n => {
          const d = n.data || {};
          if (keys.includes(n.tag) || keys.includes(d.matchId) || keys.includes(d.callerId) || (d.FCM_MSG && d.FCM_MSG.data && keys.includes(d.FCM_MSG.data.matchId))) n.close();
        })).catch(() => {});
      })).catch(() => {});
    }
  } catch (_) {}
}
window.clearChatNotifications = clearChatNotifications;

function openChat(profileId, { fromHistory = false } = {}) {
  if (typeof _selectMode !== 'undefined' && _selectMode) exitSelectMode();
  if (typeof clearMarkedUnread === 'function') clearMarkedUnread(profileId);
  // Message notifications carry the chat's id ("uidA_uidB"); a chat is opened by the other person's id.
  if (typeof profileId === 'string' && profileId.includes('_')) {
    const me = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || '';
    const parts = profileId.split('_');
    if (me && parts.length === 2 && parts.includes(me)) profileId = parts.find(x => x !== me) || profileId;
  }
  const _shield = document.getElementById('chatSafetyShieldBtn');
  if (_shield) {
    _shield.style.setProperty('display', 'none', 'important');
    _shield.style.setProperty('pointer-events', 'none', 'important');
    _shield.style.setProperty('visibility', 'hidden', 'important');
  }
  if (isContactBlocked(profileId)) {
    showToast('This contact is blocked. Unblock them in Settings to chat.', 'error');
    if (appState.currentChatId === profileId) appState.currentChatId = null;
    showScreen('matches');
    return;
  }
  appState.currentChatId = profileId;
  showScreen('chat', { fromHistory });
  clearChatNotifications(profileId);
  // Have call servers ready before a call is started from this chat.
  try { if (typeof _cachedTurn === 'function' && !_cachedTurn()) prefetchTurnCredentials(); } catch (_) {}

  // Mark all incoming messages in this chat as read and refresh badge
  markConversationAsRead(profileId);
  updateMatchesNotificationBadge();
  if (typeof closeChatAiAssistant === 'function') closeChatAiAssistant();

  // Populate WhatsApp-style in-chat header
  const partner = matchedUsers.find(u => u.id === profileId) || PROFILES_DATA.find(u => u.id === profileId);
  if (!partner || partner.placeholder) refreshPartnerProfile(profileId);
  const nameEl = document.getElementById('chatPartnerName');
  const avatarEl = document.getElementById('chatPartnerAvatar');
  const statusEl = document.getElementById('chatPartnerStatus');
  const photo = partner?.image || partner?.photoUrl || '';

  if (nameEl) nameEl.textContent = partner ? partner.name : 'Chat';
  if (avatarEl) {
    avatarEl.innerHTML = photo
      ? `<img src="${escHtml(mediaUrl(photo, 'thumb'))}" alt="">`
      : escHtml(partner && partner.name ? partner.name.charAt(0).toUpperCase() : '?');
  }
  if (statusEl) {
    const currentStatus = getUserOnlineStatus(profileId);
    if (currentStatus.isOnline) {
      statusEl.className = 'chat-partner-status is-online';
      statusEl.innerHTML = '<span class="presence-dot" aria-hidden="true"></span>Active now';
    } else {
      statusEl.className = 'chat-partner-status';
      statusEl.textContent = currentStatus.label;
    }
  }

  // Subscribe to partner live presence changes if on Firebase
  if (typeof _activePresenceListener === 'function') {
    _activePresenceListener();
    _activePresenceListener = null;
  }
  if (typeof fbDb !== 'undefined' && fbDb && profileId && !isSampleProfileId(profileId)) {
    try {
      _activePresenceListener = fbDb.collection('presence').doc(profileId).onSnapshot(doc => {
        if (doc && doc.exists) {
          const d = doc.data();
          let lastSeenMs = 0;
          if (typeof d.lastSeen === 'number') lastSeenMs = d.lastSeen;
          else if (d.lastSeen?.toMillis) lastSeenMs = d.lastSeen.toMillis();
          else if (d.lastSeen?.seconds) lastSeenMs = d.lastSeen.seconds * 1000;
          _presenceCache[profileId] = {
            isOnline: Boolean(d.isOnline),
            lastSeen: lastSeenMs
          };
          const updated = getUserOnlineStatus(profileId);
          const currentStatusEl = document.getElementById('chatPartnerStatus');
          if (currentStatusEl && appState.currentChatId === profileId) {
            if (updated.isOnline) {
              currentStatusEl.className = 'chat-partner-status is-online';
              currentStatusEl.innerHTML = '<span class="presence-dot" aria-hidden="true"></span>Active now';
            } else {
              currentStatusEl.className = 'chat-partner-status';
              currentStatusEl.textContent = updated.label;
            }
          }
        }
      }, err => console.warn('Presence listener:', err.message));
    } catch (e) {}
  }

  // Reset emoji panel; bring back any unsent text for this chat (like WhatsApp drafts)
  closeEmojiPicker();
  const chatInput = document.getElementById('chatInput');
  if (chatInput) chatInput.value = getChatDraft(profileId);
  onChatInputChange();

  // Ensure WhatsApp search bar and 3-dots menu are reset closed
  if (typeof closeChatSearch === 'function') closeChatSearch();
  const menu = document.getElementById('chatDropdownMenu');
  if (menu) menu.style.display = 'none';

  renderChatThread();

  // Unsubscribe from any previous Firestore chat listener
  if (typeof activeRealtimeListener === 'function') {
    activeRealtimeListener();
    activeRealtimeListener = null;
  }

  // Subscribe to real-time Firebase chat if logged in (or as soon as auth restores)
  const setupRealtimeChat = (uid) => {
    if (!uid || appState.currentChatId !== profileId) return;
    const matchId = [uid, profileId].sort().join('_');
    if (typeof activeRealtimeListener === 'function') {
      try { activeRealtimeListener(); } catch (_) {}
      activeRealtimeListener = null;
    }
    if (typeof listenToRealtimeMessages === 'function') {
      activeRealtimeListener = listenToRealtimeMessages(matchId, (msgs) => {
        const remoteMsgs = (msgs || []).map(m => mapRemoteChatMessage(m, uid, profileId));

        // Filter out any messages older than user's last chat clear timestamp,
        // and messages this person deleted "for me".
        const clearedAt = parseInt(localStorage.getItem('hmbs_cleared_' + profileId) || '0', 10);
        const validRemoteMsgs = remoteMsgs.filter(m => (m.timestamp || 0) > clearedAt && !m.hiddenForMe && !isMessageHiddenForMe(m));

        // Current cached conversation messages
        const currentMsgs = conversations[profileId]?.messages || [];

        const prevMsgs = conversations[profileId]?.messages || [];
        const prevLastTime = prevMsgs.length > 0 ? (prevMsgs[prevMsgs.length - 1].timestamp || 0) : 0;

        // NEVER wipe local cached messages if remote snapshot is empty (e.g. offline, airplane mode, or network blip)
        let finalMsgs = [];
        if (validRemoteMsgs.length === 0) {
          if (currentMsgs.length > 0) {
            console.log('[Chat] Remote returned 0 messages for ' + profileId + '; preserving ' + currentMsgs.length + ' cached messages.');
            finalMsgs = currentMsgs;
          } else {
            finalMsgs = [];
          }
        } else {
          // Reconcile remote messages as ground truth, deduplicating against optimistic local messages
          const msgMap = new Map();
          const matchedLocalIds = new Set();

          // 1. Populate all valid remote messages
          validRemoteMsgs.forEach(rm => {
            const key = rm.firestoreId || rm.id;
            msgMap.set(key, rm);
            if (rm.localId) matchedLocalIds.add(rm.localId);
          });

          // 2. Identify local optimistic messages that already exist in remote by id or matching payload
          currentMsgs.forEach(lm => {
            if (!lm || !lm.id || !String(lm.id).startsWith('local_')) return;
            const alreadyMatched = validRemoteMsgs.some(rm =>
              (rm.localId && rm.localId === lm.id) ||
              (rm.firestoreId && rm.firestoreId === lm.firestoreId) ||
              (rm.text && lm.text && rm.text === lm.text && rm.sender === lm.sender && Math.abs((rm.timestamp || 0) - (lm.timestamp || 0)) < 30000) ||
              (rm.isVoice && lm.isVoice && rm.sender === lm.sender && (rm.audioUrl === lm.audioUrl || Math.abs((rm.timestamp || 0) - (lm.timestamp || 0)) < 30000)) ||
              (rm.imageUrl && lm.imageUrl && rm.sender === lm.sender && (rm.imageUrl === lm.imageUrl || Math.abs((rm.timestamp || 0) - (lm.timestamp || 0)) < 30000)) ||
              (rm.videoUrl && lm.videoUrl && rm.sender === lm.sender && (rm.videoUrl === lm.videoUrl || Math.abs((rm.timestamp || 0) - (lm.timestamp || 0)) < 30000))
            );
            if (alreadyMatched) {
              matchedLocalIds.add(lm.id);
            }
          });

          // 3. Keep only genuinely pending local messages that have NOT yet arrived from Firestore
          currentMsgs.forEach(lm => {
            if (!lm || !lm.id || !String(lm.id).startsWith('local_')) return;
            if (matchedLocalIds.has(lm.id)) return;
            if ((lm.timestamp || 0) <= clearedAt) return;
            const isFresh = Boolean(lm._uploading) || (Date.now() - (lm.timestamp || 0) < 60 * 1000);
            if (isFresh) {
              msgMap.set(lm.id, lm);
            }
          });

          finalMsgs = Array.from(msgMap.values()).sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
        }

        const onScreen = isChatOnScreen(profileId);
        conversations[profileId] = {
          messages: finalMsgs,
          lastReadTimestamp: onScreen ? Date.now() : (conversations[profileId]?.lastReadTimestamp || 0)
        };
        // Read only while the chat is on screen. This listener stays on after going back to the
        // list, and used to mark everything that arrived there as read.
        if (onScreen && typeof markMessagesReadInFirestore === 'function') {
          markMessagesReadInFirestore(matchId);
        }
        if (!onScreen) { updateMatchesNotificationBadge(); renderChatsInbox(); }

        // Only sort chats to top if a genuinely new incoming/outgoing message arrived while listening
        // Merely opening an existing chat to read old messages must NOT move it to the top!
        const newMsgs = conversations[profileId].messages;
        const newLastTime = newMsgs.length > 0 ? (newMsgs[newMsgs.length - 1].timestamp || 0) : 0;
        if (prevLastTime > 0 && newLastTime > prevLastTime) {
          sortMatchedUsersByLatest();
        }

        renderChatThread();
        renderConversationList();
        renderChatsInbox();
        updateMatchesNotificationBadge();
        saveToStorage();
      });
    }
  };

  if (typeof fbAuth !== 'undefined' && fbAuth) {
    if (fbAuth.currentUser) {
      setupRealtimeChat(fbAuth.currentUser.uid);
    } else {
      const unsub = fbAuth.onAuthStateChanged(user => {
        unsub();
        if (user && appState.currentChatId === profileId) {
          setupRealtimeChat(user.uid);
        }
      });
    }
  }
}

// 3-Dots WhatsApp Menu & Actions
function toggleChatOptionsMenu(event) {
  if (event) event.stopPropagation();
  const menu = document.getElementById('chatDropdownMenu');
  if (!menu) return;
  const isShown = menu.style.display === 'block';
  _syncWallpaperResetItems();
  menu.style.display = isShown ? 'none' : 'block';
}

// "Reset wallpaper" only makes sense when a wallpaper has actually been set.
function _syncWallpaperResetItems() {
  const id = appState.currentChatId;
  let has = false;
  try { has = Boolean((id && localStorage.getItem('hmbs_chat_bg_' + id)) || localStorage.getItem('hmbs_chat_bg_global')); } catch (_) {}
  ['chatResetWallpaperItem', 'lightboxResetWallpaperItem'].forEach(x => { const el = document.getElementById(x); if (el) el.hidden = !has; });
}

document.addEventListener('click', (e) => {
  const menu = document.getElementById('chatDropdownMenu');
  const trigger = document.getElementById('chatMenuTrigger');
  if (menu && menu.style.display === 'block') {
    if (!menu.contains(e.target) && (!trigger || !trigger.contains(e.target))) {
      menu.style.display = 'none';
    }
  }
});

function viewCurrentMatchProfile() {
  const menu = document.getElementById('chatDropdownMenu');
  if (menu) menu.style.display = 'none';
  if (!appState.currentChatId) return;
  // Inside a chat: the contact page (round photo, calls, shared media), like WhatsApp's contact info.
  if (typeof openContactInfo === 'function') return openContactInfo(appState.currentChatId);
  openProfileDetailSheet(appState.currentChatId, null, { hideActions: true });
}

function closeWhatsAppProfile() {
  document.getElementById('whatsappProfileOverlay')?.remove();
}

function toggleMuteMatch(matchId, isMuted) {
  haptic('light');
  try {
    let mutedList = JSON.parse(localStorage.getItem('hmbs_muted_matches') || '[]');
    if (isMuted) {
      if (!mutedList.includes(matchId)) mutedList.push(matchId);
    } else {
      mutedList = mutedList.filter(id => id !== matchId);
    }
    localStorage.setItem('hmbs_muted_matches', JSON.stringify(mutedList));
  } catch (_) {}
}
window.toggleMuteMatch = toggleMuteMatch;

// Three first-message ideas for a chat with no messages yet, built from the other person's profile.
function chatEmptyStarters(partner) {
  const compat = typeof calculateCompatibility === 'function' ? calculateCompatibility(currentUser, partner) : null;
  const ideas = (compat && Array.isArray(compat.icebreakers) ? compat.icebreakers : [])
    .map(t => String(t || '').replace(/^["“']+|["”']+$/g, '').trim()).filter(Boolean);
  for (const t of ['How is your day going?', 'What is your favourite way to spend a weekend?', 'What made you smile today?']) {
    if (ideas.length >= 3) break;
    if (!ideas.includes(t)) ideas.push(t);
  }
  return ideas.slice(0, 3);
}
window.chatEmptyStarters = chatEmptyStarters;

// A tapped idea goes into the message box, so the person can make it their own before sending.
function sendChatEmptyStarter(partnerId, text) {
  haptic('light');
  const input = document.getElementById('chatInput');
  if (input) {
    input.value = text;
    input.focus();
    if (typeof onChatInputChange === 'function') onChatInputChange();
  }
}
window.sendChatEmptyStarter = sendChatEmptyStarter;

function openFullPhotoModal(url) {
  if (!url) return;
  document.getElementById('fullPhotoModal')?.remove();
  const ov = document.createElement('div');
  ov.id = 'fullPhotoModal';
  ov.className = 'viewer viewer-fixed';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', 'Photo');
  ov.innerHTML = `
    <div class="viewer-bar">
      <span class="viewer-title"></span>
      <button type="button" class="viewer-btn" aria-label="Close"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button>
    </div>
    <div class="viewer-stage"><img alt="Photo"></div>`;
  ov.querySelector('img').src = mediaUrl(url, 'full');
  const close = () => { dialogClosed(ov); ov.remove(); };
  ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('.viewer-btn') || e.target.classList.contains('viewer-stage')) close(); });
  document.body.appendChild(ov);
  dialogOpened(ov, { close, focus: '.viewer-btn' });
}

async function clearCurrentChatHistory() {
  const menu = document.getElementById('chatDropdownMenu');
  if (menu) menu.style.display = 'none';
  if (!appState.currentChatId) return;
  const okClear = await confirmDialog({
    title: 'Clear this chat?',
    message: 'All messages in this conversation are deleted for both of you. The match stays.',
    confirmLabel: 'Clear chat', danger: true
  });
  if (okClear) {
    const chatId = appState.currentChatId;
    const now = Date.now();
    try {
      localStorage.setItem('hmbs_cleared_' + chatId, String(now));
    } catch (_) {}

    if (conversations[chatId]) {
      conversations[chatId].messages = [];
    }

    // Clear from Firestore so it never re-appears on reload or other device
    const uid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || currentUser?.uid;
    if (uid && typeof clearChatMessagesInFirestore === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
      const matchId = [uid, chatId].sort().join('_');
      clearChatMessagesInFirestore(matchId).then(ok => {
        if (!ok) showToast("Couldn't clear the chat for both of you. It's cleared on this device only; try again when you're online.", 'error');
      }).catch(() => {});
    }

    renderChatThread();
    renderConversationList();
    renderChatsInbox();
    saveToStorage();
  }
}

function formatWhatsAppTime(timestamp, fallbackTime) {
  if (timestamp) {
    const date = (typeof timestamp === 'number') ? new Date(timestamp) : (timestamp?.toDate ? timestamp.toDate() : new Date(timestamp));
    if (!isNaN(date.getTime())) {
      let hours = date.getHours();
      const minutes = date.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? 'PM' : 'AM';
      hours = hours % 12;
      hours = hours ? hours : 12;
      return `${hours}:${minutes} ${ampm}`;
    }
  }
  if (fallbackTime && typeof fallbackTime === 'string') return fallbackTime;
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function getWhatsAppDateHeader(timestamp, fallbackTime) {
  let msgDate = null;
  if (timestamp) {
    msgDate = (typeof timestamp === 'number') ? new Date(timestamp) : (timestamp?.toDate ? timestamp.toDate() : new Date(timestamp));
  }
  if (!msgDate || isNaN(msgDate.getTime())) {
    msgDate = new Date();
  }

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const isSameDay = (d1, d2) =>
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate();

  if (isSameDay(msgDate, today)) {
    return 'Today';
  }
  if (isSameDay(msgDate, yesterday)) {
    return 'Yesterday';
  }
  // Within the last week: the weekday ("Wednesday"), like WhatsApp.
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (msgDate.getTime() >= startOfToday - 6 * 86400000 && msgDate.getTime() < startOfToday) {
    return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][msgDate.getDay()];
  }

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[msgDate.getMonth()]} ${msgDate.getDate()}, ${msgDate.getFullYear()}`;
}

function applyChatCustomBackground(chatId) {
  // The photo covers the whole chat (behind the typing bar too), not only the message list.
  const container = document.getElementById('chatScreen');
  if (!container) return;
  const id = chatId || appState.currentChatId;
  const bg = (id && localStorage.getItem('hmbs_chat_bg_' + id)) || localStorage.getItem('hmbs_chat_bg_global') || '';
  if (bg) {
    container.style.backgroundImage = `url('${bg}')`;
    container.style.backgroundSize = 'cover';
    container.style.backgroundPosition = 'center';
    container.style.backgroundRepeat = 'no-repeat';
  } else {
    // Back to the app's wallpaper: clear every inline override, not just the image,
    // or the doodles would show once, stretched, instead of repeating.
    container.style.backgroundImage = '';
    container.style.backgroundSize = '';
    container.style.backgroundPosition = '';
    container.style.backgroundRepeat = '';
  }
}
window.applyChatCustomBackground = applyChatCustomBackground;

// App-wide chat wallpaper: doodles (default), plain, or a colour with doodles.
var CHAT_WALLPAPERS = ['doodle', 'plain', 'blush', 'ocean', 'sage', 'lavender'];
function getChatWallpaper() {
  try { const v = localStorage.getItem('hmbs_chat_wallpaper'); return CHAT_WALLPAPERS.includes(v) ? v : 'doodle'; } catch (_) { return 'doodle'; }
}
function applyChatWallpaper() {
  if (typeof document === 'undefined') return;
  const wp = getChatWallpaper();
  if (wp === 'doodle') document.documentElement.removeAttribute('data-wallpaper');
  else document.documentElement.setAttribute('data-wallpaper', wp);
  document.querySelectorAll('[data-wp]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.wp === wp)));
}
function setChatWallpaper(wp) {
  if (!CHAT_WALLPAPERS.includes(wp)) wp = 'doodle';
  try { localStorage.setItem('hmbs_chat_wallpaper', wp); } catch (_) {}
  applyChatWallpaper();
}
window.getChatWallpaper = getChatWallpaper;
window.setChatWallpaper = setChatWallpaper;
window.applyChatWallpaper = applyChatWallpaper;
applyChatWallpaper();

function removeChatCustomBackground(chatId) {
  const id = chatId || appState.currentChatId;
  const menu = document.getElementById('chatDropdownMenu');
  if (menu) menu.style.display = 'none';
  const lbMenu = document.getElementById('lightboxDropdownMenu');
  if (lbMenu) lbMenu.style.display = 'none';

  if (!id) return;
  const hasBg = Boolean(localStorage.getItem('hmbs_chat_bg_' + id) || localStorage.getItem('hmbs_chat_bg_global'));
  try {
    localStorage.removeItem('hmbs_chat_bg_' + id);
    localStorage.removeItem('hmbs_chat_bg_global');
  } catch (e) {}

  applyChatCustomBackground(id);
  if (hasBg) {
  } else {
    showToast('Default chat wallpaper is already active.', 'info');
  }
}
window.removeChatCustomBackground = removeChatCustomBackground;

// ---------- Invite friends, get Gold ----------
// ?ref=CODE on any link to the site is remembered for 14 days; once the new member has a
// profile with a photo, the server rewards both sides (see /referral/claim).
const REF_KEY = 'hmbs_ref';
(function captureReferral() {
  try {
    const code = new URLSearchParams(location.search).get('ref');
    if (code && /^[A-Za-z0-9]{4,12}$/.test(code)) {
      localStorage.setItem(REF_KEY, JSON.stringify({ code: code.toUpperCase(), at: Date.now() }));
      const url = new URL(location.href); url.searchParams.delete('ref');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  } catch (_) {}
})();
function pendingReferral() {
  try {
    const r = JSON.parse(localStorage.getItem(REF_KEY) || 'null');
    if (r && r.code && Date.now() - r.at < 14 * 24 * 3600 * 1000) return r.code;
  } catch (_) {}
  return '';
}
let _refClaiming = false;
let _refLastTry = 0;
async function tryClaimReferral() {
  const code = pendingReferral();
  if (!code || _refClaiming || Date.now() - _refLastTry < 90 * 1000 || typeof fbAuth === 'undefined' || !fbAuth?.currentUser || typeof BACKEND_URL === 'undefined') return;
  _refClaiming = true;
  _refLastTry = Date.now();
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(`${BACKEND_URL}/referral/claim`, { method: 'POST', headers, body: JSON.stringify({ code }) });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      localStorage.removeItem(REF_KEY);
      if (!data.already) {
        appState.isVip = true;
        if (!appState.vipLevel) appState.vipLevel = 'gold';
        showToast(`Welcome gift: ${data.days || 3} days of Gold, thanks to your friend.`, 'success');
      }
    } else if (['bad_code', 'own_code', 'not_new'].includes(data.code)) {
      localStorage.removeItem(REF_KEY); // will never work: stop trying
    } // 'not_ready': try again once the profile has a photo
  } catch (_) {} finally { _refClaiming = false; }
}
window.tryClaimReferral = tryClaimReferral;
document.addEventListener('DOMContentLoaded', () => { const w = document.getElementById('inviteWelcome'); if (w) w.hidden = !pendingReferral(); });

let _inviteInfo = null;
async function openInviteSheet() {
  document.getElementById('inviteSheet')?.remove();
  const ov = document.createElement('div');
  ov.id = 'inviteSheet';
  ov.className = 'sheet-overlay open';
  ov.style.display = 'flex';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="inviteTitle">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="sheet-head"><h2 class="sheet-title" id="inviteTitle">Invite friends, get Gold</h2>
        <button type="button" class="btn btn-icon btn-ghost" data-act="close" aria-label="Close"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div>
      <div class="sheet-body invite-body">
        <div class="invite-hero" aria-hidden="true"><svg class="i"><use href="#i-gift"/></svg></div>
        <p>For every friend who joins with your link and finishes their profile, you get <b>7 days of Gold</b>. They get <b>3 days</b> too.</p>
        <div class="invite-link" id="inviteLinkBox"><span>Getting your link…</span></div>
        <div class="invite-stats" id="inviteStats"></div>
      </div>
      <div class="sheet-foot">
        <button type="button" class="btn btn-secondary" data-act="copy" disabled>Copy link</button>
        <button type="button" class="btn btn-primary" data-act="share" disabled>Share</button>
      </div>
    </div>`;
  (document.querySelector('.app-shell') || document.body).appendChild(ov);
  dialogOpened(ov, { close: () => ov.remove() }); // Back closes it
  const linkBox = ov.querySelector('#inviteLinkBox');
  const stats = ov.querySelector('#inviteStats');
  const enable = () => ov.querySelectorAll('[data-act="copy"],[data-act="share"]').forEach(b => { b.disabled = false; });
  const message = () => `Join me on Hook Me by Sam, the dating app made for Nigerians. Sign up with my link and get 3 days of Gold free: ${_inviteInfo.link}`;
  ov.addEventListener('click', async (e) => {
    if (e.target === ov || e.target.closest('[data-act="close"]')) { ov.remove(); return; }
    if (!_inviteInfo) return;
    if (e.target.closest('[data-act="copy"]')) {
      try { await navigator.clipboard.writeText(_inviteInfo.link); showToast('Copied', 'success'); }
      catch (_) { showToast(_inviteInfo.link, 'info'); }
      return;
    }
    if (e.target.closest('[data-act="share"]')) {
      const plugin = (typeof nativePushPlugin === 'function') ? nativePushPlugin() : null;
      try {
        if (plugin && typeof plugin.share === 'function') { await plugin.share({ text: message() }); return; }
      } catch (_) {}
      try {
        if (navigator.share) { await navigator.share({ text: message() }); return; }
      } catch (ex) { if (ex && ex.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(message()); showToast('Invite message copied. Paste it anywhere.', 'success'); } catch (_) {}
    }
  });
  const isDemo = String(currentUser?.id || '').startsWith('demo_guest_');
  if (isDemo) { linkBox.innerHTML = '<span>Sign in to get your own invite link.</span>'; return; }
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(`${BACKEND_URL}/referral`, { headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) throw new Error(data.error || 'failed');
    _inviteInfo = data;
    linkBox.innerHTML = `<span class="invite-link-url">${escHtml(data.link.replace(/^https:\/\//, ''))}</span>`;
    stats.innerHTML = data.invited > 0
      ? `<b>${data.invited}</b> ${data.invited === 1 ? 'friend has' : 'friends have'} joined · <b>${data.daysEarned}</b> days of Gold earned`
      : 'No friends joined yet. Share your link on WhatsApp, Instagram or your status.';
    const sub = document.getElementById('inviteCardSub');
    if (sub && data.invited > 0) sub.textContent = `${data.invited} joined · ${data.daysEarned} days of Gold earned`;
    enable();
  } catch (_) {
    linkBox.innerHTML = '<span>Couldn’t load your link. Check your connection and try again.</span>';
  }
}
window.openInviteSheet = openInviteSheet;

// ---------- Photo verification ----------
// A short live check, like the big apps: look at the camera, then turn left and right in the
// order the server asks. The phone only *guides* (face in the oval, closer, more light, turn
// now) and takes one photo per step itself, inside the app, so the app never leaves for the
// camera app (that used to reload it). The server then runs its own face check on those
// photos against the profile photos and decides. Nothing the phone claims can verify anyone.
const VERIFY_STEP_TEXT = {
  center: { title: 'Look straight at the camera', short: 'Front' },
  left: { title: 'Slowly turn your head to the left', short: 'Left' },
  right: { title: 'Slowly turn your head to the right', short: 'Right' }
};
// Same geometry as the server (webhook-server/face-check.js), a little stricter so a photo the
// phone accepts also passes there. Video frames are not mirrored: turning to your left moves
// your nose to the image's right (turn > 0).
// A natural, comfortable head turn (about 20–25°) is enough.
const VERIFY_LIVE_RULES = {
  center: (t) => Math.abs(t) <= 0.10,
  left: (t) => t >= 0.16,
  right: (t) => t <= -0.16
};
function verifyHeadTurn(mesh) {
  if (!Array.isArray(mesh) || mesh.length < 264) return null;
  const nose = mesh[1], a = mesh[33], b = mesh[263];
  const eyeDist = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (!(eyeDist > 4)) return null;
  return { turn: (nose[0] - (a[0] + b[0]) / 2) / eyeDist, eyeDist };
}
window.verifyHeadTurn = verifyHeadTurn;

// Guidance from one detection: what the member should do next (or null when all is well).
function verifyGuidance(det, videoW, videoH) {
  if (!det || det.faces === 0) return 'Fit your face inside the oval';
  if (det.faces > 1) return 'Make sure only you are in the picture';
  if (det.dark) return 'Find better light, facing a window or lamp';
  const rel = det.eyeDist / Math.max(1, Math.min(videoW, videoH));
  if (rel < 0.13) return 'Move a little closer';
  if (rel > 0.42) return 'Move back a little';
  const cx = det.cx / videoW, cy = det.cy / videoH;
  if (cx < 0.3 || cx > 0.7 || cy < 0.25 || cy > 0.75) return 'Center your face in the oval';
  return null;
}
window.verifyGuidance = verifyGuidance;

// Face finder for the live guide (face only: quick, and no photo leaves the phone for it).
// Loaded as soon as the verification screen opens (while the member reads it), so the
// camera step starts straight away. Between frames the face box is reused and only the
// face mesh runs, which is what makes each step quick.
let _humanLive = null;
let _humanLivePromise = null;
function _loadHumanLive() {
  if (_humanLive) return Promise.resolve(_humanLive);
  if (_humanLivePromise) return _humanLivePromise;
  _humanLivePromise = (async () => {
    const { default: Human } = await import('/vendor/human/human.esm.js');
    const h = new Human({
      modelBasePath: '/vendor/human/models/', backend: 'webgl', debug: false, cacheSensitivity: 0, warmup: 'face',
      face: { enabled: true, detector: { rotation: false, maxDetected: 3, minConfidence: 0.4, skipFrames: 6, skipTime: 600 }, mesh: { enabled: true }, iris: { enabled: false }, description: { enabled: false }, emotion: { enabled: false }, antispoof: { enabled: false }, liveness: { enabled: false } },
      hand: { enabled: false }, body: { enabled: false }, object: { enabled: false }, segmentation: { enabled: false }, gesture: { enabled: false }
    });
    await h.load();
    try { await h.warmup(); } catch (_) {}
    _humanLive = h;
    return h;
  })().catch((e) => { _humanLivePromise = null; throw e; });
  return _humanLivePromise;
}

function verificationState() {
  if (currentUser?.isVerified === true) return 'approved';
  return ['checking', 'pending', 'rejected'].includes(currentUser?.photoVerification) ? currentUser.photoVerification : 'none';
}
function renderVerificationStatus() {
  const st = verificationState();
  const badge = document.getElementById('profileVerifiedBadge');
  if (badge) badge.hidden = st !== 'approved';
  const sub = document.getElementById('settingsVerifySub');
  if (sub) sub.textContent = st === 'approved' ? 'Verified ✓' : st === 'checking' ? 'Checking your photos…' : st === 'pending' ? 'Under review, usually within a day' : st === 'rejected' ? 'Not approved. Tap to try again' : 'Get the blue Verified badge';
}
window.renderVerificationStatus = renderVerificationStatus;

function openPhotoVerification() {
  const st = verificationState();
  if (st === 'approved') { showToast('Your photos are verified.', 'success'); return; }
  if (st === 'pending') { showToast('Your photos are being reviewed. We’ll show the badge once they’re approved.', 'info'); return; }
  document.getElementById('verifySheet')?.remove();
  const ov = document.createElement('div');
  ov.id = 'verifySheet';
  ov.className = 'verify-screen';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-labelledby', 'verifyTitle');
  ov.innerHTML = `
    <div class="verify-top">
      <button type="button" class="btn btn-icon btn-ghost" data-act="close" aria-label="Close"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button>
      <h2 id="verifyTitle">Get verified</h2><span class="verify-top-gap"></span>
    </div>
    <div class="verify-stage" data-stage="intro">
      <div class="verify-hero" aria-hidden="true"><svg class="i"><use href="#i-badge-check"/></svg></div>
      <h3>Show it’s really you</h3>
      ${st === 'rejected' && currentUser?.photoVerificationNote ? `<p class="verify-rejected">Last time: ${escHtml(currentUser.photoVerificationNote)}</p>` : ''}
      <ol class="verify-how">
        <li><b>Look at the camera</b> with your face inside the oval.</li>
        <li><b>Turn your head left and right</b> when asked. The app takes the photos for you.</li>
        <li><b>We compare them with your profile photos.</b> A clear match is verified in about a minute.</li>
      </ol>
      <p class="verify-fine">Good light, no sunglasses or face covering. Only our safety team can see these photos; they aren’t shown on your profile.</p>
    </div>
    <div class="verify-stage" data-stage="camera" hidden>
      <div class="verify-oval-wrap">
        <video class="verify-video" playsinline muted autoplay></video>
        <div class="verify-oval" aria-hidden="true"></div>
        <div class="verify-arrow" aria-hidden="true"></div>
      </div>
      <p class="verify-instruction" id="verifyInstruction" aria-live="polite">Starting the camera…</p>
      <p class="verify-hint" id="verifyHint" aria-live="polite"></p>
      <ol class="verify-dots" id="verifyDots"></ol>
    </div>
    <div class="verify-stage" data-stage="result" hidden>
      <div class="verify-result-icon" id="verifyResultIcon" aria-hidden="true"></div>
      <h3 id="verifyResultTitle"></h3>
      <p id="verifyResultText"></p>
    </div>
    <div class="field-error verify-error" id="verifyError" role="alert"></div>
    <div class="verify-foot">
      <button type="button" class="btn btn-primary btn-block" data-act="start">Start</button>
      <button type="button" class="btn btn-ghost btn-block" data-act="fallback" hidden>Having trouble? Send to a person instead</button>
    </div>`;
  (document.querySelector('.app-shell') || document.body).appendChild(ov);
  _loadHumanLive().catch(() => {}); // get the face finder ready while they read

  const $ = (sel) => ov.querySelector(sel);
  const video = $('.verify-video');
  const startBtn = $('[data-act="start"]');
  const fallbackBtn = $('[data-act="fallback"]');
  const err = $('#verifyError');
  let stream = null, closed = false, steps = [], challenge = null, frames = [], stepIndex = 0, stepStarted = 0, okStreak = 0, pollTimer = null, loopTimer = null;
  const lumaCanvas = document.createElement('canvas');
  lumaCanvas.width = 24; lumaCanvas.height = 24;

  const showStage = (name) => ov.querySelectorAll('.verify-stage').forEach(el => { el.hidden = el.dataset.stage !== name; });
  const stopCamera = () => {
    clearTimeout(loopTimer);
    if (stream) stream.getTracks().forEach(t => { try { t.stop(); } catch (_) {} });
    stream = null;
  };
  const close = () => { closed = true; stopCamera(); clearTimeout(pollTimer); ov.remove(); };
  dialogOpened(ov, { close }); // Back closes it (and turns the camera off)
  const setText = (instruction, hint) => {
    if (instruction !== undefined) $('#verifyInstruction').textContent = instruction;
    if (hint !== undefined) { $('#verifyHint').textContent = hint || ''; ov.classList.toggle('has-hint', Boolean(hint)); }
  };
  const renderDots = () => {
    $('#verifyDots').innerHTML = steps.map((s, i) => `<li class="${i < stepIndex ? 'done' : i === stepIndex ? 'now' : ''}"><span>${i < stepIndex ? '✓' : i + 1}</span>${escHtml(VERIFY_STEP_TEXT[s].short)}</li>`).join('');
    const step = steps[stepIndex];
    ov.dataset.step = step || '';
    if (step) setText(VERIFY_STEP_TEXT[step].title);
  };
  const result = (kind, title, text) => {
    stopCamera();
    showStage('result');
    ov.dataset.result = kind;
    $('#verifyResultIcon').innerHTML = kind === 'checking' ? '<span class="verify-spinner"></span>' : `<svg class="i"><use href="#i-${kind === 'approved' ? 'badge-check' : kind === 'pending' ? 'clock' : 'circle-alert'}"/></svg>`;
    $('#verifyResultTitle').textContent = title;
    $('#verifyResultText').textContent = text;
    fallbackBtn.hidden = true;
    startBtn.hidden = kind === 'checking';
    startBtn.textContent = kind === 'error' ? 'Try again' : 'Done';
    startBtn.dataset.mode = kind === 'error' ? 'retry' : 'done';
  };
  const captureFrame = () => new Promise((resolve) => {
    const w = video.videoWidth, h = video.videoHeight;
    const scale = Math.min(1, 960 / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); // not mirrored: what the camera saw
    c.toBlob(b => resolve(b), 'image/jpeg', 0.9);
  });
  const isDark = () => {
    try {
      const x = lumaCanvas.getContext('2d', { willReadFrequently: true });
      x.drawImage(video, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      return sum / (d.length / 4) < 45;
    } catch (_) { return false; }
  };

  async function submit() {
    stopCamera();
    result('checking', 'Checking your photos…', 'This usually takes under a minute. You can close this; we’ll show the badge when it’s done.');
    try {
      if (typeof uploadDirectToCloudinary !== 'function') throw new Error('Uploads aren’t available right now.');
      const urls = await Promise.all(frames.map((blob, i) => {
        const file = new File([blob], `step${i + 1}.jpg`, { type: 'image/jpeg' });
        return uploadDirectToCloudinary(file, challenge.uploadPath, 'image');
      }));
      const headers = await getBackendAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/verification/submit`, { method: 'POST', headers, body: JSON.stringify({ challengeId: challenge.challengeId, frames: urls, checks: { client: 'live-v1', steps } }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw Object.assign(new Error(data.error || 'Could not send your photos.'), { code: data.code });
      currentUser.photoVerification = data.status;
      renderVerificationStatus();
      if (data.status === 'approved') return finish({ status: 'approved' });
      poll(Date.now());
    } catch (ex) {
      const msg = (ex && ex.message && !/^HTTP|network|no_ticket|timeout/.test(ex.message)) ? ex.message : 'Couldn’t send your photos. Check your connection and try again.';
      result('error', 'That didn’t go through', msg);
    }
  }
  async function poll(startedAt) {
    if (closed) return;
    try {
      const headers = await getBackendAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/verification/status`, { headers });
      const data = await res.json().catch(() => ({}));
      if (data && data.success && data.status !== 'checking') return finish(data);
    } catch (_) {}
    if (Date.now() - startedAt > 4 * 60 * 1000) return finish({ status: 'pending', note: 'It’s taking longer than usual. A person will check it if needed.' });
    pollTimer = setTimeout(() => poll(startedAt), 2500);
  }
  function finish(data) {
    if (data.status === 'approved') {
      currentUser.isVerified = true; currentUser.photoVerification = 'approved';
      renderVerificationStatus();
      result('approved', 'You’re verified!', 'Your profile now shows the Verified badge.');
      try { navigator.vibrate && navigator.vibrate([30, 60, 30]); } catch (_) {}
    } else {
      currentUser.photoVerification = data.status === 'rejected' ? 'rejected' : 'pending';
      renderVerificationStatus();
      result('pending', 'A person will check it', data.note || 'Usually within a day. We’ll show the badge as soon as it’s approved.');
    }
  }

  async function loop(human) {
    if (closed || !stream) return;
    const step = steps[stepIndex];
    let det = { faces: 0 };
    try {
      const r = await human.detect(video);
      const faces = (r.face || []).filter(f => f.score >= 0.5).sort((x, y) => y.score - x.score);
      const top = faces[0];
      const geo = top ? verifyHeadTurn(top.mesh) : null;
      det = top && geo ? { faces: faces.length, eyeDist: geo.eyeDist, turn: geo.turn, cx: top.box[0] + top.box[2] / 2, cy: top.box[1] + top.box[3] / 2, dark: isDark() } : { faces: faces.length, dark: isDark() };
    } catch (_) {}
    if (closed || !stream) return;
    let hint = verifyGuidance(det, video.videoWidth, video.videoHeight);
    // While turning, the face naturally moves off-centre: only ask to centre on the front step.
    if (step !== 'center' && hint === 'Center your face in the oval') hint = null;
    const posed = !hint && typeof det.turn === 'number' && VERIFY_LIVE_RULES[step](det.turn);
    if (!hint && !posed && step !== 'center') {
      const wrongWay = (step === 'left' && det.turn < -0.15) || (step === 'right' && det.turn > 0.15);
      hint = wrongWay ? 'Other way' : 'Keep turning, slowly';
    } else if (!hint && !posed) hint = 'Look straight ahead';
    okStreak = posed ? okStreak + 1 : 0;
    setText(undefined, posed ? 'Hold still…' : hint);
    ov.classList.toggle('is-good', posed);
    if (okStreak >= 2) {
      okStreak = 0;
      frames[stepIndex] = await captureFrame();
      try { navigator.vibrate && navigator.vibrate(25); } catch (_) {}
      stepIndex += 1;
      ov.classList.remove('is-good');
      if (stepIndex >= steps.length) { renderDots(); return submit(); }
      stepStarted = Date.now();
      renderDots();
      setText(undefined, '');
    }
    if (Date.now() - stepStarted > 20000) fallbackBtn.hidden = false;
    loopTimer = setTimeout(() => loop(human), 30);
  }

  // No face finder on this phone: count down each step and take the photo; the server decides.
  async function timedSteps() {
    for (; stepIndex < steps.length && !closed; ) {
      renderDots();
      for (let n = 3; n > 0 && !closed; n--) { setText(undefined, `Photo in ${n}…`); await new Promise(r => setTimeout(r, 1000)); }
      if (closed || !stream) return;
      frames[stepIndex] = await captureFrame();
      stepIndex += 1;
    }
    if (!closed) submit();
  }

  async function begin() {
    err.textContent = '';
    startBtn.disabled = true; startBtn.textContent = 'Starting…';
    // Camera, server challenge and face finder all start at once.
    const cameraReady = (async () => {
      // Ask for the camera (the Android app asks the phone first).
      try { const plugin = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null; if (plugin && plugin.requestCallPermissions) await plugin.requestCallPermissions(); } catch (_) {}
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } }, audio: false });
    })();
    cameraReady.catch(() => {});
    const humanReady = _loadHumanLive().catch((e) => { console.warn('Live face guide unavailable:', e && e.message); return null; });
    try {
      const headers = await getBackendAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/verification/start`, { method: 'POST', headers, body: '{}' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Couldn’t start. Check your connection and try again.');
      if (data.status === 'approved') return finish({ status: 'approved' });
      if (data.status === 'checking') { result('checking', 'Checking your photos…', 'Your last photos are still being checked.'); return poll(Date.now()); }
      challenge = data; steps = data.steps; frames = []; stepIndex = 0; okStreak = 0;
      stream = await cameraReady;
      if (closed) return stopCamera();
      video.srcObject = stream;
      await video.play().catch(() => {});
      showStage('camera');
      startBtn.hidden = true; startBtn.disabled = false;
      renderDots();
      stepStarted = Date.now();
      setText(undefined, _humanLive ? '' : 'Getting ready…');
      const human = await humanReady;
      if (closed) return;
      if (human) loop(human); else timedSteps();
    } catch (ex) {
      stopCamera();
      showStage('intro');
      startBtn.hidden = false; startBtn.disabled = false; startBtn.textContent = 'Try again';
      const denied = ex && (ex.name === 'NotAllowedError' || ex.name === 'SecurityError');
      err.textContent = denied ? 'Camera access is off. Allow the camera for Hook Me by Sam in your phone settings, then try again.'
        : (ex && ex.name === 'NotFoundError') ? 'We couldn’t find a front camera on this device.'
        : (ex && ex.message) || 'Couldn’t start the camera. Please try again.';
    }
  }

  ov.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act="close"]')) return close();
    if (e.target.closest('[data-act="fallback"]')) {
      // Take what we have now for the remaining steps; the server will pass it to a person.
      fallbackBtn.hidden = true;
      clearTimeout(loopTimer);
      for (let i = stepIndex; i < steps.length; i++) frames[i] = await captureFrame();
      stepIndex = steps.length;
      return submit();
    }
    if (e.target.closest('[data-act="start"]')) {
      if (startBtn.dataset.mode === 'done') return close();
      delete startBtn.dataset.mode;
      return begin();
    }
  });
  // Camera stopped by the phone (another app took it, or the screen locked).
  video.addEventListener('emptied', () => {});
  document.addEventListener('visibilitychange', function onVis() {
    if (closed) { document.removeEventListener('visibilitychange', onVis); return; }
    if (document.hidden && stream) {
      stopCamera();
      showStage('intro');
      startBtn.hidden = false; startBtn.textContent = 'Start again'; delete startBtn.dataset.mode;
    }
  });
}
window.openPhotoVerification = openPhotoVerification;

// ---------- Scam shield ----------
// Romance scams usually follow a script: a sad story, then money, airtime, an "investment" or
// a bank account; or a push to leave the app before anyone has met. The app reads the text on
// this phone (nothing is sent anywhere) and puts a calm warning under the message.
const SCAM_RULES = [
  { id: 'bank', re: /\b\d{10}\b[\s\S]{0,40}\b(access|gtb|gt ?bank|zenith|uba|first ?bank|opay|palmpay|moniepoint|kuda|wema|fidelity|sterling|polaris|union|fcmb|stanbic|ecobank|keystone|providus|jaiz|account)\b|\b(access|gtb|gt ?bank|zenith|uba|first ?bank|opay|palmpay|moniepoint|kuda|wema|fidelity|sterling|polaris|fcmb|stanbic|ecobank|keystone|account (no|number|num))\b[\s\S]{0,40}\b\d{10}\b/i,
    them: 'This message has bank details.', me: 'You’re sharing bank details.' },
  { id: 'money', re: /\b(send|transfer|lend|borrow|loan|dash|help)\b[^.?!\n]{0,30}\b(me\s+)?(money|cash|funds|\d+\s?k\b|₦\s?\d|n\d{3,}|naira|dollars?|\$\s?\d)|\b(abeg|please|pls)\b[^.?!\n]{0,25}\b(send|transfer)\b|\b(urgent|emergency|hospital|stranded|school fees|rent)\b[^.?!\n]{0,40}\b(money|cash|transfer|send|pay)\b/i,
    them: 'This message asks for money.', me: null },
  { id: 'airtime', re: /\b(airtime|recharge card|data bundle|load me|top ?up)\b[^.?!\n]{0,30}\b(send|buy|me|for me|abeg|pls|please)\b|\b(send|buy|abeg)\b[^.?!\n]{0,20}\b(airtime|recharge card|data)\b/i,
    them: 'This message asks for airtime or data.', me: null },
  { id: 'invest', re: /\b(bitcoin|btc|usdt|crypto|forex|binary option|investment platform|double your money|guaranteed (profit|return)|trading account|mining)\b|\b(gift ?card|itunes card|steam card|western union|moneygram)\b/i,
    them: 'This message mentions crypto, investment or gift cards.', me: null },
  { id: 'offapp', re: /\b(whats ?app|wa\.me|telegram|hangouts|snapchat|my (number|digits) is|call me on|text me on)\b/i,
    them: 'They want to move off Hook Me.', me: null, early: true }
];
const SCAM_DISMISS_KEY = 'hmbs_scam_dismissed';
function _scamDismissed() { try { return new Set(JSON.parse(localStorage.getItem(SCAM_DISMISS_KEY) || '[]')); } catch (_) { return new Set(); } }
function scamCheck(text, { sent = false, early = true } = {}) {
  const t = String(text || '');
  if (t.length < 6) return null;
  for (const rule of SCAM_RULES) {
    if (rule.early && !early) continue;
    if (!rule.re.test(t)) continue;
    const label = sent ? rule.me : rule.them;
    if (label) return { id: rule.id, label };
  }
  return null;
}
window.scamCheck = scamCheck;
function scamShieldHtml(msg, msgId, isSent, partnerId, partnerName) {
  if (!msg || !msg.text || msg.isCall || msg.deleted || msg.deletedForEveryone) return '';
  // "Move off the app" only matters in the first days of a chat.
  const hist = conversations[partnerId]?.messages || [];
  const first = hist.find(m => m && m.timestamp)?.timestamp || msg.timestamp || Date.now();
  const early = (Number(msg.timestamp) || Date.now()) - Number(first) < 3 * 24 * 3600 * 1000;
  const hit = scamCheck(msg.text, { sent: isSent, early });
  if (!hit || _scamDismissed().has(String(msgId))) return '';
  const advice = isSent
    ? 'Only share bank details with people you know and trust in real life.'
    : (hit.id === 'offapp'
      ? 'Many scams start by moving the chat elsewhere. Stay here until you’ve met or had a video call.'
      : 'Never send money, airtime or gift cards to someone you haven’t met in person, whatever the story.');
  return `<div class="scam-shield ${isSent ? 'is-sent' : ''}" role="note" data-scam-for="${escHtml(String(msgId))}">
      <svg class="i" aria-hidden="true"><use href="#i-shield-alert"/></svg>
      <div class="scam-shield-text"><b>${escHtml(hit.label)}</b> ${escHtml(advice)}</div>
      <div class="scam-shield-actions">
        ${!isSent ? `<button type="button" class="btn btn-ghost btn-sm" onclick="reportUser()">Report</button>` : ''}
        <button type="button" class="btn btn-ghost btn-sm" onclick="dismissScamShield('${escHtml(String(msgId))}')">OK</button>
      </div>
    </div>`;
}
function dismissScamShield(msgId) {
  const set = _scamDismissed();
  set.add(String(msgId));
  try { localStorage.setItem(SCAM_DISMISS_KEY, JSON.stringify([...set].slice(-500))); } catch (_) {}
  document.querySelector(`[data-scam-for="${CSS.escape(String(msgId))}"]`)?.remove();
}
window.dismissScamShield = dismissScamShield;

// ---------- Select several messages (like WhatsApp): copy, forward or delete them together ----------
var _selectMode = false;
var _selectedIds = new Set();
function enterSelectMode(firstId) {
  _selectMode = true;
  _selectedIds = new Set(firstId ? [String(firstId)] : []);
  document.getElementById('chatScreen')?.classList.add('is-selecting');
  const bar = document.getElementById('chatSelectBar');
  if (bar) bar.hidden = false;
  _applySelection();
  if (navigator.vibrate) { try { navigator.vibrate(10); } catch (_) {} }
}
function exitSelectMode() {
  _selectMode = false;
  _selectedIds.clear();
  document.getElementById('chatScreen')?.classList.remove('is-selecting');
  const bar = document.getElementById('chatSelectBar');
  if (bar) bar.hidden = true;
  document.querySelectorAll('#chatMessages .msg-row.is-selected').forEach(r => { r.classList.remove('is-selected'); r.removeAttribute('aria-selected'); });
}
function _applySelection() {
  document.querySelectorAll('#chatMessages .msg-row').forEach(r => {
    const on = _selectedIds.has(String(r.dataset.msgId));
    r.classList.toggle('is-selected', on);
    r.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  const n = _selectedIds.size;
  const count = document.getElementById('chatSelectCount');
  if (count) count.textContent = n === 1 ? '1 selected' : `${n} selected`;
  const msgs = [..._selectedIds].map(id => getMessageInfo(id).msg).filter(Boolean);
  const bar = document.getElementById('chatSelectBar');
  if (bar) {
    bar.querySelector('[data-sel="copy"]').hidden = !msgs.some(m => m.text && !m.isCall);
    bar.querySelector('[data-sel="forward"]').hidden = !msgs.length || msgs.every(m => m.viewOnce || m.isCall);
    bar.querySelectorAll('[data-sel]').forEach(b => { if (b.dataset.sel !== 'close') b.disabled = !n; });
  }
}
function toggleSelectMessage(msgId) {
  const id = String(msgId);
  if (_selectedIds.has(id)) _selectedIds.delete(id); else _selectedIds.add(id);
  if (!_selectedIds.size) { exitSelectMode(); return; }
  _applySelection();
}
async function selectionAction(act) {
  const ids = [..._selectedIds];
  const msgs = ids.map(id => ({ id, msg: getMessageInfo(id).msg })).filter(x => x.msg)
    .sort((a, b) => messageTimeMs(a.msg) - messageTimeMs(b.msg));
  if (act === 'close') return exitSelectMode();
  if (!msgs.length) return;
  if (act === 'copy') {
    const text = msgs.map(x => x.msg.text).filter(Boolean).join('\n');
    try { await navigator.clipboard.writeText(text); } catch (_) {}
    showToast(msgs.length > 1 ? 'Messages copied' : 'Copied', 'success');
    exitSelectMode();
  } else if (act === 'forward') {
    const ok = msgs.filter(x => !x.msg.viewOnce && !x.msg.isCall).map(x => x.id);
    if (!ok.length) { showToast('These messages can’t be forwarded.', 'info'); return; }
    exitSelectMode();
    forwardMessagePrompt(ok);
  } else if (act === 'delete') {
    const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || null;
    const allMine = msgs.every(x => x.msg.sender === 'me' || (myUid && x.msg.senderId === myUid));
    const mode = await chooseDeleteMode(allMine, msgs.length);
    if (!mode) return;
    const matchId = (typeof getActiveMatchId === 'function' ? getActiveMatchId() : null) || null;
    msgs.forEach(x => _deleteOneMessage(matchId, x.id, mode));
    exitSelectMode();
    saveToStorage();
    renderChatThread();
    renderConversationList();
    showToast(msgs.length > 1 ? `${msgs.length} messages deleted` : 'Message deleted', 'success');
  }
}
window.enterSelectMode = enterSelectMode;
window.exitSelectMode = exitSelectMode;
window.selectionAction = selectionAction;
// In select mode, a tap on a message picks it (and does nothing else).
document.addEventListener('click', e => {
  if (!_selectMode) return;
  const row = e.target.closest && e.target.closest('#chatMessages .msg-row');
  if (!row) return;
  e.preventDefault(); e.stopPropagation();
  toggleSelectMessage(row.dataset.msgId);
}, true);

// ---------- Links in messages: tappable, with a preview card (like WhatsApp) ----------
// "https://…", "http://…" and "www.…" become links. Text is escaped first; only the URL
// itself becomes an <a>, so nothing in a message can inject markup.
var LINK_RE = /\b((?:https?:\/\/|www\.)[^\s<>"'`]+[^\s<>"'`.,;:!?)\]}])/gi;
function _normUrl(u) { return /^https?:\/\//i.test(u) ? u : 'https://' + u; }
function firstUrlIn(text) {
  LINK_RE.lastIndex = 0;
  const m = LINK_RE.exec(String(text || ''));
  if (!m) return '';
  try { const u = new URL(_normUrl(m[1])); return /^https?:$/.test(u.protocol) ? u.toString() : ''; } catch (_) { return ''; }
}
function linkifyText(text, isSent) {
  const t = String(text || '');
  let out = '', last = 0, m;
  LINK_RE.lastIndex = 0;
  while ((m = LINK_RE.exec(t))) {
    let url = '';
    try { const u = new URL(_normUrl(m[1])); if (/^https?:$/.test(u.protocol)) url = u.toString(); } catch (_) {}
    out += escHtml(t.slice(last, m.index));
    out += url
      ? `<a class="msg-link" href="${escHtml(url)}" target="_blank" rel="noopener noreferrer nofollow" onclick="return openChatLink(event, this.href, ${isSent ? 'true' : 'false'})">${escHtml(m[1])}</a>`
      : escHtml(m[1]);
    last = m.index + m[1].length;
  }
  return out + escHtml(t.slice(last));
}
window.linkifyText = linkifyText;

var _linkPreviewCache = (() => { try { return JSON.parse(localStorage.getItem('hmbs_link_previews') || '{}'); } catch (_) { return {}; } })();
var _linkPreviewPending = {};
function _saveLinkPreviews() {
  try {
    const keys = Object.keys(_linkPreviewCache);
    if (keys.length > 200) keys.slice(0, keys.length - 200).forEach(k => delete _linkPreviewCache[k]);
    localStorage.setItem('hmbs_link_previews', JSON.stringify(_linkPreviewCache));
  } catch (_) {}
}
function linkPreviewCardHtml(p, isSent) {
  if (!p) return '';
  let host = '';
  try { host = new URL(p.url).hostname.replace(/^www\./, ''); } catch (_) {}
  return `<a class="lp-card" href="${escHtml(p.url)}" target="_blank" rel="noopener noreferrer nofollow" onclick="return openChatLink(event, this.href, ${isSent ? 'true' : 'false'})">
      ${p.image ? `<span class="lp-img"><img src="${escHtml(p.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></span>` : ''}
      <span class="lp-body">
        ${p.title ? `<span class="lp-title">${escHtml(p.title)}</span>` : ''}
        ${p.description ? `<span class="lp-desc">${escHtml(p.description)}</span>` : ''}
        <span class="lp-site">${escHtml(host || p.site || '')}</span>
      </span>
    </a>`;
}
function linkPreviewSlotHtml(url, isSent) {
  const c = _linkPreviewCache[url];
  if (c && c.p) return linkPreviewCardHtml(c.p, isSent);
  if (c && c.none) return '';
  return `<span class="lp-slot" data-lp-url="${escHtml(url)}" data-lp-sent="${isSent ? '1' : ''}"></span>`;
}
async function fetchLinkPreview(url) {
  if (_linkPreviewCache[url]) return _linkPreviewCache[url].p || null;
  if (_linkPreviewPending[url]) return _linkPreviewPending[url];
  if (typeof BACKEND_URL === 'undefined' || typeof getBackendAuthHeaders !== 'function' || typeof fbAuth === 'undefined' || !fbAuth?.currentUser) return null;
  _linkPreviewPending[url] = (async () => {
    try {
      const headers = await getBackendAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/links/preview?url=${encodeURIComponent(url)}`, { headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) return null; // try again another time
      _linkPreviewCache[url] = data.preview ? { p: data.preview } : { none: 1 };
      _saveLinkPreviews();
      return data.preview || null;
    } catch (_) { return null; } finally { delete _linkPreviewPending[url]; }
  })();
  return _linkPreviewPending[url];
}
function hydrateLinkPreviews(root) {
  (root || document).querySelectorAll('.lp-slot[data-lp-url]').forEach(async slot => {
    const url = slot.getAttribute('data-lp-url');
    const p = await fetchLinkPreview(url);
    if (!p || !slot.isConnected) { if (_linkPreviewCache[url]?.none && slot.isConnected) slot.remove(); return; }
    const c = document.getElementById('chatMessages');
    const nearBottom = c && c.scrollHeight - c.scrollTop - c.clientHeight < 80;
    slot.outerHTML = linkPreviewCardHtml(p, slot.getAttribute('data-lp-sent') === '1');
    if (nearBottom && c) c.scrollTop = c.scrollHeight;
  });
}
window.hydrateLinkPreviews = hydrateLinkPreviews;

// Links from a match open only after a quick safety check: where it really goes, and a
// reminder never to type passwords or pay through links from someone you haven't met.
function openChatLink(event, href, isSent) {
  if (event) { event.preventDefault(); event.stopPropagation(); }
  let u;
  try { u = new URL(href); } catch (_) { return false; }
  if (!/^https?:$/.test(u.protocol)) return false;
  const go = () => { try { window.open(u.toString(), '_blank', 'noopener,noreferrer'); } catch (_) {} };
  if (isSent) { go(); return false; }
  document.getElementById('linkSafetySheet')?.remove();
  const ov = document.createElement('div');
  ov.id = 'linkSafetySheet'; ov.className = 'sheet-overlay open'; ov.style.display = 'flex';
  ov.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="linkSafetyTitle">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="sheet-head"><h2 class="sheet-title" id="linkSafetyTitle">Open this link?</h2>
        <button type="button" class="btn btn-icon btn-ghost" data-act="close" aria-label="Close"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button></div>
      <div class="sheet-body">
        <p class="link-safety-host"><svg class="i" aria-hidden="true"><use href="#i-globe"/></svg><b></b></p>
        <p class="link-safety-url"></p>
        <p class="link-safety-tip"><svg class="i" aria-hidden="true"><use href="#i-shield-alert"/></svg>Never type a password or code, or pay, on a page someone sent you here.</p>
      </div>
      <div class="sheet-foot"><button type="button" class="btn" data-act="close">Cancel</button><button type="button" class="btn btn-primary" data-act="open">Open link</button></div>
    </div>`;
  ov.querySelector('.link-safety-host b').textContent = u.hostname.replace(/^www\./, '');
  ov.querySelector('.link-safety-url').textContent = u.toString().slice(0, 300);
  const close = () => { if (typeof dialogClosed === 'function') dialogClosed(ov); ov.remove(); };
  ov.addEventListener('click', e => {
    if (e.target === ov) return close();
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'close') close();
    if (act === 'open') { close(); go(); }
  });
  document.body.appendChild(ov);
  if (typeof dialogOpened === 'function') dialogOpened(ov, { close });
  return false;
}
window.openChatLink = openChatLink;

// A message of only 1–3 emoji is shown big with no bubble, like WhatsApp. Returns the count or 0.
function isJumboEmoji(text) {
  const t = String(text || '').trim();
  if (!t || t.length > 40 || /[0-9#*]/.test(t)) return 0;
  if (!/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200d|\ufe0f|\u20e3|\s)+$/u.test(t)) return 0;
  let n = 0;
  try { n = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t.replace(/\s+/g, ''))].length; }
  catch (_) { n = (t.match(/\p{Extended_Pictographic}/gu) || []).length; }
  return n >= 1 && n <= 3 ? n : 0;
}
window.isJumboEmoji = isJumboEmoji;

// A long chat draws only its latest messages (like WhatsApp); older ones are added as you scroll up.
// Drawing every message on each send made sending and opening a chat slow (2 s at 1,500 messages).
const CHAT_PAGE = 60;
const _chatWindow = {};
function loadEarlierMessages() {
  const pid = appState.currentChatId;
  if (!pid) return;
  _chatWindow[pid] = (_chatWindow[pid] || CHAT_PAGE) + CHAT_PAGE;
  renderChatThread();
}
function showWholeChat() {
  const pid = appState.currentChatId;
  if (!pid || _chatWindow[pid] === Infinity) return false;
  _chatWindow[pid] = Infinity;
  renderChatThread();
  return true;
}
window.loadEarlierMessages = loadEarlierMessages;

function renderChatThread() {
  const container = document.getElementById('chatMessages');
  if (!container) return;
  if (!container._earlierWatch) {
    container._earlierWatch = true;
    let busy = false;
    container.addEventListener('scroll', () => {
      if (busy || container.scrollTop > 150 || !container.querySelector('.chat-load-earlier')) return;
      busy = true;
      requestAnimationFrame(() => { loadEarlierMessages(); busy = false; });
    }, { passive: true });
  }

  const partnerId = appState.currentChatId;
  // Reading older messages? Stay where you are when something new comes in (like WhatsApp),
  // and count the new ones on the ↓ button instead of yanking you to the bottom.
  const _sameChat = container.dataset.chatFor === String(partnerId);
  const _fromBottom = _sameChat ? container.scrollHeight - container.scrollTop - container.clientHeight : 0;
  const _theirsBefore = _sameChat ? Number(container.dataset.theirs || 0) : -1;
  if (!_sameChat) _chatWindow[partnerId] = CHAT_PAGE;
  container.dataset.chatFor = String(partnerId);
  applyChatCustomBackground(partnerId);

  const hist = conversations[appState.currentChatId]?.messages || [];
  const matchId = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser && partnerId)
    ? [fbAuth.currentUser.uid, partnerId].sort().join('_')
    : null;

  const partner = (typeof matchedUsers !== 'undefined' ? matchedUsers : []).find(u => u.id === partnerId) || 
                  (typeof PROFILES_DATA !== 'undefined' ? PROFILES_DATA : []).find(u => u.id === partnerId) || 
                  (conversations[partnerId]?.partner) || null;
  const partnerName = partner ? escHtml(partner.name) : (conversations[partnerId]?.partnerName || 'your match');
  const partnerPhoto = partner?.image || partner?.photoUrl || partner?.avatar || conversations[partnerId]?.partnerImage || '';

  if (hist.length === 0) {
    const pid = escHtml(JSON.stringify(String(partnerId)));
    // First-message ideas from their profile (shared interests, their prompts), then general ones.
    const starters = chatEmptyStarters(partner);
    container.innerHTML = `
      <div class="chat-match-milestone">
        <span class="avatar avatar-xl">${partnerPhoto ? `<img src="${escHtml(mediaUrl(partnerPhoto, 'thumb'))}" alt="">` : ''}</span>
        <h2 class="chat-match-title">You matched with ${partnerName}</h2>
        <p class="chat-match-sub">Say something first. Tap an idea to edit it, then send:</p>
        <div class="chat-empty-icebreakers">
          ${starters.map(t => `<button type="button" class="chat-empty-ib-btn" onclick="sendChatEmptyStarter(${pid}, ${escHtml(JSON.stringify(t))})">${escHtml(t)}</button>`).join('')}
        </div>
      </div>`;
    return;
  }

  const ic = (name, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  let lastDateHeader = null;
  let html = '';
  const _start = Math.max(0, hist.length - (_chatWindow[partnerId] || CHAT_PAGE));
  if (_start > 0) html += `<button type="button" class="chat-load-earlier" onclick="loadEarlierMessages()">Earlier messages</button>`;

  hist.forEach((msg, idx) => {
    if (idx < _start) return;
    let isSent = msg.sender === 'me';
    if (msg.isCall) {
      if (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
        const myUid = fbAuth.currentUser.uid;
        const sid = msg.senderId || (msg.sender !== 'me' && msg.sender !== 'them' ? msg.sender : null);
        if (sid) {
          isSent = (sid === myUid);
        } else if (msg.recipientId) {
          isSent = (msg.recipientId !== myUid);
        } else if (msg.callDirection) {
          isSent = (msg.callDirection === 'outgoing');
        }
      } else if (msg.callDirection) {
        isSent = (msg.callDirection === 'outgoing');
      }
    }
    const msgId = msg.firestoreId || msg.id || `local_${idx}`;
    if (!msg.firestoreId && !String(msgId).startsWith('local_')) msg.firestoreId = msgId;
    const timeStr = formatWhatsAppTime(msg.timestamp, msg.time);

    // Date separator (Today, Yesterday, or a date)
    const dateHeader = getWhatsAppDateHeader(msg.timestamp, msg.time);
    if (dateHeader && dateHeader !== lastDateHeader) {
      lastDateHeader = dateHeader;
      html += `<div class="chat-date-separator" data-date="${escHtml(dateHeader)}"><span>${escHtml(dateHeader)}</span></div>`;
    }

    // Reactions
    const reactions = msg.reactions || {};
    const reactionKeys = Object.keys(reactions).filter(k => Array.isArray(reactions[k]) && reactions[k].length > 0)
      .sort((a, b) => reactions[b].length - reactions[a].length);
    const reactionTotal = reactionKeys.reduce((n, k) => n + reactions[k].length, 0);
    const myReactId = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || 'local_me';
    const iReacted = reactionKeys.some(k => reactions[k].includes(myReactId));
    // One pill tucked under the bubble, like WhatsApp: the emojis, then a count only when it's more than one.
    const reactionBar = reactionKeys.length > 0
      ? `<div class="msg-reaction-bar"><button type="button" class="msg-reaction-pill ${iReacted ? 'is-mine' : ''}" aria-label="Reactions: ${escHtml(reactionKeys.join(' '))}. See who reacted" onclick="event.stopPropagation();openReactionSheet('${matchId}','${msgId}','${reactionKeys[0]}')"><span class="msg-reaction-emojis">${reactionKeys.slice(0, 3).join('')}</span>${reactionTotal > 1 ? `<span>${reactionTotal}</span>` : ''}</button></div>`
      : '';

    const pressEvents = `onmousedown="startLongPress(event,'${matchId}','${msgId}')" onmouseup="cancelLongPress()" onmouseleave="cancelLongPress()" ontouchstart="startLongPress(event,'${matchId}','${msgId}')" ontouchmove="handleTouchMove(event)" ontouchend="cancelLongPress()" oncontextmenu="event.preventDefault();showReactionPicker(event,'${matchId}','${msgId}')"`;

    let bubbleHtml = '';
    const receiptHtml = isSent ? messageReceiptHtml(msg, hist) : '';
    const editedHtml = msg.edited ? `<span class="msg-edited">(edited)</span>` : '';
    const forwardedHtml = msg.forwarded ? `<div class="msg-forwarded-tag">${ic('forward')}Forwarded</div>` : '';

    // Quoted reply inside the bubble
    let quoteHtml = '';
    if (msg.replyTo) {
      const qAuthor = escHtml(msg.replyTo.senderName || 'You');
      let qText = escHtml(msg.replyTo.text || '');
      const qId = msg.replyTo.id || '';

      let qImg = msg.replyTo.imageUrl || '';
      if (!qImg && qId) {
        const found = hist.find(m => m.firestoreId === qId || m.id === qId || (m.timestamp && ('msg_' + m.timestamp) === qId));
        if (found && found.imageUrl) qImg = found.imageUrl;
      }

      let qThumb = '';
      if (qImg) {
        qThumb = `<span class="quote-thumb-wrap"><img src="${escHtml(mediaUrl(qImg, 'thumb'))}" class="quote-thumb-img" alt=""></span>`;
        if (qText === 'Photo' || qText === '📷 Photo' || !qText) {
          qText = `<span class="quote-photo-label">${ic('camera')}Photo</span>`;
        }
      }

      quoteHtml = `
        <div class="msg-quote-preview ${qImg ? 'has-thumb' : ''}" onclick="event.stopPropagation();scrollToQuotedMessage(${escHtml(JSON.stringify(String(qId)))})">
          <div class="quote-text-col">
            <div class="quote-author">${qAuthor}</div>
            <div class="quote-content">${qText}</div>
          </div>
          ${qThumb}
        </div>`;
    }

    const timeBadgeHtml = `<span class="msg-time-badge"><span class="msg-time">${escHtml(timeStr)}</span>${receiptHtml}</span>`;

    // Calls
    const rawText = typeof msg.text === 'string' ? msg.text : '';
    const lowerText = rawText.toLowerCase();
    const isCallMsg = msg.isCall ||
      rawText.startsWith('Voice call') || rawText.startsWith('Video call') ||
      rawText.startsWith('Missed') || rawText.startsWith('Declined') || rawText.startsWith('Cancelled') ||
      lowerText.includes('voice call') || lowerText.includes('video call') || lowerText.includes('call (');

    if (isCallMsg) {
      const isVideo = msg.callType === 'video' || lowerText.includes('video');
      const isDeclined = msg.callStatus === 'declined' || lowerText.includes('declined');
      const isNoAnswer = msg.callStatus === 'no_answer' || msg.callStatus === 'cancelled' || lowerText.includes('cancelled') || lowerText.includes('no answer');
      const isMissed = msg.callStatus === 'missed' || lowerText.includes('missed');
      const isFailed = msg.callStatus === 'failed';
      const isUnanswered = isDeclined || isNoAnswer || isMissed || isFailed;

      let title = '';
      // Unanswered calls: the whole line is the call-back button, so no extra hint text.
      let subText = '';
      if (isFailed) {
        title = `${isVideo ? 'Video' : 'Voice'} call didn't connect`;
      } else if (isDeclined) {
        title = isSent ? 'No answer' : `Declined ${isVideo ? 'video' : 'voice'} call`;
      } else if (isNoAnswer || isMissed) {
        title = isSent ? 'No answer' : `Missed ${isVideo ? 'video' : 'voice'} call`;
      } else {
        title = isVideo ? 'Video call' : 'Voice call';
        const legacy = msg.duration || (rawText.match(/\((.*?)\)/)?.[1]) || '';
        const secs = Number(msg.durationSeconds) > 0 ? Number(msg.durationSeconds) : parseCallDuration(legacy);
        subText = secs ? formatCallDuration(secs) : (legacy || 'Completed');
      }
      const callIcon = isUnanswered ? 'phone-off' : (isVideo ? 'video' : 'phone');

      bubbleHtml = `
        <button type="button" class="msg-call-card ${isSent ? 'sent' : 'received'}" onclick="openCallConfirmDialog('${isVideo ? 'video' : 'voice'}')" aria-label="${escHtml(title)}. Call back" ${pressEvents}>
          <span class="call-card-icon-circle ${isUnanswered ? 'missed' : 'normal'}">${ic(callIcon)}</span>
          <span class="call-card-body">
            <span class="call-card-title ${isUnanswered ? 'missed' : ''}">${escHtml(title)}</span>
            ${subText ? `<span class="call-card-sub">${escHtml(subText)}</span>` : ''}
          </span>
          <span class="call-card-meta">${escHtml(timeStr)}</span>
        </button>`;
    } else if (msg.sticker && msg.imageUrl) {
      // Sticker: no bubble, just the picture (like WhatsApp). Tap it to save it or send it back.
      bubbleHtml = `
        <div class="msg-sticker ${isSent ? 'sent' : 'received'}" role="button" tabindex="0" aria-label="Sticker. Tap for options" onclick="openStickerSheet('${escHtml(msg.imageUrl)}', '${msgId}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}" ${pressEvents}>
          <img src="${escHtml(typeof stickerSrc === 'function' ? stickerSrc(msg.imageUrl) : msg.imageUrl)}" alt="Sticker" loading="lazy" draggable="false">
          ${msg._uploading ? '<span class="msg-sticker-wait" aria-label="Sending"></span>' : ''}
          <span class="msg-sticker-time">${timeBadgeHtml}</span>
        </div>`;
    } else if (msg.viewOnce) {
      // View once: never shows the media in the chat. Theirs: tap to open, once.
      const kindWord = msg.viewOnceKind === 'video' ? 'Video' : 'Photo';
      const openedHere = msg.viewOnceOpened || (msg.viewOnceId && _viewOnceOpenedSet().has(String(msg.viewOnceId)));
      const state = msg._uploadFailed ? 'Not sent' : msg.viewOnceExpired && !openedHere ? 'Expired' : openedHere ? 'Opened' : '';
      const canOpen = !isSent && !state && msg.viewOnceId;
      bubbleHtml = `
        <div class="msg-bubble msg-viewonce ${isSent ? 'sent' : 'received'} ${state ? 'is-done' : ''}" ${canOpen ? `role="button" tabindex="0" aria-label="Open view once ${kindWord.toLowerCase()}" onclick="openViewOnce('${escHtml(msg.viewOnceId)}','${msgId}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}"` : ''} ${pressEvents}>
          ${quoteHtml}
          <div class="msg-text-wrap">
            <span class="msg-text vo-line">${VIEW_ONCE_ICON}<b>${kindWord}</b>${state ? `<span class="vo-state">${state}</span>` : (isSent ? '' : '<span class="vo-state">Tap to view</span>')}</span>
            ${timeBadgeHtml}
          </div>
        </div>`;
    } else if (msg.imageUrl || msg.videoUrl) {
      const isVideoMsg = Boolean(msg.videoUrl || msg.isVideo);
      const mediaSrc = msg.videoUrl || msg.imageUrl;
      const rawCap = typeof msg.text === 'string' ? msg.text.trim() : '';
      const hasCaption = Boolean(rawCap && rawCap !== 'Photo' && rawCap !== 'Video' && rawCap !== '📷 Photo' && rawCap !== '📹 Video');
      const captionText = hasCaption ? rawCap : '';
      const fwdBtn = `<button type="button" class="msg-quick-forward-btn" onclick="event.stopPropagation();forwardMessagePrompt('${msgId}')" aria-label="Forward"><svg class="i" aria-hidden="true"><use href="#i-forward"/></svg></button>`;

      bubbleHtml = `
        <div class="msg-image-card-container ${isSent ? 'sent' : 'received'}">
          ${isSent ? fwdBtn : ''}
          <div class="msg-bubble msg-image-bubble ${isSent ? 'sent' : 'received'} ${hasCaption ? 'has-caption' : ''}" role="button" tabindex="0" aria-label="Open ${isVideoMsg ? 'video' : 'photo'}" onclick="openImageLightbox('${escHtml(mediaSrc)}', '${msgId}', ${isVideoMsg})" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}" ${pressEvents}>
            ${quoteHtml}
            <div class="msg-image-wrap">
              ${isVideoMsg
                ? `<video src="${escHtml(videoFrameSrc(mediaUrl(mediaSrc, 'video')))}" poster="${escHtml(videoPosterFor(mediaSrc))}" class="msg-chat-img" playsinline muted preload="${dataSaverActive() ? 'none' : 'metadata'}"></video><span class="msg-video-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>`
                : `<img src="${escHtml(mediaUrl(mediaSrc, 'card'))}" class="msg-chat-img" loading="lazy" alt="Photo">`}
              ${msg._uploading ? `<span class="msg-upload-ring" data-upload-id="${escHtml(msg.id || '')}" aria-label="Sending"><svg viewBox="0 0 36 36"><circle class="track" cx="18" cy="18" r="15"/><circle class="bar" cx="18" cy="18" r="15" pathLength="1"/></svg></span>` : ''}
              ${!hasCaption ? `<div class="msg-img-overlay-meta">${timeBadgeHtml}</div>` : ''}
            </div>
            ${hasCaption ? `
              <div class="msg-caption-wrap">
                <div class="msg-caption-text">${escHtml(captionText)}</div>
                <div class="msg-caption-meta">${timeBadgeHtml}</div>
              </div>` : ''}
          </div>
          ${!isSent ? fwdBtn : ''}
        </div>`;
    } else if (msg.isVoice) {
      const audioSrc = msg.audioUrl || '';
      const totalDuration = msg.duration || '0:05';
      const waveformHtml = typeof renderVoiceWaveformHtml === 'function'
        ? renderVoiceWaveformHtml(msgId, msg.seed || msgId, 28)
        : '';
      const avatarSrc = isSent ? (currentUser?.image || currentUser?.avatar || '') : (partnerPhoto || partner?.image || partner?.photoUrl || '');

      bubbleHtml = `
        <div class="msg-bubble audio-bubble ${isSent ? 'sent' : 'received'}" id="voiceBubble_${msgId}" data-audiosrc="${escHtml(audioSrc)}" data-duration="${escHtml(totalDuration)}" ${pressEvents}>
          ${quoteHtml}
          <div class="vn-player-wrap">
            <button type="button" class="vn-play-btn" onclick="event.stopPropagation();toggleVoiceNotePlayback('${msgId}')" aria-label="Play voice note">${PLAY_ICON_SVG}</button>
            <div class="vn-content-col">
              ${waveformHtml || `
                <div class="vn-track-wrap" onclick="event.stopPropagation();seekVoiceNote(event, '${msgId}')">
                  <div class="vn-track-fill" id="vnFill_${msgId}"><div class="vn-track-knob"></div></div>
                </div>`}
              <div class="vn-meta-row">
                <span class="vn-duration" id="vnTime_${msgId}">${escHtml(totalDuration)}</span>
                <button type="button" class="vn-speed-btn" id="vnSpeed_${msgId}" onclick="event.stopPropagation();toggleVoicePlaybackSpeed(event, '${msgId}')" aria-label="Playback speed">1x</button>
                ${timeBadgeHtml}
              </div>
            </div>
            <span class="vn-avatar-badge">${avatarSrc ? `<img src="${escHtml(mediaUrl(avatarSrc, 'thumb'))}" alt="" onerror="this.style.display='none'">` : ''}${ic('mic')}</span>
          </div>
        </div>`;
    } else {
      const jumbo = !quoteHtml && isJumboEmoji(msg.text);
      const firstLink = jumbo ? '' : firstUrlIn(msg.text);
      bubbleHtml = `
        <div class="msg-bubble ${isSent ? 'sent' : 'received'} ${jumbo ? `msg-jumbo msg-jumbo-${jumbo}` : ''} ${firstLink ? 'has-link' : ''}" ${pressEvents}>
          ${quoteHtml}
          ${firstLink ? linkPreviewSlotHtml(firstLink, isSent) : ''}
          <div class="msg-text-wrap">
            <span class="msg-text">${linkifyText(msg.text, isSent)}${editedHtml}</span>
            ${timeBadgeHtml}
          </div>
        </div>`;
    }

    const isFailed = Boolean(isSent && (msg._uploadFailed || msg._failed));
    const failedRetryHtml = isFailed ? `
      <button type="button" class="msg-failed-retry-bar" onclick="event.stopPropagation();retryFailedMessage('${partnerId}', '${msgId}')">
        ${ic('triangle-alert')}<span>Not sent. Tap to retry.</span>
      </button>` : '';

    html += `
      <div class="msg-row ${isSent ? 'sent' : 'received'} ${isFailed ? 'is-failed-msg' : ''}" data-msg-id="${msgId}"
        ontouchstart="handleMsgTouchStart(event, '${msgId}')"
        ontouchmove="handleMsgTouchMove(event, '${msgId}')"
        ontouchend="handleMsgTouchEnd(event, '${msgId}')"
        onmousedown="handleMsgMouseDown(event, '${msgId}')"
        ondblclick="startReplyToMessage('${msgId}')">
        <div class="swipe-reply-icon">${ic('reply')}</div>
        ${forwardedHtml}
        <div class="msg-line">
          ${isSent ? `<button type="button" class="msg-more" aria-label="Message options" onclick="event.stopPropagation();showReactionPicker(event,'${matchId}','${msgId}')">${ic('ellipsis')}</button>` : ''}
          ${bubbleHtml}
          ${!isSent ? `<button type="button" class="msg-more" aria-label="Message options" onclick="event.stopPropagation();showReactionPicker(event,'${matchId}','${msgId}')">${ic('ellipsis')}</button>` : ''}
        </div>
        ${reactionBar}
        ${failedRetryHtml}
      </div>`;
    html += scamShieldHtml(msg, msgId, isSent, partnerId, partner?.name || '');
  });

  container.innerHTML = html;
  groupMessageRows(container);
  hydrateLinkPreviews(container);
  if (_selectMode) _applySelection();
  const _theirsNow = hist.filter(m => m.sender === 'them').length;
  const _lastMine = hist.length && hist[hist.length - 1].sender === 'me';
  container.dataset.theirs = String(_theirsNow);
  if (_sameChat && _fromBottom > 160 && !_lastMine) {
    container.scrollTop = container.scrollHeight - container.clientHeight - _fromBottom;
    if (_theirsBefore >= 0 && _theirsNow > _theirsBefore) _chatNewBelow += _theirsNow - _theirsBefore;
  } else {
    container.scrollTop = container.scrollHeight;
    _chatNewBelow = 0;
  }
  updateScrollDownButton();
}

// The ↓ button over a chat: back to the newest message, with how many arrived meanwhile.
var _chatNewBelow = 0;
function updateScrollDownButton() {
  const c = document.getElementById('chatMessages');
  const btn = document.getElementById('chatScrollDownBtn');
  if (!c || !btn) return;
  const far = c.scrollHeight - c.scrollTop - c.clientHeight > 260;
  if (!far) _chatNewBelow = 0;
  btn.hidden = !far;
  const n = btn.querySelector('.scroll-down-count');
  if (n) { n.hidden = _chatNewBelow <= 0; n.textContent = _chatNewBelow > 99 ? '99+' : String(_chatNewBelow); }
  btn.setAttribute('aria-label', _chatNewBelow > 0 ? `${_chatNewBelow} new message${_chatNewBelow === 1 ? '' : 's'}. Go to the latest` : 'Go to the latest message');
}
function scrollChatToBottom() {
  const c = document.getElementById('chatMessages');
  if (!c) return;
  _chatNewBelow = 0;
  try { c.scrollTo({ top: c.scrollHeight, behavior: 'smooth' }); } catch (_) { c.scrollTop = c.scrollHeight; }
}
window.scrollChatToBottom = scrollChatToBottom;
document.addEventListener('scroll', e => { if (e.target && e.target.id === 'chatMessages') updateScrollDownButton(); }, true);

// Back-to-back messages from the same person read as one run, like WhatsApp/iMessage:
// tighter gaps, and the bubble "tail" corner only on the last one of the run.
function groupMessageRows(container) {
  if (!container) return;
  const kids = Array.from(container.children);
  let prev = null;
  kids.forEach(el => {
    const isRow = el.classList && el.classList.contains('msg-row');
    if (!isRow) { prev = null; return; }
    el.classList.remove('grp-cont', 'grp-more');
    const side = el.classList.contains('sent') ? 'sent' : 'received';
    const isCall = Boolean(el.querySelector('.msg-call-card'));
    if (prev && prev.side === side && !isCall && !prev.isCall) {
      el.classList.add('grp-cont');
      prev.el.classList.add('grp-more');
    }
    prev = { el, side, isCall };
  });
}
window.groupMessageRows = groupMessageRows;

// ==========================================================
// TAP-TO-RETRY ENGINE FOR FAILED MESSAGES & VOICE NOTES
// ==========================================================
async function retryFailedMessage(partnerId, msgId) {
  if (!partnerId || !msgId) return;
  const conv = conversations[partnerId];
  if (!conv || !Array.isArray(conv.messages)) return;
  const msg = conv.messages.find(m => m.id === msgId);
  if (!msg) return;

  delete msg._uploadFailed;
  delete msg._failed;
  msg._uploading = true;
  renderChatThread();

  try {
    const isVoice = Boolean(msg.isVoice);
    const isVideo = Boolean(msg.videoUrl || msg.isVideo);
    const isImage = Boolean(msg.imageUrl);

    if (isVoice) {
      let cloudUrl = msg.audioUrl;
      const isCloud = cloudUrl && typeof cloudUrl === 'string' && cloudUrl.startsWith('http');
      if (!isCloud && typeof uploadFileToBackend === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
        const matchId = [fbAuth.currentUser.uid, partnerId].sort().join('_');
        try {
          const res = await fetch(cloudUrl);
          const blob = await res.blob();
          const uploadedUrl = await uploadFileToBackend(blob, `chat_media/${matchId}`);
          if (uploadedUrl && typeof uploadedUrl === 'string' && uploadedUrl.startsWith('http')) {
            cloudUrl = uploadedUrl;
            msg.audioUrl = cloudUrl;
          }
        } catch (e) {
          console.warn('retryFailedMessage: voice re-upload failed:', e);
        }
      }

      if (typeof sendRealtimeMessage === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
        const matchId = [fbAuth.currentUser.uid, partnerId].sort().join('_');
        const delivered = await sendRealtimeMessage(matchId, '', true, cloudUrl, '', null, '', false, msgId, msg.duration || '0:05');
        if (!delivered) {
          msg._uploadFailed = true;
          delete msg._uploading;
          renderChatThread();
          saveToStorage();
          showToast('Failed to send voice note. Tap to retry.', 'error', 4500);
          return;
        }
      } else {
        if (typeof triggerAutoReply === 'function') triggerAutoReply();
      }
      delete msg._uploading;
      renderChatThread();
      saveToStorage();
    } else if (isVideo || isImage) {
      let mediaUrl = isVideo ? msg.videoUrl : msg.imageUrl;
      const isCloud = mediaUrl && typeof mediaUrl === 'string' && mediaUrl.startsWith('http');
      if (!isCloud && typeof uploadFileToBackend === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
        const matchId = [fbAuth.currentUser.uid, partnerId].sort().join('_');
        try {
          const res = await fetch(mediaUrl);
          const blob = await res.blob();
          const uploadedUrl = await uploadFileToBackend(blob, `chat_media/${matchId}`);
          if (uploadedUrl && typeof uploadedUrl === 'string' && uploadedUrl.startsWith('http')) {
            mediaUrl = uploadedUrl;
            if (isVideo) msg.videoUrl = mediaUrl;
            else msg.imageUrl = mediaUrl;
          }
        } catch (e) {
          console.warn('retryFailedMessage: media re-upload failed:', e);
        }
      }

      if (!mediaUrl || (!mediaUrl.startsWith('http') && typeof fbAuth !== 'undefined' && fbAuth?.currentUser)) {
        msg._uploadFailed = true;
        delete msg._uploading;
        renderChatThread();
        saveToStorage();
        showToast('Media upload failed. Check connection & tap to retry.', 'error', 5000);
        return;
      }

      if (typeof sendRealtimeMessage === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
        const matchId = [fbAuth.currentUser.uid, partnerId].sort().join('_');
        const delivered = await sendRealtimeMessage(
          matchId,
          isVideo ? 'Video' : 'Photo',
          false,
          '',
          isVideo ? '' : mediaUrl,
          msg.replyTo || null,
          isVideo ? mediaUrl : '',
          isVideo,
          msgId
        );
        if (!delivered) {
          msg._uploadFailed = true;
          delete msg._uploading;
          renderChatThread();
          saveToStorage();
          showToast('Failed to deliver media. Tap to retry.', 'error', 5000);
          return;
        }
      }
      delete msg._uploading;
      renderChatThread();
      saveToStorage();
    } else {
      // Standard text message
      if (typeof sendRealtimeMessage === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
        const matchId = [fbAuth.currentUser.uid, partnerId].sort().join('_');
        const delivered = await sendRealtimeMessage(matchId, msg.text, false, '', '', msg.replyTo || null, '', false, msgId);
        if (!delivered) {
          msg._uploadFailed = true;
          delete msg._uploading;
          renderChatThread();
          saveToStorage();
          showToast('Could not send message. Tap to retry.', 'error', 5000);
          return;
        }
      } else {
        if (typeof triggerAutoReply === 'function') triggerAutoReply();
      }
      delete msg._uploading;
      renderChatThread();
      saveToStorage();
    }
  } catch (err) {
    console.error('retryFailedMessage error:', err);
    msg._uploadFailed = true;
    delete msg._uploading;
    renderChatThread();
    saveToStorage();
    showToast('Send error. Please try again.', 'error');
  }
}
window.retryFailedMessage = retryFailedMessage;

// ==========================================================
// IN-CHAT AI CONVERSATION ASSISTANT ENGINE
// ==========================================================
function getPartnerProfileForChat(partnerId) {
  if (!partnerId) return null;
  return (Array.isArray(matchedUsers) ? matchedUsers.find(u => u.id === partnerId) : null) ||
         (Array.isArray(PROFILES_DATA) ? PROFILES_DATA.find(u => u.id === partnerId) : null) ||
         (typeof PREMIUM_MATCHES !== 'undefined' && Array.isArray(PREMIUM_MATCHES) ? PREMIUM_MATCHES.find(u => u.id === partnerId) : null) ||
         null;
}

function getChatAiSuggestions(partnerId) {
  const partner = getPartnerProfileForChat(partnerId);
  const compat = typeof calculateCompatibility === 'function' ? calculateCompatibility(currentUser, partner) : null;
  
  const pool = [];
  
  // 1. Personalized compatibility icebreakers
  if (compat && Array.isArray(compat.icebreakers)) {
    compat.icebreakers.forEach(ib => {
      const clean = ib.replace(/^["']|["']$/g, '').trim();
      if (clean) pool.push({ text: clean });
    });
  }

  // 2. Profile prompts or bio questions
  if (partner?.prompts && Array.isArray(partner.prompts) && partner.prompts.length > 0) {
    const promptObj = partner.prompts[0];
    const q = promptObj.question || 'About you';
    const a = promptObj.answer || '';
    if (a) {
      pool.push({
        text: `Your answer to "${q}" caught my eye! Tell me more about that?`
      });
    }
  }

  // 3. Shared interest or interest question
  const tags = partner?.tags || partner?.interests || [];
  if (Array.isArray(tags) && tags.length > 0) {
    const tag = tags[0].replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}]/gu, '').trim();
    pool.push({
      text: `I noticed you're into ${tag}. What got you passionate about it?`
    });
  }

  // 4. Fun playful starters
  pool.push({
    text: `Quick icebreaker: what does your ideal low-key Sunday look like?`
  });
  pool.push({
    text: `If you had to pick one song that always puts you in a good mood, what is it?`
  });
  pool.push({
    text: `Spontaneous debate: best comfort food spot in town?`
  });

  return pool;
}

function toggleChatAiAssistant() {
  const panel = document.getElementById('chatAiSuggestionsPanel');
  const btn = document.getElementById('chatAiAssistBtn');
  if (!panel) return;
  const isHidden = panel.style.display === 'none' || !panel.style.display;
  if (isHidden) {
    refreshChatAiSuggestions();
    panel.style.display = 'block';
    if (btn) btn.classList.add('active');
  } else {
    closeChatAiAssistant();
  }
}
window.toggleChatAiAssistant = toggleChatAiAssistant;

function closeChatAiAssistant() {
  const panel = document.getElementById('chatAiSuggestionsPanel');
  const btn = document.getElementById('chatAiAssistBtn');
  if (panel) panel.style.display = 'none';
  if (btn) btn.classList.remove('active');
}
window.closeChatAiAssistant = closeChatAiAssistant;

function refreshChatAiSuggestions() {
  const partnerId = appState.currentChatId;
  const listEl = document.getElementById('chatAiChipsList');
  const badgeEl = document.getElementById('chatAiCompatibilityBadge');
  if (!listEl) return;

  const partner = getPartnerProfileForChat(partnerId);
  const compat = typeof calculateCompatibility === 'function' ? calculateCompatibility(currentUser, partner) : null;
  if (badgeEl) {
    badgeEl.textContent = compat && compat.headline ? compat.headline : '';
    badgeEl.hidden = !badgeEl.textContent;
  }

  const allSuggestions = getChatAiSuggestions(partnerId);
  const shuffled = allSuggestions.sort(() => 0.5 - Math.random()).slice(0, 5);

  const chipsHtml = shuffled.map(sug => `
    <button type="button" class="chat-ai-chip" data-text="${escHtml(sug.text)}" onclick="selectChatAiSuggestion(this.dataset.text)">${escHtml(sug.text)}</button>`).join('');

  listEl.innerHTML = chipsHtml;
}
window.refreshChatAiSuggestions = refreshChatAiSuggestions;

function selectChatAiSuggestion(text) {
  if (!text) return;
  const input = document.getElementById('chatInput');
  if (!input) return;
  input.value = text;
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  if (typeof onChatInputChange === 'function') onChatInputChange();
  closeChatAiAssistant();
  input.focus();
}
window.selectChatAiSuggestion = selectChatAiSuggestion;

// ==========================================================
// SWIPE TO REPLY & QUOTE REPLY HANDLERS
// ==========================================================
let _swipeState = null;
let _replyingToState = null;

function handleMsgTouchStart(e, msgId) {
  if (!e.touches || e.touches.length === 0) return;
  const touch = e.touches[0];
  const row = e.currentTarget || document.querySelector(`.msg-row[data-msg-id="${msgId}"]`);
  _swipeState = {
    msgId,
    startX: touch.clientX,
    startY: touch.clientY,
    el: row,
    isSwiping: false
  };
}

function handleMsgTouchMove(e, msgId) {
  if (!_swipeState || _swipeState.msgId !== msgId || !e.touches || e.touches.length === 0) return;
  const touch = e.touches[0];
  const dx = touch.clientX - _swipeState.startX;
  const dy = touch.clientY - _swipeState.startY;

  if (!_swipeState.isSwiping) {
    if (dx > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      _swipeState.isSwiping = true;
      if (_swipeState.el) _swipeState.el.classList.add('swiping');
    } else if (Math.abs(dy) > 12 || dx < -10) {
      _swipeState = null;
      return;
    }
  }

  if (_swipeState?.isSwiping && dx > 0) {
    const clamped = Math.min(65, dx * 0.55);
    if (_swipeState.el) _swipeState.el.style.transform = `translateX(${clamped}px)`;
  }
}

function handleMsgTouchEnd(e, msgId) {
  if (!_swipeState || _swipeState.msgId !== msgId) {
    _swipeState = null;
    return;
  }
  const el = _swipeState.el;
  const touch = e.changedTouches ? e.changedTouches[0] : null;
  const dx = touch ? (touch.clientX - _swipeState.startX) : 0;

  if (_swipeState.isSwiping && dx >= 22) {
    if (navigator.vibrate) try { navigator.vibrate(30); } catch (_) {}
    startReplyToMessage(msgId);
  }

  if (el) {
    el.classList.remove('swiping');
    el.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)';
    el.style.transform = 'translateX(0)';
    setTimeout(() => {
      if (el) el.style.transition = '';
    }, 200);
  }
  _swipeState = null;
}

function handleMsgMouseDown(e, msgId) {
  if (e.button !== 0) return;
  if (e.target.closest('.msg-reaction-pill, .msg-quote-preview, button, a')) return;

  const row = e.currentTarget || document.querySelector(`.msg-row[data-msg-id="${msgId}"]`);
  _swipeState = {
    msgId,
    startX: e.clientX,
    startY: e.clientY,
    el: row,
    isSwiping: false
  };

  const onMouseMove = (moveEvent) => {
    if (!_swipeState) {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      document.body.style.userSelect = '';
      return;
    }
    const dx = moveEvent.clientX - _swipeState.startX;
    const dy = moveEvent.clientY - _swipeState.startY;

    if (!_swipeState.isSwiping) {
      if (dx > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        _swipeState.isSwiping = true;
        document.body.style.userSelect = 'none';
        if (_swipeState.el) _swipeState.el.classList.add('swiping');
      } else if (Math.abs(dy) > 12 || dx < -10) {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        document.body.style.userSelect = '';
        _swipeState = null;
        return;
      }
    }

    if (_swipeState?.isSwiping && dx > 0) {
      moveEvent.preventDefault();
      const clamped = Math.min(65, dx * 0.55);
      if (_swipeState.el) _swipeState.el.style.transform = `translateX(${clamped}px)`;
    }
  };

  const onMouseUp = (upEvent) => {
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    document.body.style.userSelect = '';
    if (!_swipeState) return;
    const dx = upEvent.clientX - _swipeState.startX;
    if (_swipeState.isSwiping && dx >= 22) {
      if (navigator.vibrate) try { navigator.vibrate(30); } catch (_) {}
      startReplyToMessage(msgId);
    }
    const el = _swipeState.el;
    if (el) {
      el.classList.remove('swiping');
      el.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)';
      el.style.transform = 'translateX(0)';
      setTimeout(() => { if (el) el.style.transition = ''; }, 200);
    }
    _swipeState = null;
  };

  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
}

function startReplyToMessage(msgId) {
  const info = getMessageInfo(msgId);
  if (!info || !info.msg) {
    console.warn('Could not find message for reply:', msgId);
    return;
  }
  const msg = info.msg;
  const isSent = msg.sender === 'me';
  const partner = matchedUsers.find(u => u.id === appState.currentChatId) ||
                  PROFILES_DATA.find(u => u.id === appState.currentChatId) ||
                  conversations[appState.currentChatId]?.partner ||
                  {};
  const partnerName = partner.name || document.getElementById('chatPartnerName')?.textContent?.trim() || 'Match';
  const senderName = isSent ? 'You' : partnerName;
  const previewText = msg.viewOnce ? (msg.viewOnceKind === 'video' ? 'Video (view once)' : 'Photo (view once)') : msg.sticker ? 'Sticker' : msg.imageUrl ? 'Photo' : (msg.isVoice ? 'Voice note' : (msg.isCall ? (msg.callType === 'video' ? 'Video call' : 'Voice call') : (msg.text || '')));

  _replyingToState = {
    id: msgId,
    senderName,
    text: previewText,
    imageUrl: msg.imageUrl || ''
  };

  const replyBar = document.getElementById('chatReplyBar');
  const replySender = document.getElementById('chatReplySender');
  const replyText = document.getElementById('chatReplyText');
  const replyThumbBox = document.getElementById('chatReplyThumbBox');
  const replyThumbImg = document.getElementById('chatReplyThumbImg');

  if (replyBar && replySender && replyText) {
    replySender.textContent = `Replying to ${senderName}`;
    if (msg.imageUrl) {
      replyText.innerHTML = `<span class="quote-photo-label"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="vertical-align:middle;margin-right:4px"><path d="M12 15.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z"/><path d="M9 2L7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z"/></svg>Photo</span>`;
    } else {
      replyText.textContent = previewText;
    }
    if (msg.imageUrl && replyThumbBox && replyThumbImg) {
      replyThumbImg.src = mediaUrl(msg.imageUrl, 'thumb');
      replyThumbBox.style.display = 'block';
    } else if (replyThumbBox) {
      replyThumbBox.style.display = 'none';
    }
    replyBar.classList.add('active');
    replyBar.style.display = 'flex';
  }

  const input = document.getElementById('chatInput');
  if (input) input.focus();
}

function cancelReplyMessage() {
  _replyingToState = null;
  const replyBar = document.getElementById('chatReplyBar');
  const replyThumbBox = document.getElementById('chatReplyThumbBox');
  if (replyThumbBox) replyThumbBox.style.display = 'none';
  if (replyBar) {
    replyBar.classList.remove('active');
    replyBar.style.display = 'none';
  }
}

function scrollToQuotedMessage(msgId) {
  if (!msgId) return;
  // An older message that isn't drawn yet: draw the whole chat first.
  if (!document.querySelector(`.msg-row[data-msg-id="${msgId}"]`)) showWholeChat();
  const targetRow = document.querySelector(`.msg-row[data-msg-id="${msgId}"]`);
  if (targetRow) {
    targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
    targetRow.classList.add('chat-highlight-pulse');
    setTimeout(() => targetRow.classList.remove('chat-highlight-pulse'), 2200);
  }
}

// ==========================================================
// WHATSAPP IN-HEADER CHAT SEARCH
// ==========================================================
let _chatSearchResults = [];
let _chatSearchIndex = -1;

function openChatSearch() {
  showWholeChat(); // search covers the whole chat, not only the messages drawn
  const bar = document.getElementById('chatSearchBar');
  const input = document.getElementById('chatSearchInput');
  const menu = document.getElementById('chatDropdownMenu');
  if (menu) menu.style.display = 'none';
  if (!bar || !input) return;
  bar.classList.add('active');
  bar.style.display = 'flex';
  input.value = '';
  input.focus();
  _chatSearchResults = [];
  _chatSearchIndex = -1;
  updateChatSearchCount();
}

function closeChatSearch() {
  const bar = document.getElementById('chatSearchBar');
  if (bar) {
    bar.classList.remove('active');
    bar.style.display = 'none';
  }
  clearChatSearchHighlights();
  _chatSearchResults = [];
  _chatSearchIndex = -1;
}

function onChatSearchInput(e) {
  const query = (e.target.value || '').trim().toLowerCase();
  clearChatSearchHighlights();
  _chatSearchResults = [];
  _chatSearchIndex = -1;

  if (!query) {
    updateChatSearchCount();
    return;
  }

  const container = document.getElementById('chatMessages');
  if (!container) return;

  const items = container.querySelectorAll('.msg-row, .chat-date-separator');
  items.forEach(item => {
    const text = item.textContent.toLowerCase();
    const dateAttr = (item.getAttribute('data-date') || '').toLowerCase();
    if (text.includes(query) || dateAttr.includes(query)) {
      _chatSearchResults.push(item);
    }
  });

  if (_chatSearchResults.length > 0) {
    _chatSearchIndex = _chatSearchResults.length - 1;
    highlightAndScrollToMatch(_chatSearchIndex);
  }
  updateChatSearchCount();
}

function onChatSearchKeydown(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    if (e.shiftKey) prevSearchMatch();
    else nextSearchMatch();
  } else if (e.key === 'Escape') {
    closeChatSearch();
  }
}

function nextSearchMatch() {
  if (_chatSearchResults.length === 0) return;
  _chatSearchIndex = (_chatSearchIndex + 1) % _chatSearchResults.length;
  highlightAndScrollToMatch(_chatSearchIndex);
  updateChatSearchCount();
}

function prevSearchMatch() {
  if (_chatSearchResults.length === 0) return;
  _chatSearchIndex = (_chatSearchIndex - 1 + _chatSearchResults.length) % _chatSearchResults.length;
  highlightAndScrollToMatch(_chatSearchIndex);
  updateChatSearchCount();
}

function highlightAndScrollToMatch(idx) {
  clearChatSearchHighlights();
  if (idx < 0 || idx >= _chatSearchResults.length) return;
  const target = _chatSearchResults[idx];
  target.classList.add('chat-highlight-pulse');
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function clearChatSearchHighlights() {
  document.querySelectorAll('.chat-highlight-pulse').forEach(el => {
    el.classList.remove('chat-highlight-pulse');
  });
}

function updateChatSearchCount() {
  const countEl = document.getElementById('chatSearchCount');
  if (!countEl) return;
  if (_chatSearchResults.length === 0) {
    countEl.textContent = '0/0';
  } else {
    countEl.textContent = `${_chatSearchIndex + 1}/${_chatSearchResults.length}`;
  }
}

// ---------- Drafts: unsent text stays with its chat ----------
const DRAFTS_KEY = 'hmbs_chat_drafts';
function _readDrafts() { try { return JSON.parse(localStorage.getItem(DRAFTS_KEY) || '{}') || {}; } catch (_) { return {}; } }
function getChatDraft(chatId) { return (chatId && _readDrafts()[chatId]) || ''; }
function setChatDraft(chatId, text) {
  if (!chatId) return;
  const all = _readDrafts();
  const t = String(text || '');
  if (t.trim()) all[chatId] = t.slice(0, 4000); else delete all[chatId];
  try { localStorage.setItem(DRAFTS_KEY, JSON.stringify(all)); } catch (_) {}
}
window.getChatDraft = getChatDraft;
window.setChatDraft = setChatDraft;

function onChatInputChange() {
  const input = document.getElementById('chatInput');
  const sendBtn = document.getElementById('chatSendBtn');
  const micBtn = document.getElementById('micBtn');
  if (!input) return;
  let editing = false;
  try { editing = Boolean(_editingState); } catch (_) {} // declared further down the file
  if (appState.currentChatId && !editing) {
    const had = Boolean(getChatDraft(appState.currentChatId));
    setChatDraft(appState.currentChatId, input.value);
    // The inbox shows "Draft:" for this chat; refresh it when that starts or stops.
    if (had !== Boolean(input.value.trim()) && typeof renderConversationList === 'function') renderConversationList();
  }

  // Auto-grow textarea height like WhatsApp & Telegram
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 110) + 'px';

  const text = input.value;
  const hasText = text.trim().length > 0;
  if (sendBtn) sendBtn.style.display = hasText ? 'flex' : 'none';
  if (micBtn) micBtn.style.display = hasText ? 'none' : 'flex';
}
window.onChatInputChange = onChatInputChange;

function toggleEmojiPicker() {
  const panel = document.getElementById('emojiPickerPanel');
  const input = document.getElementById('chatInput');
  if (!panel) return;
  const isOpen = panel.style.display === 'flex';
  if (isOpen) {
    closeEmojiPicker();
    if (input) input.focus();
  } else {
    openEmojiPicker();
  }
}
window.toggleEmojiPicker = toggleEmojiPicker;

function openEmojiPicker() {
  const panel = document.getElementById('emojiPickerPanel');
  const toggleBtn = document.getElementById('emojiToggleBtn');
  if (!panel) return;
  panel.style.display = 'flex';
  if (toggleBtn) {
    toggleBtn.classList.add('active-emoji');
    toggleBtn.innerHTML = KEYBOARD_SVG;
    toggleBtn.title = 'Keyboard';
    toggleBtn.setAttribute('aria-label', 'Keyboard');
  }
  renderEmojiCategory(currentEmojiCategory);
  loadEmojiData();
}
window.openEmojiPicker = openEmojiPicker;

function closeEmojiPicker() {
  const panel = document.getElementById('emojiPickerPanel');
  const toggleBtn = document.getElementById('emojiToggleBtn');
  if (!panel) return;
  panel.style.display = 'none';
  if (toggleBtn) {
    toggleBtn.classList.remove('active-emoji');
    toggleBtn.innerHTML = SMILEY_SVG;
    toggleBtn.title = 'Emoji';
    toggleBtn.setAttribute('aria-label', 'Emoji');
  }
}
window.closeEmojiPicker = closeEmojiPicker;

function switchEmojiCategory(cat, btn) {
  currentEmojiCategory = cat;
  document.querySelectorAll('.emoji-cat-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const searchInput = document.getElementById('emojiSearchInput');
  if (searchInput) searchInput.value = '';
  renderEmojiCategory(cat);
}
window.switchEmojiCategory = switchEmojiCategory;

// ---------- Emoji keyboard ----------
// The full Unicode list (about 1,800, Emoji 13.1 and older so they show on most phones) loads
// the first time the keyboard opens. Recently used come first, like WhatsApp.
var EMOJI_TABS = [['recent', '🕘', 'Recently used'], ['smileys', '😀', 'Smileys and emotion'], ['people', '👋', 'People and body'],
  ['animals', '🐶', 'Animals and nature'], ['food', '🍔', 'Food and drink'], ['travel', '✈️', 'Travel and places'],
  ['activities', '⚽', 'Activities'], ['objects', '💡', 'Objects'], ['symbols', '❤️', 'Symbols'], ['flags', '🏁', 'Flags']];
var _emojiDataPromise = null;
function loadEmojiData() {
  if (window.HM_EMOJI) return Promise.resolve(window.HM_EMOJI);
  if (_emojiDataPromise) return _emojiDataPromise;
  _emojiDataPromise = new Promise((resolve) => {
    const sc = document.createElement('script');
    sc.src = '/vendor/emoji-data.js?v=1';
    sc.async = true;
    sc.onload = () => resolve(window.HM_EMOJI || null);
    sc.onerror = () => { _emojiDataPromise = null; resolve(null); };
    document.head.appendChild(sc);
  });
  return _emojiDataPromise;
}
function getRecentEmojis() {
  try { const r = JSON.parse(localStorage.getItem('hmbs_emoji_recent') || '[]'); if (Array.isArray(r) && r.length) return r; } catch (_) {}
  return ['😂', '❤️', '😍', '🥰', '😊', '🙏', '😘', '🔥', '👍', '😭', '🥺', '😁', '💯', '🤣', '😉', '💕'];
}
function rememberEmoji(e) {
  if (!e) return;
  const list = [e, ...getRecentEmojis().filter(x => x !== e)].slice(0, 32);
  try { localStorage.setItem('hmbs_emoji_recent', JSON.stringify(list)); } catch (_) {}
}
// [[emoji, name], ...] for a tab. Falls back to the small built-in list if the full one can't load.
function emojiListFor(cat) {
  if (cat === 'recent') {
    const names = {};
    (window.HM_EMOJI || []).forEach(g => g.e.forEach(([e, n]) => { names[e] = n; }));
    return getRecentEmojis().map(e => [e, names[e] || '']);
  }
  const group = (window.HM_EMOJI || []).find(g => g.k === cat);
  if (group) return group.e;
  const old = { people: 'gestures', symbols: 'love', travel: 'objects', flags: 'symbols' }[cat] || cat;
  return (CATEGORIZED_EMOJIS[old] || CATEGORIZED_EMOJIS.smileys).map(e => [e, '']);
}
function emojiButtonsHtml(list, cls, attr) {
  return list.map(([e, n]) => `<button type="button" class="${cls}" ${attr(e)} title="${escHtml(n || e)}" aria-label="${escHtml(n || e)}">${e}</button>`).join('');
}
function renderEmojiTabs() {
  const tabs = document.getElementById('emojiCategoryTabs');
  if (!tabs || tabs.dataset.full === '1') return;
  tabs.dataset.full = '1';
  tabs.innerHTML = EMOJI_TABS.map(([k, e, label]) =>
    `<button type="button" class="emoji-cat-btn${k === currentEmojiCategory ? ' active' : ''}" role="tab" aria-selected="${k === currentEmojiCategory}" onclick="switchEmojiCategory('${k}', this)" aria-label="${label}">${e}</button>`).join('');
}
function renderEmojiCategory(cat) {
  const grid = document.getElementById('emojiGrid');
  if (!grid) return;
  renderEmojiTabs();
  grid.innerHTML = emojiButtonsHtml(emojiListFor(cat), 'emoji-cell', (e) => `onclick="insertEmoji('${e}')"`);
  grid.scrollTop = 0;
  if (!window.HM_EMOJI) loadEmojiData().then(d => { if (d && currentEmojiCategory === cat) renderEmojiCategory(cat); });
}
window.renderEmojiCategory = renderEmojiCategory;

function searchEmojis(query) {
  const q = (query || '').trim().toLowerCase();
  const grid = document.getElementById('emojiGrid');
  if (!grid) return;
  if (!q) { renderEmojiCategory(currentEmojiCategory); return; }
  document.querySelectorAll('.emoji-cat-btn').forEach(b => b.classList.remove('active'));
  const results = searchEmojiList(q);
  if (!results.length) {
    grid.innerHTML = `<div class="emoji-empty">No emoji found for “${escHtml(q)}”. Try heart, laugh, kiss, fire, food…</div>`;
    return;
  }
  grid.innerHTML = emojiButtonsHtml(results, 'emoji-cell', (e) => `onclick="insertEmoji('${e}')"`);
}
// Matches the start of any word in the emoji's name ("heart" finds ❤️ 💔 😍…), plus the old keyword list.
function searchEmojiList(q) {
  const out = []; const seen = new Set();
  const add = (e, n) => { if (!seen.has(e)) { seen.add(e); out.push([e, n]); } };
  (window.HM_EMOJI || []).forEach(g => g.e.forEach(([e, n]) => {
    const words = n.toLowerCase().split(/[\s:,-]+/);
    if (words.some(w => w.startsWith(q)) || (q.length >= 4 && n.toLowerCase().includes(q))) add(e, n);
  }));
  if (typeof EMOJI_KEYWORDS !== 'undefined') {
    for (const [e, kw] of Object.entries(EMOJI_KEYWORDS)) if (String(kw).toLowerCase().split(/\s+/).some(w => w.startsWith(q))) add(e, '');
  }
  return out.slice(0, 240);
}
window.searchEmojis = searchEmojis;

function insertEmoji(emoji) {
  const input = document.getElementById('chatInput');
  if (!input) return;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.setRangeText(emoji, start, end, 'end');
  rememberEmoji(emoji);
  onChatInputChange();
}
window.insertEmoji = insertEmoji;

function backspaceEmoji() {
  const input = document.getElementById('chatInput');
  if (!input) return;
  const val = input.value;
  if (!val) return;
  const start = input.selectionStart ?? val.length;
  const end = input.selectionEnd ?? val.length;
  if (start !== end) {
    input.setRangeText('', start, end, 'end');
  } else if (start > 0) {
    const chars = Array.from(val.slice(0, start));
    chars.pop();
    const remainingBefore = chars.join('');
    const after = val.slice(start);
    input.value = remainingBefore + after;
    input.setSelectionRange(remainingBefore.length, remainingBefore.length);
  }
  onChatInputChange();
}
window.backspaceEmoji = backspaceEmoji;

_lightboxCurrentSrc = '';
_lightboxCurrentMsgId = '';
let _lightboxSwipeBound = false;
let _lightboxSwipeY = 0;
let _lightboxSwipeStartY = 0;
let _lightboxSwipeStartX = 0;
let _lightboxSwipeStartTime = 0;
let _lightboxIsSwiping = false;

_lightboxRotation = 0;
_lightboxIsVideo = false;

function openImageLightbox(src, msgId, isVideo = false) {
  const modal = document.getElementById('chatImageLightbox');
  const img = document.getElementById('lightboxImg');
  const videoEl = document.getElementById('lightboxVideo');
  if (!modal || !src) return;

  _lightboxCurrentSrc = src;
  _lightboxCurrentMsgId = msgId || '';
  _lightboxIsVideo = Boolean(isVideo);
  _lightboxRotation = 0;
  resetLightboxZoom();
  const _lbImg0 = document.getElementById('lightboxImg');
  if (_lbImg0) _lbImg0.style.transform = '';

  const menu = document.getElementById('lightboxDropdownMenu');
  if (menu) menu.style.display = 'none';

  // Get message info for header metadata matching WhatsApp Screenshot
  const partner = matchedUsers.find(u => u.id === appState.currentChatId) ||
                  PROFILES_DATA.find(u => u.id === appState.currentChatId) ||
                  conversations[appState.currentChatId]?.partner ||
                  {};
  let senderName = partner.name || document.getElementById('chatPartnerName')?.textContent?.trim() || 'Match';
  let timeMeta = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ', ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  if (msgId) {
    const { msg } = getMessageInfo(msgId);
    if (msg) {
      if (msg.sender === 'me') {
        senderName = 'You';
      }
      const dateH = getWhatsAppDateHeader(msg.timestamp, msg.time);
      const timeS = formatWhatsAppTime(msg.timestamp, msg.time);
      timeMeta = `${dateH || 'Today'}, ${timeS || ''}`.trim();

      const starBtn = document.getElementById('lightboxStarBtn');
      if (starBtn) {
        starBtn.style.color = msg.starred ? 'var(--gold)' : '';
        starBtn.querySelector('.i')?.classList.toggle('i-fill', Boolean(msg.starred));
      }
    }
  }

  const nameEl = document.getElementById('lightboxUserName');
  const metaEl = document.getElementById('lightboxTimeMeta');
  if (nameEl) nameEl.textContent = senderName;
  if (metaEl) metaEl.textContent = timeMeta;

  // Display caption if message has one
  const capBar = document.getElementById('lightboxCaptionBar');
  const capText = document.getElementById('lightboxCaptionText');
  if (capBar && capText) {
    let captionStr = '';
    if (msgId) {
      const { msg } = getMessageInfo(msgId);
      const rawText = typeof msg?.text === 'string' ? msg.text.trim() : '';
      if (rawText && rawText !== 'Photo' && rawText !== 'Video' && rawText !== '📷 Photo' && rawText !== '📹 Video') {
        captionStr = rawText;
      }
    }
    if (captionStr) {
      capText.textContent = captionStr;
      capBar.style.display = 'block';
    } else {
      capBar.style.display = 'none';
    }
  }

  // Toggle image vs video
  if (_lightboxIsVideo) {
    if (img) img.style.display = 'none';
    if (videoEl) {
      videoEl.style.display = 'block';
      videoEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
      videoEl.style.opacity = '1';
      videoEl.style.transition = 'none';
      videoEl.src = mediaUrl(src, 'video');
      videoEl.play().catch(() => {});
    }
  } else {
    if (videoEl) {
      videoEl.pause();
      videoEl.src = '';
      videoEl.style.display = 'none';
    }
    if (img) {
      img.style.display = 'block';
      img.style.transform = 'translate3d(0, 0, 0) scale(1)';
      img.style.opacity = '1';
      img.style.transition = 'none';
      img.src = mediaUrl(src, 'full');
    }
  }

  const topBar = document.getElementById('lightboxTopBar');
  const bottomBar = document.getElementById('lightboxBottomBar');
  if (topBar) topBar.style.opacity = '1';
  if (bottomBar) bottomBar.style.opacity = '1';

  modal.style.backgroundColor = '#000';
  modal.style.display = 'flex';

  const replyInput = document.getElementById('lightboxReplyInput');
  if (replyInput) { replyInput.value = ''; lightboxReplyTyping(replyInput); }

  initLightboxSwipeGestures();
  initLightboxZoom();
}
window.openImageLightbox = openImageLightbox;

function closeImageLightbox() {
  const modal = document.getElementById('chatImageLightbox');
  const img = document.getElementById('lightboxImg');
  const videoEl = document.getElementById('lightboxVideo');
  const menu = document.getElementById('lightboxDropdownMenu');
  if (!modal) return;
  if (menu) menu.style.display = 'none';
  if (img) {
    img.style.transform = 'translate3d(0, 0, 0) scale(1)';
    img.style.transition = 'none';
  }
  if (videoEl) {
    videoEl.pause();
    videoEl.src = '';
    videoEl.style.display = 'none';
  }
  modal.style.display = 'none';
  if (typeof _lightboxCurrentSrc !== 'undefined') _lightboxCurrentSrc = '';
  _lightboxCurrentMsgId = '';
  _lightboxIsVideo = false;
  _lightboxRotation = 0;
}
window.closeImageLightbox = closeImageLightbox;

function initLightboxSwipeGestures() {
  if (_lightboxSwipeBound) return;
  _lightboxSwipeBound = true;

  const modal = document.getElementById('chatImageLightbox');
  const img = document.getElementById('lightboxImg');
  const topBar = document.getElementById('lightboxTopBar');
  const bottomBar = document.getElementById('lightboxBottomBar');
  if (!modal || !img) return;

  function onTouchStart(e) {
    if (e.target.closest('button, input, textarea, a, .lightbox-top-bar, .lightbox-bottom-bar')) return;
    if (!e.touches || e.touches.length === 0) return;
    if (e.touches.length > 1 || _lbZoom.s > 1.01) { _lightboxSwipeStartY = 0; return; } // zooming/panning, not dismissing

    _lightboxSwipeStartY = e.touches[0].clientY;
    _lightboxSwipeStartX = e.touches[0].clientX;
    _lightboxSwipeStartTime = Date.now();
    _lightboxSwipeY = 0;
    _lightboxIsSwiping = false;
    img.style.transition = 'none';
  }

  function onTouchMove(e) {
    if (!_lightboxSwipeStartY || !e.touches || e.touches.length === 0) return;
    if (e.touches.length > 1 || _lbZoom.s > 1.01) { _lightboxSwipeStartY = 0; return; }
    const currentY = e.touches[0].clientY;
    const currentX = e.touches[0].clientX;
    const dy = currentY - _lightboxSwipeStartY;
    const dx = currentX - _lightboxSwipeStartX;

    if (!_lightboxIsSwiping) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.1) {
        _lightboxIsSwiping = true;
      } else if (Math.abs(dx) > 15) {
        _lightboxSwipeStartY = 0;
        return;
      }
    }

    if (_lightboxIsSwiping) {
      if (e.cancelable) e.preventDefault();
      _lightboxSwipeY = dy;
      const absY = Math.abs(dy);
      const scale = Math.max(0.72, 1 - absY / 1000);
      img.style.transform = `translate3d(0, ${dy}px, 0) scale(${scale})`;

      const opacity = Math.max(0.15, 1 - absY / 380);
      modal.style.backgroundColor = `rgba(0, 0, 0, ${opacity})`;
      if (topBar) topBar.style.opacity = `${opacity}`;
      if (bottomBar) bottomBar.style.opacity = `${opacity}`;
    }
  }

  function onTouchEnd() {
    if (!_lightboxSwipeStartY) return;
    const dt = Date.now() - _lightboxSwipeStartTime;
    const absY = Math.abs(_lightboxSwipeY);
    const velocity = absY / (dt || 1);

    // If dragged > 60px vertically or flicked fast: dismiss lightbox smoothly
    if (_lightboxIsSwiping && (absY > 60 || (velocity > 0.4 && absY > 25))) {
      img.style.transition = 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.18s ease';
      img.style.transform = `translate3d(0, ${_lightboxSwipeY > 0 ? 450 : -450}px, 0) scale(0.6)`;
      img.style.opacity = '0';
      modal.style.backgroundColor = 'rgba(0, 0, 0, 0)';
      if (topBar) topBar.style.opacity = '0';
      if (bottomBar) bottomBar.style.opacity = '0';
      setTimeout(() => {
        closeImageLightbox();
      }, 190);
    } else if (_lightboxIsSwiping) {
      // Spring back to center
      img.style.transition = 'transform 0.22s ease-out, opacity 0.22s ease-out';
      img.style.transform = 'translate3d(0, 0, 0) scale(1)';
      img.style.opacity = '1';
      modal.style.backgroundColor = '#000';
      if (topBar) topBar.style.opacity = '1';
      if (bottomBar) bottomBar.style.opacity = '1';
    }

    _lightboxSwipeStartY = 0;
    _lightboxSwipeStartX = 0;
    _lightboxSwipeY = 0;
    _lightboxIsSwiping = false;
  }

  modal.addEventListener('touchstart', onTouchStart, { passive: true });
  modal.addEventListener('touchmove', onTouchMove, { passive: false });
  modal.addEventListener('touchend', onTouchEnd, { passive: true });

  // Mouse drag support for desktop
  let isMouseDown = false;
  modal.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button, input, textarea, a, .lightbox-top-bar, .lightbox-bottom-bar')) return;
    isMouseDown = true;
    _lightboxSwipeStartY = e.clientY;
    _lightboxSwipeStartX = e.clientX;
    _lightboxSwipeStartTime = Date.now();
    _lightboxSwipeY = 0;
    _lightboxIsSwiping = false;
    img.style.transition = 'none';
  });

  window.addEventListener('mousemove', (e) => {
    if (!isMouseDown) return;
    const dy = e.clientY - _lightboxSwipeStartY;
    const dx = e.clientX - _lightboxSwipeStartX;
    if (!_lightboxIsSwiping) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        _lightboxIsSwiping = true;
      }
    }
    if (_lightboxIsSwiping) {
      e.preventDefault();
      _lightboxSwipeY = dy;
      const absY = Math.abs(dy);
      const scale = Math.max(0.72, 1 - absY / 1000);
      img.style.transform = `translate3d(0, ${dy}px, 0) scale(${scale})`;
      const opacity = Math.max(0.15, 1 - absY / 380);
      modal.style.backgroundColor = `rgba(0, 0, 0, ${opacity})`;
      if (topBar) topBar.style.opacity = `${opacity}`;
      if (bottomBar) bottomBar.style.opacity = `${opacity}`;
    }
  });

  window.addEventListener('mouseup', () => {
    if (!isMouseDown) return;
    isMouseDown = false;
    onTouchEnd();
  });
}

function downloadLightboxImage() {
  if (!_lightboxCurrentSrc) return;
  const a = document.createElement('a');
  a.href = _lightboxCurrentSrc;
  a.download = `HookMe_photo_${Date.now()}.jpg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showToast('Photo saved to gallery', 'gold');
}
window.downloadLightboxImage = downloadLightboxImage;

function forwardLightboxImage() {
  if (!_lightboxCurrentMsgId) {
    showToast('Select a chat to forward', 'info');
    return;
  }
  // closeImageLightbox() clears the current id, so keep it first.
  const msgId = _lightboxCurrentMsgId;
  closeImageLightbox();
  forwardMessagePrompt(msgId);
}
window.forwardLightboxImage = forwardLightboxImage;

function toggleLightboxStar() {
  if (!_lightboxCurrentMsgId) return;
  const { msg } = getMessageInfo(_lightboxCurrentMsgId);
  if (!msg) return;
  msg.starred = !msg.starred;
  const starBtn = document.getElementById('lightboxStarBtn');
  if (starBtn) {
    starBtn.style.color = msg.starred ? '#F4C550' : '#fff';
  }
  saveToStorage();
}
window.toggleLightboxStar = toggleLightboxStar;

function showLightboxMenu(event) {
  if (event && event.stopPropagation) event.stopPropagation();
  const menu = document.getElementById('lightboxDropdownMenu');
  if (!menu) return;
  _syncWallpaperResetItems();
  const isShown = menu.style.display === 'block';
  menu.style.display = isShown ? 'none' : 'block';
}
window.showLightboxMenu = showLightboxMenu;

// Close lightbox menu when clicking outside
window.addEventListener('click', (e) => {
  const menu = document.getElementById('lightboxDropdownMenu');
  if (menu && menu.style.display === 'block' && !e.target.closest('#lightboxDropdownMenu') && !e.target.closest('.lightbox-icon-btn')) {
    menu.style.display = 'none';
  }
});

function setLightboxAsChatBackground() {
  const menu = document.getElementById('lightboxDropdownMenu');
  if (menu) menu.style.display = 'none';
  if (!_lightboxCurrentSrc) return;

  const currentChatId = appState.currentChatId;
  if (!currentChatId) {
    showToast('Open a chat to set background', 'info');
    return;
  }

  try {
    localStorage.setItem('hmbs_chat_bg_' + currentChatId, _lightboxCurrentSrc);
  } catch (e) {}

  applyChatCustomBackground(currentChatId);
}
window.setLightboxAsChatBackground = setLightboxAsChatBackground;

function viewLightboxInChat() {
  const menu = document.getElementById('lightboxDropdownMenu');
  if (menu) menu.style.display = 'none';
  const msgId = _lightboxCurrentMsgId;
  closeImageLightbox();

  if (msgId) {
    setTimeout(() => {
      const msgCard = document.querySelector(`[data-msgid="${msgId}"]`);
      if (msgCard) {
        msgCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        msgCard.style.outline = '2px solid var(--gold-1, #E3B34D)';
        setTimeout(() => { msgCard.style.outline = 'none'; }, 1500);
      }
    }, 150);
  }
}
window.viewLightboxInChat = viewLightboxInChat;

// ---------- Zoom in the photo viewer: pinch, double-tap, or scroll on a computer ----------
var _lbZoom = { s: 1, x: 0, y: 0 };
var _lbZoomBound = false;
function _lbApply(animate) {
  const img = document.getElementById('lightboxImg');
  if (!img) return;
  img.style.transition = animate ? 'transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none';
  img.style.transform = `translate3d(${_lbZoom.x}px, ${_lbZoom.y}px, 0) scale(${_lbZoom.s}) rotate(${_lightboxRotation || 0}deg)`;
  img.style.cursor = _lbZoom.s > 1.01 ? 'grab' : '';
}
function _lbClamp() {
  const img = document.getElementById('lightboxImg');
  if (!img) return;
  _lbZoom.s = Math.min(5, Math.max(1, _lbZoom.s));
  if (_lbZoom.s <= 1.01) { _lbZoom = { s: 1, x: 0, y: 0 }; return; }
  const maxX = (img.clientWidth * (_lbZoom.s - 1)) / 2, maxY = (img.clientHeight * (_lbZoom.s - 1)) / 2;
  _lbZoom.x = Math.max(-maxX, Math.min(maxX, _lbZoom.x));
  _lbZoom.y = Math.max(-maxY, Math.min(maxY, _lbZoom.y));
}
// Zoom so the point (px, py) on screen stays under the finger/cursor.
function _lbZoomAt(newS, px, py) {
  const img = document.getElementById('lightboxImg');
  if (!img) return;
  const r = img.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const k = newS / _lbZoom.s;
  _lbZoom.x += (px - cx) * (1 - k);
  _lbZoom.y += (py - cy) * (1 - k);
  _lbZoom.s = newS;
  _lbClamp();
}
function resetLightboxZoom() { _lbZoom = { s: 1, x: 0, y: 0 }; }
function initLightboxZoom() {
  if (_lbZoomBound) return;
  const img = document.getElementById('lightboxImg');
  if (!img) return;
  _lbZoomBound = true;
  let pinch = null, pan = null, lastTap = 0;
  const dist = t => Math.hypot(t[1].clientX - t[0].clientX, t[1].clientY - t[0].clientY);
  img.addEventListener('touchstart', e => {
    if (e.touches.length === 2) {
      pinch = { d: dist(e.touches), s: _lbZoom.s, mx: (e.touches[0].clientX + e.touches[1].clientX) / 2, my: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
      pan = null;
    } else if (e.touches.length === 1) {
      const now = Date.now(), t = e.touches[0];
      if (now - lastTap < 280) {
        e.preventDefault();
        if (_lbZoom.s > 1.01) resetLightboxZoom(); else _lbZoomAt(2.5, t.clientX, t.clientY);
        _lbApply(true); lastTap = 0; return;
      }
      lastTap = now;
      if (_lbZoom.s > 1.01) pan = { x: t.clientX, y: t.clientY, ox: _lbZoom.x, oy: _lbZoom.y };
    }
  }, { passive: false });
  img.addEventListener('touchmove', e => {
    if (pinch && e.touches.length === 2) {
      e.preventDefault();
      _lbZoom.s = pinch.s; // zoom from the starting scale around the pinch centre
      _lbZoomAt(Math.min(5, Math.max(1, pinch.s * dist(e.touches) / pinch.d)), pinch.mx, pinch.my);
      _lbApply(false);
    } else if (pan && e.touches.length === 1) {
      e.preventDefault();
      _lbZoom.x = pan.ox + (e.touches[0].clientX - pan.x);
      _lbZoom.y = pan.oy + (e.touches[0].clientY - pan.y);
      _lbClamp(); _lbApply(false);
    }
  }, { passive: false });
  img.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; if (!e.touches.length) pan = null; _lbClamp(); _lbApply(true); });
  img.addEventListener('dblclick', e => {
    if (_lbZoom.s > 1.01) resetLightboxZoom(); else _lbZoomAt(2.5, e.clientX, e.clientY);
    _lbApply(true);
  });
  img.addEventListener('wheel', e => {
    e.preventDefault();
    _lbZoomAt(_lbZoom.s * (e.deltaY < 0 ? 1.15 : 0.87), e.clientX, e.clientY);
    _lbApply(false);
  }, { passive: false });
  let mpan = null;
  img.addEventListener('mousedown', e => { if (_lbZoom.s > 1.01) { e.preventDefault(); mpan = { x: e.clientX, y: e.clientY, ox: _lbZoom.x, oy: _lbZoom.y }; } });
  window.addEventListener('mousemove', e => { if (!mpan) return; _lbZoom.x = mpan.ox + e.clientX - mpan.x; _lbZoom.y = mpan.oy + e.clientY - mpan.y; _lbClamp(); _lbApply(false); });
  window.addEventListener('mouseup', () => { mpan = null; });
}
window.resetLightboxZoom = resetLightboxZoom;

function rotateLightboxImage() {
  const menu = document.getElementById('lightboxDropdownMenu');
  if (menu) menu.style.display = 'none';
  const img = document.getElementById('lightboxImg');
  if (!img) return;

  _lightboxRotation = (_lightboxRotation + 90) % 360;
  img.style.transition = 'transform 0.25s ease';
  img.style.transform = `translate3d(0, 0, 0) scale(1) rotate(${_lightboxRotation}deg)`;
}
window.rotateLightboxImage = rotateLightboxImage;

// Share a photo/video (or text) outside the app: the Android share sheet in the app,
// the system share sheet in a browser. Never just copies a link.
async function shareMediaOutside(src, { isVideo = false, text = '' } = {}) {
  let blob = null;
  if (src) { try { const res = await fetch(src); if (res.ok) blob = await res.blob(); } catch (_) {} }
  const mime = (blob && blob.type) || (isVideo ? 'video/mp4' : 'image/jpeg');
  const plugin = (typeof nativePushPlugin === 'function') ? nativePushPlugin() : null;
  if (plugin && typeof plugin.share === 'function') {
    try {
      if (blob) await plugin.share({ base64: String(await _blobToBase64(blob)).split(',').pop(), mimeType: mime, text });
      else await plugin.share({ text: [text, src && !src.startsWith('data:') ? src : ''].filter(Boolean).join('\n') });
      return true;
    } catch (_) { /* older app build without share: fall through */ }
  }
  if (navigator.share) {
    try {
      const ext = (mime.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      const file = blob ? new File([blob], `hookme.${ext}`, { type: mime }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], text: text || undefined });
      else if (src && !src.startsWith('data:')) await navigator.share({ url: src, text: text || undefined });
      else if (text) await navigator.share({ text });
      else throw new Error('nothing to share');
      return true;
    } catch (e) { if (e && e.name === 'AbortError') return true; }
  }
  if (src) {
    if (typeof downloadLightboxImage === 'function' && _lightboxCurrentSrc === src) downloadLightboxImage();
    else { const a = document.createElement('a'); a.href = src; a.download = isVideo ? 'hookme.mp4' : 'hookme.jpg'; document.body.appendChild(a); a.click(); a.remove(); }
    showToast('Sharing isn’t available here, so the file was saved instead.', 'info');
    return false;
  }
  showToast('Sharing isn’t available on this device.', 'info');
  return false;
}
window.shareMediaOutside = shareMediaOutside;

async function shareLightboxImage() {
  const menu = document.getElementById('lightboxDropdownMenu');
  if (menu) menu.style.display = 'none';
  if (!_lightboxCurrentSrc) return;
  await shareMediaOutside(_lightboxCurrentSrc, { isVideo: _lightboxIsVideo });
}
window.shareLightboxImage = shareLightboxImage;

async function deleteLightboxImage() {
  const menu = document.getElementById('lightboxDropdownMenu');
  if (menu) menu.style.display = 'none';
  if (!_lightboxCurrentMsgId) {
    closeImageLightbox();
    return;
  }

  if (!(await confirmDialog({ title: 'Delete this media message?', message: 'It is removed from the conversation.', confirmLabel: 'Delete', danger: true }))) return;

  const partnerId = appState.currentChatId;
  if (partnerId && conversations[partnerId]) {
    const idx = conversations[partnerId].messages.findIndex(m => m.id === _lightboxCurrentMsgId);
    if (idx !== -1) {
      conversations[partnerId].messages.splice(idx, 1);
      renderChatThread();
      renderConversationList();
      renderChatsInbox();
      saveToStorage();
    }
  }

  closeImageLightbox();
}
window.deleteLightboxImage = deleteLightboxImage;

function quickReactLightbox(emoji) {
  if (!emoji || !_lightboxCurrentMsgId) {
    return;
  }
  const partnerId = appState.currentChatId;
  const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || '';
  const matchId = (myUid && partnerId) ? [myUid, partnerId].sort().join('_') : partnerId;
  toggleMsgReaction(matchId, _lightboxCurrentMsgId, emoji);
  if (navigator.vibrate) try { navigator.vibrate(25); } catch (_) {}
}
window.quickReactLightbox = quickReactLightbox;

// Full emoji picker as a bottom sheet, for reacting with any emoji (not only the quick six).
let _emojiSheetPick = null;
function openEmojiSheet(onPick) {
  closeEmojiSheet();
  _emojiSheetPick = typeof onPick === 'function' ? onPick : null;
  const ov = document.createElement('div');
  ov.id = 'emojiSheet';
  ov.className = 'emoji-sheet-overlay';
  ov.innerHTML = `
    <div class="emoji-sheet" role="dialog" aria-modal="true" aria-label="Choose an emoji">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="input-wrap emoji-sheet-search"><svg class="i" aria-hidden="true"><use href="#i-search"/></svg><input class="input" type="search" placeholder="Search emoji" aria-label="Search emoji"></div>
      <div class="emoji-sheet-tabs" role="tablist">${EMOJI_TABS.map(([k, e, label], i) =>
        `<button type="button" class="emoji-sheet-tab${i === 0 ? ' active' : ''}" data-cat="${k}" role="tab" aria-selected="${i === 0}" aria-label="${label}">${e}</button>`).join('')}</div>
      <div class="emoji-sheet-grid" id="emojiSheetGrid"></div>
    </div>`;
  const grid = ov.querySelector('#emojiSheetGrid');
  let current = 'recent';
  const btns = (list) => emojiButtonsHtml(list, 'emoji-sheet-btn', (e) => `data-emoji="${e}"`);
  const show = (cat) => { current = cat; grid.innerHTML = btns(emojiListFor(cat)); grid.scrollTop = 0; };
  show('recent');
  loadEmojiData().then(() => { if (document.body.contains(ov) && !ov.querySelector('.emoji-sheet-search input').value) show(current); });
  ov.querySelector('.emoji-sheet-search input').addEventListener('input', (ev) => {
    const q = ev.target.value.trim().toLowerCase();
    if (!q) { show(current); return; }
    grid.innerHTML = btns(searchEmojiList(q)) || '<div class="emoji-empty">No emoji found.</div>';
  });
  ov.addEventListener('click', (ev) => {
    if (ev.target === ov) { closeEmojiSheet(); return; }
    const tab = ev.target.closest('.emoji-sheet-tab');
    if (tab) {
      ov.querySelectorAll('.emoji-sheet-tab').forEach(t => { t.classList.toggle('active', t === tab); t.setAttribute('aria-selected', String(t === tab)); });
      ov.querySelector('.emoji-sheet-search input').value = '';
      show(tab.dataset.cat);
      return;
    }
    const btn = ev.target.closest('.emoji-sheet-btn');
    if (btn) {
      const pick = _emojiSheetPick;
      rememberEmoji(btn.dataset.emoji);
      closeEmojiSheet();
      if (pick) pick(btn.dataset.emoji);
    }
  });
  (document.querySelector('.app-shell') || document.body).appendChild(ov);
  dialogOpened(ov, { close: closeEmojiSheet }); // Back closes it
  requestAnimationFrame(() => ov.classList.add('open'));
}
function closeEmojiSheet() {
  document.getElementById('emojiSheet')?.remove();
  _emojiSheetPick = null;
}
window.openEmojiSheet = openEmojiSheet;
window.closeEmojiSheet = closeEmojiSheet;

function sendLightboxReply() {
  const input = document.getElementById('lightboxReplyInput');
  const text = input ? input.value.trim() : '';
  if (!text) return;
  if (_lightboxCurrentMsgId) {
    startReplyToMessage(_lightboxCurrentMsgId);
  }
  if (input) { input.value = ''; lightboxReplyTyping(input); }
  closeImageLightbox();
  const chatField = document.getElementById('chatInput');
  if (chatField) {
    chatField.value = text;
    sendMessage();
  }
}
window.sendLightboxReply = sendLightboxReply;

function handleLightboxReplyKeydown(event) {
  if (event.key === 'Enter') {
    event.preventDefault();
    sendLightboxReply();
  }
}
window.handleLightboxReplyKeydown = handleLightboxReplyKeydown;

// While typing, the quick reactions make way for a send button (like WhatsApp).
function lightboxReplyTyping(input) {
  const pill = input && input.closest('.lightbox-reply-pill');
  if (!pill) return;
  const typing = Boolean(input.value.trim());
  pill.classList.toggle('is-typing', typing);
  const send = document.getElementById('lightboxSendBtn');
  if (send) send.hidden = !typing;
}
window.lightboxReplyTyping = lightboxReplyTyping;

function compressImageForChat(file, maxWidth = 960, quality = 0.72) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth || height > maxWidth) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxWidth) / height);
            height = maxWidth;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        let result = canvas.toDataURL('image/jpeg', quality);

        // Mobile photos can have high entropy; ensure output is comfortably below Firestore limit (< 450KB)
        if (result.length > 550000) {
          result = canvas.toDataURL('image/jpeg', 0.55);
        }
        if (result.length > 650000) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.round(width * 0.7);
          smallCanvas.height = Math.round(height * 0.7);
          const sCtx = smallCanvas.getContext('2d');
          sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
          result = smallCanvas.toDataURL('image/jpeg', 0.5);
        }
        resolve(result);
      };
      img.onerror = () => resolve(e.target.result);
      img.src = e.target.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}

window.sendImageMessage = sendImageMessage;

// ==========================================================
// MEDIA PRE-SEND PREVIEW (WhatsApp-style intercept)
// ==========================================================

/** Pending queue of {file, objectUrl, isVideo} items shown in preview */
_mpxQueue = [];
_mpxActiveIdx = 0;

/**
 * Called by chatImageInput onchange — intercepts the file selection
 * and opens the preview modal instead of sending directly.
 */
function sendImageMessage(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = ''; // reset so same file can be re-picked
  if (!files.length || !appState.currentChatId) return;

  // Build queue entries
  _mpxQueue = files.map(f => ({
    file: f,
    objectUrl: URL.createObjectURL(f),
    isVideo: Boolean(
      (f.type && f.type.startsWith('video/')) ||
      (f.name && f.name.match(/\.(mp4|mov|webm|m4v|3gp|mkv)$/i))
    )
  }));
  _mpxActiveIdx = 0;
  openMediaPreview();
}
window.sendImageMessage = sendImageMessage;

/** Opens the preview overlay */
function openMediaPreview() {
  const overlay = document.getElementById('mediaSendPreview');
  if (!overlay) return;

  // Set recipient name in title
  const recipEl = document.getElementById('mpxRecipientName');
  if (recipEl) {
    const partner = getPartnerProfileForChat(appState.currentChatId) || { name: 'your match' };
    recipEl.textContent = partner.name;
  }

  // Clear caption
  const captionEl = document.getElementById('mpxCaptionInput');
  if (captionEl) captionEl.value = '';
  setViewOnce(false);

  overlay.style.display = 'flex';
  // Re-trigger animation
  overlay.style.animation = 'none';
  void overlay.offsetWidth;
  overlay.style.animation = '';

  _mpxRenderActive();
  _mpxRenderFilmstrip();
}
window.openMediaPreview = openMediaPreview;

/** Closes the preview overlay, revokes all object URLs */
function closeMediaPreview() {
  const overlay = document.getElementById('mediaSendPreview');
  if (overlay) overlay.style.display = 'none';
  // Revoke object URLs to free memory
  if (typeof _mpxQueue !== 'undefined' && Array.isArray(_mpxQueue)) {
    _mpxQueue.forEach(q => { if (q && q.objectUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) URL.revokeObjectURL(q.objectUrl); });
    _mpxQueue = [];
  }
  if (typeof _mpxActiveIdx !== 'undefined') {
    _mpxActiveIdx = 0;
  }
  // Clear video src so it stops playing
  const vidEl = document.getElementById('mpxPreviewVideo');
  if (vidEl) { vidEl.pause(); vidEl.src = ''; }
}
window.closeMediaPreview = closeMediaPreview;

/** Renders the currently-active item in the large preview area */
function _mpxRenderActive() {
  const item = _mpxQueue[_mpxActiveIdx];
  if (!item) return;

  const imgEl = document.getElementById('mpxPreviewImg');
  const vidEl = document.getElementById('mpxPreviewVideo');

  if (item.isVideo) {
    if (imgEl) imgEl.style.display = 'none';
    if (vidEl) { vidEl.style.display = 'block'; vidEl.src = item.objectUrl; }
  } else {
    if (vidEl) { vidEl.pause(); vidEl.style.display = 'none'; vidEl.src = ''; }
    if (imgEl) { imgEl.style.display = 'block'; imgEl.src = item.objectUrl; }
  }
  // Edit tools (crop, sticker, text, draw) are for photos only.
  const tools = document.getElementById('mpxEditTools');
  if (tools) tools.hidden = Boolean(item.isVideo) || !window.PhotoEditor;
}

// Open the photo editor on the photo being previewed; "Done" swaps in the edited copy.
function mpxEditPhoto(mode) {
  const item = _mpxQueue[_mpxActiveIdx];
  if (!item || item.isVideo || !window.PhotoEditor) return;
  const idx = _mpxActiveIdx;
  window.PhotoEditor.open(item.original || item.file, {
    mode,
    onDone(file) {
      const it = _mpxQueue[idx];
      if (!it) return;
      if (!it.original) it.original = it.file;
      if (it.objectUrl && it.objectUrl !== it.originalUrl) URL.revokeObjectURL(it.objectUrl);
      it.file = file;
      it.objectUrl = URL.createObjectURL(file);
      it.edited = true;
      _mpxRenderActive();
      _mpxRenderFilmstrip();
    }
  });
}
window.mpxEditPhoto = mpxEditPhoto;

/** Renders the horizontal filmstrip thumbnails */
function _mpxRenderFilmstrip() {
  const strip = document.getElementById('mpxFilmstrip');
  if (!strip) return;
  strip.innerHTML = '';

  // Only show filmstrip when >1 item
  if (_mpxQueue.length <= 1) return;

  _mpxQueue.forEach((item, idx) => {
    const thumb = document.createElement('div');
    thumb.className = 'mpx-thumb' + (idx === _mpxActiveIdx ? ' mpx-thumb-active' : '');
    if (!item.isVideo) {
      thumb.style.backgroundImage = `url("${item.objectUrl}")`;
    } else {
      thumb.classList.add('mpx-thumb-video');
      const badge = document.createElement('span');
      badge.className = 'mpx-thumb-video-badge';
      badge.textContent = 'Video';
      thumb.appendChild(badge);
    }

    // Remove button
    const rmBtn = document.createElement('button');
    rmBtn.className = 'mpx-thumb-remove';
    rmBtn.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-x"/></svg>';
    rmBtn.setAttribute('aria-label', 'Remove');
    rmBtn.onclick = (e) => { e.stopPropagation(); _mpxRemoveItem(idx); };
    thumb.appendChild(rmBtn);

    thumb.addEventListener('click', () => {
      _mpxActiveIdx = idx;
      _mpxRenderActive();
      _mpxRenderFilmstrip();
    });
    strip.appendChild(thumb);
  });
}

/** Removes an item from the queue */
function _mpxRemoveItem(idx) {
  URL.revokeObjectURL(_mpxQueue[idx].objectUrl);
  _mpxQueue.splice(idx, 1);
  if (!_mpxQueue.length) { closeMediaPreview(); return; }
  if (_mpxActiveIdx >= _mpxQueue.length) _mpxActiveIdx = _mpxQueue.length - 1;
  _mpxRenderActive();
  _mpxRenderFilmstrip();
}

/** Triggered by the "+" button — opens a second file picker */
function mpxAddMoreMedia() {
  const el = document.getElementById('mpxExtraFileInput');
  if (el) el.click();
}
window.mpxAddMoreMedia = mpxAddMoreMedia;

/** Handles extra files added from the "+" picker */
function mpxHandleExtraFiles(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  files.forEach(f => {
    _mpxQueue.push({
      file: f,
      objectUrl: URL.createObjectURL(f),
      isVideo: Boolean(
        (f.type && f.type.startsWith('video/')) ||
        (f.name && f.name.match(/\.(mp4|mov|webm|m4v|3gp|mkv)$/i))
      )
    });
  });
  _mpxRenderFilmstrip();
}
window.mpxHandleExtraFiles = mpxHandleExtraFiles;

// ---------- View once ----------
var _mpxViewOnce = false;
var VIEW_ONCE_ICON = '<svg class="vo-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2.2"/><path d="M10.6 9.2 12.6 8v8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function setViewOnce(on) {
  _mpxViewOnce = Boolean(on);
  const btn = document.getElementById('mpxViewOnceBtn');
  if (btn) { btn.setAttribute('aria-pressed', String(_mpxViewOnce)); btn.classList.toggle('is-on', _mpxViewOnce); }
  const cap = document.getElementById('mpxCaptionInput');
  if (cap) {
    cap.disabled = _mpxViewOnce;
    cap.placeholder = _mpxViewOnce ? 'View once: they can open it one time' : 'Add a caption';
    if (_mpxViewOnce) cap.value = '';
  }
}
function toggleViewOnce() {
  setViewOnce(!_mpxViewOnce);
  if (_mpxViewOnce) showToast('View once: they can open it one time, then it’s gone.', 'info', 3500);
}
window.toggleViewOnce = toggleViewOnce;

function _viewOnceOpenedSet() { try { return new Set(JSON.parse(localStorage.getItem('hmbs_vo_opened') || '[]')); } catch (_) { return new Set(); } }
function _rememberViewOnceOpened(id) {
  const set = _viewOnceOpenedSet(); set.add(String(id));
  try { localStorage.setItem('hmbs_vo_opened', JSON.stringify([...set].slice(-300))); } catch (_) {}
}

// Upload like any photo or video, then hand the link to the server, which posts the message.
// The link never goes into the chat itself.
async function sendViewOnceItems(items, partnerId) {
  if (typeof fbAuth === 'undefined' || !fbAuth?.currentUser || typeof canUploadMedia !== 'function' || !canUploadMedia()) {
    showToast('View once needs you to be signed in and online.', 'error');
    return;
  }
  for (const { file, isVideo } of items) {
    if (isVideo && file.size > 30 * 1024 * 1024) { showToast('Video exceeds 30MB limit.', 'error'); continue; }
    if (!conversations[partnerId]) conversations[partnerId] = { messages: [] };
    const localId = 'local_vo_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    conversations[partnerId].messages.push({ id: localId, sender: 'me', text: '', viewOnce: true, viewOnceKind: isVideo ? 'video' : 'image', isVideo, read: false, timestamp: Date.now(), _uploading: true });
    movePartnerToTop(partnerId);
    renderChatThread(); renderConversationList(); renderChatsInbox(); saveToStorage();

    const fail = (msg) => {
      const m = conversations[partnerId]?.messages?.find(x => x.id === localId);
      if (m) { m._uploading = false; m._uploadFailed = true; renderChatThread(); saveToStorage(); }
      showToast(msg, 'error', 6000);
    };
    try {
      let up = file;
      if (!isVideo) {
        const dataUrl = await compressImageForChat(file, 1280, 0.8).catch(() => '');
        if (dataUrl && dataUrl.startsWith('data:')) up = new File([await (await fetch(dataUrl)).blob()], 'photo.jpg', { type: 'image/jpeg' });
      }
      if (isVideo && !window._backendMediaUpload && typeof refreshMediaHost === 'function') await refreshMediaHost();
      const matchId = [fbAuth.currentUser.uid, partnerId].sort().join('_');
      try { up._hmMsgId = localId; } catch (_) {}
      const url = await Promise.race([
        uploadFileToBackend(up, `chat_media/${matchId}`, false, isVideo ? (file.type || 'video/mp4') : 'image/jpeg'),
        new Promise(r => setTimeout(() => r(null), isVideo ? 300000 : 60000))
      ]);
      if (!url || !/^https:\/\//.test(url)) { fail(isVideo ? videoUploadProblem() : 'Photo could not be uploaded. Please try again.'); continue; }
      const headers = await getBackendAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/viewonce/send`, { method: 'POST', headers, body: JSON.stringify({ toUserId: partnerId, url, kind: isVideo ? 'video' : 'image', localId }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) { fail(data.error || 'Could not send. Please try again.'); continue; }
      const m = conversations[partnerId]?.messages?.find(x => x.id === localId);
      if (m) { delete m._uploading; m.viewOnceId = data.id; renderChatThread(); saveToStorage(); }
    } catch (e) {
      fail('Could not send. Check your connection and try again.');
    }
  }
}

// Recipient taps it: the server hands over the link once, then it can't be opened again.
async function openViewOnce(viewOnceId, msgId) {
  if (!viewOnceId) return;
  if (_viewOnceOpenedSet().has(String(viewOnceId))) { showToast('You already opened this.', 'info'); return; }
  let data = {};
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(`${BACKEND_URL}/viewonce/open`, { method: 'POST', headers, body: JSON.stringify({ id: viewOnceId }) });
    data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success || !data.url) {
      if (res.status === 410) { _rememberViewOnceOpened(viewOnceId); _markViewOnceLocal(msgId, res.status); }
      showToast(data.error || 'Could not open. Please try again.', res.status === 410 ? 'info' : 'error');
      return;
    }
  } catch (_) { showToast('Could not open. Check your connection.', 'error'); return; }
  _rememberViewOnceOpened(viewOnceId);
  _markViewOnceLocal(msgId, 200);
  showViewOnceViewer(data.url, data.kind === 'video');
}
window.openViewOnce = openViewOnce;
function _markViewOnceLocal(msgId, status) {
  const pid = appState.currentChatId;
  const m = pid && conversations[pid]?.messages?.find(x => x.id === msgId || x.firestoreId === msgId);
  if (m) { m.viewOnceOpened = true; renderChatThread(); saveToStorage(); }
}

function _nativeSecure(on) {
  try { const p = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null; if (p && typeof p.setSecure === 'function') p.setSecure({ on }); } catch (_) {}
}
function showViewOnceViewer(url, isVideo) {
  document.getElementById('viewOnceViewer')?.remove();
  _nativeSecure(true);
  const ov = document.createElement('div');
  ov.id = 'viewOnceViewer';
  ov.className = 'viewer vo-viewer';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', 'View once');
  ov.innerHTML = `
    <div class="viewer-bar">
      <span class="viewer-title vo-title">${VIEW_ONCE_ICON}View once</span>
      <button type="button" class="viewer-btn vo-report" aria-label="Report">${'<svg class="i" aria-hidden="true"><use href="#i-flag"/></svg>'}</button>
      <button type="button" class="viewer-btn vo-close" aria-label="Close"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button>
    </div>
    <div class="viewer-stage vo-stage"><div class="vo-media"></div></div>
    <p class="vo-note">This disappears when you close it.</p>`;
  const box = ov.querySelector('.vo-media');
  let media;
  if (isVideo) {
    media = document.createElement('video');
    media.src = url; media.controls = true; media.autoplay = true; media.playsInline = true;
    media.setAttribute('controlsList', 'nodownload noplaybackrate'); media.disablePictureInPicture = true;
  } else {
    media = document.createElement('img');
    media.alt = 'View once photo'; media.crossOrigin = 'anonymous'; media.src = url;
  }
  media.draggable = false;
  media.addEventListener('contextmenu', e => e.preventDefault());
  box.appendChild(media);
  // Same protection as other photos: possible nudity stays blurred until you choose to see it.
  if (!isVideo && typeof nsfwBlurEnabled === 'function' && nsfwBlurEnabled()) {
    box.classList.add('nsfw-checking');
    nsfwScore(url).then(sc => { if (sc >= NSFW_BLUR_AT) _blurBox(box, url); else box.classList.remove('nsfw-checking'); })
      .catch(() => box.classList.remove('nsfw-checking'));
  }
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    try { if (media.pause) media.pause(); media.removeAttribute('src'); } catch (_) {}
    document.removeEventListener('visibilitychange', onHide);
    _nativeSecure(false);
    if (typeof dialogClosed === 'function') dialogClosed(ov);
    ov.remove();
  };
  // Leaving the app closes it, like WhatsApp.
  const onHide = () => { if (document.visibilityState === 'hidden') close(); };
  document.addEventListener('visibilitychange', onHide);
  ov.querySelector('.vo-close').addEventListener('click', close);
  ov.querySelector('.vo-report').addEventListener('click', () => { close(); if (typeof reportUser === 'function') reportUser(); });
  document.body.appendChild(ov);
  if (typeof dialogOpened === 'function') dialogOpened(ov, { close });
}
window.showViewOnceViewer = showViewOnceViewer;

/**
 * Confirmed send — closes the preview and sends each queued item
 * using the real upload logic.
 */
async function confirmMediaSend() {
  if (!_mpxQueue.length || !appState.currentChatId) return;

  const captionText = (document.getElementById('mpxCaptionInput')?.value || '').trim();
  const queueSnapshot = [..._mpxQueue]; // copy before close clears it
  const viewOnce = _mpxViewOnce;

  closeMediaPreview();

  const partnerId = appState.currentChatId;
  if (viewOnce) { await sendViewOnceItems(queueSnapshot, partnerId); return; }

  for (const item of queueSnapshot) {
    const { file, isVideo } = item;

    if (isVideo && file.size > 30 * 1024 * 1024) {
      showToast('Video exceeds 30MB limit.', 'error');
      continue;
    }

    if (!conversations[partnerId]) conversations[partnerId] = { messages: [] };

    const localMsgId = (isVideo ? 'local_vid_' : 'local_img_') + Date.now() + Math.random();
    const localPreviewUrl = URL.createObjectURL(file);

    const newMsg = {
      id: localMsgId,
      sender: 'me',
      imageUrl: isVideo ? '' : localPreviewUrl,
      videoUrl: isVideo ? localPreviewUrl : '',
      isVideo,
      // Attach caption as text if provided (only on the first item in a batch)
      text: (captionText && queueSnapshot.indexOf(item) === 0) ? captionText : '',
      read: true,
      timestamp: Date.now(),
      _uploading: true
    };

    conversations[partnerId].messages.push(newMsg);
    movePartnerToTop(partnerId);
    renderChatThread();
    renderConversationList();
    renderChatsInbox();
    updateMatchesNotificationBadge();
    saveToStorage();

    // Upload async
    (async (f2, isVideo2, localMsgId2, localPreviewUrl2, captionForMsg) => {
      let cloudUrl = null;
      let localDataUrl = '';
      let fileToUpload = f2;

      if (!isVideo2) {
        try {
          localDataUrl = await compressImageForChat(f2, 960, 0.72);
          if (localDataUrl && localDataUrl.startsWith('data:')) {
            const resp = await fetch(localDataUrl);
            const blob = await resp.blob();
            fileToUpload = new File([blob], f2.name ? f2.name.replace(/\.[^.]+$/, '.jpg') : 'photo.jpg', { type: 'image/jpeg' });
          }
        } catch (e) { console.warn('MPX compress:', e); }
      }

      // The app may have opened before the server finished updating: ask again before giving up on a video.
      if (isVideo2 && !window._backendMediaUpload && typeof refreshMediaHost === 'function') await refreshMediaHost();
      if (typeof uploadFileToBackend === 'function' && typeof canUploadMedia === 'function' && canUploadMedia()) {
        try {
          const matchId = [fbAuth.currentUser.uid, partnerId].sort().join('_');
          try { fileToUpload._hmMsgId = localMsgId2; } catch (_) {}
          const up = uploadFileToBackend(fileToUpload, `chat_media/${matchId}`, false, isVideo2 ? (f2.type || 'video/mp4') : 'image/jpeg');
          const timeout = new Promise(r => setTimeout(() => r(null), isVideo2 ? 300000 : 40000));
          const res = await Promise.race([up, timeout]);
          if (res && typeof res === 'string' && res.startsWith('http')) cloudUrl = res;
          else if (isVideo2) showToast(videoUploadProblem(), 'error', 7000);
        } catch (e) {
          if (isVideo2) showToast(videoUploadProblem(), 'error', 7000);
        }
      } else if (isVideo2) {
        showToast(videoUploadProblem(), 'error', 7000);
      }

      const finalUrl = cloudUrl || (!isVideo2 && localDataUrl ? localDataUrl : localPreviewUrl2);

      const targetMsg = conversations[partnerId]?.messages?.find(m => m.id === localMsgId2);
      if (targetMsg) {
        if (isVideo2) targetMsg.videoUrl = finalUrl;
        else targetMsg.imageUrl = finalUrl;
        delete targetMsg._uploading;
        renderChatThread();
        renderConversationList();
        renderChatsInbox();
        saveToStorage();
      }

      const partnerPayloadUrl = cloudUrl || (!isVideo2 && localDataUrl && localDataUrl.startsWith('data:') ? localDataUrl : '');
      if (partnerPayloadUrl && typeof sendRealtimeMessage === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
        const matchId = [fbAuth.currentUser.uid, partnerId].sort().join('_');
        const msgText = isVideo2 ? (captionForMsg || 'Video') : (captionForMsg || 'Photo');
        await sendRealtimeMessage(matchId, msgText, false, '', isVideo2 ? '' : partnerPayloadUrl, null, isVideo2 ? partnerPayloadUrl : '', isVideo2, localMsgId2);
      }
      URL.revokeObjectURL(localPreviewUrl2);
    })(file, isVideo, localMsgId, localPreviewUrl, captionText);
  }

  // If caption-only (no extra text message needed) but user typed a caption,
  // it is already embedded in the first message text field above.
}
window.confirmMediaSend = confirmMediaSend;


// ==========================================================
// REAL LIVE VOICE & VIDEO CALLING (WebRTC + Metered TURN/STUN)
// ==========================================================
const METERED_ICE_SERVERS = [
  { urls: "stun:stun.relay.metered.ca:80" },
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" }
];

let peerConnectionConfig = { iceServers: METERED_ICE_SERVERS };
let activeMediaStream = null;
let activePeerConnection = null;
let activeCallDocRef = null;
let activeCallListener = null;
let activeCandidateListener = null;
let incomingCallListener = null;
let pendingIncomingCall = null;
let activeCallTimerInterval = null;
let activeCallSeconds = 0;
let isAudioMuted = false;
let isVideoMuted = false;
let currentFacingMode = 'user';
let isSpeakerOn = false;
let pendingRemoteCandidates = [];
let activeCallPartnerId = null;
let activeCallId = null;
let activeCallMatchId = null;
let activeCallIsRinging = false;
let activeCallType = 'audio';
let activeCallDirection = 'outgoing';
let isFlippingCamera = false;
let currentCameraDeviceId = null;
let callRingtoneInterval = null;
let ringtoneAudioContext = null;

// "45s", "4m 12s", "1h 18m": long calls read in hours, not "78m".
function formatCallDuration(totalSeconds) {
  const sec = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m ${sec % 60}s`;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return m ? `${h}h ${m}m` : `${h}h`;
}
window.formatCallDuration = formatCallDuration;

// The running call clock: "4:07", and "1:18:05" past an hour.
function formatCallClock(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s2 = String(sec % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s2}` : `${m}:${s2}`;
}
window.formatCallClock = formatCallClock;

// Older call records stored only text such as "78m 12s" or "0:05": read them back as seconds.
function parseCallDuration(text) {
  const t = String(text || '');
  let m = t.match(/^(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+)s)?$/);
  if (m && (m[1] || m[2] || m[3])) return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
  m = t.match(/^(?:(\d+):)?(\d+):(\d{2})$/);
  if (m) return (+m[1] || 0) * 3600 + (+m[2]) * 60 + (+m[3]);
  return null;
}
window.parseCallDuration = parseCallDuration;

// A call sits in the chat where it STARTED, not where it ended: messages sent during the
// call come after it. Call ids end with the moment the call was placed ("<uid>_<ms>").
function callStartedAt(callId) {
  const m = String(callId || '').match(/_(\d{12,14})$/);
  const ms = m ? Number(m[1]) : 0;
  return ms > 1500000000000 && ms <= Date.now() + 60000 ? ms : 0;
}
window.callStartedAt = callStartedAt;

function logCallInChat({ partnerId, callType, direction, status, durationSeconds = 0, callId = null }) {
  if (!partnerId) return;
  const isVideo = callType === 'video';
  const durationText = durationSeconds > 0 ? formatCallDuration(durationSeconds) : '';
  const startedAt = callStartedAt(callId) || Date.now();

  let displayText = '';
  if (status === 'completed') {
    displayText = `${isVideo ? 'Video' : 'Voice'} call (${durationText || '0s'})`;
  } else if (status === 'declined') {
    displayText = `Declined ${isVideo ? 'video' : 'voice'} call`;
  } else if (status === 'no_answer' || status === 'cancelled') {
    displayText = (direction === 'outgoing') ? 'No answer' : `Missed ${isVideo ? 'video' : 'voice'} call`;
  } else if (status === 'failed') {
    displayText = `${isVideo ? 'Video' : 'Voice'} call didn't connect`;
  } else {
    displayText = (direction === 'outgoing') ? 'No answer' : `Missed ${isVideo ? 'video' : 'voice'} call`;
  }

  const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) ? fbAuth.currentUser.uid : 'me';
  const callSenderId = (direction === 'outgoing') ? myUid : partnerId;
  const callRecipientId = (direction === 'outgoing') ? partnerId : myUid;

  const callMsg = {
    sender: direction === 'outgoing' ? 'me' : 'them',
    senderId: callSenderId,
    recipientId: callRecipientId,
    isCall: true,
    callId: callId || '',
    callType: isVideo ? 'video' : 'audio',
    callDirection: direction,
    callStatus: status,
    duration: durationText,
    durationSeconds: durationSeconds,
    text: displayText,
    timestamp: startedAt
  };

  if (!conversations[partnerId]) {
    conversations[partnerId] = { messages: [] };
  }

  // Deduplicate: check if this call was already logged in local messages within the last 15 seconds
  const existingIdx = conversations[partnerId].messages.findIndex(m =>
    m.isCall && ((callId && m.callId === callId) || (Math.abs(m.timestamp - callMsg.timestamp) < 15000 && m.callType === callMsg.callType))
  );

  if (existingIdx !== -1) {
    conversations[partnerId].messages[existingIdx] = Object.assign(
      conversations[partnerId].messages[existingIdx],
      callMsg
    );
  } else {
    // Insert in time order (a long call ends after the messages sent during it).
    const msgs = conversations[partnerId].messages;
    let at = msgs.length;
    while (at > 0 && (msgs[at - 1]?.timestamp || 0) > callMsg.timestamp) at--;
    msgs.splice(at, 0, callMsg);
  }
  saveToStorage();

  if (appState.currentChatId === partnerId) {
    renderChatThread();
  }
  renderConversationList();

  if (typeof fbDb !== 'undefined' && fbDb && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    const uid = fbAuth.currentUser.uid;
    const matchId = [uid, partnerId].sort().join('_');
    const docId = callId ? `call_${callId}` : `call_${matchId}_${Math.floor(Date.now() / 15000)}`;

    fbDb.collection('matches').doc(matchId).collection('messages').doc(docId).set({
      sender: callSenderId,
      senderId: callSenderId,
      recipientId: callRecipientId,
      isCall: true,
      callId: callId || '',
      callType: isVideo ? 'video' : 'audio',
      callDirection: 'outgoing',
      callStatus: status,
      duration: durationText,
      durationSeconds: durationSeconds,
      text: displayText,
      timestamp: callStartedAt(callId) ? firebase.firestore.Timestamp.fromMillis(startedAt) : firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true }).catch(err => console.warn('Could not sync call log to Firestore:', err));
  }
}

function playRingtone() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!ringtoneAudioContext) ringtoneAudioContext = new AudioCtx();
    if (ringtoneAudioContext.state === 'suspended') ringtoneAudioContext.resume().catch(() => {});

    function playChime() {
      if (!pendingIncomingCall || !ringtoneAudioContext) return;
      try {
        const osc1 = ringtoneAudioContext.createOscillator();
        const osc2 = ringtoneAudioContext.createOscillator();
        const gain = ringtoneAudioContext.createGain();
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.value = 440;
        osc2.frequency.value = 480;
        const now = ringtoneAudioContext.currentTime;
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ringtoneAudioContext.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.6);
        osc2.stop(now + 1.6);
      } catch (_) {}
    }

    playChime();
    clearInterval(callRingtoneInterval);
    callRingtoneInterval = setInterval(playChime, 2500);
    if ('vibrate' in navigator) {
      try { navigator.vibrate([600, 300, 600, 300, 600]); } catch (_) {}
    }
  } catch (_) {}
}

function stopRingtone() {
  clearInterval(callRingtoneInterval);
  callRingtoneInterval = null;
  if ('vibrate' in navigator) {
    try { navigator.vibrate(0); } catch (_) {}
  }
}

let _turnRelayLoaded = false;

// pc.__mediaFailed stops a second report (timeout followed by ICE 'failed') from showing two
// toasts and ending the call twice. A call whose media connected and later dropped keeps its
// real duration; one whose media never connected is logged as 'failed', not as a completed call.
function failCallMedia(type, pc, mediaEverConnected = false) {
  if (!pc || pc.__mediaFailed || activePeerConnection !== pc) return;
  pc.__mediaFailed = true;
  if (mediaEverConnected) {
    updateCallUi(type, 'Connection lost');
    showToast('The call dropped because the connection was lost.', 'error');
    setTimeout(() => { if (activePeerConnection === pc) endCall(false); }, 1500);
    return;
  }
  updateCallUi(type, 'Could not connect');
  showToast(_turnRelayLoaded
    ? 'The call connected but no audio or video could pass. Check both internet connections and try again.'
    : 'The call could not connect across different networks. Please try again in a moment.', 'error');
  setTimeout(() => { if (activePeerConnection === pc) endCall(false, 'failed'); }, 1500);
}

// Call (TURN) servers. They used to be fetched from the backend at the moment of answering;
// with the free Render instance asleep that alone could take up to a minute. Now: kept for
// 12 h on the phone, used at once, refreshed in the background, fetched early (app start,
// incoming ring) and never waited on for more than a few seconds.
const TURN_CACHE_KEY = 'hm_turn_servers';
const TURN_CACHE_MS = 12 * 3600 * 1000;
let _turnFetch = null;
function _applyTurnServers(liveServers) {
  if (!Array.isArray(liveServers) || !liveServers.length) return false;
  peerConnectionConfig = { iceServers: liveServers.concat(METERED_ICE_SERVERS) };
  _turnRelayLoaded = liveServers.some(sv => [].concat(sv.urls || sv.url || []).some(u => /^turns?:/i.test(u)));
  return true;
}
function _cachedTurn() {
  try {
    const c = JSON.parse(localStorage.getItem(TURN_CACHE_KEY) || 'null');
    if (c && Array.isArray(c.servers) && Date.now() - c.at < TURN_CACHE_MS) return c;
  } catch (_) {}
  return null;
}
function prefetchTurnCredentials() {
  if (_turnFetch || !fbAuth?.currentUser || typeof BACKEND_URL === 'undefined') return _turnFetch;
  _turnFetch = (async () => {
    try {
      const token = await fbAuth.currentUser.getIdToken();
      const res = await fetch(BACKEND_URL + '/turn/credentials', { headers: { Authorization: 'Bearer ' + token } });
      if (!res.ok) { console.warn('TURN credentials request failed:', res.status); return; }
      const servers = await res.json();
      if (_applyTurnServers(servers)) {
        try { localStorage.setItem(TURN_CACHE_KEY, JSON.stringify({ at: Date.now(), servers })); } catch (_) {}
      }
    } catch (_) {
      console.warn('TURN credential refresh failed; using the saved or default call servers.');
    } finally { _turnFetch = null; }
  })();
  return _turnFetch;
}
window.prefetchTurnCredentials = prefetchTurnCredentials;
async function refreshTurnCredentials() {
  const cached = _cachedTurn();
  if (cached) {
    _applyTurnServers(cached.servers);
    if (Date.now() - cached.at > 3600 * 1000) prefetchTurnCredentials(); // refresh quietly
    return;
  }
  const p = prefetchTurnCredentials();
  if (p) await Promise.race([p, new Promise(r => setTimeout(r, 4000))]);
}
// Warm the cache soon after sign-in, so the first call doesn't wait.
setTimeout(() => { try { if (!_cachedTurn()) prefetchTurnCredentials(); } catch (_) {} }, 8000);

function currentCallPartner() {
  const partnerId = appState.currentChatId;
  if (!partnerId) return null;
  let p = matchedUsers.find(u => u.id === partnerId) || 
          (typeof PROFILES_DATA !== 'undefined' ? PROFILES_DATA.find(u => u.id === partnerId) : null) ||
          (typeof PREMIUM_MATCHES !== 'undefined' ? PREMIUM_MATCHES.find(u => u.id === partnerId) : null) ||
          (window.__chatPartners && window.__chatPartners[partnerId]) ||
          null;
  if (!p) {
    const nameEl = document.getElementById('chatPartnerName');
    const name = nameEl?.textContent || 'Match';
    p = { id: partnerId, name: name };
  }
  return p;
}

function closeCallListeners() {
  if (activeCallListener) { try { activeCallListener(); } catch (_) {} activeCallListener = null; }
  if (activeCandidateListener) { try { activeCandidateListener(); } catch (_) {} activeCandidateListener = null; }
}

function ensureRemoteAudioElement() {
  let audio = document.getElementById('remoteCallAudio');
  if (!audio) {
    audio = document.createElement('audio');
    audio.id = 'remoteCallAudio';
    audio.autoplay = true;
    audio.playsInline = true;
    audio.style.display = 'none';
    document.body.appendChild(audio);
  }
  return audio;
}

function ensureRemoteVideoElement() {
  let video = document.getElementById('remoteVideoStream');
  if (video) {
    video.style.pointerEvents = 'none';
    video.style.zIndex = '0';
    return video;
  }
  const overlay = document.getElementById('videoCallOverlay');
  const bg = document.getElementById('videoRemoteBg');
  if (!overlay) return null;

  video = document.createElement('video');
  video.id = 'remoteVideoStream';
  video.poster = BLANK_POSTER; // no grey "play" placeholder before the picture arrives
  video.setAttribute('aria-label', 'Remote video');
  video.autoplay = true;
  video.playsInline = true;
  video.style.position = 'absolute';
  video.style.inset = '0';
  video.style.width = '100%';
  video.style.height = '100%';
  video.style.objectFit = 'cover';
  video.style.zIndex = '0';
  video.style.pointerEvents = 'none';
  if (bg) {
    bg.appendChild(video);
  } else {
    overlay.prepend(video);
  }
  return video;
}

function setCallMediaStream(stream, type) {
  if (type === 'video') {
    const video = ensureRemoteVideoElement();
    if (video) {
      video.__remote = stream;
      video.muted = true; // sound plays through the audio element only (no double audio)
      if (typeof bindCallVideos === 'function') bindCallVideos(true);
      else { video.srcObject = stream; video.play?.().catch(() => {}); }
    }
    const audio = ensureRemoteAudioElement();
    if (audio) {
      audio.srcObject = stream;
      audio.play?.().catch(() => {});
    }
  } else {
    const audio = ensureRemoteAudioElement();
    if (audio) {
      audio.srcObject = stream;
      audio.play?.().catch(() => {});
    }
  }
}

function updateCallUi(type, status) {
  if (type === 'video') {
    const timerEl = document.getElementById('videoCallTimer');
    if (timerEl) timerEl.textContent = status;
  } else {
    const statusEl = document.getElementById('callStatusText');
    const timerEl = document.getElementById('callLiveTimer');
    if (statusEl) statusEl.textContent = status;
    if (timerEl && status === 'Connected') timerEl.style.display = 'block';
  }
}

// The next call starts at 0:00: the last call's time was left on screen (shown next to
// "Calling…") until the new one connected.
function resetCallTimerUi() {
  const aEl = document.getElementById('callLiveTimer');
  if (aEl) { aEl.textContent = '0:00'; aEl.style.display = 'none'; }
  const vEl = document.getElementById('videoCallTimer');
  if (vEl) vEl.textContent = '';
  const fcbTimer = document.getElementById('fcbTimer');
  if (fcbTimer) fcbTimer.textContent = '0:00';
}

function startCallTimer(type) {
  clearInterval(activeCallTimerInterval);
  activeCallSeconds = 0;
  activeCallTimerInterval = setInterval(() => {
    activeCallSeconds++;
    const timeStr = formatCallClock(activeCallSeconds);
    // Both screens, so the time is right after switching a voice call to video.
    const vEl = document.getElementById('videoCallTimer');
    if (vEl && !(activePeerConnection && activePeerConnection.__reconnecting)) vEl.textContent = timeStr;
    const aEl = document.getElementById('callLiveTimer');
    if (aEl) aEl.textContent = timeStr;
    const fcbTimer = document.getElementById('fcbTimer');
    if (fcbTimer) fcbTimer.textContent = timeStr;
  }, 1000);
}

function getVideoCallConstraints(facingMode = 'user') {
  const quality = localStorage.getItem('videoCallQuality') || '1080p';
  if (quality === '1080p') {
    return {
      facingMode: facingMode,
      width: { ideal: 1920, min: 1280 },
      height: { ideal: 1080, min: 720 },
      frameRate: { ideal: 24, max: 30 }
    };
  } else if (quality === '720p') {
    return {
      facingMode: facingMode,
      width: { ideal: 1280, min: 960 },
      height: { ideal: 720, min: 540 },
      frameRate: { ideal: 24, max: 30 }
    };
  } else {
    // 480p Data Saver
    return {
      facingMode: facingMode,
      width: { ideal: 640 },
      height: { ideal: 480 },
      frameRate: { ideal: 24 }
    };
  }
}
window.getVideoCallConstraints = getVideoCallConstraints;

// Starts the microphone/camera right away, so it runs while the call document and TURN servers
// load instead of after them (faster connecting).
function startCallMedia(type) {
  const gum = (constraints) => Promise.race([
    navigator.mediaDevices.getUserMedia(constraints),
    new Promise((_, reject) => setTimeout(() => {
      const e = new Error('The microphone did not start. Allow the microphone for Hook Me by Sam and try again.');
      e.name = 'MediaTimeout';
      reject(e);
    }, 15000))
  ]);
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (type !== 'video') return gum({ audio });
  return gum({ video: getVideoCallConstraints(currentFacingMode || 'user'), audio })
    .catch(() => gum({ video: { facingMode: currentFacingMode || 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio }))
    .catch(() => gum({ video: true, audio: true }));
}

// A direct line between the two devices, used to hang up. Hanging up used to travel only
// through the call document (write, then the other side's listener), which on a slow mobile
// connection took 3 to 4 seconds; this arrives in a fraction of a second. Negotiated (same id
// on both sides), so it needs no signalling of its own. It must exist before the offer/answer.
// The call document still carries "ended" as well, for older versions and as a fallback.
function wireCallControlChannel(pc) {
  if (!pc || typeof pc.createDataChannel !== 'function') return;
  try {
    const ch = pc.createDataChannel('hm-control', { negotiated: true, id: 0 });
    pc.__control = ch;
    ch.onmessage = e => {
      if (e && e.data === 'bye' && activePeerConnection === pc) endCall(false);
    };
    ch.onclose = () => {
      // Their side closed the call on purpose (a network drop doesn't close the secure link;
      // that case is handled by the reconnect logic instead).
      const dtls = pc.sctp && pc.sctp.transport;
      if (activePeerConnection === pc && dtls && dtls.state === 'closed') endCall(false);
    };
  } catch (_) {}
}

// Tell the other side we hung up, over the direct line, before our connection closes.
function sendCallBye(pc) {
  const ch = pc && pc.__control;
  if (!ch || ch.readyState !== 'open') return false;
  try { ch.send('bye'); return true; } catch (_) { return false; }
}

async function wireCallPeerConnection(type, pc, callRef, streamPromise) {
  let stream = streamPromise ? await streamPromise : null;
  // A microphone/camera request that is never answered (e.g. hidden behind the lock screen)
  // must not leave the call on "Connecting…" forever.
  const gum = (constraints) => Promise.race([
    navigator.mediaDevices.getUserMedia(constraints),
    new Promise((_, reject) => setTimeout(() => {
      const e = new Error('The microphone did not start. Allow the microphone for Hook Me by Sam and try again.');
      e.name = 'MediaTimeout';
      reject(e);
    }, 15000))
  ]);
  if (stream) {
    // started earlier by startCallMedia
  } else if (type === 'video') {
    const videoCons = getVideoCallConstraints(currentFacingMode || 'user');
    const audioCons = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    };
    try {
      stream = await gum({ video: videoCons, audio: audioCons });
    } catch (err1) {
      console.warn('High quality video stream failed, falling back to 720p/default:', err1);
      try {
        stream = await gum({
          video: { facingMode: currentFacingMode || 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true
        });
      } catch (err2) {
        stream = await gum({ video: true, audio: true });
      }
    }
  } else {
    stream = await gum({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
  }

  activeMediaStream = stream;
  activeMediaStream.getTracks().forEach(track => pc.addTrack(track, activeMediaStream));
  wireCallControlChannel(pc);

  // Sharper video: a higher bitrate ceiling, and keep resolution and frame rate balanced.
  if (type === 'video' && pc.getSenders) pc.getSenders().forEach(tuneVideoSender);
  watchMicTrack();

  const localVideo = document.getElementById('myVideoStream');
  const pipCamOff = document.getElementById('pipCamOff');
  if (pipCamOff) pipCamOff.style.display = 'none';

  if (type === 'video' && localVideo) {
    localVideo.srcObject = activeMediaStream;
    localVideo.autoplay = true;
    localVideo.playsInline = true;
    localVideo.muted = true;
    localVideo.style.transform = currentFacingMode === 'user' ? 'scaleX(-1)' : 'scaleX(1)';
    localVideo.setAttribute('playsinline', '');
    localVideo.setAttribute('webkit-playsinline', '');
    localVideo.setAttribute('muted', '');
    localVideo.setAttribute('autoplay', '');
    localVideo.play?.().catch(() => {});
  }

  pc.onicecandidate = event => {
    if (!event.candidate || !fbAuth?.currentUser) return;
    callRef.collection('candidates').add({
      fromUserId: fbAuth.currentUser.uid,
      candidate: event.candidate.toJSON()
    }).catch(err => console.warn('ICE candidate write failed:', err.message));
  };

  pc.ontrack = event => {
    const stream = event.streams?.[0] || new MediaStream([event.track]);
    if (event.track && event.track.kind === 'video' && activeCallType !== 'video') {
      // They switched the voice call to video.
      activeCallType = 'video';
      showVideoCallUi();
      const name = document.getElementById('callName')?.textContent || 'They';
      showToast(`${name} turned on their camera. Tap Camera to turn on yours.`, 'info', 5000);
    }
    setCallMediaStream(stream, activeCallType === 'video' ? 'video' : type);
  };

  // The call can be "answered" (signalling goes through Firestore) while no audio or video ever
  // flows, which is what happens when two phones on different networks cannot reach each other
  // without a relay. Detect that and say so instead of leaving a silent, apparently connected call.
  // Armed only once ICE starts checking (after the call is answered), so ringing is never cut short.
  let mediaTimer = null;
  let mediaEverConnected = false;
  pc.oniceconnectionstatechange = () => {
    const st = pc.iceConnectionState;
    if (st === 'checking' && !mediaTimer && !mediaEverConnected) {
      mediaTimer = setTimeout(() => {
        if (activePeerConnection === pc && !['connected', 'completed'].includes(pc.iceConnectionState)) {
          console.warn('Call media did not connect. ICE state:', pc.iceConnectionState, 'relay servers:', _turnRelayLoaded);
          failCallMedia(type, pc, false);
        }
      }, 20000);
    } else if (st === 'connected' || st === 'completed') {
      if (!mediaEverConnected) startCallQualityWatch(pc);
      mediaEverConnected = true;
      pc.__mediaConnected = true;
      clearTimeout(mediaTimer);
      clearTimeout(pc.__iceTimer);
      if (pc.__reconnecting) { pc.__reconnecting = false; pc.__reconnectSince = 0; setCallStatusNote(''); }
    } else if ((st === 'disconnected' || st === 'failed') && activePeerConnection === pc && mediaEverConnected) {
      // A network blip (switching Wi-Fi/data, weak signal, a lift): keep trying to reconnect for up
      // to 45 seconds instead of going silent or hanging up. The caller restarts first; the other
      // side only if that doesn't come.
      clearTimeout(pc.__iceTimer);
      pc.__iceTimer = setTimeout(() => tryCallReconnect(pc, activeCallType || type), st === 'failed' ? 300 : (activeCallDirection === 'outgoing' ? 2000 : 4500));
    } else if (st === 'failed' && activePeerConnection === pc) {
      clearTimeout(mediaTimer);
      console.warn('Call ICE failed. relay servers:', _turnRelayLoaded, 'had connected:', mediaEverConnected);
      failCallMedia(type, pc, mediaEverConnected);
    } else if (st === 'closed') {
      clearTimeout(mediaTimer);
    }
  };

  activeCandidateListener = callRef.collection('candidates').onSnapshot(snapshot => {
    snapshot.docChanges().forEach(change => {
      if (change.type !== 'added') return;
      const data = change.doc.data() || {};
      if (!data.candidate || data.fromUserId === fbAuth?.currentUser?.uid) return;
      const candidate = new RTCIceCandidate(data.candidate);
      if (pc.remoteDescription?.type) {
        pc.addIceCandidate(candidate).catch(err => console.warn('ICE candidate error:', err.message));
      } else {
        pendingRemoteCandidates.push(candidate);
      }
    });
  }, err => console.warn('ICE listener error:', err.message));
}

async function flushPendingRemoteCandidates(pc) {
  if (!pc.remoteDescription?.type) return;
  const pending = pendingRemoteCandidates.splice(0);
  for (const candidate of pending) {
    try { await pc.addIceCandidate(candidate); } catch (_) {}
  }
}

let _isInitiatingCall = false;

async function startPeerCall(type) {
  if (_isInitiatingCall) return;
  _isInitiatingCall = true;
  // Automatically unlock initiating guard after 1.5 seconds to guarantee click responsiveness
  setTimeout(() => { _isInitiatingCall = false; }, 1500);

  try {
    if (navigator.vibrate) {
      try { navigator.vibrate(25); } catch (_) {}
    }

    const partner = currentCallPartner();
    if (!fbAuth?.currentUser || !fbDb || !partner || partner.id === fbAuth.currentUser.uid) {
      _isInitiatingCall = false;
      showToast('Calls are available only between signed-in matches.', 'error');
      return;
    }
    if ((window.__blockedUserIds || new Set()).has(partner.id)) {
      _isInitiatingCall = false;
      showToast('You cannot call a blocked contact.', 'error');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      _isInitiatingCall = false;
      showToast('This device/browser does not support secure calling.', 'error');
      return;
    }

    if (activePeerConnection) endCall(false);

    const uid = fbAuth.currentUser.uid;
    const matchId = [uid, partner.id].sort().join('_');

    // IMMEDIATELY show call overlay and play ringtone on the FIRST click without waiting for network!
    const overlay = document.getElementById(type === 'video' ? 'videoCallOverlay' : 'voiceCallOverlay');
    const nameEl = document.getElementById(type === 'video' ? 'videoCallName' : 'callName');
    const avatarEl = document.getElementById(type === 'video' ? 'videoCallAvatar' : 'callAvatar');
    if (nameEl) nameEl.textContent = partner.name || 'Match';
    if (avatarEl && (partner.image || partner.photos?.[0] || partner.avatar)) {
      avatarEl.src = mediaUrl(partner.image || partner.photos?.[0] || partner.avatar, 'thumb');
    }
    if (overlay) overlay.style.display = 'flex';
    callScreenMode(true);
    resetCallTimerUi();
    updateCallUi(type, 'Calling... 📞');
    playRingtone();

    // If partner is a seed/demo contact (e.g. Samantha Gonzalez), simulate a realistic call experience!
    const isDemoPartner = isSampleProfileId(partner.id);
    if (isDemoPartner) {
      activeCallIsRinging = true;
      activeCallPartnerId = partner.id;
      activeCallType = type;
      setTimeout(() => {
        if (activeCallIsRinging && overlay && overlay.style.display !== 'none') {
          stopRingtone();
          updateCallUi(type, 'No answer');
          setTimeout(() => {
            endCall(false);
            showToast((partner.name || 'Your match') + ' is currently unavailable. Leave a voice note!', 'info');
          }, 1800);
        }
      }, 5500);
      return;
    }

    const mediaPromise = startCallMedia(type);
    mediaPromise.catch(() => {}); // handled where it's awaited
    await refreshTurnCredentials();
    const matchDoc = await fbDb.collection('matches').doc(matchId).get();
    if (!matchDoc.exists) {
      // Only a real match (made by the backend after two likes) can be called.
      endCall(false);
      showToast('You can only call people you’ve matched with.', 'info');
      return;
    }
    const callRef = fbDb.collection('matches').doc(matchId).collection('calls').doc(uid + '_' + Date.now());
    const pc = new RTCPeerConnection(peerConnectionConfig);
    activePeerConnection = pc;
    activeCallDocRef = callRef;
    activeCallPartnerId = partner.id;
    activeCallId = callRef.id;
    activeCallMatchId = matchId;
    activeCallIsRinging = true;
    activeCallType = type;
    activeCallDirection = 'outgoing';
    pendingRemoteCandidates = [];
    // Stop ringing after CALL_RING_TIMEOUT_MS like other call apps: end it as unanswered on
    // both sides (the call doc leaves 'ringing', so the other phone stops and can't answer late).
    clearTimeout(window._callRingTimer);
    const ringingCallId = callRef.id;
    window._callRingTimer = setTimeout(async () => {
      if (!activeCallIsRinging || activeCallId !== ringingCallId) return;
      // The other phone may have picked up just now and still be connecting: give up only if
      // the call is still ringing, and close it in the same step so it can't be answered late.
      if (!(await endCallIfStillRinging(callRef)) || !activeCallIsRinging || activeCallId !== ringingCallId) return;
      showToast('No answer', 'info');
      endCall(false, 'no_answer');
    }, CALL_RING_TIMEOUT_MS);

    await wireCallPeerConnection(type, pc, callRef, mediaPromise);
    resetCallExtras(type);

    const offer = await pc.createOffer();
    offer.sdp = tuneCallSdp(offer.sdp);
    await pc.setLocalDescription(offer);
    await callRef.set({
      users: [uid, partner.id].sort(),
      callerId: uid,
      calleeId: partner.id,
      type,
      offer: { type: offer.type, sdp: offer.sdp },
      status: 'ringing',
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    // Dispatch high-urgency FCM push notification to callee's device
    fbAuth.currentUser.getIdToken().then(token => {
      fetch(`${typeof BACKEND_URL !== 'undefined' ? BACKEND_URL : ''}/fcm/incoming-call`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token
        },
        body: JSON.stringify({
          toUserId: partner.id,
          callType: type,
          callId: callRef.id,
          matchId: matchId
        })
      }).then(r => r && r.json ? r.json() : null).then(d => {
        if (d && d.devices === 0 && activeCallIsRinging) {
          showToast(`${partner.name || 'They'} will only see your call if the app is open: notifications are off on their phone.`, 'info', 6000);
        }
      }).catch(e => console.warn('Incoming call push notification failed:', e.message));
    }).catch(() => {});

    activeCallListener = callRef.onSnapshot(async snap => {
      if (!snap.exists || !activePeerConnection) return;
      const data = snap.data() || {};
      if (data.status === 'connecting' && !data.answer && activeCallIsRinging) {
        // They picked up (often from the phone's own call screen, while the app is still
        // opening). Stop ringing and wait for their side to connect instead of timing out.
        activeCallIsRinging = false;
        clearTimeout(window._callRingTimer);
        stopRingtone();
        updateCallUi(type, 'Connecting…');
        const connectingId = callRef.id;
        clearTimeout(window._callConnectTimer);
        window._callConnectTimer = setTimeout(() => {
          if (activeCallId !== connectingId || pc.currentRemoteDescription) return;
          showToast('The call could not connect. Please try again.', 'error');
          endCall(false, 'failed');
        }, CALL_CONNECT_TIMEOUT_MS);
      }
      if (data.answer && !pc.currentRemoteDescription) {
        clearTimeout(window._callConnectTimer);
        activeCallIsRinging = false;
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
          await flushPendingRemoteCandidates(pc);
          updateCallUi(type, 'Connected');
          startCallTimer(type);
        } catch (err) {
          console.warn('Remote answer error:', err.message);
          endCall(false);
        }
      }
      if (data.status === 'declined') {
        endCall(true, 'declined');
      } else if (data.status === 'ended') {
        endCall(false);
      } else if (data.status === 'missed' && activeCallIsRinging) {
        showToast('No answer', 'info');
        endCall(false, 'no_answer');
      } else {
        handleCallDocUpdate(data);
      }
    }, err => console.warn('Call listener error:', err.message));

  } catch (err) {
    console.warn('Start call failed:', err);
    showToast('Could not start the call. Please try again.', 'error');
    endCall(false);
  }
}

// The ringing stops everywhere the moment the call stops ringing: the caller hung up, it was
// declined on the phone's own call screen or on another device, or it was answered elsewhere.
// How long a call rings before it ends unanswered (WhatsApp-like; matches the Android ring screen).
const CALL_RING_TIMEOUT_MS = 45000;
// Once they've picked up, how long their side may take to connect (opening the app from the
// lock screen, starting the camera) before the call is given up as failed.
const CALL_CONNECT_TIMEOUT_MS = 45000;

// Ring timeout on the caller's side: end the call only if it is still ringing, in one step, so
// a pick-up at the last second either wins (the call connects) or sees the call has ended.
async function endCallIfStillRinging(callRef) {
  if (!fbDb || !callRef || typeof fbDb.runTransaction !== 'function') return true;
  try {
    return await fbDb.runTransaction(async tx => {
      const snap = await tx.get(callRef);
      if (!snap.exists || (snap.data() || {}).status !== 'ringing') return false;
      tx.update(callRef, { status: 'ended', endedAt: firebase.firestore.FieldValue.serverTimestamp() });
      return true;
    });
  } catch (_) {
    return true; // offline: behave as before
  }
}

// Answering: take the call while it is still ringing ("connecting"), so the caller stops its
// ring timer and waits. Returns false if it has already ended or was answered elsewhere.
// The transaction reads the call from the server, so it is also the check that it still rings;
// the call's details (the offer) are copied into `into`, so no separate read is needed.
async function claimRingingCall(cref, into) {
  if (!fbDb || !cref || typeof fbDb.runTransaction !== 'function') return true;
  // Through the server first: one short request instead of a Firestore transaction from a
  // phone that has just opened the app (that alone took 2.5 to 3.5 s).
  const claimToken = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const matchId = cref.parent && cref.parent.parent && cref.parent.parent.id;
  if (matchId && cref.id) {
    const r = await callServerRequest('/calls/claim', { matchId, callId: cref.id, claimToken });
    if (r && typeof r.taken === 'boolean') {
      if (r.taken && into) Object.assign(into, r.call || {});
      return r.taken;
    }
  }
  return fbDb.runTransaction(async tx => {
    const snap = await tx.get(cref);
    const d = snap.exists ? (snap.data() || {}) : null;
    // The server may have taken it for us just before its reply was lost: still ours.
    const ours = !!d && d.status === 'connecting' && d.claimedBy === claimToken;
    if (!d || (d.status !== 'ringing' && !ours)) return false;
    if (into) Object.assign(into, d);
    if (!ours) tx.update(cref, { status: 'connecting', answeredAt: firebase.firestore.FieldValue.serverTimestamp() });
    return true;
  });
}

// Answering through the server (see /calls/claim and /calls/answer). Plain-text body with the
// sign-in token inside, so the request goes at once, without a CORS preflight first. Gives
// null when the server can't be used, and the caller then uses Firestore directly.
async function callServerRequest(path, body) {
  if (typeof fetch !== 'function' || typeof BACKEND_URL === 'undefined' || !fbAuth?.currentUser) return null;
  try {
    const idToken = await fbAuth.currentUser.getIdToken();
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
    try {
      const res = await fetch(BACKEND_URL + path, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({ ...body, idToken }),
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!res.ok) return null;
      return await res.json();
    } finally { if (timer) clearTimeout(timer); }
  } catch (_) { return null; }
}


function dismissIncomingCall(callId, reason) {
  const pending = pendingIncomingCall;
  if (!pending || (callId && String(pending.callId) !== String(callId))) return false;
  stopRingtone();
  if (typeof cancelNativeCallRinging === 'function') cancelNativeCallRinging(pending.callId);
  clearTimeout(pending._ringTimer);
  if (pending._unwatch) { try { pending._unwatch(); } catch (_) {} }
  closeSheetDialog('incomingCallPrompt');
  document.getElementById('incomingCallPrompt')?.remove();
  pendingIncomingCall = null;
  window._nativeAnsweredCallId = null;
  if (reason === 'ended') showToast('Missed call', 'info');
  return true;
}
window.dismissIncomingCall = dismissIncomingCall;

// In the Android app, the phone itself rings while the app is in the background; the app only
// rings when it's on screen (otherwise both ring, and the app's keeps going after Decline).
function _ringInApp() {
  const nativeApp = typeof isNativeApp === 'function' && isNativeApp();
  if (nativeApp && document.visibilityState === 'hidden') return;
  playRingtone();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && pendingIncomingCall && !activePeerConnection) playRingtone();
});

// Watch a ringing call: if it stops ringing (hung up, declined elsewhere), stop ringing here.
function watchRingingCall(callId, data) {
  if (!fbDb || !data || !data.matchId || !pendingIncomingCall) return;
  try {
    pendingIncomingCall._unwatch = fbDb.collection('matches').doc(data.matchId).collection('calls').doc(String(callId)).onSnapshot(snap => {
      const st = snap.exists ? (snap.data() || {}).status : 'gone';
      if (st !== 'ringing') dismissIncomingCall(callId, st === 'declined' ? 'declined' : (st === 'connecting' || st === 'active') ? 'answered' : 'ended');
    }, () => {});
  } catch (_) {}
}

function startIncomingRingTimeout(callId, data) {
  const pending = pendingIncomingCall;
  if (!pending) return;
  // Ring timeout on this side too: once it's up, mark the call missed so it can't be answered later.
  const startedMs = (data.createdAt && typeof data.createdAt.toMillis === 'function') ? data.createdAt.toMillis() : (Number(data.createdAt) || Date.now());
  const ringLeft = Math.max(1000, Math.min(CALL_RING_TIMEOUT_MS, startedMs + CALL_RING_TIMEOUT_MS - Date.now()));
  pending._ringTimer = setTimeout(() => {
    if (!pendingIncomingCall || String(pendingIncomingCall.callId) !== String(callId)) return;
    if (fbDb && data.matchId) {
      const cref = fbDb.collection('matches').doc(data.matchId).collection('calls').doc(String(callId));
      cref.get().then(snap => {
        if (snap.exists && (snap.data() || {}).status === 'ringing') {
          return cref.update({ status: 'missed', endedAt: firebase.firestore.FieldValue.serverTimestamp() });
        }
      }).catch(() => {});
    }
    dismissIncomingCall(callId, 'ended');
  }, ringLeft);
}

function showIncomingCallPrompt(callId, data) {
  if (pendingIncomingCall || activePeerConnection) return;
  if (_acceptingCallId === String(callId) || activeCallId === callId) return; // being answered already
  pendingIncomingCall = { callId, ...data };
  watchRingingCall(callId, data);
  startIncomingRingTimeout(callId, data);
  // Already answered on the phone's call screen (Android app): connect, don't ask again.
  if (window._nativeAnsweredCallId && window._nativeAnsweredCallId === String(callId)) {
    window._nativeAnsweredCallId = null;
    acceptIncomingCall();
    return;
  }
  _ringInApp();
  refreshTurnCredentials(); // load call servers while it rings, not after Answer
  if (typeof warmBackendConnection === 'function') warmBackendConnection(); // answering won't wait for it
  const partner = matchedUsers.find(u => u.id === data.callerId) || PROFILES_DATA.find(u => u.id === data.callerId);
  const name = partner?.name || data.callerName || 'Someone';
  // Call documents store the kind in `type`; push payloads use `callType` (their `type` is 'incoming_call').
  const isVideo = data.type === 'video' || data.callType === 'video';
  // Full-screen ringing screen, like a phone call: photo, name, decline (red) and answer (green).
  const photo = partner?.image || partner?.avatar || (Array.isArray(partner?.photos) && partner.photos[0]) || data.callerPhoto || '';
  document.getElementById('incomingCallPrompt')?.remove();
  const ov = document.createElement('div');
  ov.id = 'incomingCallPrompt';
  ov.className = 'incoming-call';
  ov.setAttribute('role', 'alertdialog');
  ov.setAttribute('aria-modal', 'true');
  ov.setAttribute('aria-label', `${name} is calling`);
  ov.innerHTML = `
    <div class="incoming-call-bg" ${photo ? `style="background-image:url(&quot;${escHtml(safeCssUrl(photo))}&quot;)"` : ''}></div>
    <div class="incoming-call-top">
      <span class="incoming-call-kind"><svg class="i" aria-hidden="true"><use href="#i-${isVideo ? 'video' : 'phone'}"/></svg>Hook Me ${isVideo ? 'video' : 'voice'} call</span>
      <span class="incoming-call-photo">${photo ? `<img src="${escHtml(mediaUrl(photo, 'thumb'))}" alt="">` : `<span>${escHtml(name.charAt(0).toUpperCase())}</span>`}</span>
      <h2 class="incoming-call-name">${escHtml(name)}</h2>
      <p class="incoming-call-sub">Incoming ${isVideo ? 'video' : 'voice'} call…</p>
    </div>
    <div class="incoming-call-actions">
      <button type="button" class="incoming-call-btn is-decline" data-call="decline" aria-label="Decline"><svg class="i" aria-hidden="true"><use href="#i-phone-off"/></svg><span>Decline</span></button>
      <button type="button" class="incoming-call-btn is-accept" data-call="accept" aria-label="Answer"><svg class="i" aria-hidden="true"><use href="#i-${isVideo ? 'video' : 'phone'}"/></svg><span>Answer</span></button>
    </div>`;
  ov._close = () => { document.removeEventListener('keydown', onKey); ov.remove(); };
  const onKey = (e) => { if (e.key === 'Escape') declineIncomingCall(); };
  document.addEventListener('keydown', onKey);
  ov.addEventListener('click', (e) => {
    const act = e.target.closest('[data-call]')?.dataset.call;
    if (act === 'accept') acceptIncomingCall();
    else if (act === 'decline') declineIncomingCall();
  });
  (document.querySelector('.app-shell') || document.body).appendChild(ov);
  // Focus the call screen (no ring drawn round Answer); Tab still reaches the buttons.
  setTimeout(() => { const panel = ov.querySelector('[role="dialog"]') || ov; if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1'); panel.setAttribute('data-dialog-focus', ''); panel.focus({ preventScroll: true }); }, 50);
}

// Answering: each step's time goes to the phone's call log, so Settings > Calls on this phone
// can say which step a slow answer spent its time on. How long the page had been open says
// whether the app had only just started (answering from a closed app).
function answerStepLogger(took) {
  if (typeof nativeLog === 'function' && typeof performance !== 'undefined' && performance.now) {
    nativeLog('answer: app open for ' + (performance.now() / 1000).toFixed(1) + ' s');
  }
  return (what) => { if (typeof nativeLog === 'function') nativeLog('answer: ' + what + ' after ' + took()); };
}

// Answering used to do one step after another: read the call, take it, fetch the call
// servers, then start the microphone/camera, each waiting for the last. On a phone that added
// up to 10 seconds or more of "Connecting…". Now they all start at once.
let _acceptingCallId = null;
async function acceptIncomingCall(incomingOverride) {
  const incoming = incomingOverride || pendingIncomingCall;
  stopRingtone();
  if (typeof cancelNativeCallRinging === 'function') cancelNativeCallRinging(incoming?.callId);
  if (!incoming || !fbAuth?.currentUser || !fbDb) return;
  // Answered twice (the phone's call screen and the in-app box): connect it once.
  if (incoming.callId && (_acceptingCallId === String(incoming.callId) || (activePeerConnection && activeCallId === incoming.callId))) return;
  if (incoming._unwatch) { try { incoming._unwatch(); } catch (_) {} }
  closeSheetDialog('incomingCallPrompt');
  document.getElementById('incomingCallPrompt')?.remove();
  pendingIncomingCall = null;
  _acceptingCallId = incoming.callId ? String(incoming.callId) : null;
  const t0 = Date.now();
  const took = () => ((Date.now() - t0) / 1000).toFixed(1) + ' s';

  const uid = fbAuth.currentUser.uid;
  let type = (incoming.type === 'video' || incoming.callType === 'video') ? 'video' : 'audio';
  const knownType = !!(incoming.type || incoming.callType);
  // Start the microphone/camera and the call servers while the call is being taken.
  let mediaPromise = knownType ? startCallMedia(type) : null;
  if (mediaPromise) mediaPromise.catch(() => {});
  const logStep = answerStepLogger(took); // each step's time, for Settings > Calls on this phone
  if (mediaPromise) mediaPromise.then(() => logStep('camera and microphone ready'), () => {});
  const turnReady = refreshTurnCredentials().catch(() => {});
  const dropMedia = () => {
    if (mediaPromise) mediaPromise.then(st => {
      if (!st) return;
      st.getTracks().forEach(t => t.stop());
      if (activeMediaStream === st) activeMediaStream = null;
    }).catch(() => {});
  };
  // Build the connection (camera/microphone, call servers, finding a route) while the call is
  // being taken, instead of after. Nothing is sent to the caller until the call is ours.
  let prebuilt = null;
  if (knownType && incoming.matchId && incoming.callId && typeof RTCPeerConnection === 'function') {
    pendingRemoteCandidates = [];
    const preRef = fbDb.collection('matches').doc(incoming.matchId).collection('calls').doc(incoming.callId);
    prebuilt = turnReady.then(async () => {
      const pc = new RTCPeerConnection({ ...peerConnectionConfig, iceCandidatePoolSize: 1 });
      try {
        await wireCallPeerConnection(type, pc, preRef, mediaPromise);
      } catch (e) {
        try { pc.close(); } catch (_) {}
        throw e;
      }
      pc.__unsubCandidates = activeCandidateListener;
      return pc;
    });
    prebuilt.then(() => logStep('connection ready'), () => {});
  }
  const dropPrebuilt = () => {
    if (!prebuilt) return;
    prebuilt.then(pc => {
      try { pc.close(); } catch (_) {}
      if (pc.__unsubCandidates) {
        try { pc.__unsubCandidates(); } catch (_) {}
        if (activeCandidateListener === pc.__unsubCandidates) activeCandidateListener = null;
      }
    }).catch(() => {});
    prebuilt = null;
  };
  // Always check it's still ringing first: the caller may have hung up, or it was declined on
  // the phone's call screen, while this screen was still showing it. Taking it is that check:
  // the transaction reads the call from the server, not this phone's saved copy.
  if (incoming.matchId && incoming.callId) {
    try {
      const cref = fbDb.collection('matches').doc(incoming.matchId).collection('calls').doc(incoming.callId);
      const latest = {};
      if (!(await claimRingingCall(cref, latest))) {
        _acceptingCallId = null;
        dropPrebuilt();
        dropMedia();
        if (activePeerConnection && activeCallId === incoming.callId) return; // connected elsewhere in the app
        if (typeof nativeCallEnded === 'function') nativeCallEnded();
        showToast('That call has already ended.', 'info');
        return;
      }
      Object.assign(incoming, latest);
    } catch (err) {
      console.warn('Could not load the call to answer it:', err.message);
      _acceptingCallId = null;
      dropPrebuilt();
      dropMedia();
      if (typeof nativeCallEnded === 'function') nativeCallEnded();
      showToast('Could not accept the call. Please try again.', 'error');
      return;
    }
  }
  if (typeof nativeLog === 'function') nativeLog('answer: call taken after ' + took());
  const realType = (incoming.type === 'video' || incoming.callType === 'video') ? 'video' : 'audio';
  if (!mediaPromise || realType !== type) {
    dropPrebuilt();
    dropMedia();
    type = realType;
    mediaPromise = startCallMedia(type);
    mediaPromise.catch(() => {});
  }
  // The call lives under the match, so the caller is a match even if the list of matches has
  // not loaded yet (answering from a closed app): show their name from the call and load the
  // real profile, instead of declining or showing a placeholder.
  let partner = matchedUsers.find(u => u.id === incoming.callerId) || PROFILES_DATA.find(u => u.id === incoming.callerId);
  if (!partner || partner.placeholder) {
    partner = { ...(partner || {}), id: incoming.callerId, name: (partner && !partner.placeholder && partner.name) || incoming.callerName || 'Your match', image: partner?.image || '' };
    refreshPartnerProfile(incoming.callerId);
  }

  try {
    const callRef = fbDb.collection('matches').doc(incoming.matchId).collection('calls').doc(incoming.callId);
    activeCallDocRef = callRef;
    activeCallPartnerId = incoming.callerId;
    activeCallId = incoming.callId;
    activeCallMatchId = incoming.matchId;
    activeCallIsRinging = false;
    activeCallType = type;
    activeCallDirection = 'incoming';
    // The prebuilt connection may already hold the caller's routes: keep them.
    if (!prebuilt) pendingRemoteCandidates = [];
    const overlay = document.getElementById(type === 'video' ? 'videoCallOverlay' : 'voiceCallOverlay');
    const nameEl = document.getElementById(type === 'video' ? 'videoCallName' : 'callName');
    const avatarEl = document.getElementById('callAvatar');
    if (nameEl) nameEl.textContent = partner.name || 'Match';
    if (avatarEl && type !== 'video') {
      const photo = partner.image || partner.photos?.[0] || partner.avatar || '';
      if (photo) avatarEl.src = mediaUrl(photo, 'thumb'); else avatarEl.removeAttribute('src');
    }
    if (overlay) overlay.style.display = 'flex';
    callScreenMode(true);
    resetCallTimerUi();
    updateCallUi(type, 'Connecting…');
    // The app's own call screen is up: remove the phone's "Connecting…" cover.
    if (typeof nativeHideConnecting === 'function') nativeHideConnecting();

    let pc;
    if (prebuilt) {
      pc = await prebuilt;
      if (activeCallId !== incoming.callId) { _acceptingCallId = null; dropPrebuilt(); dropMedia(); return; } // ended meanwhile
      activePeerConnection = pc;
      _acceptingCallId = null;
    } else {
      await turnReady;
      if (activeCallId !== incoming.callId) { _acceptingCallId = null; dropMedia(); return; } // ended meanwhile
      // iceCandidatePoolSize: start finding a route (including the relay server) now, while the
      // camera is still starting, instead of only once the answer is made.
      pc = new RTCPeerConnection({ ...peerConnectionConfig, iceCandidatePoolSize: 1 });
      activePeerConnection = pc;
      _acceptingCallId = null;
      await wireCallPeerConnection(type, pc, callRef, mediaPromise);
    }
    resetCallExtras(type);
    await pc.setRemoteDescription(new RTCSessionDescription(incoming.offer));
    await flushPendingRemoteCandidates(pc);

    const answer = await pc.createAnswer();
    answer.sdp = tuneCallSdp(answer.sdp);
    await pc.setLocalDescription(answer);
    const sent = await callServerRequest('/calls/answer', { matchId: incoming.matchId, callId: incoming.callId, answer: { type: answer.type, sdp: answer.sdp } });
    const stillOn = (sent && typeof sent.ok === 'boolean') ? sent.ok : await fbDb.runTransaction(async tx => {
      const cur = await tx.get(callRef);
      const st = cur.exists ? (cur.data() || {}).status : 'gone';
      if (st === 'active' && ((cur.data() || {}).answer || {}).sdp === answer.sdp) return true; // the server sent it
      if (st !== 'ringing' && st !== 'connecting') return false;
      tx.update(callRef, { answer: { type: answer.type, sdp: answer.sdp }, status: 'active' });
      return true;
    });
    if (!stillOn) {
      // The caller gave up before this side was ready: say so, rather than a call that looks
      // connected but carries nothing.
      showToast('That call has already ended.', 'info');
      endCall(false);
      return;
    }

    activeCallListener = callRef.onSnapshot(snap => {
      if (!snap.exists) return;
      const d = snap.data() || {};
      if (d.status === 'ended') endCall(false);
      else handleCallDocUpdate(d);
    }, err => console.warn('Call listener error:', err.message));

    updateCallUi(type, 'Connected');
    startCallTimer(type);
    if (typeof nativeLog === 'function') nativeLog('answer: connected after ' + took());
  } catch (err) {
    _acceptingCallId = null;
    console.warn('Accept call failed:', err);
    const micProblem = err && (err.name === 'MediaTimeout' || err.name === 'NotAllowedError' || err.name === 'NotReadableError');
    showToast(micProblem
      ? 'Could not start your microphone. Allow the microphone for Hook Me by Sam, then try again.'
      : 'Could not accept the call. Please try again.', 'error', 7000);
    if (typeof nativeLog === 'function') nativeLog('call failed: ' + (err?.name || 'error') + ' ' + String(err?.message || '').slice(0, 80));
    endCall(false);
  }
}

async function declineIncomingCall(incomingOverride) {
  const incoming = incomingOverride || pendingIncomingCall;
  stopRingtone();
  if (typeof cancelNativeCallRinging === 'function') cancelNativeCallRinging(incoming?.callId);
  if (incoming && incoming._unwatch) { try { incoming._unwatch(); } catch (_) {} }
  closeSheetDialog('incomingCallPrompt');
  document.getElementById('incomingCallPrompt')?.remove();
  pendingIncomingCall = null;
  if (!incoming) return;

  const callId = incoming.callId || activeCallId;

  if (incoming.callerId) {
    logCallInChat({
      partnerId: incoming.callerId,
      callType: incoming.type === 'video' ? 'video' : 'audio',
      direction: 'incoming',
      status: 'declined',
      durationSeconds: 0,
      callId
    });
  }

  if (!fbDb) return;
  try {
    await fbDb.collection('matches').doc(incoming.matchId).collection('calls').doc(incoming.callId).update({
      status: 'declined',
      endedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch (_) {}
}

async function listenForIncomingCalls() {
  if (!fbDb || !fbAuth?.currentUser) return;
  if (incomingCallListener) { try { incomingCallListener(); } catch (_) {} }
  const uid = fbAuth.currentUser.uid;
  incomingCallListener = fbDb.collectionGroup('calls')
    .where('calleeId', '==', uid)
    .limit(20)
    .onSnapshot(snapshot => {
      const now = Date.now();
      snapshot.docChanges().forEach(change => {
        if (change.type !== 'added' && change.type !== 'modified') return;
        const data = change.doc.data() || {};
        if (data.status !== 'ringing') {
          const cParts = change.doc.ref.path.split('/');
          dismissIncomingCall(cParts[cParts.indexOf('calls') + 1], data.status === 'declined' ? 'declined' : (data.status === 'connecting' || data.status === 'active') ? 'answered' : 'ended');
          return;
        }
        if (!data.callerId || !data.offer) return;
        const created = data.createdAt?.toMillis ? data.createdAt.toMillis() : now;
        if (now - created > 2 * 60 * 1000) return;
        const parts = change.doc.ref.path.split('/');
        const m = parts.indexOf('matches');
        const cIdx = parts.indexOf('calls');
        const matchId = m >= 0 ? parts[m + 1] : null;
        const callId = cIdx >= 0 ? parts[cIdx + 1] : null;
        if (!matchId || !callId || (window.__blockedUserIds || new Set()).has(data.callerId)) return;
        showIncomingCallPrompt(callId, { ...data, matchId });
      });
    }, err => {
      if (err?.message?.includes('COLLECTION_GROUP_ASC')) {
        console.info('ℹ️ Incoming call index: Collection group index on "calls.calleeId" is building/pending in Firebase Console.');
      } else {
        console.warn('Incoming call listener:', err.message);
      }
    });
}

function openCallConfirmDialog(type = 'voice') {
  if (typeof _reactionPickerOpen !== 'undefined' && _reactionPickerOpen) return;

  const partnerId = appState.currentChatId;
  const partner = (typeof matchedUsers !== 'undefined' && matchedUsers.find(u => u.id === partnerId)) || (typeof PROFILES_DATA !== 'undefined' && PROFILES_DATA.find(u => u.id === partnerId));
  const name = partner ? partner.name : 'your match';
  const isVideo = type === 'video';

  const { overlay } = openSheetDialog({
    id: 'callConfirmDialog',
    title: `Call ${name}?`,
    body: `<p class="confirm-msg">Start a ${isVideo ? 'video' : 'voice'} call with ${escHtml(name)}.</p>`,
    foot: `<button type="button" class="btn btn-secondary" data-call="cancel">Cancel</button><button type="button" class="btn btn-primary" data-call="start"><svg class="i" aria-hidden="true"><use href="#i-${isVideo ? 'video' : 'phone'}"/></svg>Call</button>`,
    alert: true,
    narrow: true,
    focus: '[data-call="start"]',
    onEscape: () => closeCallConfirmDialog()
  });
  overlay.addEventListener('click', (e) => {
    const act = e.target.closest('[data-call]')?.dataset.call;
    if (act === 'start') executeCallFromConfirm(isVideo ? 'video' : 'voice');
    else if (act === 'cancel') closeCallConfirmDialog();
    else if (e.target === overlay) closeCallConfirmDialog();
  });
}
window.openCallConfirmDialog = openCallConfirmDialog;

function closeCallConfirmDialog() {
  closeSheetDialog('callConfirmDialog');
}
window.closeCallConfirmDialog = closeCallConfirmDialog;

function executeCallFromConfirm(type) {
  closeCallConfirmDialog();
  if (type === 'video') {
    startVideoCall();
  } else {
    startVoiceCall();
  }
}
window.executeCallFromConfirm = executeCallFromConfirm;

async function startVoiceCall() {
  await startPeerCall('audio');
}

async function startVideoCall() {
  await startPeerCall('video');
}

let isCallMinimized = false;

function minimizeCall() {
  if (!activePeerConnection && !activeCallDocRef && !activeCallIsRinging) return;
  isCallMinimized = true;
  callScreenMode(false);

  const voice = document.getElementById('voiceCallOverlay');
  const video = document.getElementById('videoCallOverlay');
  if (voice) voice.style.display = 'none';
  if (video) video.style.display = 'none';

  const fcb = document.getElementById('floatingCallBar');
  if (fcb) {
    fcb.style.display = 'flex';
    const partnerId = activeCallPartnerId || appState.currentChatId;
    const partner = (typeof PROFILES_DATA !== 'undefined' ? PROFILES_DATA.concat(typeof PREMIUM_MATCHES !== 'undefined' ? PREMIUM_MATCHES : []) : []).find(p => p.id === partnerId) || {};
    const nameEl = document.getElementById(activeCallType === 'video' ? 'videoCallName' : 'callName');
    const partnerName = partner.name || nameEl?.textContent || 'Match';
    const avatarEl = document.getElementById('callAvatar');
    const partnerPhoto = partner.image || partner.photos?.[0] || partner.photo || partner.avatar || avatarEl?.getAttribute('src') || '';

    const fcbName = document.getElementById('fcbName');
    const fcbAvatar = document.getElementById('fcbAvatar');
    const fcbTypeIcon = document.getElementById('fcbTypeIcon');
    const fcbTimer = document.getElementById('fcbTimer');

    if (fcbName) fcbName.textContent = partnerName;
    if (fcbAvatar) {
      if (partnerPhoto) fcbAvatar.src = mediaUrl(partnerPhoto, 'thumb'); else fcbAvatar.removeAttribute('src');
    }
    if (fcbTypeIcon) {
      fcbTypeIcon.querySelector('use')?.setAttribute('href', activeCallType === 'video' ? '#i-video' : '#i-phone');
    }
    if (fcbTimer) {
      if (activeCallSeconds > 0) {
        fcbTimer.textContent = formatCallClock(activeCallSeconds);
      } else {
        fcbTimer.textContent = activeCallIsRinging ? 'Calling...' : 'Active Call';
      }
    }
  }
}
window.minimizeCall = minimizeCall;

function expandCall() {
  isCallMinimized = false;
  callScreenMode(true);
  const fcb = document.getElementById('floatingCallBar');
  if (fcb) fcb.style.display = 'none';

  if (activeCallType === 'video') {
    const video = document.getElementById('videoCallOverlay');
    if (video) video.style.display = 'flex';
  } else {
    const voice = document.getElementById('voiceCallOverlay');
    if (voice) voice.style.display = 'flex';
  }
}
window.expandCall = expandCall;

function endCall(showToastMessage = true, explicitStatus = null) {
  if (typeof nativeCallEnded === 'function') nativeCallEnded();
  // Tell the other side first, before any local tidying up: over the direct line, and in the
  // call document (queued ahead of the call-log write below, so it isn't held up behind it).
  const byeSent = sendCallBye(activePeerConnection);
  if (activeCallDocRef && fbAuth?.currentUser) {
    activeCallDocRef.update({
      status: 'ended',
      endedAt: firebase.firestore.FieldValue.serverTimestamp()
    }).catch(() => {});
  }
  clearTimeout(window._callRingTimer);
  clearTimeout(window._callConnectTimer);
  callScreenMode(false);
  _isInitiatingCall = false;
  isCallMinimized = false;
  const fcbEl = document.getElementById('floatingCallBar');
  if (fcbEl) fcbEl.style.display = 'none';
  stopRingtone();
  const seconds = activeCallSeconds;
  const partnerId = activeCallPartnerId || appState.currentChatId;
  const callType = activeCallType || 'audio';
  const direction = activeCallDirection || 'outgoing';
  const wasRinging = activeCallIsRinging;
  const callId = activeCallId;

  if (partnerId) {
    let status = 'completed';
    if (explicitStatus) {
      status = explicitStatus;
    } else if (seconds > 0) {
      status = 'completed';
    } else if (wasRinging) {
      status = (direction === 'outgoing') ? 'no_answer' : 'missed';
    }
    logCallInChat({
      partnerId,
      callType,
      direction,
      status,
      durationSeconds: status === 'failed' ? 0 : seconds,
      callId
    });
  }

  // If call is ended while still ringing, notify callee device to dismiss ringing push notification
  if (activeCallPartnerId && activeCallIsRinging && fbAuth?.currentUser) {
    const partnerId = activeCallPartnerId;
    const callId = activeCallId;
    fbAuth.currentUser.getIdToken().then(token => {
      fetch(`${typeof BACKEND_URL !== 'undefined' ? BACKEND_URL : ''}/fcm/call-ended`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + token
        },
        body: JSON.stringify({ toUserId: partnerId, callId })
      }).catch(() => {});
    }).catch(() => {});
  }
  activeCallIsRinging = false;
  activeCallPartnerId = null;
  activeCallId = null;
  activeCallMatchId = null;
  closeCallListeners();
  if (activePeerConnection) {
    const closingPc = activePeerConnection;
    activePeerConnection = null;
    // Give the "bye" a moment to leave before the connection closes (media stops right away).
    if (byeSent) setTimeout(() => { try { closingPc.close(); } catch (_) {} }, 300);
    else { try { closingPc.close(); } catch (_) {} }
  }
  if (activeMediaStream) {
    activeMediaStream.getTracks().forEach(track => {
      try { track.stop(); } catch (_) {}
    });
    activeMediaStream = null;
  }
  activeCallDocRef = null;
  pendingRemoteCandidates = [];
  clearInterval(activeCallTimerInterval);
  activeCallTimerInterval = null;
  resetCallTimerUi();

  const voice = document.getElementById('voiceCallOverlay');
  const video = document.getElementById('videoCallOverlay');
  if (voice) voice.style.display = 'none';
  if (video) video.style.display = 'none';
  const localVideo = document.getElementById('myVideoStream');
  if (localVideo) {
    localVideo.srcObject = null;
    try { localVideo.pause(); } catch (_) {}
  }
  const remoteVideo = document.getElementById('remoteVideoStream');
  if (remoteVideo) {
    remoteVideo.srcObject = null;
    try { remoteVideo.pause(); } catch (_) {}
  }
  const remoteAudio = document.getElementById('remoteCallAudio');
  if (remoteAudio) {
    remoteAudio.srcObject = null;
    try { remoteAudio.pause(); } catch (_) {}
  }

  isAudioMuted = false;
  isVideoMuted = false;
  currentFacingMode = 'user';
  try { const p = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null; if (p && typeof p.setSpeaker === 'function') p.setSpeaker({ on: false, done: true }); } catch (_) {}
  isSpeakerOn = false;
  if (typeof updateSpeakerButton === 'function') updateSpeakerButton();
  _pipSwapped = false;
  if (typeof setPeerNote === 'function') setPeerNote('');
  document.getElementById('videoRemoteBg')?.classList.remove('remote-cam-off');
  const rv = document.getElementById('remoteVideoStream'); if (rv) rv.__remote = null;
  const pipEl = document.getElementById('myVideoPip'); if (pipEl) { pipEl.style.left = ''; pipEl.style.top = ''; pipEl.style.right = ''; pipEl.style.bottom = ''; }

  const callMuteBtn = document.getElementById('callMuteBtn');
  if (callMuteBtn) {
    callMuteBtn.classList.remove('muted');
    callMuteBtn.setAttribute('aria-pressed', 'false');
    const label = callMuteBtn.parentElement?.querySelector('span');
    if (label) label.textContent = 'Mute';
  }
  const videoMuteBtn = document.getElementById('videoMuteBtn');
  if (videoMuteBtn) {
    videoMuteBtn.classList.remove('muted');
    videoMuteBtn.setAttribute('aria-pressed', 'false');
    const label = document.getElementById('videoMuteLabel') || videoMuteBtn.parentElement?.querySelector('span');
    if (label) label.textContent = 'Mute';
  }
  const camBtn = document.getElementById('videoCamBtn');
  if (camBtn) {
    camBtn.classList.remove('muted');
    camBtn.setAttribute('aria-pressed', 'false');
    const label = document.getElementById('videoCamLabel') || camBtn.parentElement?.querySelector('span');
    if (label) label.textContent = 'Camera';
  }
  const pipCamOff = document.getElementById('pipCamOff');
  if (pipCamOff) pipCamOff.style.display = 'none';

  // The call card in the chat already shows how the call went; only a declined call gets a note.
  if (showToastMessage && explicitStatus === 'declined') {
    showToast('Call declined', 'info');
  }
  activeCallSeconds = 0;
}

function endVideoCall() {
  endCall();
}

function toggleCallMute() {
  isAudioMuted = !isAudioMuted;

  // 1. Mute local media stream audio tracks
  if (activeMediaStream) {
    activeMediaStream.getAudioTracks().forEach(track => {
      track.enabled = !isAudioMuted;
    });
  }

  // 2. Mute RTCRtpSender audio tracks
  if (activePeerConnection) {
    activePeerConnection.getSenders().forEach(sender => {
      if (sender.track && sender.track.kind === 'audio') {
        sender.track.enabled = !isAudioMuted;
      }
    });
  }

  // 3. Update voice call button UI
  const callMuteBtn = document.getElementById('callMuteBtn');
  if (callMuteBtn) {
    callMuteBtn.classList.toggle('muted', isAudioMuted);
    callMuteBtn.setAttribute('aria-pressed', String(isAudioMuted));
    const label = callMuteBtn.parentElement?.querySelector('span');
    if (label) label.textContent = isAudioMuted ? 'Unmute' : 'Mute';
  }

  // 4. Update video call button UI
  const videoMuteBtn = document.getElementById('videoMuteBtn');
  if (videoMuteBtn) {
    videoMuteBtn.classList.toggle('muted', isAudioMuted);
    videoMuteBtn.setAttribute('aria-pressed', String(isAudioMuted));
    const label = document.getElementById('videoMuteLabel') || videoMuteBtn.parentElement?.querySelector('span');
    if (label) label.textContent = isAudioMuted ? 'Unmute' : 'Mute';
  }

  const fcbMute = document.getElementById('fcbMuteBtn');
  if (fcbMute) { fcbMute.classList.toggle('muted', isAudioMuted); fcbMute.setAttribute('aria-pressed', String(isAudioMuted)); }
  publishMyCallState();
}

function toggleVideoMute() {
  toggleCallMute();
}

function toggleCamera() {
  // No camera yet (a voice call they switched to video): turn ours on.
  if (activePeerConnection && activeMediaStream && !activeMediaStream.getVideoTracks().length) { switchCallToVideo(); return; }
  isVideoMuted = !isVideoMuted;
  if (activeMediaStream) {
    activeMediaStream.getVideoTracks().forEach(track => {
      track.enabled = !isVideoMuted;
    });
  }
  if (activePeerConnection) {
    activePeerConnection.getSenders().forEach(sender => {
      if (sender.track && sender.track.kind === 'video') {
        sender.track.enabled = !isVideoMuted;
      }
    });
  }
  const pipCamOff = document.getElementById('pipCamOff');
  if (pipCamOff) pipCamOff.style.display = isVideoMuted ? 'flex' : 'none';

  const camBtn = document.getElementById('videoCamBtn');
  if (camBtn) {
    camBtn.classList.toggle('muted', isVideoMuted);
    camBtn.setAttribute('aria-pressed', String(isVideoMuted));
    const label = document.getElementById('videoCamLabel') || camBtn.parentElement?.querySelector('span');
    if (label) label.textContent = isVideoMuted ? 'Turn on' : 'Camera';
  }
  publishMyCallState();
}

async function flipCamera() {
  if (isFlippingCamera) return;
  if (!activeMediaStream) {
    showToast('No active video camera', 'warning');
    return;
  }
  const currentTrack = activeMediaStream.getVideoTracks()[0];
  if (!currentTrack) {
    showToast('Camera track not found', 'warning');
    return;
  }

  isFlippingCamera = true;
  const flipBtn = document.getElementById('videoFlipBtn');
  if (flipBtn) {
    flipBtn.style.pointerEvents = 'none';
    flipBtn.style.opacity = '0.5';
  }

  const targetMode = currentFacingMode === 'user' ? 'environment' : 'user';

  try {
    // 1. Enumerate video devices to detect multi-camera mobile devices
    let videoDevices = [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      videoDevices = devices.filter(d => d.kind === 'videoinput');
    } catch (_) {}

    const currentDeviceId = currentTrack.getSettings ? currentTrack.getSettings().deviceId : null;

    let targetDeviceId = null;
    if (videoDevices.length > 1) {
      if (targetMode === 'environment') {
        const back = videoDevices.find(d => /back|rear|environment|world|camera2 0|camera 0/i.test(d.label));
        if (back) {
          targetDeviceId = back.deviceId;
        } else if (currentDeviceId) {
          const next = videoDevices.find(d => d.deviceId !== currentDeviceId);
          if (next) targetDeviceId = next.deviceId;
        } else {
          targetDeviceId = videoDevices[videoDevices.length - 1].deviceId;
        }
      } else {
        const front = videoDevices.find(d => /front|user|selfie|face|camera2 1|camera 1/i.test(d.label));
        if (front) {
          targetDeviceId = front.deviceId;
        } else if (currentDeviceId) {
          const next = videoDevices.find(d => d.deviceId !== currentDeviceId);
          if (next) targetDeviceId = next.deviceId;
        } else {
          targetDeviceId = videoDevices[0].deviceId;
        }
      }
    }

    // 2. Stop current track and release hardware sensor
    try {
      currentTrack.stop();
      activeMediaStream.removeTrack(currentTrack);
    } catch (_) {}

    // 3. Small pause to allow mobile OS camera HAL to release hardware sensor
    await new Promise(r => setTimeout(r, 90));

    // 4. Try target constraints in priority order (with HD camera resolution preserved)
    const vCons = getVideoCallConstraints(targetMode);
    const candidateConstraints = [];
    if (targetDeviceId) {
      candidateConstraints.push({ video: { deviceId: { exact: targetDeviceId }, width: vCons.width, height: vCons.height, frameRate: vCons.frameRate }, audio: false });
    }
    candidateConstraints.push({ video: { facingMode: { exact: targetMode }, width: vCons.width, height: vCons.height, frameRate: vCons.frameRate }, audio: false });
    candidateConstraints.push({ video: { facingMode: { ideal: targetMode }, width: vCons.width, height: vCons.height }, audio: false });
    candidateConstraints.push({ video: { facingMode: targetMode }, audio: false });

    let newStream = null;
    for (const constraints of candidateConstraints) {
      try {
        newStream = await navigator.mediaDevices.getUserMedia(constraints);
        if (newStream && newStream.getVideoTracks().length > 0) break;
      } catch (_) {}
    }

    // 5. Fallback recovery: restore user camera if back camera could not be opened
    if (!newStream || !newStream.getVideoTracks().length) {
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false
        });
        currentFacingMode = 'user';
        showToast('Back camera not available on this device', 'warning');
      } catch (err) {
        console.error('Camera recovery failed:', err);
        showToast('Could not access camera', 'error');
        return;
      }
    } else {
      currentFacingMode = targetMode;
    }

    const newTrack = newStream.getVideoTracks()[0];
    if (newTrack) {
      activeMediaStream.addTrack(newTrack);

      // Replace track on WebRTC peer connection if active
      if (activePeerConnection) {
        const sender = activePeerConnection.getSenders().find(s => s.track && s.track.kind === 'video') ||
                       activePeerConnection.getSenders().find(s => s.kind === 'video');
        if (sender) {
          try {
            await sender.replaceTrack(newTrack);
          } catch (err) {
            console.warn('replaceTrack error:', err.message);
          }
        }
      }

      // Re-bind so the phone refreshes the picture (respecting a swapped big/small view).
      bindCallVideos(true);

    }
  } catch (err) {
    console.warn('Flip camera error:', err);
    showToast('Could not flip camera', 'warning');
  } finally {
    isFlippingCamera = false;
    if (flipBtn) {
      flipBtn.style.pointerEvents = '';
      flipBtn.style.opacity = '1';
    }
  }
}

async function toggleSpeaker() {
  const next = !isSpeakerOn;
  // The Android app switches between the earpiece and the loudspeaker itself.
  if (await setCallSpeaker(next)) {
    showToast(next ? 'Speaker on' : 'Speaker off: using the earpiece', 'info', 1800);
    return;
  }
  // Browsers can only switch where setSinkId and a second output device exist.
  const audio = document.getElementById('remoteCallAudio');
  let speakers = [];
  if (audio && typeof audio.setSinkId === 'function') {
    try { speakers = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audiooutput'); } catch (_) {}
  }
  if (speakers.length < 2) {
    showToast('On this browser your device chooses the speaker. Use the volume buttons.', 'info');
    return;
  }
  try { await audio.setSinkId(next ? speakers[1].deviceId : speakers[0].deviceId); }
  catch (_) { showToast('Could not switch the speaker.', 'warning'); return; }
  isSpeakerOn = next;
  updateSpeakerButton();
}
function updateSpeakerButton() {
  document.querySelectorAll('#callSpeakerBtn, #videoSpeakerBtn').forEach(btn => {
    btn.classList.toggle('is-on', isSpeakerOn);
    btn.setAttribute('aria-pressed', String(isSpeakerOn));
    const label = btn.parentElement?.querySelector('span');
    if (label) label.textContent = isSpeakerOn ? 'Speaker on' : 'Speaker';
  });
}
// Returns true when the Android app handled it.
async function setCallSpeaker(on) {
  try {
    const p = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null;
    if (!p || typeof p.setSpeaker !== 'function') return false;
    await p.setSpeaker({ on: Boolean(on) });
    isSpeakerOn = Boolean(on);
    updateSpeakerButton();
    return true;
  } catch (_) { return false; }
}

// The call fills the whole screen in the Android app: bars hidden, black behind them.
function callScreenMode(on) {
  try {
    const p = typeof nativePushPlugin === 'function' ? nativePushPlugin() : null;
    if (p && typeof p.setCallScreen === 'function') {
      Promise.resolve(p.setCallScreen({ on: Boolean(on) })).then(() => {
        if (!on && typeof syncSystemBars === 'function') syncSystemBars(appState.theme);
      }).catch(() => {});
    }
  } catch (_) {}
}
window.callScreenMode = callScreenMode;

// ---------- In-call extras: switch to video, mute/camera notes, renegotiation, big/small swap ----------
var _renegHandled = 0;
var _renegPending = 0;
var _pipSwapped = false;
var _lastPeerState = {};

function resetCallExtras(type) {
  _renegHandled = 0; _renegPending = 0; _pipSwapped = false; _lastPeerState = {};
  document.getElementById('videoRemoteBg')?.classList.remove('fit-whole');
  setCallStatusNote('');
  setPeerNote('');
  bindCallVideos();
  // Like WhatsApp: voice calls start on the earpiece, video calls on the loudspeaker.
  setCallSpeaker(type === 'video');
}

// Faster start and a sharper picture: Chrome-based WebViews otherwise begin around 300 kbps
// and take a while to climb, which looks blurry at the start of every video call.
// Calls send 24 frames a second, not 30, so the top bitrate is 20% lower with the same detail
// in every frame: the same sharp picture for about a fifth less data.
function tuneCallSdp(sdp) {
  if (!sdp || typeof sdp !== 'string') return sdp;
  const quality = localStorage.getItem('videoCallQuality') || '1080p';
  const max = quality === '1080p' ? 2000 : (quality === '720p' ? 1200 : 500);
  const start = Math.min(1200, max);
  const lines = sdp.split('\r\n');
  const videoPts = new Set();
  let inVideo = false;
  lines.forEach(l => {
    if (l.startsWith('m=')) inVideo = l.startsWith('m=video');
    const m = inVideo && l.match(/^a=rtpmap:(\d+) (VP8|VP9|H264|AV1)\//i);
    if (m) videoPts.add(m[1]);
  });
  return lines.map(l => {
    const f = l.match(/^a=fmtp:(\d+) (.*)$/);
    if (f && videoPts.has(f[1]) && !/x-google-start-bitrate/.test(l)) return `${l};x-google-start-bitrate=${start};x-google-max-bitrate=${max}`;
    return l;
  }).join('\r\n');
}

function tuneVideoSender(sender) {
  if (!sender || !sender.track || sender.track.kind !== 'video') return;
  const quality = localStorage.getItem('videoCallQuality') || '1080p';
  const maxBitrate = quality === '1080p' ? 2000000 : (quality === '720p' ? 1200000 : 500000);
  try {
    const params = sender.getParameters();
    if (!params.encodings || !params.encodings.length) params.encodings = [{}];
    params.encodings[0].maxBitrate = maxBitrate;
    params.encodings[0].maxFramerate = 24;
    params.encodings[0].scaleResolutionDownBy = 1;
    // When the network is short, drop frames rather than picture size, so faces stay sharp.
    params.degradationPreference = 'maintain-resolution';
    sender.setParameters(params).catch(() => {});
  } catch (_) {}
}

// If the microphone stops (a phone call, Bluetooth switching), get it back instead of going silent.
function watchMicTrack() {
  const track = activeMediaStream && activeMediaStream.getAudioTracks()[0];
  if (!track) return;
  track.onended = async () => {
    if (!activePeerConnection) return;
    try {
      const fresh = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })).getAudioTracks()[0];
      if (!fresh) return;
      fresh.enabled = !isAudioMuted;
      activeMediaStream.removeTrack(track);
      activeMediaStream.addTrack(fresh);
      const sender = activePeerConnection.getSenders().find(s => s.track === track || (s.track && s.track.kind === 'audio')) || activePeerConnection.getSenders().find(s => !s.track);
      if (sender) await sender.replaceTrack(fresh);
      watchMicTrack();
    } catch (_) {}
  };
}

// Reconnect a call after the network dropped: an ICE restart now, then again every 6 s while
// it's still down, for up to 45 s. Then the call ends as a dropped call.
const CALL_RECONNECT_WINDOW_MS = 45000;
function tryCallReconnect(pc, type) {
  if (activePeerConnection !== pc || ['connected', 'completed'].includes(pc.iceConnectionState)) return;
  if (!pc.__reconnectSince) pc.__reconnectSince = Date.now();
  if (Date.now() - pc.__reconnectSince > CALL_RECONNECT_WINDOW_MS) { failCallMedia(type, pc, true); return; }
  pc.__reconnecting = true;
  setCallStatusNote(navigator.onLine === false ? 'No network. Waiting to reconnect…' : 'Reconnecting…');
  if (navigator.onLine !== false) renegotiateCall('ice').catch(() => {});
  clearTimeout(pc.__iceTimer);
  pc.__iceTimer = setTimeout(() => tryCallReconnect(pc, type), 6000);
}
// The phone tells us when the network is gone and when it's back: say so, and retry at once.
window.addEventListener('offline', () => {
  const pc = activePeerConnection;
  if (pc && pc.__mediaConnected) setCallStatusNote('No network. Waiting to reconnect…');
});
window.addEventListener('online', () => {
  const pc = activePeerConnection;
  if (!pc || !pc.__mediaConnected) return;
  if (['connected', 'completed'].includes(pc.iceConnectionState) && !pc.__reconnecting) { setCallStatusNote(''); return; }
  tryCallReconnect(pc, activeCallType);
});

// Call quality: every 2 s, read how the call is doing (round trip, lost audio, jitter). After two bad
// readings show "Poor connection" and send fewer video frames (same picture size, so it stays sharp)
// so the sound keeps going; after three good ones, back to normal.
function startCallQualityWatch(pc) {
  clearInterval(pc.__qualityTimer);
  let bad = 0, good = 0, lost0 = 0, recv0 = 0, poorShown = false;
  pc.__qualityTimer = setInterval(async () => {
    if (activePeerConnection !== pc || pc.connectionState === 'closed') { clearInterval(pc.__qualityTimer); return; }
    if (pc.__reconnecting) return;
    let rtt = null, lost = 0, recv = 0, jitter = 0;
    try {
      const stats = await pc.getStats();
      stats.forEach(r => {
        if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded' && typeof r.currentRoundTripTime === 'number') rtt = r.currentRoundTripTime;
        if (r.type === 'inbound-rtp' && r.kind === 'audio') { lost = r.packetsLost || 0; recv = r.packetsReceived || 0; jitter = r.jitter || 0; }
      });
    } catch (_) { return; }
    const dLost = Math.max(0, lost - lost0), dRecv = Math.max(0, recv - recv0);
    lost0 = lost; recv0 = recv;
    const lossRate = dLost + dRecv > 0 ? dLost / (dLost + dRecv) : 0;
    const poor = (rtt !== null && rtt > 0.7) || lossRate > 0.08 || jitter > 0.08;
    if (poor) { bad++; good = 0; } else { good++; bad = 0; }
    if (bad >= 2 && !poorShown) { poorShown = true; setCallStatusNote('Poor connection'); setCallVideoSlow(pc, true); }
    else if (good >= 3 && poorShown) { poorShown = false; setCallStatusNote(''); setCallVideoSlow(pc, false); }
  }, 2000);
}
function setCallVideoSlow(pc, slow) {
  const sender = pc.getSenders().find(s => s.track && s.track.kind === 'video');
  if (!sender) return;
  try {
    const params = sender.getParameters();
    if (!params.encodings || !params.encodings.length) return;
    params.encodings[0].maxFramerate = slow ? 12 : 24;
    params.encodings[0].scaleResolutionDownBy = 1;
    sender.setParameters(params).catch(() => {});
  } catch (_) {}
}

// Offer/answer again on the same call: to reconnect after a network change (ICE restart) or to
// add video to a voice call. Goes through the call document, like the first offer.
async function renegotiateCall(reason) {
  const pc = activePeerConnection, ref = activeCallDocRef, uid = fbAuth?.currentUser?.uid;
  if (!pc || !ref || !uid || pc.signalingState !== 'stable') return;
  const offer = await pc.createOffer(reason === 'ice' ? { iceRestart: true } : {});
  offer.sdp = tuneCallSdp(offer.sdp);
  await pc.setLocalDescription(offer);
  const seq = Date.now();
  _renegPending = seq;
  await ref.update({ reneg: { from: uid, seq, sdp: offer.sdp, reason: reason || '' } });
}

async function handleCallDocUpdate(data) {
  const pc = activePeerConnection, ref = activeCallDocRef, uid = fbAuth?.currentUser?.uid;
  if (!pc || !ref || !uid || !data) return;
  try {
    const r = data.reneg;
    if (r && r.from !== uid && r.seq > _renegHandled && r.sdp) {
      _renegHandled = r.seq;
      if (pc.signalingState === 'have-local-offer') {
        // Both started at once: the caller's offer wins.
        if (activeCallDirection === 'outgoing') return;
        await pc.setLocalDescription({ type: 'rollback' });
        _renegPending = 0;
      }
      await pc.setRemoteDescription({ type: 'offer', sdp: r.sdp });
      await flushPendingRemoteCandidates(pc);
      const answer = await pc.createAnswer();
      answer.sdp = tuneCallSdp(answer.sdp);
      await pc.setLocalDescription(answer);
      await ref.update({ renegAnswer: { from: uid, seq: r.seq, sdp: answer.sdp } });
    }
    const a = data.renegAnswer;
    if (a && a.from !== uid && a.seq === _renegPending && pc.signalingState === 'have-local-offer' && a.sdp) {
      _renegPending = 0;
      await pc.setRemoteDescription({ type: 'answer', sdp: a.sdp });
      await flushPendingRemoteCandidates(pc);
    }
  } catch (err) {
    console.warn('Renegotiation error:', err && err.message);
  }
  // What the other person did: muted, camera off.
  const theirs = data.peerState && activeCallPartnerId ? data.peerState[activeCallPartnerId] : null;
  if (theirs && (theirs.muted !== _lastPeerState.muted || theirs.camOff !== _lastPeerState.camOff)) {
    _lastPeerState = { ...theirs };
    showPeerState(theirs);
  }
}

// Tell the other person when you mute or turn your camera off, so they know it isn't the network.
function publishMyCallState() {
  const ref = activeCallDocRef, uid = fbAuth?.currentUser?.uid;
  if (!ref || !uid) return;
  const camOff = activeCallType === 'video' && (isVideoMuted || !(activeMediaStream && activeMediaStream.getVideoTracks().length));
  ref.update({ [`peerState.${uid}`]: { muted: Boolean(isAudioMuted), camOff: Boolean(camOff), at: Date.now() } }).catch(() => {});
}

function showPeerState(st) {
  const name = (document.getElementById(activeCallType === 'video' ? 'videoCallName' : 'callName')?.textContent || 'They').split(' ')[0];
  const notes = [];
  if (st.muted) notes.push(`${name} muted their microphone`);
  if (st.camOff && activeCallType === 'video') notes.push(`${name} turned their camera off`);
  setPeerNote(notes.join(' · '));
  const bg = document.getElementById('videoRemoteBg');
  if (bg) bg.classList.toggle('remote-cam-off', Boolean(st.camOff));
}
function setPeerNote(text) {
  document.querySelectorAll('.call-peer-note').forEach(el => { el.textContent = text; el.hidden = !text; });
}
function setCallStatusNote(text) {
  const v = document.getElementById('videoCallTimer');
  if (text) {
    if (v) v.textContent = text;
    const st = document.getElementById('callStatusText');
    if (st) st.textContent = text;
  } else {
    const st = document.getElementById('callStatusText');
    if (st && /Reconnecting|Poor connection|No network/.test(st.textContent)) st.textContent = 'Connected';
  }
}

function showVideoCallUi() {
  const voice = document.getElementById('voiceCallOverlay');
  const video = document.getElementById('videoCallOverlay');
  const name = document.getElementById('callName')?.textContent || '';
  const vName = document.getElementById('videoCallName');
  if (vName && name) vName.textContent = name;
  if (!isCallMinimized) {
    if (voice) voice.style.display = 'none';
    if (video) video.style.display = 'flex';
  }
  bindCallVideos();
  const pipCamOff = document.getElementById('pipCamOff');
  if (pipCamOff) pipCamOff.style.display = (activeMediaStream && activeMediaStream.getVideoTracks().length && !isVideoMuted) ? 'none' : 'flex';
  setCallSpeaker(true);
}

// Voice call → video call, without hanging up.
async function switchCallToVideo() {
  const pc = activePeerConnection;
  if (!pc || !activeMediaStream) return;
  if (activeMediaStream.getVideoTracks().length) { activeCallType = 'video'; showVideoCallUi(); return; }
  let track;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: getVideoCallConstraints(currentFacingMode || 'user') })
      .catch(() => navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }));
    track = s.getVideoTracks()[0];
  } catch (_) {
    showToast('Could not start your camera. Allow the camera for Hook Me by Sam.', 'error');
    return;
  }
  if (!track) return;
  activeMediaStream.addTrack(track);
  const sender = pc.addTrack(track, activeMediaStream);
  tuneVideoSender(sender);
  isVideoMuted = false;
  activeCallType = 'video';
  showVideoCallUi();
  publishMyCallState();
  try { await renegotiateCall('video'); } catch (err) { console.warn('Switch to video failed:', err && err.message); }
}
window.switchCallToVideo = switchCallToVideo;

// Big and small pictures: tap the small one to swap, drag it to any corner (like WhatsApp).
function bindCallVideos(force) {
  const big = document.getElementById('remoteVideoStream');
  const small = document.getElementById('myVideoStream');
  if (!big || !small) return;
  const remoteStream = (document.getElementById('remoteCallAudio') || {}).srcObject || big.__remote || null;
  if (big.srcObject && big.srcObject !== activeMediaStream) big.__remote = big.srcObject;
  const remote = big.__remote || remoteStream;
  const local = activeMediaStream;
  const mirror = currentFacingMode === 'user' ? 'scaleX(-1)' : 'scaleX(1)';
  const showBig = _pipSwapped ? local : remote;
  const showSmall = _pipSwapped ? remote : local;
  [big, small].forEach(v => { v.muted = true; v.setAttribute('muted', ''); }); // sound plays through the audio element
  if (force || big.srcObject !== showBig) { big.srcObject = showBig || null; big.play?.().catch(() => {}); }
  if (force || small.srcObject !== showSmall) { small.srcObject = showSmall || null; small.play?.().catch(() => {}); }
  big.style.transform = _pipSwapped ? mirror : 'none';
  small.style.transform = _pipSwapped ? 'none' : mirror;
  const pipCamOff = document.getElementById('pipCamOff');
  if (pipCamOff && _pipSwapped) pipCamOff.style.display = 'none';
}
function swapCallVideos() {
  _pipSwapped = !_pipSwapped;
  bindCallVideos(true);
}
window.swapCallVideos = swapCallVideos;

(function wirePipDrag() {
  const start = () => {
    const pip = document.getElementById('myVideoPip');
    const ov = document.getElementById('videoCallOverlay');
    if (!pip || !ov || pip.__drag) return;
    pip.__drag = true;
    let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, dragging = false;
    pip.addEventListener('pointerdown', (e) => {
      dragging = true; moved = false;
      const r = pip.getBoundingClientRect(), o = ov.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY; ox = r.left - o.left; oy = r.top - o.top;
      pip.setPointerCapture?.(e.pointerId);
      pip.classList.add('dragging');
    });
    pip.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
      if (!moved) return;
      const o = ov.getBoundingClientRect();
      const x = Math.max(8, Math.min(o.width - pip.offsetWidth - 8, ox + dx));
      const y = Math.max(8, Math.min(o.height - pip.offsetHeight - 8, oy + dy));
      pip.style.left = x + 'px'; pip.style.top = y + 'px'; pip.style.right = 'auto'; pip.style.bottom = 'auto';
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      pip.classList.remove('dragging');
      if (!moved) { swapCallVideos(); return; }
      // Snap to the nearest corner, clear of the top bar and the buttons.
      const o = ov.getBoundingClientRect(), r = pip.getBoundingClientRect();
      const left = (r.left - o.left + r.width / 2) < o.width / 2;
      const top = (r.top - o.top + r.height / 2) < o.height / 2;
      pip.style.left = left ? '12px' : (o.width - r.width - 12) + 'px';
      pip.style.top = top ? '84px' : (o.height - r.height - 170) + 'px';
    };
    pip.addEventListener('pointerup', end);
    pip.addEventListener('pointercancel', end);
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
  }
})();

// Double-tap the big picture to switch between filling the screen and seeing the whole
// picture. A laptop camera is wide: filling a tall phone screen crops it and enlarges what's
// left about three times, which looks soft. The first time that happens, a note says so.
(function wireCallPictureFit() {
  const start = () => {
    const bg = document.getElementById('videoRemoteBg');
    const big = document.getElementById('remoteVideoStream');
    if (!bg || bg.__fit) return;
    bg.__fit = true;
    bg.style.touchAction = 'manipulation';
    let lastTap = 0;
    bg.addEventListener('pointerup', () => {
      const now = Date.now();
      if (now - lastTap < 350) { bg.classList.toggle('fit-whole'); lastTap = 0; } else lastTap = now;
    });
    if (big) big.addEventListener('resize', () => {
      const wide = big.videoWidth > big.videoHeight * 1.2;
      const tall = window.innerHeight > window.innerWidth * 1.2;
      if (!wide || !tall || _pipSwapped) return;
      try {
        if (localStorage.getItem('hm_fit_hint')) return;
        localStorage.setItem('hm_fit_hint', '1');
      } catch (_) { return; }
      showToast('Double-tap the picture to see all of it', 'info', 4000);
    });
  };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
  }
})();

// Window bindings for seamless inline onclick handlers
window.endCall = endCall;
window.endVideoCall = endVideoCall;
window.minimizeCall = minimizeCall;
window.expandCall = expandCall;
window.toggleCallMute = toggleCallMute;
window.toggleVideoMute = toggleVideoMute;
window.toggleCamera = toggleCamera;
window.flipCamera = flipCamera;
window.toggleSpeaker = toggleSpeaker;

window.addEventListener('beforeunload', () => {
  if (activePeerConnection) {
    endCall(false);
  }
});

// Tapping Send (or the mic) must not take focus away from the message box, otherwise the
// phone closes the keyboard after every message. The keyboard stays until the member taps
// the chat, swipes down or closes it themselves, like WhatsApp.
function keepComposerFocus(e) {
  const input = document.getElementById('chatInput');
  if (input && document.activeElement === input && e && e.cancelable) e.preventDefault();
}
window.keepComposerFocus = keepComposerFocus;

function sendMessage() {
  const input = document.getElementById('chatInput');
  if (!input) return;
  const hadFocus = document.activeElement === input;
  const text = input.value.trim();
  if (!text || !appState.currentChatId) return;

  // Handle edit message mode
  if (_editingState) {
    const { matchId, msgId } = _editingState;
    const hist = conversations[appState.currentChatId]?.messages;
    let msgIdx = -1;
    if (hist) {
      if (msgId.startsWith('local_')) {
        msgIdx = parseInt(msgId.replace('local_', ''), 10);
      } else {
        msgIdx = hist.findIndex(m => m.firestoreId === msgId);
      }
      if (msgIdx !== -1 && hist[msgIdx] && !canEditMessage(hist[msgIdx])) {
        showToast('Messages can only be edited for 15 minutes after sending', 'info');
        cancelEditMessage();
        return;
      }
      if (msgIdx !== -1 && hist[msgIdx]) {
        hist[msgIdx].text = text;
        hist[msgIdx].edited = true;
      }
    }
    const editedLatest = Boolean(hist && msgIdx === hist.length - 1);

    if (typeof editRealtimeMessage === 'function' && matchId && !msgId.startsWith('local_')) {
      Promise.resolve(editRealtimeMessage(matchId, msgId, text))
        .then(() => { if (editedLatest && typeof refreshMatchPreview === 'function') refreshMatchPreview(matchId); });
    } else if (typeof fbDb !== 'undefined' && fbDb && matchId && !msgId.startsWith('local_')) {
      fbDb.collection('matches').doc(matchId).collection('messages').doc(msgId)
        .update({ text, edited: true }).catch(() => {});
    }

    saveToStorage();
    renderChatThread();
    renderConversationList();
    cancelEditMessage();
    return;
  }

  if (!conversations[appState.currentChatId]) {
    conversations[appState.currentChatId] = { messages: [] };
  }

  const replyPayload = _replyingToState ? {
    id: _replyingToState.id,
    senderName: _replyingToState.senderName,
    text: _replyingToState.text,
    imageUrl: _replyingToState.imageUrl || ''
  } : null;

  const localMsgId = 'local_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
  const newMsgObj = {
    id: localMsgId,
    localId: localMsgId,
    sender: 'me',
    text,
    read: true,
    timestamp: Date.now()
  };
  if (replyPayload) {
    newMsgObj.replyTo = replyPayload;
  }

  conversations[appState.currentChatId].messages.push(newMsgObj);
  conversations[appState.currentChatId].lastReadTimestamp = Date.now();
  if (typeof noteRatingMessageSent === 'function') noteRatingMessageSent();
  input.value = '';
  input.style.height = 'auto';
  onChatInputChange(); // swap the send button back to the mic, like WhatsApp
  cancelReplyMessage();

  movePartnerToTop(appState.currentChatId);
  renderChatThread();
  renderConversationList();
  if (hadFocus && document.activeElement !== input) { try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); } }
  renderChatsInbox();
  updateMatchesNotificationBadge();
  saveToStorage();

  // Send via real-time Firebase if logged in, otherwise handle local demo mode
  if (typeof sendRealtimeMessage === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    const matchId = [fbAuth.currentUser.uid, appState.currentChatId].sort().join('_');
    sendRealtimeMessage(matchId, text, false, "", "", replyPayload, "", false, localMsgId)
      .then(delivered => {
        if (!delivered) {
          const target = conversations[appState.currentChatId]?.messages?.find(m => m.id === localMsgId);
          if (target) {
            target._uploadFailed = true;
            renderChatThread();
            saveToStorage();
          }
        }
      }).catch(err => {
        console.warn('sendMessage real-time error:', err);
        const target = conversations[appState.currentChatId]?.messages?.find(m => m.id === localMsgId);
        if (target) {
          target._uploadFailed = true;
          renderChatThread();
          saveToStorage();
        }
      });

  } else {
    triggerAutoReply();
  }
}

function handleChatKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

function sendIcebreaker(text) {
  if (!appState.currentChatId) return;
  if (!conversations[appState.currentChatId]) {
    conversations[appState.currentChatId] = { messages: [] };
  }
  const localMsgId = 'local_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
  conversations[appState.currentChatId].messages.push({
    id: localMsgId,
    localId: localMsgId,
    sender: 'me',
    text,
    read: true,
    timestamp: Date.now()
  });
  conversations[appState.currentChatId].lastReadTimestamp = Date.now();

  const ice = document.getElementById('icebreakersRow');
  if (ice) { ice.style.opacity = '0.2'; ice.style.pointerEvents = 'none'; }

  movePartnerToTop(appState.currentChatId);
  renderChatThread();
  renderConversationList();
  renderChatsInbox();
  updateMatchesNotificationBadge();
  saveToStorage();

  if (typeof sendRealtimeMessage === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    const matchId = [fbAuth.currentUser.uid, appState.currentChatId].sort().join('_');
    sendRealtimeMessage(matchId, text, false, "", "", null, "", false, localMsgId);
  } else {
    triggerAutoReply();
  }
}

function triggerAutoReply() {
  // Never fire dummy bot auto-reply when user is signed in with live Firebase
  if (typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser) return;

  const partner = matchedUsers.find(u => u.id === appState.currentChatId);
  if (!partner || !partner.autoReply || partner.autoReplied) return;

  // Immediately lock to prevent repeated auto-replies
  partner.autoReplied = true;
  const replyText = partner.autoReply;
  partner.autoReply = '';

  // Show typing indicator
  showTypingIndicator();

  setTimeout(() => {
    removeTypingIndicator();
    if (!conversations[partner.id]) conversations[partner.id] = { messages: [] };

    const isChatOpen = (appState.currentScreen === 'chat' && appState.currentChatId === partner.id);
    conversations[partner.id].messages.push({
      sender: 'them',
      text: replyText,
      read: isChatOpen,
      timestamp: Date.now()
    });

    movePartnerToTop(partner.id);
    if (isChatOpen) renderChatThread();
    renderConversationList();
    renderChatsInbox();
    updateMatchesNotificationBadge();
    saveToStorage();

    if (!isChatOpen) {
      playNotificationSound();
      showToast(`${partner.name}: ${replyText.substring(0, 36)}...`, 'info');
    }
  }, 1400 + Math.random() * 600);
}

// ==========================================================
// VOICE RECORDING & PLAYBACK ENGINE (WhatsApp-Style)
// ==========================================================

let mediaRecorder = null;
let audioChunks = [];
let voiceRecTimerInterval = null;
let voiceRecSeconds = 0;

let _currentPlayingVoiceMsgId = null;
let _currentVoiceAudio = null;
let _voicePlaybackRate = 1.0;

let _micPressTimer = null;
let _micTouchStartX = 0;
let _micTouchStartY = 0;
let _isMicHolding = false;
let _isVoiceLocked = false;
let _liveAudioCtx = null;
let _liveAnalyser = null;
let _liveAnimFrame = null;

const PLAY_ICON_SVG = `<svg class="i" aria-hidden="true"><use href="#i-play"/></svg>`;
const PAUSE_ICON_SVG = `<svg class="i" aria-hidden="true"><use href="#i-pause"/></svg>`;

function formatAudioTime(seconds) {
  if (isNaN(seconds) || seconds < 0) seconds = 0;
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Generate deterministic WhatsApp vertical waveform bars
function renderVoiceWaveformHtml(msgId, seed = 42, barCount = 28) {
  let barsHtml = '';
  let hash = 0;
  const str = String(seed || msgId || 'vn_seed');
  for (let i = 0; i < str.length; i++) hash = (hash << 5) - hash + str.charCodeAt(i);
  for (let i = 0; i < barCount; i++) {
    const pseudo = Math.abs(Math.sin((i + 1) * 0.78 + hash)) * 0.72 + Math.abs(Math.cos(i * 1.35 + hash)) * 0.28;
    const height = Math.max(4, Math.min(22, Math.round(pseudo * 19 + 3)));
    barsHtml += `<span class="vn-bar" data-bar-idx="${i}" style="height:${height}px;"></span>`;
  }
  return `<div class="vn-waveform-wrap" id="vnWave_${msgId}" onclick="event.stopPropagation();seekVoiceNoteWave(event, '${msgId}')" title="Tap to seek">${barsHtml}</div>`;
}
window.renderVoiceWaveformHtml = renderVoiceWaveformHtml;

function updateWaveformBars(msgId, pct) {
  const wave = document.getElementById(`vnWave_${msgId}`);
  if (!wave) return;
  const bars = wave.querySelectorAll('.vn-bar');
  if (pct <= 0) {
    bars.forEach(b => b.classList.remove('played'));
    return;
  }
  const activeCount = Math.min(bars.length, Math.round(pct * bars.length));
  bars.forEach((b, idx) => {
    if (idx < activeCount) b.classList.add('played');
    else b.classList.remove('played');
  });
}
window.updateWaveformBars = updateWaveformBars;

let _synthVoiceCtx = null;
let _synthVoiceAnimFrame = null;
let _synthVoiceStartTime = 0;
let _synthVoiceElapsed = 0;
let _synthVoiceDuration = 0;
let _synthVoiceActiveMsgId = null;
let _synthVoicePaused = false;
let _synthVoiceOscillators = [];
let _synthVoiceGain = null;

function stopFallbackSynthesizedVoice() {
  if (_synthVoiceAnimFrame) {
    cancelAnimationFrame(_synthVoiceAnimFrame);
    _synthVoiceAnimFrame = null;
  }
  _synthVoiceOscillators.forEach(osc => {
    try { osc.stop(); osc.disconnect(); } catch (_) {}
  });
  _synthVoiceOscillators = [];
  if (_synthVoiceGain) {
    try { _synthVoiceGain.disconnect(); } catch (_) {}
    _synthVoiceGain = null;
  }
  if (_synthVoiceCtx) {
    try { _synthVoiceCtx.close(); } catch (_) {}
    _synthVoiceCtx = null;
  }
  _synthVoiceActiveMsgId = null;
  _synthVoicePaused = false;
  _synthVoiceElapsed = 0;
}

function parseVoiceDurationSec(durationStr) {
  if (!durationStr || typeof durationStr !== 'string') return 5;
  const parts = durationStr.split(':').map(Number);
  if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
    return Math.max(2, parts[0] * 60 + parts[1]);
  }
  const num = parseFloat(durationStr);
  return (!isNaN(num) && num > 0) ? Math.max(2, num) : 5;
}

function playFallbackSynthesizedVoice(msgId, originalDuration) {
  const bubble = document.getElementById(`voiceBubble_${msgId}`);
  if (!bubble) return;
  const playBtn = bubble.querySelector('.vn-play-btn');
  const fillEl = document.getElementById(`vnFill_${msgId}`);
  const timeEl = document.getElementById(`vnTime_${msgId}`);
  const durationSec = parseVoiceDurationSec(originalDuration || bubble.dataset.duration);

  // If already playing this synthesized voice, toggle pause/play
  if (_synthVoiceActiveMsgId === msgId && _synthVoiceCtx) {
    if (!_synthVoicePaused) {
      _synthVoicePaused = true;
      if (_synthVoiceGain) _synthVoiceGain.gain.setValueAtTime(0, _synthVoiceCtx.currentTime);
      if (_synthVoiceAnimFrame) { cancelAnimationFrame(_synthVoiceAnimFrame); _synthVoiceAnimFrame = null; }
      if (playBtn) playBtn.innerHTML = PLAY_ICON_SVG;
      bubble.classList.remove('playing');
      return;
    } else {
      _synthVoicePaused = false;
      if (_synthVoiceGain) _synthVoiceGain.gain.setValueAtTime(0.08, _synthVoiceCtx.currentTime);
      _synthVoiceStartTime = performance.now() - (_synthVoiceElapsed * 1000 / _voicePlaybackRate);
      if (playBtn) playBtn.innerHTML = PAUSE_ICON_SVG;
      bubble.classList.add('playing');
      animateSynthProgress();
      return;
    }
  }

  // Stop any other active audio or synth
  if (_currentVoiceAudio) {
    try { _currentVoiceAudio.pause(); } catch (_) {}
    resetVoiceNoteUi(_currentPlayingVoiceMsgId);
    _currentVoiceAudio = null;
    _currentPlayingVoiceMsgId = null;
  }
  stopFallbackSynthesizedVoice();

  _synthVoiceActiveMsgId = msgId;
  _synthVoiceDuration = durationSec;
  _synthVoicePaused = false;
  _currentPlayingVoiceMsgId = msgId;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      _synthVoiceCtx = new AudioContextClass();
      const ctx = _synthVoiceCtx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.08, ctx.currentTime);
      masterGain.connect(ctx.destination);
      _synthVoiceGain = masterGain;

      // Vocal speech harmonic generators (Formants F0, F1 simulating vocal tract speech)
      const f0 = ctx.createOscillator();
      f0.type = 'sawtooth';
      f0.frequency.setValueAtTime(190, ctx.currentTime);

      const f1 = ctx.createOscillator();
      f1.type = 'triangle';
      f1.frequency.setValueAtTime(480, ctx.currentTime);

      // Speech cadence modulation filter
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, ctx.currentTime);
      filter.Q.setValueAtTime(3.0, ctx.currentTime);

      // LFO for natural speech cadence and vowel modulations
      const lfo = ctx.createOscillator();
      lfo.frequency.setValueAtTime(3.5, ctx.currentTime);
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(250, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      f0.connect(filter);
      f1.connect(filter);
      filter.connect(masterGain);

      f0.start();
      f1.start();
      lfo.start();
      _synthVoiceOscillators = [f0, f1, lfo];
    }
  } catch (err) {
    console.warn('AudioContext synth warning:', err);
  }

  if (playBtn) playBtn.innerHTML = PAUSE_ICON_SVG;
  bubble.classList.add('playing');
  _synthVoiceStartTime = performance.now();

  function animateSynthProgress() {
    if (_synthVoiceActiveMsgId !== msgId || _synthVoicePaused) return;
    const now = performance.now();
    _synthVoiceElapsed = ((now - _synthVoiceStartTime) / 1000) * _voicePlaybackRate;
    const pct = Math.min(1, Math.max(0, _synthVoiceElapsed / _synthVoiceDuration));

    updateWaveformBars(msgId, pct);
    if (fillEl) fillEl.style.width = `${pct * 100}%`;
    if (timeEl) timeEl.textContent = formatAudioTime(_synthVoiceElapsed);

    if (pct >= 1) {
      stopFallbackSynthesizedVoice();
      resetVoiceNoteUi(msgId);
      _currentPlayingVoiceMsgId = null;
      return;
    }
    _synthVoiceAnimFrame = requestAnimationFrame(animateSynthProgress);
  }

  animateSynthProgress();
}

function toggleVoicePlaybackSpeed(event, msgId) {
  if (event) event.stopPropagation();
  const nextSpeed = _voicePlaybackRate === 1.0 ? 1.5 : (_voicePlaybackRate === 1.5 ? 2.0 : 1.0);
  _voicePlaybackRate = nextSpeed;

  if (_synthVoiceActiveMsgId === msgId) {
    _synthVoiceStartTime = performance.now() - (_synthVoiceElapsed * 1000 / nextSpeed);
  }
  if (_currentVoiceAudio && _currentPlayingVoiceMsgId === msgId) {
    _currentVoiceAudio.playbackRate = nextSpeed;
  }

  const bubble = document.getElementById(`voiceBubble_${msgId}`);
  if (bubble) {
    const speedBtn = bubble.querySelector('.vn-speed-btn');
    if (speedBtn) {
      speedBtn.textContent = `${nextSpeed}x`;
      speedBtn.classList.toggle('boosted', nextSpeed > 1);
    }
  }
  if (typeof haptic === 'function') haptic('light');
}
window.toggleVoicePlaybackSpeed = toggleVoicePlaybackSpeed;

function seekVoiceNoteWave(event, msgId) {
  if (event) event.stopPropagation();
  const wave = document.getElementById(`vnWave_${msgId}`);
  if (!wave) return;
  const rect = wave.getBoundingClientRect();
  const clientX = event.clientX || (event.touches && event.touches[0]?.clientX) || 0;
  const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));

  if (_synthVoiceActiveMsgId === msgId) {
    _synthVoiceElapsed = pct * _synthVoiceDuration;
    _synthVoiceStartTime = performance.now() - (_synthVoiceElapsed * 1000 / _voicePlaybackRate);
    updateWaveformBars(msgId, pct);
    const fillEl = document.getElementById(`vnFill_${msgId}`);
    if (fillEl) fillEl.style.width = `${pct * 100}%`;
    const timeEl = document.getElementById(`vnTime_${msgId}`);
    if (timeEl) timeEl.textContent = formatAudioTime(_synthVoiceElapsed);
    return;
  }

  if (_currentPlayingVoiceMsgId === msgId && _currentVoiceAudio && _currentVoiceAudio.duration) {
    _currentVoiceAudio.currentTime = pct * _currentVoiceAudio.duration;
    updateWaveformBars(msgId, pct);
    const fillEl = document.getElementById(`vnFill_${msgId}`);
    if (fillEl) fillEl.style.width = `${pct * 100}%`;
  } else {
    toggleVoiceNotePlayback(msgId);
    if (_currentVoiceAudio) {
      _currentVoiceAudio.addEventListener('loadedmetadata', () => {
        _currentVoiceAudio.currentTime = pct * _currentVoiceAudio.duration;
        updateWaveformBars(msgId, pct);
      }, { once: true });
    }
  }
}
window.seekVoiceNoteWave = seekVoiceNoteWave;

function resetVoiceNoteUi(msgId) {
  if (!msgId) return;
  if (_synthVoiceActiveMsgId === msgId) {
    stopFallbackSynthesizedVoice();
  }
  const bubble = document.getElementById(`voiceBubble_${msgId}`);
  if (bubble) {
    bubble.classList.remove('playing');
    const playBtn = bubble.querySelector('.vn-play-btn');
    if (playBtn) playBtn.innerHTML = PLAY_ICON_SVG;
    const fillEl = document.getElementById(`vnFill_${msgId}`);
    if (fillEl) fillEl.style.width = '0%';
    const timeEl = document.getElementById(`vnTime_${msgId}`);
    if (timeEl && bubble.dataset.duration) timeEl.textContent = bubble.dataset.duration;
    updateWaveformBars(msgId, 0);
  }
}

function toggleVoiceNotePlayback(msgId) {
  const bubble = document.getElementById(`voiceBubble_${msgId}`);
  if (!bubble) return;
  const audioSrc = bubble.dataset.audiosrc;
  const originalDuration = bubble.dataset.duration || '0:05';

  // If currently active via fallback synthesized voice
  if (_synthVoiceActiveMsgId === msgId) {
    playFallbackSynthesizedVoice(msgId, originalDuration);
    return;
  }

  // If clicking currently active HTML5 audio
  if (_currentPlayingVoiceMsgId === msgId && _currentVoiceAudio) {
    if (_currentVoiceAudio.paused) {
      _currentVoiceAudio.playbackRate = _voicePlaybackRate;
      _currentVoiceAudio.play().then(() => {
        const btn = bubble.querySelector('.vn-play-btn');
        if (btn) btn.innerHTML = PAUSE_ICON_SVG;
        bubble.classList.add('playing');
      }).catch(err => {
        console.warn('Audio resume failed, falling back to synth voice:', err);
        playFallbackSynthesizedVoice(msgId, originalDuration);
      });
    } else {
      _currentVoiceAudio.pause();
      const btn = bubble.querySelector('.vn-play-btn');
      if (btn) btn.innerHTML = PLAY_ICON_SVG;
      bubble.classList.remove('playing');
    }
    return;
  }

  // Stop any other active synth or audio
  stopFallbackSynthesizedVoice();
  if (_currentVoiceAudio) {
    try { _currentVoiceAudio.pause(); } catch (_) {}
    resetVoiceNoteUi(_currentPlayingVoiceMsgId);
    _currentVoiceAudio = null;
    _currentPlayingVoiceMsgId = null;
  }

  if (!audioSrc) {
    playFallbackSynthesizedVoice(msgId, originalDuration);
    return;
  }

  const audio = new Audio(audioSrc);
  audio.playbackRate = _voicePlaybackRate;
  _currentVoiceAudio = audio;
  _currentPlayingVoiceMsgId = msgId;

  const playBtn = bubble.querySelector('.vn-play-btn');
  const fillEl = document.getElementById(`vnFill_${msgId}`);
  const timeEl = document.getElementById(`vnTime_${msgId}`);

  if (playBtn) playBtn.innerHTML = PAUSE_ICON_SVG;
  bubble.classList.add('playing');

  audio.ontimeupdate = () => {
    if (!audio.duration || isNaN(audio.duration)) return;
    const pct = Math.min(1, Math.max(0, audio.currentTime / audio.duration));
    updateWaveformBars(msgId, pct);
    if (fillEl) fillEl.style.width = `${pct * 100}%`;
    if (timeEl) timeEl.textContent = formatAudioTime(audio.currentTime);
  };

  audio.onended = () => {
    bubble.classList.remove('playing');
    if (playBtn) playBtn.innerHTML = PLAY_ICON_SVG;
    if (fillEl) fillEl.style.width = '0%';
    if (timeEl) timeEl.textContent = originalDuration;
    updateWaveformBars(msgId, 0);
    _currentVoiceAudio = null;
    _currentPlayingVoiceMsgId = null;
  };

  audio.onerror = (e) => {
    console.warn('Voice playback error, playing synthesized fallback:', e);
    bubble.classList.remove('playing');
    _currentVoiceAudio = null;
    playFallbackSynthesizedVoice(msgId, originalDuration);
  };

  audio.play().catch(err => {
    console.warn('Audio play failed, playing synthesized fallback:', err);
    bubble.classList.remove('playing');
    _currentVoiceAudio = null;
    playFallbackSynthesizedVoice(msgId, originalDuration);
  });
}
window.toggleVoiceNotePlayback = toggleVoiceNotePlayback;

function seekVoiceNote(event, msgId) {
  seekVoiceNoteWave(event, msgId);
}
window.seekVoiceNote = seekVoiceNote;

function playVoiceNote(audioUrl, iconEl) {
  if (_currentPlayingVoiceMsgId) {
    toggleVoiceNotePlayback(_currentPlayingVoiceMsgId);
  }
}
window.playVoiceNote = playVoiceNote;

// Pointer & Touch Handlers for Hold-to-Record, Slide-to-Cancel & Lock
//
// Slide left to cancel works in both ways of recording:
//  - holding the mic: the composer (and the mic button) is swapped for the recording bar
//    while the finger is still down, so the movement is followed on the whole window;
//  - tap to record: drag the recording bar itself to the left.
const VOICE_CANCEL_DX = 80;   // px to the left
const VOICE_LOCK_DY = 55;     // px upwards (hold mode only)
let _voiceDrag = null;        // { x0, y0, hold }
let _voiceWindowListening = false;

function _voicePoint(e) {
  const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
  return { x: t.clientX || 0, y: t.clientY || 0 };
}

function _voiceHintOffset(dx) {
  const hint = document.getElementById('voiceSlideHint');
  const bar = document.getElementById('voiceRecordBar');
  const shift = Math.max(-VOICE_CANCEL_DX, Math.min(0, dx));
  if (hint) hint.style.transform = shift ? `translateX(${shift}px)` : '';
  if (bar) bar.classList.toggle('is-cancelling', shift <= -VOICE_CANCEL_DX * 0.6);
}

function _voiceCancelBySlide() {
  if (typeof haptic === 'function') haptic('warning');
  _voiceDrag = null;
  _stopVoiceWindowTracking();
  _voiceHintOffset(0);
  cancelVoiceRecording();
  const lockEl = document.getElementById('voiceFloatingLock');
  if (lockEl) lockEl.style.display = 'none';
}

function _voiceTrack(e) {
  if (!_voiceDrag || !appState.isRecording || _isVoiceLocked) return;
  const { x, y } = _voicePoint(e);
  const dx = x - _voiceDrag.x0;
  const dy = y - _voiceDrag.y0;
  if (dx < -VOICE_CANCEL_DX) { _voiceCancelBySlide(); return; }
  _voiceHintOffset(dx);
  if (_voiceDrag.hold && dy < -VOICE_LOCK_DY && Math.abs(dx) < VOICE_CANCEL_DX / 2) {
    _isVoiceLocked = true;
    _isMicHolding = false;
    _voiceDrag = null;
    _stopVoiceWindowTracking();
    _voiceHintOffset(0);
    if (typeof haptic === 'function') haptic('success');
    const lockEl = document.getElementById('voiceFloatingLock');
    if (lockEl) lockEl.style.display = 'none';
    const lockedStatus = document.getElementById('voiceLockedStatus');
    if (lockedStatus) lockedStatus.style.display = 'flex';
    const slideHint = document.getElementById('voiceSlideHint');
    if (slideHint) slideHint.style.display = 'none';
  }
}

function _voiceWindowEnd(e) {
  _stopVoiceWindowTracking();
  handleMicPointerUp(e);
}

function _startVoiceWindowTracking() {
  if (_voiceWindowListening) return;
  _voiceWindowListening = true;
  window.addEventListener('pointermove', _voiceTrack, true);
  window.addEventListener('touchmove', _voiceTrack, { capture: true, passive: true });
  window.addEventListener('pointerup', _voiceWindowEnd, true);
  window.addEventListener('touchend', _voiceWindowEnd, true);
}
function _stopVoiceWindowTracking() {
  if (!_voiceWindowListening) return;
  _voiceWindowListening = false;
  window.removeEventListener('pointermove', _voiceTrack, true);
  window.removeEventListener('touchmove', _voiceTrack, { capture: true });
  window.removeEventListener('pointerup', _voiceWindowEnd, true);
  window.removeEventListener('touchend', _voiceWindowEnd, true);
}

function handleMicPointerDown(e) {
  if (appState.isRecording && _isVoiceLocked) return;
  const { x, y } = _voicePoint(e);
  _micTouchStartX = x;
  _micTouchStartY = y;
  _isMicHolding = false;
  _voiceDrag = { x0: x, y0: y, hold: true };
  _startVoiceWindowTracking();

  _micPressTimer = setTimeout(async () => {
    _isMicHolding = true;
    _isVoiceLocked = false;
    if (typeof haptic === 'function') haptic('medium');

    const lockEl = document.getElementById('voiceFloatingLock');
    if (lockEl) lockEl.style.display = 'flex';

    if (!appState.isRecording) {
      await startVoiceRecording();
    }
  }, 220);
}
window.handleMicPointerDown = handleMicPointerDown;

function handleMicPointerMove(e) {
  if (!_isMicHolding) return;
  _voiceTrack(e);
}
window.handleMicPointerMove = handleMicPointerMove;

let _lastMicUpAt = 0;
function handleMicPointerUp(e) {
  // The button and the window both report the same release: act once.
  const now = Date.now();
  if (now - _lastMicUpAt < 50) return;
  _lastMicUpAt = now;
  _stopVoiceWindowTracking();
  if (_micPressTimer) {
    clearTimeout(_micPressTimer);
    _micPressTimer = null;
  }
  _voiceDrag = null;
  _voiceHintOffset(0);

  const lockEl = document.getElementById('voiceFloatingLock');
  if (lockEl) lockEl.style.display = 'none';

  if (_isMicHolding && !_isVoiceLocked) {
    _isMicHolding = false;
    if (!appState.isRecording) return;          // already discarded by sliding
    if (voiceRecSeconds < 1) {
      cancelVoiceRecording();
      if (typeof showToast === 'function') showToast('Hold to record, release to send', 'info');
    } else {
      sendVoiceNote();
    }
  }
}
window.handleMicPointerUp = handleMicPointerUp;

function handleMicPointerCancel(e) {
  // The mic button disappears when recording starts, so the browser may cancel its pointer
  // while the finger is still down: the window keeps following the finger, so ignore it.
  if (_voiceWindowListening) return;
  if (_micPressTimer) {
    clearTimeout(_micPressTimer);
    _micPressTimer = null;
  }
  const lockEl = document.getElementById('voiceFloatingLock');
  if (lockEl) lockEl.style.display = 'none';
  if (_isMicHolding && !_isVoiceLocked) {
    _isMicHolding = false;
    cancelVoiceRecording();
  }
}
window.handleMicPointerCancel = handleMicPointerCancel;

// Tap-to-record: drag the recording bar left to discard.
function handleVoiceBarPointerDown(e) {
  if (!appState.isRecording || _isVoiceLocked || _isMicHolding) return;
  if (e.target.closest && e.target.closest('button')) return;
  const { x, y } = _voicePoint(e);
  _voiceDrag = { x0: x, y0: y, hold: false };
}
function handleVoiceBarPointerMove(e) {
  if (!_voiceDrag || _voiceDrag.hold) return;
  _voiceTrack(e);
}
function handleVoiceBarPointerUp() {
  if (_voiceDrag && !_voiceDrag.hold) { _voiceDrag = null; _voiceHintOffset(0); }
}
window.handleVoiceBarPointerDown = handleVoiceBarPointerDown;
window.handleVoiceBarPointerMove = handleVoiceBarPointerMove;
window.handleVoiceBarPointerUp = handleVoiceBarPointerUp;

function handleMicClick(e) {
  if (_isMicHolding || _isVoiceLocked) return;
  toggleVoiceRecording();
}
window.handleMicClick = handleMicClick;

async function toggleVoiceRecording() {
  if (!appState.isRecording) {
    await startVoiceRecording();
  } else {
    await sendVoiceNote();
  }
}
window.toggleVoiceRecording = toggleVoiceRecording;

// Live Audio Visualizer
function _startLiveAudioVisualizer(stream) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    _liveAudioCtx = new AudioContextClass();
    _liveAnalyser = _liveAudioCtx.createAnalyser();
    _liveAnalyser.fftSize = 64;
    const source = _liveAudioCtx.createMediaStreamSource(stream);
    source.connect(_liveAnalyser);
    const dataArray = new Uint8Array(_liveAnalyser.frequencyBinCount);

    const waveContainer = document.getElementById('voiceLiveWaveform');
    if (!waveContainer) return;
    const bars = waveContainer.querySelectorAll('span');

    function animateWave() {
      if (!_liveAnalyser || !appState.isRecording) return;
      _liveAnalyser.getByteFrequencyData(dataArray);
      bars.forEach((bar, i) => {
        const val = dataArray[i % dataArray.length] || 0;
        const h = Math.max(4, Math.min(26, Math.round((val / 255) * 24 + 4)));
        bar.style.height = `${h}px`;
      });
      _liveAnimFrame = requestAnimationFrame(animateWave);
    }
    animateWave();
  } catch (err) {
    console.warn('Live audio visualizer error:', err);
  }
}

function _stopLiveAudioVisualizer() {
  if (_liveAnimFrame) {
    cancelAnimationFrame(_liveAnimFrame);
    _liveAnimFrame = null;
  }
  if (_liveAudioCtx) {
    try { _liveAudioCtx.close(); } catch (_) {}
    _liveAudioCtx = null;
    _liveAnalyser = null;
  }
  const waveContainer = document.getElementById('voiceLiveWaveform');
  if (waveContainer) {
    waveContainer.querySelectorAll('span').forEach(b => {
      b.style.height = '';
    });
  }
}

async function startVoiceRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks = [];

    let mimeType = '';
    if (typeof MediaRecorder.isTypeSupported === 'function') {
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus';
      else if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm';
      else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4';
      else if (MediaRecorder.isTypeSupported('audio/aac')) mimeType = 'audio/aac';
      else if (MediaRecorder.isTypeSupported('audio/ogg')) mimeType = 'audio/ogg';
    }

    mediaRecorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) audioChunks.push(e.data);
    };
    mediaRecorder.start(250);

    appState.isRecording = true;
    voiceRecSeconds = 0;

    // Show waveform bar, hide input bar
    const inputBar = document.querySelector('.chat-input-bar');
    const recordBar = document.getElementById('voiceRecordBar');
    const lockedStatus = document.getElementById('voiceLockedStatus');
    const slideHint = document.getElementById('voiceSlideHint');
    if (inputBar) inputBar.style.display = 'none';
    if (recordBar) recordBar.style.display = 'flex';
    if (lockedStatus) lockedStatus.style.display = 'none';
    if (slideHint) slideHint.style.display = 'flex';

    // Hook live audio visualizer
    _startLiveAudioVisualizer(stream);

    // Start timer
    const timerEl = document.getElementById('voiceRecTimer');
    if (timerEl) timerEl.textContent = '0:00';
    voiceRecTimerInterval = setInterval(() => {
      voiceRecSeconds++;
      if (timerEl) timerEl.textContent = `${Math.floor(voiceRecSeconds/60)}:${String(voiceRecSeconds%60).padStart(2,'0')}`;
      if (voiceRecSeconds >= 180) sendVoiceNote();
    }, 1000);

  } catch (err) {
    console.warn('Microphone access error:', err);
    showToast('Microphone access denied. Please allow mic access.', 'error');
  }
}
window.startVoiceRecording = startVoiceRecording;

async function sendVoiceNote() {
  if (!mediaRecorder || mediaRecorder.state === 'inactive') return;
  clearInterval(voiceRecTimerInterval);
  _stopLiveAudioVisualizer();

  const lockEl = document.getElementById('voiceFloatingLock');
  if (lockEl) lockEl.style.display = 'none';
  _isVoiceLocked = false;
  _isMicHolding = false;

  return new Promise(resolve => {
    mediaRecorder.onstop = async () => {
      // Stop all tracks
      try {
        mediaRecorder.stream.getTracks().forEach(t => t.stop());
      } catch (_) {}

      appState.isRecording = false;

      // Restore input bar
      const inputBar = document.querySelector('.chat-input-bar');
      const recordBar = document.getElementById('voiceRecordBar');
      if (inputBar) inputBar.style.display = 'flex';
      if (recordBar) recordBar.style.display = 'none';

      const partnerId = appState.currentChatId;
      if (!partnerId) { resolve(); return; }

      const mimeType = mediaRecorder.mimeType || 'audio/webm';
      const audioBlob = new Blob(audioChunks, { type: mimeType });
      const duration = Math.max(1, voiceRecSeconds);
      const durationStr = `${Math.floor(duration/60)}:${String(duration%60).padStart(2,'0')}`;
      const cleanMime = (audioBlob.type || mimeType || 'audio/webm').split(';')[0];

      // Convert audioBlob to base64 Data URL so it is permanent and playable across reloads/offline
      let base64DataUrl = '';
      try {
        base64DataUrl = await new Promise(resolveUrl => {
          const reader = new FileReader();
          reader.onloadend = () => resolveUrl(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => resolveUrl('');
          reader.readAsDataURL(audioBlob);
        });
      } catch (_) {}

      // 1. Permanent audio URL for immediate UI display and offline playback
      const initialAudioUrl = base64DataUrl || URL.createObjectURL(audioBlob);
      const msgId = `local_vn_${Date.now()}`;

      if (!conversations[partnerId]) conversations[partnerId] = { messages: [] };

      const newMsg = {
        id: msgId,
        sender: 'me',
        isVoice: true,
        duration: durationStr,
        audioUrl: initialAudioUrl,
        seed: Math.floor(Math.random() * 10000),
        read: true,
        timestamp: Date.now()
      };

      // Push and render IMMEDIATELY so user sees the message bubble right away!
      conversations[partnerId].messages.push(newMsg);
      movePartnerToTop(partnerId);
      renderChatThread();
      renderConversationList();
      renderChatsInbox();
      updateMatchesNotificationBadge();
      saveToStorage();
      resolve();

      // 2. BACKGROUND UPLOAD & FIRESTORE DISPATCH (Non-blocking)
      (async () => {
        let finalRemoteUrl = null;
        const currentUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) ? fbAuth.currentUser.uid : null;

        if (currentUid) {
          const matchId = [currentUid, partnerId].sort().join('_');
          try {
            if (typeof uploadFileToBackend === 'function') {
              const uploadPromise = uploadFileToBackend(audioBlob, `chat_media/${matchId}`, false, cleanMime);
              const timeoutPromise = new Promise(res => setTimeout(() => res(null), 20000));
              finalRemoteUrl = await Promise.race([uploadPromise, timeoutPromise]);
            }
          } catch (err) {
            console.warn('Voice upload error:', err);
          }

          // Immediate guaranteed fallback: deliver inline base64 if cloud upload was slow or unavailable
          if (!finalRemoteUrl && base64DataUrl && base64DataUrl.length < 800 * 1024) {
            finalRemoteUrl = base64DataUrl;
          }

          if (finalRemoteUrl) {
            newMsg.audioUrl = finalRemoteUrl;
            delete newMsg._uploadFailed;
            saveToStorage();
            const bubble = document.getElementById(`voiceBubble_${msgId}`);
            if (bubble) bubble.dataset.audiosrc = finalRemoteUrl;

            if (typeof sendRealtimeMessage === 'function') {
              const delivered = await sendRealtimeMessage(matchId, '', true, finalRemoteUrl, '', null, '', false, msgId, durationStr);
              if (!delivered) {
                newMsg._uploadFailed = true;
                saveToStorage();
                showToast('Voice note uploaded, but could not be delivered. Please try again.', 'error', 7000);
              } else {

                // The other person is notified by sendRealtimeMessage once the server has it.
              }
            }
          } else {
            // If upload did not return a remote URL (e.g. storage disabled, network issue, or mock partner)
            const isMockPartner = typeof PROFILES_DATA !== 'undefined' &&
              PROFILES_DATA.concat(typeof PREMIUM_MATCHES !== 'undefined' ? PREMIUM_MATCHES : []).some(p => p.id === partnerId && !p.isRealUser);

            if (isMockPartner) {
              if (typeof triggerAutoReply === 'function') {
                triggerAutoReply();
              }
            } else {
              // Real partner but Cloud Storage failed: audio remains playable locally
              newMsg._uploadFailed = true;
              saveToStorage();
              showToast('Voice note saved locally. Cloud upload failed.', 'info', 5000);
            }
          }
        } else {
          // Local/demo mode or offline preview: audio is already saved as base64DataUrl
          if (typeof triggerAutoReply === 'function') {
            triggerAutoReply();
          }
        }
      })();
    };

    try { mediaRecorder.requestData(); } catch (_) {}
    setTimeout(() => {
      try {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        }
      } catch (_) {}
    }, 50);
  });
}
window.sendVoiceNote = sendVoiceNote;

function cancelVoiceRecording() {
  clearInterval(voiceRecTimerInterval);
  _stopLiveAudioVisualizer();

  const lockEl = document.getElementById('voiceFloatingLock');
  if (lockEl) lockEl.style.display = 'none';
  _isVoiceLocked = false;
  _isMicHolding = false;
  appState.isRecording = false;

  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    try {
      mediaRecorder.stream.getTracks().forEach(t => t.stop());
    } catch (_) {}
    mediaRecorder.onstop = null;
    try { mediaRecorder.stop(); } catch (_) {}
  }

  const inputBar = document.querySelector('.chat-input-bar');
  const recordBar = document.getElementById('voiceRecordBar');
  if (inputBar) inputBar.style.display = 'flex';
  if (recordBar) { recordBar.style.display = 'none'; recordBar.classList.remove('is-cancelling'); }
  const hint = document.getElementById('voiceSlideHint');
  if (hint) hint.style.transform = '';
  audioChunks = [];
}
window.cancelVoiceRecording = cancelVoiceRecording;

// ==========================================================
// PROFILE SCREEN
// ==========================================================

function renderProfileScreen() {
  try { renderVerificationStatus(); } catch (_) {}
  const avatar = document.getElementById('profileAvatar');
  const initialEl = document.getElementById('profileAvatarInitial');
  const nameEl = document.getElementById('profileDisplayName');
  const locEl = document.getElementById('profileLocationDisplay');
  const bioEl = document.getElementById('profileBioDisplay');
  const interestsEl = document.getElementById('profileInterestsDisplay');

  // The edit form is filled only when it opens (fillEditProfileForm). This screen is redrawn
  // while the form is open (a photo added, a voice intro recorded, the session restored), and
  // writing saved values into the inputs here wiped the answers the person had not saved yet.

  // Voice Intro status in Edit Profile
  const voiceStatus = document.getElementById('editVoiceStatus');
  const voicePlayBtn = document.getElementById('editVoicePlayBtn');
  const voiceDelBtn = document.getElementById('editVoiceDeleteBtn');
  if (currentUser.voiceIntro && currentUser.voiceIntro.duration) {
    if (voiceStatus) voiceStatus.textContent = `Voice intro recorded (${currentUser.voiceIntro.duration})`;
    if (voicePlayBtn) voicePlayBtn.style.display = 'inline-flex';
    if (voiceDelBtn) voiceDelBtn.style.display = 'inline-flex';
  } else {
    if (voiceStatus) voiceStatus.textContent = 'Add a short voice intro so matches can hear you.';
    if (voicePlayBtn) voicePlayBtn.style.display = 'none';
    if (voiceDelBtn) voiceDelBtn.style.display = 'none';
  }

  // Profile completeness: one score and one tip, shared with the Profile screen.
  const { pct, tip } = profileStrength(currentUser);
  const fillEl = document.getElementById('profileCompletenessFill');
  const pctEl = document.getElementById('profileCompletenessPct');
  const tipEl = document.getElementById('profileCompletenessTip');
  if (fillEl) fillEl.style.width = pct + '%';
  if (pctEl) pctEl.textContent = pct + '%';
  if (tipEl) tipEl.textContent = tip;

  const iconSvg = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const displayName = (currentUser.name || currentUser.displayName || '').trim() || 'Your name';
  const rawAge = Number(currentUser.age);
  const displayAge = Number.isFinite(rawAge) && rawAge >= 18 ? rawAge : null;
  const displayLoc = String(currentUser.location || '').replace(/^[📍\s]+/, '').trim();
  const displayBio = String(currentUser.bio || '').trim();
  const displayInterests = Array.isArray(currentUser.interests)
    ? currentUser.interests.filter(t => typeof t === 'string' && t.trim())
    : [];

  // Robust photo resolution: checks photos array, image, avatar, photoURL, and localStorage
  let photos = Array.isArray(currentUser.photos) && currentUser.photos.length > 0
    ? currentUser.photos.filter(Boolean)
    : [];

  if (photos.length === 0 && currentUser.image) photos.push(currentUser.image);
  if (photos.length === 0 && currentUser.avatar) photos.push(currentUser.avatar);
  if (photos.length === 0 && currentUser.photoURL) photos.push(currentUser.photoURL);

  // If still empty, check localStorage saved user
  if (photos.length === 0) {
    try {
      const savedUserStr = localStorage.getItem('hmbs_user');
      if (savedUserStr) {
        const u = JSON.parse(savedUserStr);
        if (Array.isArray(u.photos) && u.photos.length > 0) photos = u.photos.filter(Boolean);
        else if (u.image) photos = [u.image];
        else if (u.avatar) photos = [u.avatar];
      }
    } catch (_) {}
  }

  // Ensure currentUser fields are synchronized
  if (photos.length > 0) {
    currentUser.photos = photos;
    currentUser.image = photos[0];
    currentUser.avatar = photos[0];
  }

  const photo = photos[0] || '';

  if (avatar) {
    if (photo) {
      avatar.style.backgroundImage = `url('${safeCssUrl(mediaUrl(photo, 'thumb'))}')`;
      if (initialEl) initialEl.innerHTML = '';
    } else {
      avatar.style.backgroundImage = 'none';
      if (initialEl) initialEl.innerHTML = iconSvg('user');
    }
    avatar.classList.toggle('vip', Boolean(appState.isVip));
  }

  if (nameEl) nameEl.textContent = displayAge ? `${displayName}, ${displayAge}` : displayName;

  const vipBadge = document.getElementById('profileVipBadge');
  if (vipBadge) {
    vipBadge.style.display = appState.isVip ? 'inline-flex' : 'none';
    setVipBadgeLabel(vipBadge);
  }

  if (locEl) {
    locEl.hidden = !displayLoc;
    locEl.innerHTML = displayLoc ? `${iconSvg('map-pin')}<span>${escHtml(displayLoc)}</span>` : '';
  }
  if (bioEl) {
    bioEl.textContent = displayBio || 'Add a short bio so people know who you are.';
    bioEl.classList.toggle('is-empty', !displayBio);
  }
  if (interestsEl) {
    interestsEl.innerHTML = displayInterests.map(tag => `<span class="hk-passion-pill">${escHtml(tagLabel(tag))}</span>`).join('');
  }

  // Profile photos strip
  const strip = document.getElementById('profilePhotosStrip');
  if (strip) {
    if (photos.length > 1) {
      strip.style.display = 'flex';
      strip.innerHTML = photos.map((url, i) => `
        <div class="profile-strip-thumb ${i === 0 ? 'main' : ''}" style="background-image:url('${safeCssUrl(url)}')" onclick="openEditProfileModal()" title="${i === 0 ? 'Main photo' : 'Photo ' + (i + 1)}"></div>
      `).join('');
    } else {
      strip.style.display = 'none';
      strip.innerHTML = '';
    }
  }

  // Profile strength: the same score and tip as the edit sheet.
  const { pct: strength, tip: strengthTip } = profileStrength(currentUser);
  const strengthVal = document.getElementById('hkStrengthPercent');
  const strengthBar = document.getElementById('hkStrengthBar');
  const strengthMeter = document.getElementById('hkStrengthMeter');
  const strengthHint = document.getElementById('hkStrengthHint');
  const strengthLink = document.querySelector('.hk-strength-link');
  if (strengthVal) strengthVal.textContent = strength + '%';
  if (strengthBar) strengthBar.style.width = strength + '%';
  if (strengthMeter) strengthMeter.setAttribute('aria-valuenow', String(strength));
  if (strengthLink) strengthLink.style.display = strength >= 100 ? 'none' : '';
  if (strengthHint) strengthHint.textContent = strengthTip;

  // Gold row
  const vipHeading = document.getElementById('hkVipHeading');
  const vipSub = document.getElementById('hkVipSub');
  const vipCtaBtn = document.getElementById('hkVipCtaBtn');
  const goldRow = document.getElementById('hkGoldRow');
  // The member's own level is named (Plus, Gold or Platinum). Plus and Gold members can still
  // open the plans to move up; only Platinum, the top level, has nothing more to offer.
  const myLevel = typeof vipLevel === 'function' ? vipLevel() : null;
  const topLevel = myLevel === 'platinum';
  if (goldRow) goldRow.disabled = topLevel;
  if (vipHeading) vipHeading.textContent = myLevel ? `${VIP_LEVEL_TITLE[myLevel]} is active` : 'Hook Me Gold';
  if (vipSub) vipSub.textContent = !myLevel ? 'Unlimited likes and rewinds'
    : [membershipUntilText(), topLevel ? 'You have every feature' : 'See what the next level adds'].filter(Boolean).join('. ');
  if (vipCtaBtn) {
    vipCtaBtn.textContent = !myLevel ? 'See plans' : (topLevel ? 'Active' : 'Upgrade');
    vipCtaBtn.classList.toggle('btn-gold', !topLevel);
    vipCtaBtn.classList.toggle('btn-secondary', topLevel);
  }

  // Matches count: the same number the Matches tab shows.
  const matchesCount = document.getElementById('statMatches');
  if (matchesCount) matchesCount.textContent = Array.isArray(matchedUsers) ? matchedUsers.filter(Boolean).length : 0;
}

// One profile score for the whole app: what is filled in, worth what, and the next most useful step.
function profileStrength(u = {}) {
  const photos = (Array.isArray(u.photos) && u.photos.filter(Boolean).length) ? u.photos.filter(Boolean) : [u.image || u.avatar].filter(Boolean);
  const bio = String(u.bio || '').trim();
  const interests = Array.isArray(u.interests) ? u.interests.filter(Boolean) : [];
  const steps = [
    [photos.length >= 1, 25, 'Add a photo so people can see who you are.'],
    [Boolean(u.name && u.age), 10, 'Add your name and age.'],
    [bio.length >= 16, 15, 'Write a short bio, at least 16 characters.'],
    [photos.length >= 2, 15, 'Add a second photo.'],
    [interests.length >= 2, 10, 'Pick at least two interests.'],
    [Boolean(u.voiceIntro), 5, 'Record a short voice intro.'],
    [photos.length >= 3, 10, 'Add a third photo so people see more of you.'],
    [Boolean(u.intent), 5, 'Say what you are looking for.'],
    [Boolean(u.occupation || u.education), 5, 'Add your work or education.']
  ];
  const pct = steps.reduce((n, [done, pts]) => n + (done ? pts : 0), 0);
  const next = steps.find(([done]) => !done);
  return { pct, tip: next ? next[2] : 'Your profile is complete.' };
}
window.profileStrength = profileStrength;

let _editProfilePhotos = [null, null, null, null, null, null];
let _activeEditPhotoSlot = 0;

const DEFAULT_PROFILE_PROMPT = 'My ideal Sunday looks like...';

// Puts the saved profile into the edit form. Called only when the form opens, so nothing
// redrawn while it is open can replace answers the person has not saved yet.
function fillEditProfileForm(u = currentUser || {}) {
  const set = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
  const life = (u.lifestyle && typeof u.lifestyle === 'object') ? u.lifestyle : {};
  const age = Number(u.age);
  set('editName', u.name || u.displayName || '');
  set('editAge', Number.isFinite(age) && age >= 18 ? age : '');
  set('editGender', u.gender || '');
  set('editLocation', String(u.location || '').replace(/^[📍\s]+/, '').trim());
  set('editBio', String(u.bio || '').trim());
  set('editInterests', (Array.isArray(u.interests) ? u.interests.filter(Boolean) : []).join(', '));
  set('editIntent', normalizeIntent(u.intent));
  set('editInterestedIn', normalizeInterestedIn(u.interestedIn) || 'everyone');
  set('editOccupation', u.occupation || life.occupation || '');
  set('editEducation', u.education || life.education || '');
  set('editWorkout', u.workout || life.workout || '');
  set('editDrinking', u.drinking || life.drinking || '');
  set('editSmoking', u.smoking || life.smoking || '');
  // Up to three prompts, each in its own slot. A slot with no answer shows its own suggestion.
  const prompts = (Array.isArray(u.prompts) ? u.prompts : []).filter(p => p && String(p.answer || '').trim()).slice(0, PROMPT_SLOTS.length);
  PROMPT_SLOTS.forEach((n, i) => {
    const p = prompts[i] || {};
    setPromptQuestion(n, p.question || PROMPT_SLOT_DEFAULTS[i]);
    set(`editPromptA${n}`, p.answer || '');
  });
  if (typeof renderEditInterestChips === 'function') renderEditInterestChips();
  // What the form showed when it opened, so saving can tell an answer the person cleared from
  // one this phone simply never had.
  _editAnswersShown = {};
  for (const id of [...Object.values(EDIT_ANSWER_FIELDS), ...EDIT_PROMPT_ANSWER_IDS]) {
    const el = document.getElementById(id);
    _editAnswersShown[id] = el ? String(el.value || '').trim() : '';
  }
}
window.fillEditProfileForm = fillEditProfileForm;

// The optional answers and the form field each one is edited in.
const EDIT_ANSWER_FIELDS = {
  intent: 'editIntent', occupation: 'editOccupation', education: 'editEducation',
  workout: 'editWorkout', drinking: 'editDrinking', smoking: 'editSmoking', prompts: 'editPromptA1'
};
let _editAnswersShown = {};

// Profile prompts: three slots (editPromptQ1..3 / editPromptA1..3). The server publishes up to 3.
const PROMPT_SLOTS = [1, 2, 3];
const PROMPT_SLOT_DEFAULTS = [DEFAULT_PROFILE_PROMPT, 'The key to my heart is...', 'Biggest green flag I look for...'];
const EDIT_PROMPT_ANSWER_IDS = PROMPT_SLOTS.map(n => `editPromptA${n}`);

// Shows a question in a slot. A question saved by an older version that is no longer in the
// list is added to it, so it is never swapped for another question without the person knowing.
function setPromptQuestion(n, question) {
  const el = document.getElementById(`editPromptQ${n}`);
  if (!el) return;
  if (el.options && typeof document.createElement === 'function' && ![...el.options].some(o => o.value === question)) {
    const opt = document.createElement('option');
    opt.value = question; opt.textContent = question;
    el.appendChild(opt);
  }
  el.value = question;
}

// The prompts the form holds now: every slot with an answer, in slot order.
function promptsInForm() {
  const val = (id) => (document.getElementById(id)?.value || '').trim();
  const out = [];
  PROMPT_SLOTS.forEach((n, i) => {
    const answer = val(`editPromptA${n}`);
    if (answer) out.push({ question: val(`editPromptQ${n}`) || PROMPT_SLOT_DEFAULTS[i], answer });
  });
  return out;
}

// The optional answers to save. A filled answer is always saved. A blank one is saved (as
// blank) only when the form showed an answer and the person cleared it. A blank the form
// showed only because this phone did not have the answer is left out, so it can never
// replace the answer kept in the account.
function editAnswersToSave(shown = _editAnswersShown) {
  const val = (id) => (document.getElementById(id)?.value || '').trim();
  const out = {};
  for (const [key, id] of Object.entries(EDIT_ANSWER_FIELDS)) {
    if (key === 'prompts') continue;
    const now = val(id);
    if (now || (shown[id] || '')) out[key] = now;
  }
  // Prompts are saved as one list. Nothing is sent when the form never showed any and none was
  // typed, so a phone that never had them can't wipe the ones in the account.
  const prompts = promptsInForm();
  if (prompts.length) out.prompts = prompts;
  else if (EDIT_PROMPT_ANSWER_IDS.some(id => shown[id])) out.prompts = [];
  return out;
}

// The form opens straight away from this phone's copy, then takes any answer the account holds
// that this phone is missing (saved on another phone, or in the browser). Fields the person
// has already started changing are left alone.
async function refreshEditAnswersFromAccount() {
  if (typeof fbDb === 'undefined' || !fbDb || typeof fbAuth === 'undefined' || !fbAuth?.currentUser) return;
  let account;
  try {
    const doc = await fbDb.collection('users').doc(fbAuth.currentUser.uid).get();
    if (!doc || !doc.exists) return;
    account = doc.data() || {};
  } catch (_) { return; }
  const life = (account.lifestyle && typeof account.lifestyle === 'object') ? account.lifestyle : {};
  let changed = false;
  for (const [key, id] of Object.entries(EDIT_ANSWER_FIELDS)) {
    if (key === 'prompts') continue;
    const el = document.getElementById(id);
    if (!el) continue;
    const untouched = String(el.value || '').trim() === (_editAnswersShown[id] || '');
    if (!untouched || _editAnswersShown[id]) continue;
    const raw = key === 'intent' ? normalizeIntent(account.intent) : String(account[key] || life[key] || '').trim();
    if (!raw) continue;
    el.value = raw;
    currentUser[key] = raw;
    _editAnswersShown[id] = raw;
    changed = true;
  }
  // Prompts the account has and the form doesn't go into empty slots the person hasn't touched.
  const inForm = new Set(promptsInForm().map(p => `${p.question}\u0000${p.answer}`));
  const missing = (Array.isArray(account.prompts) ? account.prompts : [])
    .filter(p => p && String(p.answer || '').trim())
    .map(p => ({ question: String(p.question || '').trim(), answer: String(p.answer).trim() }))
    .filter(p => !inForm.has(`${p.question}\u0000${p.answer}`));
  const added = [];
  for (const n of PROMPT_SLOTS) {
    if (!missing.length) break;
    const id = `editPromptA${n}`;
    const el = document.getElementById(id);
    if (!el || String(el.value || '').trim() || _editAnswersShown[id]) continue;
    const p = missing.shift();
    if (p.question) setPromptQuestion(n, p.question);
    el.value = p.answer;
    _editAnswersShown[id] = p.answer;
    added.push({ question: p.question || PROMPT_SLOT_DEFAULTS[n - 1], answer: p.answer });
    changed = true;
  }
  if (added.length) {
    const kept = (Array.isArray(currentUser.prompts) ? currentUser.prompts : []).filter(p => p && String(p.answer || '').trim());
    currentUser.prompts = kept.concat(added).slice(0, PROMPT_SLOTS.length);
  }
  if (changed) {
    saveToStorage();
    renderProfileScreen();
  }
}

function openEditProfileModal() {
  const modal = document.getElementById('editProfileModal');
  if (modal) {
    _editProfilePhotos = [null, null, null, null, null, null];
    if (Array.isArray(currentUser.photos) && currentUser.photos.length > 0) {
      currentUser.photos.slice(0, 6).forEach((url, i) => {
        if (url) _editProfilePhotos[i] = url;
      });
    }
    if (!_editProfilePhotos[0]) {
      _editProfilePhotos[0] = currentUser.avatar || currentUser.image || null;
    }

    for (let i = 0; i < 6; i++) {
      _renderEditPhotoSlot(i, _editProfilePhotos[i]);
    }

    fillEditProfileForm();
    refreshEditAnswersFromAccount();

    const editErr = document.getElementById('editProfileError');
    if (editErr) editErr.textContent = '';
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    document.body.classList.add('edit-profile-modal-open');
    const bgPencil = document.querySelector('.simple-avatar-pencil-badge');
    if (bgPencil) bgPencil.style.display = 'none';
  }
}

function closeEditProfileModal() {
  const modal = document.getElementById('editProfileModal');
  if (modal) {
    modal.style.display = 'none';
    document.body.style.overflow = '';
    document.body.classList.remove('edit-profile-modal-open');
    const bgPencil = document.querySelector('.simple-avatar-pencil-badge');
    if (bgPencil) bgPencil.style.display = '';
  }
}

function triggerEditPhotoSlot(slotIndex) {
  _activeEditPhotoSlot = slotIndex;
  const fileInput = document.getElementById('editProfilePhotoFile');
  if (fileInput) {
    fileInput.value = '';
    fileInput.click();
  }
}

async function handleEditProfilePhotoUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('Please select a valid image file.', 'error');
    return;
  }
  if (await rejectIfAiPhoto(file, event.target)) return;

  try {
    const dataUrl = await compressImage(file, 720, 0.85);
    _editProfilePhotos[_activeEditPhotoSlot] = dataUrl;

    if (_activeEditPhotoSlot === 0) {
      currentUser.image = dataUrl;
      currentUser.avatar = dataUrl;
    }

    currentUser.photos = _editProfilePhotos.filter(Boolean);
    if (!currentUser.image && currentUser.photos.length > 0) {
      currentUser.image = currentUser.photos[0];
      currentUser.avatar = currentUser.photos[0];
    }

    _renderEditPhotoSlot(_activeEditPhotoSlot, dataUrl);
    saveToStorage();
    renderProfileScreen();

    // Immediately sync real photo and photos array to Firestore
    if (typeof fbDb !== 'undefined' && fbDb && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
      fbDb.collection('users').doc(fbAuth.currentUser.uid).set({
        image: currentUser.image || '',
        avatar: currentUser.avatar || '',
        photos: currentUser.photos || [],
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).catch(err => console.warn('Could not sync photo to Firestore:', err));
      syncPublicProfileToFirestore().catch(err => console.warn('Could not sync public profile:', err));
    }

  } catch (err) {
    console.error('Edit photo upload error:', err);
    showToast('Could not process this image. Try another photo.', 'error');
  }
}

function _syncEditPhotosToCloud() {
  if (typeof fbDb !== 'undefined' && fbDb && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    fbDb.collection('users').doc(fbAuth.currentUser.uid).set({
      image: currentUser.image || '',
      avatar: currentUser.avatar || '',
      photos: currentUser.photos || [],
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true }).catch(() => {});
    syncPublicProfileToFirestore().catch(() => {});
  }
}

function _renderEditPhotoSlot(slotIndex, dataUrl) {
  const slotEl = document.getElementById('editSlot' + slotIndex);
  const innerEl = document.getElementById('editSlotInner' + slotIndex);
  if (!slotEl || !innerEl) return;
  const emptyIcon = slotIndex === 0
    ? '<svg class="i i-lg" aria-hidden="true"><use href="#i-image-plus"/></svg>'
    : '<svg class="i" aria-hidden="true"><use href="#i-plus"/></svg>';
  const label = slotIndex === 0 ? 'main photo' : `photo ${slotIndex + 1}`;

  if (dataUrl) {
    slotEl.classList.add('filled');
    innerEl.style.backgroundImage = `url('${safeCssUrl(dataUrl)}')`;
    innerEl.innerHTML = '';
    innerEl.setAttribute('aria-label', `Replace ${label}`);

    if (!slotEl.querySelector('.photo-slot-remove')) {
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'photo-slot-remove';
      removeBtn.innerHTML = '<svg class="i i-sm" aria-hidden="true"><use href="#i-x"/></svg>';
      removeBtn.setAttribute('aria-label', `Remove ${label}`);
      removeBtn.onclick = (e) => {
        e.stopPropagation();
        _editProfilePhotos[slotIndex] = null;
        _renderEditPhotoSlot(slotIndex, null);
        currentUser.photos = _editProfilePhotos.filter(Boolean);
        if (slotIndex === 0) {
          currentUser.image = currentUser.photos[0] || null;
          currentUser.avatar = currentUser.photos[0] || null;
        }
        saveToStorage();
        renderProfileScreen();
        _syncEditPhotosToCloud();
      };
      slotEl.appendChild(removeBtn);
    }
  } else {
    slotEl.classList.remove('filled');
    innerEl.style.backgroundImage = 'none';
    innerEl.innerHTML = emptyIcon;
    innerEl.setAttribute('aria-label', `Add ${label}`);
    slotEl.querySelector('.photo-slot-remove')?.remove();
  }
}


// Client-side image compression to store real photos compactly & fast in Firestore
// ---------- Real photos only ----------
// Many AI image tools leave a label inside the file: the IPTC "digital source type" that Google,
// Adobe, OpenAI and Meta write (trainedAlgorithmicMedia = made by AI, composite… = edited with AI),
// or the generator's own name and settings. The app re-saves photos before upload, which wipes
// these labels, so the original file is checked first. A photo with no label is not proof it is
// real (photo verification covers that), but a labelled one is refused.
const AI_PHOTO_MARKERS = [
  'trainedAlgorithmicMedia', 'compositeWithTrainedAlgorithmicMedia', 'algorithmicMedia',
  'Midjourney', 'DALL-E', 'DALL\u00b7E', 'Stable Diffusion', 'stable-diffusion', 'NovelAI', 'Leonardo.Ai',
  'Adobe Firefly', 'Ideogram', 'Imagen', 'Gemini Image', 'GPT-4o', 'gpt-image', 'FLUX.1', 'ComfyUI',
  'Negative prompt:', 'Sampler:', 'CFG scale:'
];
function aiPhotoLabel(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const n = Math.min(b.length, 1024 * 1024);
  let text = '';
  for (let i = 0; i < n; i += 8192) text += String.fromCharCode.apply(null, b.subarray(i, Math.min(n, i + 8192)));
  return AI_PHOTO_MARKERS.find(m => text.includes(m)) || '';
}
async function rejectIfAiPhoto(file, inputEl) {
  try {
    const label = aiPhotoLabel(await file.slice(0, 1024 * 1024).arrayBuffer());
    if (!label) return false;
    if (inputEl) inputEl.value = '';
    showToast('This photo looks made or edited with AI. Please use a real, unedited photo of you.', 'error', 6000);
    return true;
  } catch (_) { return false; }
}
window.aiPhotoLabel = aiPhotoLabel;

function compressImage(file, maxDimension = 600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleProfilePhotoUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('Please select a valid image file.', 'error');
    return;
  }
  if (await rejectIfAiPhoto(file, event.target)) return;

  try {
    const dataUrl = await compressImage(file, 600, 0.82);
    currentUser.image = dataUrl;
    currentUser.avatar = dataUrl;

    const avatar = document.getElementById('profileAvatar');
    if (avatar) {
      avatar.style.backgroundImage = `url('${dataUrl}')`;
      avatar.textContent = '';
    }

    const settingsAvatar = document.getElementById('settingsAvatar');
    if (settingsAvatar) {
      settingsAvatar.style.backgroundImage = `url('${dataUrl}')`;
      settingsAvatar.textContent = '';
    }

    saveToStorage();
    if (typeof renderProfileScreen === 'function') renderProfileScreen();
    const modalAvatar = document.getElementById('editModalAvatarPreview');
    if (modalAvatar) modalAvatar.style.backgroundImage = `url("${dataUrl}")`;

    // Immediately sync real photo to Firestore so other members see it
    if (typeof fbDb !== 'undefined' && fbDb && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
      fbDb.collection('users').doc(fbAuth.currentUser.uid).set({
        image: dataUrl,
        avatar: dataUrl,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true }).catch(err => console.warn('Could not sync photo to Firestore:', err));
       syncPublicProfileToFirestore({ image: dataUrl, avatar: dataUrl }).catch(err => console.warn('Could not sync public photo:', err));
    }

  } catch (err) {
    console.error('Photo upload error:', err);
    showToast('Could not process this image. Try another photo.', 'error');
  }
}

// ── Multi-photo signup state ──
if (!window._signupPhotos) window._signupPhotos = [null, null, null, null, null, null];
let _activePhotoSlot = 0;

// Called by each slot div onclick
function triggerPhotoSlot(slotIndex) {
  _activePhotoSlot = slotIndex;
  const fileInput = document.getElementById('signupPhotoFile');
  if (fileInput) { fileInput.value = ''; fileInput.click(); }
}

async function handleSignupPhotoUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('Please select a valid image file.', 'error');
    return;
  }
  if (await rejectIfAiPhoto(file, event.target)) return;

  try {
    const dataUrl = await compressImage(file, 720, 0.85);
    window._signupPhotos[_activePhotoSlot] = dataUrl;

    // Apply to main profile fields if this is slot 0 (primary)
    if (_activePhotoSlot === 0) {
      currentUser.image = dataUrl;
      currentUser.avatar = dataUrl;
    }

    // Update the slot UI
    _renderSignupPhotoSlot(_activePhotoSlot, dataUrl);

    const errEl = document.getElementById('signupError3');
    if (errEl) errEl.textContent = '';
  } catch (err) {
    console.error('Signup photo upload error:', err);
    showToast('Could not process this image. Try another.', 'error');
  }
}

function _renderSignupPhotoSlot(slotIndex, dataUrl) {
  const slotEl = document.getElementById('signupSlot' + slotIndex);
  const innerEl = document.getElementById('signupSlotInner' + slotIndex);
  if (!slotEl || !innerEl) return;

  slotEl.classList.add('filled');
  innerEl.style.backgroundImage = `url('${dataUrl}')`;
  innerEl.style.backgroundSize = 'cover';
  innerEl.style.backgroundPosition = 'center';
  innerEl.innerHTML = '';

  // Add remove button if not already there
  if (!slotEl.querySelector('.photo-slot-remove')) {
    const removeBtn = document.createElement('button');
    removeBtn.className = 'photo-slot-remove';
    removeBtn.type = 'button';
    removeBtn.innerHTML = '<svg class="i i-sm" aria-hidden="true"><use href="#i-x"/></svg>';
    removeBtn.title = 'Remove photo';
    removeBtn.setAttribute('aria-label', `Remove photo ${slotIndex + 1}`);
    removeBtn.onclick = (e) => {
      e.stopPropagation();
      window._signupPhotos[slotIndex] = null;
      slotEl.classList.remove('filled');
      innerEl.style.backgroundImage = 'none';
      innerEl.innerHTML = slotIndex === 0
        ? '<svg class="i i-lg" aria-hidden="true"><use href="#i-image-plus"/></svg>'
        : '<svg class="i" aria-hidden="true"><use href="#i-plus"/></svg>';
      removeBtn.remove();
      if (slotIndex === 0) { currentUser.image = null; currentUser.avatar = null; }
    };
    slotEl.appendChild(removeBtn);
  }
}

function saveProfile() {
  const val = (id) => (document.getElementById(id)?.value || '').trim();
  const name = val('editName');
  const age = parseInt(val('editAge'), 10);
  const bio = val('editBio');
  const errEl = document.getElementById('editProfileError');
  const setErr = (msg, fieldId) => {
    if (errEl) errEl.textContent = msg;
    ['editName', 'editAge', 'editBio'].forEach(id => document.getElementById(id)?.removeAttribute('aria-invalid'));
    const f = document.getElementById(fieldId);
    if (f) { f.setAttribute('aria-invalid', 'true'); f.focus(); }
  };

  if (!name) return setErr('Enter your name.', 'editName');
  if (!Number.isFinite(age) || age < 18 || age > 80) return setErr('Enter an age between 18 and 80.', 'editAge');
  if (!bio) return setErr('Write a short bio.', 'editBio');
  setErr('', '');

  currentUser.name = name;
  currentUser.age = age;
  currentUser.bio = bio;
  currentUser.location = val('editLocation');
  const editGenderVal = val('editGender');
  if (editGenderVal) currentUser.gender = editGenderVal;
  currentUser.interests = val('editInterests').split(',').map(t => t.trim()).filter(Boolean).slice(0, 12);

  // Optional answers stay empty when the person leaves them blank; nothing is filled in for them.
  const answers = editAnswersToSave();
  Object.assign(currentUser, answers);
  const meetBefore = normalizeInterestedIn(currentUser.interestedIn) || 'everyone';
  currentUser.interestedIn = normalizeInterestedIn(val('editInterestedIn')) || 'everyone';
  const meetChanged = currentUser.interestedIn !== meetBefore;
  if (meetChanged && typeof applyDiscoveryFilters === 'function') applyDiscoveryFilters();

  saveToStorage();
  renderProfileScreen();

  // Sync profile details and custom photo to Firestore
  if (typeof fbDb !== 'undefined' && fbDb && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    currentUser.photos = (typeof _editProfilePhotos !== 'undefined' && _editProfilePhotos)
      ? _editProfilePhotos.filter(Boolean)
      : (currentUser.photos || []);

    fbDb.collection('users').doc(fbAuth.currentUser.uid).set({
      name: currentUser.name,
      displayName: currentUser.name,
      age: currentUser.age,
      gender: currentUser.gender || '',
      bio: currentUser.bio,
      location: currentUser.location,
      interests: currentUser.interests || [],
      // The optional answers are saved to the account too, so they come back after a reinstall
      // or a sign-out. Only answers the person filled in or cleared are sent (editAnswersToSave).
      ...answers,
      interestedIn: currentUser.interestedIn || 'everyone',
      image: currentUser.image || currentUser.avatar || '',
      avatar: currentUser.image || currentUser.avatar || '',
      photos: currentUser.photos || [],
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true })
      // The server publishes from the account, so it is asked only once the answers are there.
      .then(() => {
        // A new "I want to meet" answer changes who Discover asks the server for.
        if (meetChanged && typeof loadProfilesForDiscovery === 'function') loadProfilesForDiscovery();
        return syncPublicProfileToFirestore({ age: currentUser.age, gender: currentUser.gender })
          .catch(err => console.warn('Could not sync public profile:', err));
      })
      .catch(err => {
        console.warn('Could not sync profile to Firestore:', err);
        showToast("Saved on this phone, but it couldn't reach your account. Check your connection and save again.", 'error', 6000);
      });
    if (typeof checkProfileCompletenessAndAlert === 'function') checkProfileCompletenessAndAlert();
  }

  const settingsName = document.getElementById('settingsProfileName');
  if (settingsName) settingsName.textContent = currentUser.name;
  const settingsAvatar = document.getElementById('settingsAvatar');
  if (settingsAvatar && (currentUser.image || currentUser.avatar)) {
    settingsAvatar.style.backgroundImage = `url('${currentUser.image || currentUser.avatar}')`;
    settingsAvatar.textContent = '';
  }

  showToast('Profile saved.', 'success');
  closeEditProfileModal();
}

// ==========================================================
// AI AVATAR ENGINE
// ==========================================================

function renderAiLabPicker() {
  const grid = document.getElementById('aiPickerGrid');
  if (!grid) return;

  const targets = [
    { id: 'me', name: 'Me', img: currentUser.image },
    { id: 'p3', name: 'Amara', img: PROFILES_DATA[2].image },
    { id: 'p1', name: 'Zainab', img: PROFILES_DATA[0].image },
    { id: 'p2', name: 'Tunde', img: PROFILES_DATA[1].image },
    { id: 'p4', name: 'Chidi', img: PROFILES_DATA[3].image },
    { id: 'p5', name: 'Sade', img: PROFILES_DATA[4].image },
  ];

  grid.innerHTML = targets.map(t => `
    <div class="ai-picker-item ${t.id === appState.aiSelectedProfileId ? 'selected' : ''}" onclick="selectAiTarget('${t.id}')">
      <img src="${t.img}" onerror="this.src='https://placehold.co/80x80/FF4458/FFF?text=AI'">
      <span>${t.name}</span>
    </div>
  `).join('');

  updateAiPromptField();
}

function selectAiTarget(id) {
  appState.aiSelectedProfileId = id;
  renderAiLabPicker();
}

function updateAiPromptField() {
  const promptEl = document.getElementById('aiPromptInput');
  if (!promptEl) return;
  if (appState.aiSelectedProfileId === 'me') {
    promptEl.value = currentUser.aiPrompt || 'Aesthetic cinematic portrait of a 24 year old creative, golden hour warm lighting, high detail';
  } else {
    const p = PROFILES_DATA.find(x => x.id === appState.aiSelectedProfileId);
    if (p) promptEl.value = p.aiPrompt;
  }
}

async function generateAiImage() {
  if (!appState.isVip && appState.freeAiGens <= 0) {
    openPaywall('ai_gen');
    return;
  }

  const promptEl = document.getElementById('aiPromptInput');
  const statusEl = document.getElementById('aiStatusText');
  const spinnerEl = document.getElementById('aiSpinner');
  const genBtn = document.getElementById('aiGenBtn');
  const genAllBtn = document.getElementById('aiGenAllBtn');

  const prompt = promptEl?.value.trim();
  if (!prompt) {
    if (statusEl) { statusEl.textContent = '⚠️ Please write a prompt first!'; statusEl.style.color = 'var(--accent-pink)'; }
    return;
  }

  if (spinnerEl) spinnerEl.style.display = 'block';
  if (statusEl) { statusEl.textContent = '🎨 Generating AI portrait with Pollinations AI...'; statusEl.style.color = '#FFD54F'; }
  if (genBtn) genBtn.disabled = true;
  if (genAllBtn) genAllBtn.disabled = true;

  try {
    const url = await callImagenAPI(prompt);

    if (appState.aiSelectedProfileId === 'me') {
      currentUser.image = url;
      currentUser.aiPrompt = prompt;
      const avatar = document.getElementById('profileAvatar');
      if (avatar) avatar.style.backgroundImage = `url('${url}')`;
      const settingsAvatar = document.getElementById('settingsAvatar');
      if (settingsAvatar) settingsAvatar.style.backgroundImage = `url('${url}')`;
    } else {
      const idx = PROFILES_DATA.findIndex(p => p.id === appState.aiSelectedProfileId);
      if (idx !== -1) { PROFILES_DATA[idx].image = url; PROFILES_DATA[idx].aiPrompt = prompt; }
      const stackIdx = profileStack.findIndex(p => p.id === appState.aiSelectedProfileId);
      if (stackIdx !== -1) profileStack[stackIdx].image = url;
      const matchIdx = matchedUsers.findIndex(u => u.id === appState.aiSelectedProfileId);
      if (matchIdx !== -1) matchedUsers[matchIdx].image = url;
    }

    if (!appState.isVip) {
      appState.freeAiGens--;
      updateLimitBadges();
    }

    renderCardStack();
    renderMatchesView();
    renderAiLabPicker();
    saveToStorage();

    if (statusEl) { statusEl.textContent = '✨ Portrait generated and applied!'; statusEl.style.color = 'var(--accent-green)'; }
    showToast('AI Portrait generated successfully!', 'success');
  } catch (err) {
    console.error('AI generation error:', err);
    if (statusEl) { statusEl.textContent = '⚠️ Error generating image. Try again!'; statusEl.style.color = 'var(--accent-pink)'; }
    showToast('Failed to generate portrait. Please try again.', 'error');
  } finally {
    if (spinnerEl) spinnerEl.style.display = 'none';
    if (genBtn) genBtn.disabled = false;
    if (genAllBtn) genAllBtn.disabled = false;
  }
}

async function generateAllAiImages() {
  if (!appState.isVip) { openPaywall('bulk_ai'); return; }

  const statusEl = document.getElementById('aiStatusText');
  const spinnerEl = document.getElementById('aiSpinner');
  if (spinnerEl) spinnerEl.style.display = 'block';

  const targets = ['me', 'p3', 'p1', 'p2', 'p4', 'p5'];
  for (let i = 0; i < targets.length; i++) {
    selectAiTarget(targets[i]);
    if (statusEl) { statusEl.textContent = `⏳ Generating (${i+1}/${targets.length})...`; statusEl.style.color = '#FFD54F'; }
    const prompt = document.getElementById('aiPromptInput')?.value;
    if (!prompt) continue;
    try {
      const url = await callImagenAPI(prompt);
      if (targets[i] === 'me') {
        currentUser.image = url;
        const avatar = document.getElementById('profileAvatar');
        if (avatar) avatar.style.backgroundImage = `url('${url}')`;
      } else {
        const idx = PROFILES_DATA.findIndex(p => p.id === targets[i]);
        if (idx !== -1) PROFILES_DATA[idx].image = url;
      }
      renderCardStack();
      renderMatchesView();
    } catch (e) { console.warn('Skip', targets[i]); }
    await delay(600);
  }

  if (spinnerEl) spinnerEl.style.display = 'none';
  if (statusEl) { statusEl.textContent = '✨ All portraits upgraded!'; statusEl.style.color = 'var(--accent-green)'; }
  renderAiLabPicker();
  saveToStorage();
}

async function callImagenAPI(promptText) {
  // Try live Pollinations AI with cache busting
  try {
    const cleanPrompt = encodeURIComponent(promptText.trim());
    const seed = Math.floor(Math.random() * 1000000);
    const pollinationsUrl = `https://image.pollinations.ai/prompt/${cleanPrompt}?width=512&height=512&seed=${seed}&nologo=true&model=flux`;

    // Test image load to ensure it resolves to a valid image
    await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(pollinationsUrl);
      img.onerror = () => reject(new Error('Pollinations network error'));
      img.src = pollinationsUrl;
      setTimeout(() => reject(new Error('AI generation timed out')), 15000);
    });

    return pollinationsUrl;
  } catch (err) {
    console.warn('Pollinations AI failed, using high-res AI portrait fallback:', err);
    // Unsplash portrait fallback if network blocks external AI endpoints
    const fallbackSeed = Math.floor(Math.random() * 90000);
    return `https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=85&v=${fallbackSeed}`;
  }
}

// ==========================================================
// SETTINGS
// ==========================================================

function renderSettingsScreen() {
  if (typeof applyDataSaverUI === 'function') applyDataSaverUI();
  if (typeof applyChatWallpaper === 'function') applyChatWallpaper();
  if (typeof applyPrivacyUI === 'function') applyPrivacyUI();
  try { renderVerificationStatus(); } catch (_) {}
  const avatar = document.getElementById('settingsAvatar');
  const nameEl = document.getElementById('settingsProfileName');
  const settingsPhoto = currentUser.image || currentUser.avatar || '';
  if (avatar) avatar.style.backgroundImage = settingsPhoto ? `url('${safeCssUrl(settingsPhoto)}')` : 'none';
  if (nameEl) nameEl.textContent = currentUser.name || currentUser.displayName || 'Your profile';

  applyThemePreference();
  applyFontPreference();

  const distSlider = document.getElementById('distanceSlider');
  const distLabel = document.getElementById('distanceLabel');
  if (distSlider) { distSlider.value = settings.maxDistance; updateSliderGradient(distSlider); }
  if (distLabel) distLabel.textContent = `${settings.maxDistance} km`;

  const minAgeSlider = document.getElementById('minAgeSlider');
  const maxAgeSlider = document.getElementById('maxAgeSlider');
  const ageLabel = document.getElementById('ageRangeLabel');
  if (minAgeSlider) { minAgeSlider.value = settings.minAge; updateSliderGradient(minAgeSlider); }
  if (maxAgeSlider) { maxAgeSlider.value = settings.maxAge; updateSliderGradient(maxAgeSlider); }
  if (ageLabel) ageLabel.textContent = `${settings.minAge}–${settings.maxAge}`;

  const toggleIds = {
    notifMatches: 'toggleNotifMatches',
    notifMessages: 'toggleNotifMessages',
    notifLikes: 'toggleNotifLikes',
    showOnline: 'toggleShowOnline',
    shareLocation: 'toggleShareLocation',
  };
  for (const [key, id] of Object.entries(toggleIds)) {
    const el = document.getElementById(id);
    if (el) el.checked = settings[key];
  }

  // Gold status
  const vipStatus = document.getElementById('vipStatusRow');
  const goldCard = document.getElementById('settingsGoldCard');
  const myVipLevel = typeof vipLevel === 'function' ? vipLevel() : null;
  if (vipStatus) vipStatus.textContent = myVipLevel ? `${VIP_LEVEL_TITLE[myVipLevel]} is active` : 'Upgrade to Gold';
  const vipStatusSub = document.getElementById('vipStatusSub');
  if (vipStatusSub) vipStatusSub.textContent = !myVipLevel ? 'Unlimited likes and rewinds'
    : [membershipUntilText(), myVipLevel === 'platinum' ? 'You have every feature' : 'Tap to see what the next level adds'].filter(Boolean).join('. ');
  if (goldCard) {
    goldCard.disabled = myVipLevel === 'platinum';
    goldCard.classList.toggle('is-active', Boolean(myVipLevel));
  }

  // User email & verification status
  const emailRow = document.getElementById('settingsEmailValue');
  if (emailRow) emailRow.textContent = currentUser.email || 'No email registered';

  const emailBadge = document.getElementById('settingsEmailBadge');
  if (emailBadge) {
    const isVerified = Boolean(typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.emailVerified);
    emailBadge.hidden = !currentUser.email;
    if (isVerified) {
      emailBadge.textContent = 'Verified';
      emailBadge.className = 'badge badge-verified';
      emailBadge.disabled = true;
      emailBadge.onclick = null;
    } else {
      emailBadge.textContent = 'Verify email';
      emailBadge.className = 'btn btn-secondary btn-sm';
      emailBadge.disabled = false;
      emailBadge.onclick = handleResendEmailVerification;
    }
  }

  // Custom or auto-derived Username
  const usernameRow = document.getElementById('settingsUsernameValue');
  if (usernameRow) {
    const defaultHandle = (currentUser.username || currentUser.name || currentUser.displayName || currentUser.email?.split('@')[0] || 'user').replace(/@.*$/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
    const userHandle = (currentUser.username && currentUser.username !== 'daveemin0' && currentUser.username !== '@daveemin0')
      ? currentUser.username.replace(/^@/, '')
      : defaultHandle;
    usernameRow.textContent = `@${userHandle}`;
  }

  // Phone number status
  const phoneSub = document.getElementById('settingsPhoneSub');
  if (phoneSub) {
    if (currentUser.phone && (currentUser.phoneVerified || currentUser.isPhoneVerified)) {
      phoneSub.textContent = `${formatNgPhone(currentUser.phone)} · Verified`;
    } else if (currentUser.phone) {
      phoneSub.textContent = `${formatNgPhone(currentUser.phone)} · Not verified`;
    } else {
      phoneSub.textContent = 'Add and verify your number';
    }
  }

  // Blocked contacts count
  const blockedSub = document.getElementById('settingsBlockedCountSub');
  if (blockedSub) {
    const count = blockedUsers.length;
    blockedSub.textContent = count === 0 ? 'No one blocked' : (count === 1 ? '1 person blocked' : `${count} people blocked`);
  }

  // Video call streaming quality subtext
  const currentQuality = localStorage.getItem('videoCallQuality') || '1080p';
  const qualitySub = document.getElementById('videoQualitySubtext');
  if (qualitySub) {
    if (currentQuality === '1080p') qualitySub.textContent = '1080p (uses more data)';
    else if (currentQuality === '720p') qualitySub.textContent = '720p (balanced)';
    else qualitySub.textContent = '480p (saves data)';
  }

  renderNotifRow();

  // Device permissions subtext
  const permSub = document.getElementById('devicePermissionsSubtext');
  if (permSub && typeof updateDevicePermissionsSubtext === 'function') {
    updateDevicePermissionsSubtext(permSub);
  }
}

function renderNotifRow() {
  const sub = document.getElementById('settingsNotifSub');
  if (!sub) return;
  const perm = notifPermission();
  if (perm === 'unsupported') {
    sub.textContent = 'Not supported in this browser';
  } else if (perm === 'granted') {
    sub.textContent = 'On';
  } else if (perm === 'denied') {
    sub.textContent = isNativeApp() ? 'Blocked. Tap to allow them in your phone settings.' : 'Blocked. Allow notifications in your browser settings.';
  } else {
    sub.textContent = 'Off. Tap to turn on.';
  }
}

function handleNotifRowClick() {
  const current = notifPermission();
  if (current === 'unsupported') {
    showToast('This browser does not support notifications.', 'info');
    return;
  }
  if (current === 'granted') {
    // On: the phone's own settings are where they're changed (sounds, pop-ups, turning off).
    if (openAppNotificationSettings()) return;
    showToast('Notifications are on. You can change them in your browser settings.', 'info');
  } else if (current === 'denied') {
    if (openAppNotificationSettings()) return;
    showToast('Notifications are blocked. Allow them in your browser or phone settings.', 'warning');
  } else {
    requestNotifPermission().then(perm => {
      if (perm === 'granted') {
        if (typeof initPushNotifications === 'function') initPushNotifications();
        showToast('Notifications are on.', 'success');
      }
      renderNotifRow();
    }).catch(() => renderNotifRow());
  }
}
window.handleNotifRowClick = handleNotifRowClick;

async function handleResendEmailVerification() {
  if (typeof fbAuth === 'undefined' || !fbAuth?.currentUser) {
    showToast('Please sign in to verify your email.', 'error');
    return;
  }
  const user = fbAuth.currentUser;
  try {
    await user.reload();
    if (user.emailVerified) {
      currentUser.emailVerified = true;
      saveToStorage();
      renderSettingsScreen();
      showToast('Your email address is verified!', 'gold');
      return;
    }
    await user.sendEmailVerification();
    showToast(`Verification link sent to ${user.email}. Check inbox & spam folder!`, 'info');
  } catch (err) {
    if (err.code === 'auth/too-many-requests') {
      showToast('Please wait a moment before requesting another verification email.', 'gold');
    } else {
      showToast(err.message || 'Could not send verification email.', 'error');
    }
  }
}

function openEditUsernameModal() {
  const modal = document.getElementById('editUsernameModal');
  const input = document.getElementById('customUsernameInput');
  const errorEl = document.getElementById('usernameModalError');
  if (!modal || !input) return;

  const defaultHandle = (currentUser.username || currentUser.name || currentUser.displayName || currentUser.email?.split('@')[0] || 'user').replace(/@.*$/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
  const current = (currentUser.username && currentUser.username !== 'daveemin0' && currentUser.username !== '@daveemin0')
    ? currentUser.username.replace(/^@/, '')
    : defaultHandle;

  input.value = current;
  if (errorEl) errorEl.textContent = '';
  modal.style.display = 'flex';
  setTimeout(() => input.focus(), 150);
}
window.openEditUsernameModal = openEditUsernameModal;

function closeEditUsernameModal() {
  const modal = document.getElementById('editUsernameModal');
  if (modal) modal.style.display = 'none';
}
window.closeEditUsernameModal = closeEditUsernameModal;

async function saveCustomUsername() {
  const input = document.getElementById('customUsernameInput');
  const errorEl = document.getElementById('usernameModalError');
  if (!input) return;

  const rawVal = input.value.trim().replace(/^@/, '').toLowerCase();

  if (!rawVal) {
    if (errorEl) errorEl.textContent = 'Please enter a username.';
    return;
  }
  if (!/^[a-z0-9_]{3,30}$/.test(rawVal)) {
    if (errorEl) errorEl.textContent = 'Use 3 to 30 letters, numbers or underscores.';
    return;
  }

  currentUser.username = rawVal;
  saveToStorage();

  const usernameRow = document.getElementById('settingsUsernameValue');
  if (usernameRow) usernameRow.textContent = `@${rawVal}`;

  // Sync to Firestore user profile if authenticated
  if (typeof fbAuth !== 'undefined' && fbAuth?.currentUser && typeof fbDb !== 'undefined' && fbDb) {
    try {
      await fbDb.collection('users').doc(fbAuth.currentUser.uid).set({
        username: rawVal
      }, { merge: true });
    } catch (e) {
      console.warn('Could not sync username to Firestore:', e);
    }
  }

  closeEditUsernameModal();
  showToast(`Username updated to @${rawVal}`, 'success');
}
window.saveCustomUsername = saveCustomUsername;

function updateDistanceSetting() {
  const slider = document.getElementById('distanceSlider');
  const label = document.getElementById('distanceLabel');
  if (!slider) return;
  settings.maxDistance = parseInt(slider.value);
  if (label) label.textContent = `${settings.maxDistance} km`;
  updateSliderGradient(slider);
  saveToStorage();
  if (typeof applyDiscoveryFilters === 'function') applyDiscoveryFilters();
}

function updateAgeSetting() {
  const minSlider = document.getElementById('minAgeSlider');
  const maxSlider = document.getElementById('maxAgeSlider');
  const label = document.getElementById('ageRangeLabel');
  settings.minAge = parseInt(minSlider?.value || 20);
  settings.maxAge = parseInt(maxSlider?.value || 35);
  if (settings.minAge >= settings.maxAge) settings.maxAge = settings.minAge + 1;
  if (label) label.textContent = `${settings.minAge}–${settings.maxAge}`;
  if (minSlider) updateSliderGradient(minSlider);
  if (maxSlider) updateSliderGradient(maxSlider);
  saveToStorage();
  if (typeof applyDiscoveryFilters === 'function') applyDiscoveryFilters();
}

function updateToggleSetting(key, el) {
  settings[key] = el.checked;
  saveToStorage();
}

function updateSliderGradient(slider) {
  const min = parseInt(slider.min) || 0;
  const max = parseInt(slider.max) || 100;
  const val = parseInt(slider.value) || 50;
  const pct = ((val - min) / (max - min)) * 100;
  slider.style.setProperty('--val', `${pct}%`);
}

// ==========================================================
// DISCOVERY PREFERENCES & DYNAMIC FILTERING ENGINE
// ==========================================================
window._masterDiscoveryPool = [];
window._swipedProfileIds = new Set();
let _pendingFilterIntent = 'all';

function openDiscoveryFilterModal() {
  const modal = document.getElementById('discoveryFilterModal');
  if (!modal) return;

  const maxDist = parseInt(settings.maxDistance || DISCOVERY_DEFAULTS.maxDistance, 10);
  const minAge = parseInt(settings.minAge || DISCOVERY_DEFAULTS.minAge, 10);
  const maxAge = parseInt(settings.maxAge || DISCOVERY_DEFAULTS.maxAge, 10);
  // Older saved filters used other words ("dating", "friends"); they become today's answers.
  _pendingFilterIntent = normalizeIntent(settings.intent) || 'all';
  const vo = document.getElementById('filterVerifiedOnly');
  if (vo) vo.checked = Boolean(settings.verifiedOnly);

  const distSlider = document.getElementById('filterDistanceSlider');
  const distVal = document.getElementById('filterDistanceVal');
  const minAgeSlider = document.getElementById('filterMinAgeSlider');
  const maxAgeSlider = document.getElementById('filterMaxAgeSlider');
  const minAgeVal = document.getElementById('filterMinAgeVal');
  const maxAgeVal = document.getElementById('filterMaxAgeVal');
  const ageVal = document.getElementById('filterAgeVal');
  const intentVal = document.getElementById('filterIntentVal');

  if (distSlider) {
    distSlider.value = maxDist;
    updateSliderGradient(distSlider);
  }
  if (distVal) distVal.textContent = `${maxDist} km`;

  if (minAgeSlider) {
    minAgeSlider.value = minAge;
    updateSliderGradient(minAgeSlider);
  }
  if (maxAgeSlider) {
    maxAgeSlider.value = maxAge;
    updateSliderGradient(maxAgeSlider);
  }
  if (minAgeVal) minAgeVal.textContent = minAge;
  if (maxAgeVal) maxAgeVal.textContent = maxAge;
  if (ageVal) ageVal.textContent = `${minAge} – ${maxAge}`;

  document.querySelectorAll('#filterIntentChips .filter-chip').forEach(chip => {
    const on = chip.dataset.intent === _pendingFilterIntent;
    chip.classList.toggle('active', on);
    chip.setAttribute('aria-pressed', String(on));
  });
  if (intentVal) {
    intentVal.textContent = FILTER_INTENT_LABELS[_pendingFilterIntent] || FILTER_INTENT_LABELS.all;
  }

  updateFilterCountPreview();

  modal.style.display = 'flex';
  if (typeof haptic === 'function') haptic('light');
}
window.openDiscoveryFilterModal = openDiscoveryFilterModal;

function closeDiscoveryFilterModal() {
  const modal = document.getElementById('discoveryFilterModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.style.display = 'none';
}
window.closeDiscoveryFilterModal = closeDiscoveryFilterModal;

function onFilterDistanceChange(val) {
  const num = parseInt(val, 10);
  const distVal = document.getElementById('filterDistanceVal');
  if (distVal) distVal.textContent = `${num} km`;
  const slider = document.getElementById('filterDistanceSlider');
  if (slider) updateSliderGradient(slider);
  updateFilterCountPreview();
}
window.onFilterDistanceChange = onFilterDistanceChange;

function onFilterAgeChange() {
  const minSlider = document.getElementById('filterMinAgeSlider');
  const maxSlider = document.getElementById('filterMaxAgeSlider');
  const minAgeVal = document.getElementById('filterMinAgeVal');
  const maxAgeVal = document.getElementById('filterMaxAgeVal');
  const ageVal = document.getElementById('filterAgeVal');

  let min = parseInt(minSlider?.value || 20, 10);
  let max = parseInt(maxSlider?.value || 35, 10);

  if (min >= max) {
    max = Math.min(min + 1, 75);
    if (maxSlider) maxSlider.value = max;
  }

  if (minAgeVal) minAgeVal.textContent = min;
  if (maxAgeVal) maxAgeVal.textContent = max;
  if (ageVal) ageVal.textContent = `${min} – ${max}`;

  if (minSlider) updateSliderGradient(minSlider);
  if (maxSlider) updateSliderGradient(maxSlider);
  updateFilterCountPreview();
}
window.onFilterAgeChange = onFilterAgeChange;

function selectFilterIntent(intent, btn) {
  _pendingFilterIntent = intent;
  document.querySelectorAll('#filterIntentChips .filter-chip').forEach(c => { c.classList.remove('active'); c.setAttribute('aria-pressed', 'false'); });
  if (btn) { btn.classList.add('active'); btn.setAttribute('aria-pressed', 'true'); }
  const intentVal = document.getElementById('filterIntentVal');
  if (intentVal) {
    intentVal.textContent = FILTER_INTENT_LABELS[intent] || FILTER_INTENT_LABELS.all;
  }
  updateFilterCountPreview();
  if (typeof haptic === 'function') haptic('selection');
}
window.selectFilterIntent = selectFilterIntent;

function getMatchingProfilesCount(criteria) {
  const pool = (window._masterDiscoveryPool && window._masterDiscoveryPool.length > 0)
    ? window._masterDiscoveryPool
    : (isRealUserLoggedIn() ? [] : PROFILES_DATA);

  return pool.filter(p => {
    const age = parseInt(p.age, 10);
    if (!isNaN(age) && (age < criteria.minAge || age > criteria.maxAge)) return false;

    const dist = parseInt(String(p.distance || '').replace(/[^0-9]/g, ''), 10);
    if (!isNaN(dist) && dist > criteria.maxDistance) return false;


    if (criteria.intent && criteria.intent !== 'all') {
      const pIntent = normalizeIntent(p.intent);
      if (pIntent && pIntent !== normalizeIntent(criteria.intent)) return false;
    }
    if (criteria.verifiedOnly && !(p.isVerified || p.verified)) return false;

    return true;
  }).length;
}

function updateFilterCountPreview() {
  const dist = parseInt(document.getElementById('filterDistanceSlider')?.value || settings.maxDistance || DISCOVERY_DEFAULTS.maxDistance, 10);
  const minAge = parseInt(document.getElementById('filterMinAgeSlider')?.value || settings.minAge || DISCOVERY_DEFAULTS.minAge, 10);
  const maxAge = parseInt(document.getElementById('filterMaxAgeSlider')?.value || settings.maxAge || DISCOVERY_DEFAULTS.maxAge, 10);
  const intent = _pendingFilterIntent || 'all';

  const verifiedOnly = Boolean(document.getElementById('filterVerifiedOnly')?.checked);
  const count = getMatchingProfilesCount({ maxDistance: dist, minAge, maxAge, intent, verifiedOnly });
  const preview = document.getElementById('filterCountPreview');
  if (preview) {
    preview.textContent = `· ${count} profile${count === 1 ? '' : 's'}`;
  }
}

function applyDiscoveryFiltersAndClose() {
  const dist = parseInt(document.getElementById('filterDistanceSlider')?.value || 50, 10);
  const minAge = parseInt(document.getElementById('filterMinAgeSlider')?.value || 20, 10);
  const maxAge = parseInt(document.getElementById('filterMaxAgeSlider')?.value || 35, 10);

  settings.maxDistance = dist;
  settings.minAge = minAge;
  settings.maxAge = maxAge;
  settings.intent = _pendingFilterIntent || 'all';
  settings.verifiedOnly = Boolean(document.getElementById('filterVerifiedOnly')?.checked);

  // Sync with Settings screen controls if present
  const distSlider = document.getElementById('distanceSlider');
  const distLabel = document.getElementById('distanceLabel');
  if (distSlider) {
    distSlider.value = dist;
    if (distLabel) distLabel.textContent = `${dist} km`;
    updateSliderGradient(distSlider);
  }
  const minSlider = document.getElementById('minAgeSlider');
  const maxSlider = document.getElementById('maxAgeSlider');
  const ageLabel = document.getElementById('ageRangeLabel');
  if (minSlider) {
    minSlider.value = minAge;
    updateSliderGradient(minSlider);
  }
  if (maxSlider) {
    maxSlider.value = maxAge;
    updateSliderGradient(maxSlider);
  }
  if (ageLabel) ageLabel.textContent = `${minAge}–${maxAge}`;


  saveToStorage();
  // Real accounts: preferences are applied on the server, so fetch a fresh pool.
  if (isRealUserLoggedIn() && typeof loadProfilesForDiscovery === 'function') {
    loadProfilesForDiscovery();
  } else {
    applyDiscoveryFilters();
  }
  closeDiscoveryFilterModal();

  if (typeof haptic === 'function') haptic('medium');
}
window.applyDiscoveryFiltersAndClose = applyDiscoveryFiltersAndClose;

function resetDiscoveryFilters() {
  // Reset goes back to the same defaults a new account starts with.
  const D = DISCOVERY_DEFAULTS;
  settings.maxDistance = D.maxDistance;
  settings.minAge = D.minAge;
  settings.maxAge = D.maxAge;
  settings.intent = 'all';
  settings.verifiedOnly = false;
  { const vo = document.getElementById('filterVerifiedOnly'); if (vo) vo.checked = false; }
  _pendingFilterIntent = 'all';

  // Sync modal inputs
  const distSlider = document.getElementById('filterDistanceSlider');
  const distVal = document.getElementById('filterDistanceVal');
  if (distSlider) { distSlider.value = D.maxDistance; updateSliderGradient(distSlider); }
  if (distVal) distVal.textContent = `${D.maxDistance} km`;

  const minSlider = document.getElementById('filterMinAgeSlider');
  const maxSlider = document.getElementById('filterMaxAgeSlider');
  const minAgeVal = document.getElementById('filterMinAgeVal');
  const maxAgeVal = document.getElementById('filterMaxAgeVal');
  const ageVal = document.getElementById('filterAgeVal');
  if (minSlider) { minSlider.value = D.minAge; updateSliderGradient(minSlider); }
  if (maxSlider) { maxSlider.value = D.maxAge; updateSliderGradient(maxSlider); }
  if (minAgeVal) minAgeVal.textContent = String(D.minAge);
  if (maxAgeVal) maxAgeVal.textContent = String(D.maxAge);
  if (ageVal) ageVal.textContent = `${D.minAge} – ${D.maxAge}`;
  const intentVal = document.getElementById('filterIntentVal');
  if (intentVal) intentVal.textContent = FILTER_INTENT_LABELS.all;

  document.querySelectorAll('#filterIntentChips .filter-chip').forEach(c => {
    const on = c.dataset.intent === 'all';
    c.classList.toggle('active', on);
    c.setAttribute('aria-pressed', String(on));
  });

  // Sync settings screen
  const distSlider2 = document.getElementById('distanceSlider');
  const distLabel2 = document.getElementById('distanceLabel');
  if (distSlider2) { distSlider2.value = D.maxDistance; if (distLabel2) distLabel2.textContent = `${D.maxDistance} km`; }
  const minSlider2 = document.getElementById('minAgeSlider');
  const maxSlider2 = document.getElementById('maxAgeSlider');
  const ageLabel2 = document.getElementById('ageRangeLabel');
  if (minSlider2) minSlider2.value = D.minAge;
  if (maxSlider2) maxSlider2.value = D.maxAge;
  if (ageLabel2) ageLabel2.textContent = `${D.minAge}–${D.maxAge}`;

  // Clear swiped in session so all profiles can be seen again
  if (window._swipedProfileIds) window._swipedProfileIds.clear();

  saveToStorage();
  if (isRealUserLoggedIn() && typeof loadProfilesForDiscovery === 'function') {
    loadProfilesForDiscovery();
  } else {
    applyDiscoveryFilters();
  }
  closeDiscoveryFilterModal();
  if (typeof haptic === 'function') haptic('light');
}
window.resetDiscoveryFilters = resetDiscoveryFilters;

function updateFilterActiveDot() {
  const dot = document.getElementById('filterActiveDot');
  if (!dot) return;
  const isCustom = (
    (settings.maxDistance && settings.maxDistance < 80) ||
    (settings.minAge && settings.minAge > 18) ||
    (settings.maxAge && settings.maxAge < 50) ||
    (settings.intent && settings.intent !== 'all') ||
    settings.verifiedOnly
  );
  dot.style.display = isCustom ? 'block' : 'none';
}

function updateEmptyStateFeedback() {
  const emptyEl = document.getElementById('stackEmpty');
  const titleEl = document.getElementById('emptyTitle') || emptyEl?.querySelector('h3');
  const subEl = document.getElementById('emptySub') || emptyEl?.querySelector('p');
  if (!emptyEl) return;

  const isCustom = (
    (settings.maxDistance && settings.maxDistance < 80) ||
    (settings.minAge && settings.minAge > 18) ||
    (settings.maxAge && settings.maxAge < 50) ||
    (settings.intent && settings.intent !== 'all')
  );

  if (settings.verifiedOnly) {
    if (titleEl) titleEl.textContent = 'No verified profiles here yet';
    if (subEl) subEl.textContent = 'Verified people are still few. Show everyone, or check back soon.';
  } else if (isCustom) {
    if (titleEl) titleEl.textContent = 'No profiles match your filters';
    if (subEl) subEl.textContent = 'Try a wider distance or age range in Filters to see more people.';
  } else {
    if (titleEl) titleEl.textContent = "You've seen everyone nearby";
    if (subEl) subEl.textContent = "New people join every day. They'll show up here.";
  }
}

function applyDiscoveryFilters(options = {}) {
  const curSettings = window.settings || settings;
  const minAge = parseInt(curSettings.minAge || DISCOVERY_DEFAULTS.minAge, 10);
  const maxAge = parseInt(curSettings.maxAge || DISCOVERY_DEFAULTS.maxAge, 10);
  const maxDistance = parseInt(curSettings.maxDistance || DISCOVERY_DEFAULTS.maxDistance, 10);
  const intent = curSettings.intent || 'all';

  if (!window._masterDiscoveryPool || window._masterDiscoveryPool.length === 0) {
    if (!isRealUserLoggedIn()) {
      window._masterDiscoveryPool = [...PROFILES_DATA];
    }
  }

  const pool = window._masterDiscoveryPool || [];
  if (!window._swipedProfileIds) window._swipedProfileIds = new Set();

  const curUser = (typeof currentUser !== 'undefined' ? currentUser : window.currentUser) || {};
  const currentUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || curUser.id || window.__currentAuthUid;
  const shownBefore = (profileStack || []).slice(0, 3).map(p => p && p.id);

  profileStack = pool.filter(p => {
    // Current user must NEVER see their own profile
    if (p.id === currentUid || p.id === curUser.id || (window.__currentAuthUid && p.id === window.__currentAuthUid)) {
      return false;
    }

    if (!options.includeSwiped && window._swipedProfileIds.has(p.id)) {
      return false;
    }

    const age = parseInt(p.age, 10);
    if (!isNaN(age)) {
      if (age < minAge || age > maxAge) return false;
    }

    // Same (city-level) distance the card shows; real profiles have no stored distance.
    const distText = String((typeof getDynamicProfileDistance === 'function' ? getDynamicProfileDistance(p) : '') || p.distance || '');
    const dist = /\d/.test(distText) ? parseFloat(distText.replace(/[^0-9.]/g, '')) / (/\bm away$/.test(distText) ? 1000 : 1) : NaN;
    if (!isNaN(dist) && dist > 0) {
      if (dist > maxDistance) return false;
    }

    if (intent && intent !== 'all') {
      const pIntent = normalizeIntent(p.intent);
      if (pIntent && pIntent !== normalizeIntent(intent)) return false;
    }
    if (curSettings.verifiedOnly && !(p.isVerified || p.verified)) return false;

    // Legitimate gender preference matching:
    const myInterest = (curUser.interestedIn || '').toLowerCase();
    const pGender = (p.gender || '').toLowerCase();
    if (myInterest === 'men' || myInterest === 'man') {
      if (pGender && pGender !== 'male' && pGender !== 'man') return false;
    } else if (myInterest === 'women' || myInterest === 'woman') {
      if (pGender && pGender !== 'female' && pGender !== 'woman') return false;
    }

    return true;
  });
  // Fresh cards arriving: keep the cards already on screen in front, in the same order, so
  // nothing changes under the member's finger. If those are unchanged, don't redraw at all.
  if (options.keepTop && shownBefore.length) {
    const front = shownBefore.map(id => profileStack.find(p => p.id === id)).filter(Boolean);
    profileStack = front.concat(profileStack.filter(p => !shownBefore.includes(p.id)));
  }
  window.profileStack = profileStack;
  saveDiscoveryCache();

  updateFilterActiveDot();
  updateEmptyStateFeedback();
  // Redrawing is synchronous (no blank frame). Never redraw under a finger mid-swipe; the
  // swipe itself redraws from the updated stack when it finishes.
  if (!(options.keepTop && appState.isDragging)) renderCardStack();
}
window.applyDiscoveryFilters = applyDiscoveryFilters;

// ==========================================================
// DEEP PROFILE DETAIL SHEET (Hinge/Tinder Expansion)
// ==========================================================

function openProfileDetailSheet(profileId, event, opts = {}) {
  if (event && typeof event.stopPropagation === 'function') event.stopPropagation();

  // Find the profile from stack, pool, data, or matches
  let profile = opts.profile || null;
  if (!profile && typeof profileStack !== 'undefined') profile = profileStack.find(p => p.id === profileId);
  if (!profile && typeof window._masterDiscoveryPool !== 'undefined') profile = window._masterDiscoveryPool.find(p => p.id === profileId);
  if (!profile && typeof PROFILES_DATA !== 'undefined') profile = PROFILES_DATA.find(p => p.id === profileId);
  if (!profile && typeof PREMIUM_MATCHES !== 'undefined') profile = PREMIUM_MATCHES.find(p => p.id === profileId);
  if (!profile && typeof matchedUsers !== 'undefined') profile = matchedUsers.find(p => p.id === profileId);
  if (!profile && typeof profileStack !== 'undefined' && profileStack.length > 0) profile = profileStack[0];

  if (!profile) {
    if (typeof showToast === 'function') showToast('Profile details unavailable', 'info');
    return;
  }

  appState.activeDetailProfileId = profile.id;
  appState.activeDetailProfile = profile;
  const compat = calculateCompatibility(currentUser, profile);
  // Replies and first messages need a match: chats only exist between two people who liked each other.
  const alreadyMatched = !opts.likerId && Array.isArray(matchedUsers) && matchedUsers.some(u => u && u.id === profile.id);

  const modal = document.getElementById('profileDetailModal');
  const sheet = modal?.querySelector('.profile-detail-sheet');
  const content = document.getElementById('detailSheetContent');
  if (!modal || !content) return;

  // Photos: only what the person uploaded.
  const photos = [];
  if (Array.isArray(profile.photos)) profile.photos.forEach(u => { if (u) photos.push(u); });
  if (photos.length === 0 && profile.image) photos.push(profile.image);
  if (photos.length === 0 && profile.avatar) photos.push(profile.avatar);

  const intentKey = normalizeIntent(profile.intent);
  const intentLabel = INTENT_LABELS[intentKey] ? `Looking for ${INTENT_LABELS[intentKey]}` : '';
  const distanceStr = typeof getDynamicProfileDistance === 'function' ? getDynamicProfileDistance(profile) : (profile.distance || '');
  const location = profile.location || profile.city || '';
  const isVerified = Boolean(profile.isVerified || profile.verified);
  const icon = (name, cls = 'i-sm') => `<svg class="i ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

  // Details: shown only when the person filled them in. Nothing is guessed.
  const detailRows = [
    ['briefcase', 'Work', profile.occupation || profile.job],
    ['graduation-cap', 'Education', profile.education || profile.school],
    ['ruler', 'Height', profile.height],
    ['dumbbell', 'Exercise', profile.workout],
    ['wine', 'Drinking', profile.drinking],
    ['cigarette', 'Smoking', profile.smoking]
  ].filter(row => row[2] && String(row[2]).trim());
  const detailsHTML = detailRows.map(([ic, label, val]) => `
    <div class="detail-fact">
      ${icon(ic, '')}
      <span class="detail-fact-label">${label}</span>
      <span class="detail-fact-val">${escHtml(val)}</span>
    </div>`).join('');

  // The person's own prompts, with further photos between them.
  const prompts = Array.isArray(profile.prompts) ? profile.prompts.filter(pr => pr && pr.answer) : [];
  let streamHTML = '';
  prompts.forEach((pr, pIdx) => {
    streamHTML += `
      <figure class="detail-prompt-card">
        <figcaption class="prompt-question">${escHtml(pr.question || '')}</figcaption>
        <p class="prompt-answer">${escHtml(pr.answer)}</p>
        ${alreadyMatched ? `<button type="button" class="btn btn-sm btn-secondary prompt-reply-btn" data-prompt-reply="${pIdx}" aria-label="Reply to ${escHtml(pr.question || 'this prompt')}">${icon('message-circle')}Reply</button>` : ''}
      </figure>`;
  });
  // (All photos are in the swipeable gallery at the top, so they are not repeated here.)

  const tags = Array.isArray(profile.tags) ? profile.tags : (Array.isArray(profile.interests) ? profile.interests : []);
  const sharedSet = new Set(compat.sharedTags.map(t => t));
  const tagsHTML = tags.map(t => `<span class="chip ${sharedSet.has(t) ? 'is-selected' : 'chip-static'}">${escHtml(tagLabel(t))}</span>`).join('');

  const section = (title, body) => body ? `<section class="detail-section"><h2 class="detail-section-title">${title}</h2>${body}</section>` : '';

  content.innerHTML = `
    <div class="detail-hero-photo-wrap${photos.length ? '' : ' no-photo'}">
      ${photos.length ? `<div class="detail-carousel" id="detailCarousel" aria-label="Photos of ${escHtml(profile.name || 'this person')}, swipe to see more">
        ${photos.map((ph, i) => `<img src="${escHtml(mediaUrl(ph, 'card'))}" alt="Photo ${i + 1} of ${photos.length} of ${escHtml(profile.name || 'this person')}" class="detail-hero-photo" ${i ? 'loading="lazy"' : ''}>`).join('')}
      </div>` : ''}
      ${photos.length > 1 ? `<div class="detail-dots" aria-hidden="true">${photos.map((_, i) => `<span class="${i ? '' : 'active'}"></span>`).join('')}</div>
      <span class="detail-photo-count-badge" id="detailPhotoCount">${icon('images')}1 / ${photos.length}</span>
      <button type="button" class="detail-photo-nav prev" aria-label="Previous photo" onclick="stepDetailPhoto(-1)">${icon('chevron-left', '')}</button>
      <button type="button" class="detail-photo-nav next" aria-label="Next photo" onclick="stepDetailPhoto(1)">${icon('chevron-right', '')}</button>` : ''}
    </div>

    <div class="detail-header-info">
      <div class="detail-name-row">
        <h1 class="detail-profile-name" id="detailSheetName">${escHtml(profile.name || 'User')}${profile.age ? `, ${escHtml(profile.age)}` : ''}</h1>
        ${isVerified ? `<span class="badge badge-verified">${icon('badge-check')}Verified</span>` : ''}
      </div>
      <div class="detail-pills-row">
        ${intentLabel ? `<span class="detail-meta">${icon('heart')}${escHtml(intentLabel)}</span>` : ''}
        ${location ? `<span class="detail-meta">${icon('map-pin')}${escHtml(location)}</span>` : ''}
        ${distanceStr ? `<span class="detail-meta">${icon('compass')}${escHtml(distanceStr)}</span>` : ''}
      </div>
    </div>

    ${section('In common', compat.reasons.length ? `<ul class="detail-common-list">${compat.reasons.map(r => `<li>${icon('check')}${escHtml(r)}</li>`).join('')}</ul>` : '')}

    ${profile.voiceIntro ? section('Voice intro', `
      <button type="button" class="btn btn-secondary voice-intro-play-pill" id="detailVoicePlayPill_${profile.id}" onclick="playProfileVoiceIntro('${profile.id}', event)">
        ${icon('play', '')}
        <span id="detailVoiceBtnText_${profile.id}">Listen to ${escHtml(profile.name || 'them')}</span>
        <span class="muted-dur">${escHtml(profile.voiceIntro.duration || '')}</span>
      </button>`) : ''}

    ${section('About', profile.bio ? `<p class="detail-bio-text">${escHtml(profile.bio)}</p>` : '')}
    ${section('Details', detailsHTML ? `<div class="detail-facts">${detailsHTML}</div>` : '')}
    ${section('Prompts and photos', streamHTML)}
    ${section('Interests', tagsHTML ? `<div class="detail-tags-cloud">${tagsHTML}</div>` : '')}

    ${section('Say hello', alreadyMatched && compat.icebreakers.length ? `
      <div class="compat-icebreaker-chips">
        ${compat.icebreakers.map((ib, i) => `<button type="button" class="compat-icebreaker-chip" data-icebreaker="${i}">${escHtml(ib)}</button>`).join('')}
      </div>` : '')}

    <div class="detail-report-section">
      <button type="button" class="btn btn-ghost detail-report-link-btn" onclick="openReportFromDetailSheet('${profile.id}')">
        ${icon('flag')}Report or block ${escHtml(profile.name || 'this person')}
      </button>
    </div>
  `;

  content.querySelectorAll('[data-prompt-reply]').forEach(b => {
    b.addEventListener('click', () => replyToPrompt(profile.id, prompts[Number(b.dataset.promptReply)]));
  });
  content.querySelectorAll('[data-icebreaker]').forEach(b => {
    b.addEventListener('click', () => startChatWithIcebreaker(profile.id, compat.icebreakers[Number(b.dataset.icebreaker)]));
  });

  // Photo gallery: swipe sideways, or tap the left / right side; dots and "2 / 4" follow.
  const carousel = content.querySelector('#detailCarousel');
  if (carousel && photos.length > 1) {
    // A tap (not a swipe) on the left or right third moves one photo.
    carousel.addEventListener('click', (e) => {
      const r = carousel.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      if (x < 0.33) stepDetailPhoto(-1);
      else if (x > 0.67) stepDetailPhoto(1);
    });
    let raf = 0;
    carousel.addEventListener('scroll', () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const i = Math.round(carousel.scrollLeft / Math.max(1, carousel.clientWidth));
        content.querySelectorAll('.detail-dots span').forEach((d, di) => d.classList.toggle('active', di === i));
        const count = content.querySelector('#detailPhotoCount');
        if (count) count.lastChild.textContent = `${i + 1} / ${photos.length}`;
      });
    }, { passive: true });
  }

  // Reset scroll to top
  content.scrollTop = 0;
  const detailActions = document.getElementById('detailSheetActionsBar');
  // Already matched: Pass/Like make no sense, so offer "Message" instead (like Tinder/Hinge).
  if (detailActions) {
    detailActions.hidden = Boolean(opts.hideActions);
    detailActions.classList.toggle('is-matched', alreadyMatched);
    let msgBtn = document.getElementById('detailMessageBtn');
    if (!msgBtn) {
      msgBtn = document.createElement('button');
      msgBtn.type = 'button'; msgBtn.id = 'detailMessageBtn'; msgBtn.className = 'btn btn-primary btn-lg detail-message-btn';
      detailActions.appendChild(msgBtn);
    }
    msgBtn.innerHTML = `<svg class="i" aria-hidden="true"><use href="#i-message-circle"/></svg>Message ${escHtml(profile.name || '')}`;
    msgBtn.onclick = () => { const pid = profile.id; closeProfileDetailSheet(); if (!(appState.currentScreen === 'chat' && appState.currentChatId === pid)) openChat(pid); };
    msgBtn.hidden = !alreadyMatched;
  }
  // Someone from "Likes you" already liked me: no note needed, a like is a match.
  appState.detailLikerId = opts.likerId || null;
  const noteBtn = document.getElementById('detailNoteBtn');
  if (noteBtn) noteBtn.hidden = Boolean(opts.likerId);

  // Open modal
  modal.style.display = 'flex';
  requestAnimationFrame(() => {
    modal.classList.add('open');
    if (sheet) sheet.classList.add('open');
  });
  dialogOpened(modal, { close: closeProfileDetailSheet, focus: '.detail-sheet-close-btn' });

  document.body.style.overflow = 'hidden';
  if (typeof haptic === 'function') haptic('light');
}
window.openProfileDetailSheet = openProfileDetailSheet;

function closeProfileDetailSheet() {
  const modal = document.getElementById('profileDetailModal');
  const sheet = modal?.querySelector('.profile-detail-sheet');
  if (!modal) return;

  if (sheet) sheet.classList.remove('open');
  modal.classList.remove('open');
  dialogClosed(modal);

  setTimeout(() => {
    modal.style.display = 'none';
    document.body.style.overflow = '';
    appState.activeDetailProfileId = null;
  }, 240);
}
window.closeProfileDetailSheet = closeProfileDetailSheet;

function actionFromDetailSheet(action) {
  if (typeof haptic === 'function') haptic('medium');
  if (action === 'like') playLiquidHeart(document.querySelector('#detailSheetActionsBar .btn-like'));
  const likerId = appState.detailLikerId;
  const detailId = appState.activeDetailProfileId;
  closeProfileDetailSheet();
  if (likerId) { answerLiker(likerId, action === 'like' || action === 'superlike'); return; }
  if (action === 'note') { setTimeout(() => likeWithNote(detailId), 260); return; }

  // Opened from search (or anywhere else) for someone who isn't the top Discover card:
  // like or pass THAT person, not whoever is on top of the pile.
  const top = Array.isArray(profileStack) ? profileStack[0] : null;
  if (!top || top.id !== detailId) {
    likeOrPassDirectly(appState.activeDetailProfile, action === 'nope' ? 'pass' : action);
    return;
  }

  setTimeout(() => {
    if (action === 'nope' || action === 'pass') {
      if (typeof triggerManualSwipe === 'function') triggerManualSwipe('left');
    } else if (action === 'like') {
      if (typeof triggerManualSwipe === 'function') triggerManualSwipe('right');
    } else if (action === 'superlike') {
      if (typeof triggerSuperLike === 'function') triggerSuperLike();
    }
  }, 260);
}
window.actionFromDetailSheet = actionFromDetailSheet;

async function likeOrPassDirectly(profile, likeOrAction, note = '') {
  if (!profile || !profile.id) return;
  const action = typeof likeOrAction === 'string' ? likeOrAction : (likeOrAction ? 'like' : 'pass');
  const like = action !== 'pass';
  if (action === 'superlike' && appState.superLikesLeft === 0) { superLikesUsedUp(); return; }
  // Take them off the screen straight away; put them back if the server says no.
  if (!window._swipedProfileIds) window._swipedProfileIds = new Set();
  window._swipedProfileIds.add(profile.id);
  if (typeof renderDailyPicks === 'function') renderDailyPicks();
  let stackIndex = -1;
  if (Array.isArray(profileStack)) {
    stackIndex = profileStack.findIndex(p => p && p.id === profile.id);
    if (stackIndex >= 0) { profileStack.splice(stackIndex, 1); if (typeof renderCardStack === 'function') renderCardStack(); }
  }
  if (typeof recordSwipeInBackend !== 'function' || !(typeof fbAuth !== 'undefined' && fbAuth?.currentUser)) {
    showToast(like ? 'Sign in to like people.' : 'Passed.', 'info');
    return;
  }
  const result = await recordSwipeInBackend(profile.id, action, note);
  if (!result || !result.success) {
    window._swipedProfileIds.delete(profile.id);
    if (stackIndex >= 0 && Array.isArray(profileStack) && !profileStack.some(p => p && p.id === profile.id)) {
      profileStack.splice(Math.min(stackIndex, profileStack.length), 0, profile);
      if (typeof renderCardStack === 'function') renderCardStack();
    }
    if (typeof renderDailyPicks === 'function') renderDailyPicks();
    if (result && result.limited) setTimeout(() => openPaywall('swipe_limit'), 300);
    else if (result && result.superLikesUsed) { appState.superLikesLeft = 0; updateLimitBadges(); superLikesUsedUp(); }
    return;
  }
  if (typeof result.swipesRemaining === 'number') updateSwipeCounter(result.swipesRemaining);
  if (typeof result.superLikesLeft === 'number') { appState.superLikesLeft = result.superLikesLeft; updateLimitBadges(); }
  if (!like) return;
  if (result.matched) {
    triggerMatchPopup(profile);
    fbAuth.currentUser.getIdToken().then(token => fetch(BACKEND_URL + '/fcm/new-match', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ matchedUserId: profile.id, matchedUserName: profile.name || 'your new match' })
    })).catch(() => {});
  } else if (action === 'superlike') {
    showToast(`You super liked ${profile.name || 'them'}. You’ll be shown first in their Discover.`, 'success');
  } else if (note) {
    showToast(`Your like and note are on their way to ${profile.name || 'them'}.`, 'success');
  } else {
    showToast(`You liked ${profile.name || 'them'}. If they like you back, you can start chatting.`, 'success');
  }
}
window.likeOrPassDirectly = likeOrPassDirectly;

function openReportFromDetailSheet(profileId) {
  closeProfileDetailSheet();
  setTimeout(() => {
    if (typeof reportUser === 'function') reportUser();
  }, 260);
}
window.openReportFromDetailSheet = openReportFromDetailSheet;

async function handleLogout(skipConfirm) {
  if (skipConfirm !== true && !(await confirmDialog({ title: 'Log out?', message: 'You will need to sign in again to use your account.', confirmLabel: 'Log out' }))) return;

  // Back up profile data before clearing session so returning sign-ins are instant
  if (currentUser && currentUser.email && currentUser.name && !currentUser.name.includes('@')) {
    try {
      const pCache = JSON.parse(localStorage.getItem('hmbs_profile_cache') || '{}');
      pCache[currentUser.email.toLowerCase()] = { ...currentUser };
      localStorage.setItem('hmbs_profile_cache', JSON.stringify(pCache));
    } catch (_) {}
  }

  // This device stops receiving this account's calls and messages (needs the session).
  try {
    if (typeof unregisterThisDeviceFromPush === 'function') await unregisterThisDeviceFromPush();
  } catch (_) {}

  // Purge all user-scoped data, in-memory state, IndexedDB, and listeners
  try {
    if (typeof purgeUserScopedData === 'function') {
      await purgeUserScopedData();
    }
  } catch (err) {
    console.warn("Purge user scoped data warning:", err);
  }

  // Sign out from Firebase Auth if active
  if (typeof fbAuth !== 'undefined' && fbAuth) {
    try {
      await fbAuth.signOut();
    } catch (e) {
      console.warn("Firebase signout warning:", e);
    }
  }

  appState.isLoggedIn = false;
  try {
    ['hmbs_state', 'hmbs_user', 'hmbs_matches', 'hmbs_convos', 'hmbs_blocked', 'hmbs_cache_owner', 'hmbs_deleted_convos'].forEach(k => localStorage.removeItem(k));
  } catch (_) {}
  location.reload();
}

async function handleDeleteAccount() {
  if (!(await confirmDialog({ title: 'Delete your account?', message: 'Your profile, matches and messages are permanently deleted. This cannot be undone.', confirmLabel: 'Hold to delete account', danger: true, hold: true }))) return;

  if (typeof fbAuth === 'undefined' || !fbAuth?.currentUser) {
    showToast('Please sign in before deleting your account.', 'error');
    return;
  }

  showToast('Deleting account & data securely...', 'info');

  try {
    const token = await fbAuth.currentUser.getIdToken(true);
    const response = await fetch(BACKEND_URL + '/account/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
      throw new Error(data.error || 'Account deletion failed.');
    }

    localStorage.clear();
    sessionStorage.clear();
    await fbAuth.signOut().catch(() => {});
    showToast('Your account and associated app data were deleted.', 'success');
    setTimeout(() => location.reload(), 500);
  } catch (err) {
    console.error('Account deletion error:', err);
    showToast(err.message || 'Could not delete the account.', 'error');
  }
}


// ==========================================================
// VIP / PAYWALL
// ==========================================================

const svgIcon = (name) => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const PAYWALL_PLANS = {
  1: { price: 1500,  label: '₦1,500',  name: '1 Week VIP Gold' },
  2: { price: 4500,  label: '₦4,500',  name: '1 Month VIP Gold' },
  3: { price: 10500, label: '₦10,500', name: '3 Months VIP Gold' },
  11: { price: 1000,  label: '₦1,000',  name: '1 Week Hook Me Plus' },
  12: { price: 3000,  label: '₦3,000',  name: '1 Month Hook Me Plus' },
  13: { price: 7500,  label: '₦7,500',  name: '3 Months Hook Me Plus' },
  21: { price: 2500,  label: '₦2,500',  name: '1 Week Hook Me Platinum' },
  22: { price: 7500,  label: '₦7,500',  name: '1 Month Hook Me Platinum' },
  23: { price: 18000, label: '₦18,000', name: '3 Months Hook Me Platinum' }
};
// Plan id = level base + duration (1 week, 2 month, 3 three months). Gold keeps 1-3.
const VIP_LEVEL_BASE = { gold: 0, plus: 10, platinum: 20 };
const VIP_LEVEL_RANK = { plus: 1, gold: 2, platinum: 3 };
const VIP_LEVEL_TITLE = { plus: 'Hook Me Plus', gold: 'Hook Me Gold', platinum: 'Hook Me Platinum' };
const VIP_LEVEL_PERKS = {
  plus: ['Unlimited likes', 'Unlimited rewinds', '3 Super Likes a week'],
  gold: ['Unlimited likes and rewinds', '5 Super Likes a week', 'See who liked you', '1 free Boost every week: 30 minutes at the front of Discover', '30+ Gold themes: Shattered, Eclipse, Kintsugi, Adire and more'],
  platinum: ['Everything in Gold', '10 Super Likes a week', 'Add a note to your like, before you match', 'Your likes are shown first in their Discover', 'Incognito: only people you like can see you']
};
// "Active until 17 Jan 2027" for members, so they know when their plan ends (or renews on Play).
function membershipUntilText() {
  const ms = Number(appState.vipExpiryMs || 0);
  if (!ms || ms > Date.UTC(2090, 0, 1)) return '';
  const when = new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
  return appState.vipSource === 'google_play' ? `Renews ${when} unless you cancel in Google Play` : `Active until ${when}`;
}
window.membershipUntilText = membershipUntilText;
// The crown badge names the member's own level, not always Gold.
function setVipBadgeLabel(badge) {
  if (!badge) return;
  const lvl = vipLevel() || 'gold';
  const label = VIP_LEVEL_TITLE[lvl].replace('Hook Me ', '');
  const last = badge.lastChild;
  if (last && last.nodeType === 3) last.textContent = label;
  else badge.appendChild(document.createTextNode(label));
}
window.setVipBadgeLabel = setVipBadgeLabel;
function vipLevel() { return appState.isVip ? (VIP_LEVEL_RANK[appState.vipLevel] ? appState.vipLevel : 'gold') : null; }
function hasVipLevel(needed) { const l = vipLevel(); return Boolean(l && VIP_LEVEL_RANK[l] >= VIP_LEVEL_RANK[needed]); }
window.vipLevel = vipLevel;
window.hasVipLevel = hasVipLevel;
function _planId() { return (VIP_LEVEL_BASE[appState.selectedVipLevel] || 0) + (appState.selectedPricingTier || 2); }

function openPaywall(context) {
  if (playBillingAvailable()) loadPlayProducts().then(() => selectVipLevel(appState.selectedVipLevel || 'gold')).catch(() => {});
  else if (typeof loadPaystack === 'function') loadPaystack();
  // Which level answers what they tapped; a member is offered the next level up.
  const current = vipLevel();
  // More Super Likes: offer the level above the one they have.
  const neededFor = { likes_you: 'gold', boost: 'gold', note: 'platinum', priority: 'platinum', incognito: 'platinum',
    super_like: current === 'gold' ? 'platinum' : 'gold' };
  const needed = neededFor[context] || 'gold';
  const upgradeEntry = ['upgrade', 'header', 'settings', 'profile_screen'].includes(context) && current !== 'platinum';
  if (current && VIP_LEVEL_RANK[current] >= VIP_LEVEL_RANK[needed] && !upgradeEntry) {
    showToast(`${VIP_LEVEL_TITLE[current].replace('Hook Me ', '')} is active on your account.`, 'success');
    return;
  }

  const modal = document.getElementById('paywallModal');
  const reasonEl = document.getElementById('paywallReason');
  if (!modal) return;

  const reasons = {
    rewind: 'You’ve used today’s free rewind. Any plan gives you unlimited rewinds.',
    swipe_limit: 'You’ve used today’s 100 free likes. Any plan gives you unlimited likes. Passing is still free.',
    super_like: 'You’ve used this week’s Super Likes. Get more each week and be seen first.',
    incognito: 'Go Incognito: only people you like can see you.',
    likes_you: 'See everyone who liked you, and match with one tap.',
    boost: 'Be seen first: a Boost puts you at the front of Discover for 30 minutes.',
    note: 'Say something before you match: add a note to your like.',
    priority: 'Platinum likes are shown first, with your note.',
    default: 'Get more matches, faster.'
  };
  if (reasonEl) reasonEl.textContent = reasons[context] || reasons.default;

  modal.style.display = 'flex';
  modal.classList.add('open');
  const start = current && VIP_LEVEL_RANK[current] >= VIP_LEVEL_RANK[needed]
    ? (current === 'plus' ? 'gold' : 'platinum') : needed;
  selectVipLevel(start);
  dialogOpened(modal, { close: closePaywall, focus: '.plan.is-selected' });
}

function selectVipLevel(level) {
  appState.selectedVipLevel = VIP_LEVEL_BASE[level] !== undefined ? level : 'gold';
  ['plus', 'gold', 'platinum'].forEach(l => {
    const tab = document.getElementById('levelTab' + l.charAt(0).toUpperCase() + l.slice(1));
    if (!tab) return;
    const on = l === appState.selectedVipLevel;
    tab.classList.toggle('active', on);
    tab.setAttribute('aria-selected', String(on));
  });
  const title = document.getElementById('paywallTitle');
  if (title) title.textContent = VIP_LEVEL_TITLE[appState.selectedVipLevel];
  const perks = document.getElementById('levelPerks');
  if (perks) perks.innerHTML = VIP_LEVEL_PERKS[appState.selectedVipLevel].map(p => `<li>${svgIcon('check')}<span>${escHtml(p)}</span></li>`).join('');
  const base = VIP_LEVEL_BASE[appState.selectedVipLevel];
  const fmt = (n) => '₦' + Math.round(n).toLocaleString('en-NG');
  const week = PAYWALL_PLANS[base + 1], month = PAYWALL_PLANS[base + 2], quarter = PAYWALL_PLANS[base + 3];
  const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  set('planPrice1', week.label); set('planPrice2', month.label); set('planPrice3', quarter.label);
  set('planNote1', '7 days of access');
  set('planNote2', `${fmt(month.price / 4)} a week`);
  set('planNote3', `${fmt(quarter.price / 3)} a month`);
  // In the Play Store app, Google Play's own prices (in the person's currency) replace ours.
  if (playBillingAvailable() && _playProducts) {
    [1, 2, 3].forEach(i => { const plan = playPlanFor(appState.selectedVipLevel, i); if (plan) set('planPrice' + i, plan.price); });
    set('planNote2', 'Renews monthly'); set('planNote3', 'Renews every 3 months'); set('planNote1', 'Renews weekly');
  }
  // Play memberships renew; Paystack payments on the web don't. Say which one this is.
  set('paywallPayNote', playBillingAvailable()
    ? 'Renews automatically through Google Play until you cancel. You can cancel any time in Google Play, under Subscriptions.'
    : 'One-time payment. It does not renew automatically. Paid securely with Paystack.');
  const modal = document.getElementById('paywallModal');
  if (modal) modal.dataset.level = appState.selectedVipLevel;
  selectPricingTier(appState.selectedPricingTier || 2);
}
window.selectVipLevel = selectVipLevel;

// ---------- Likes you (Gold) ----------
let _likesYou = { count: 0, locked: true, likes: [] };
let _likesYouLoading = null;
// Last answer saved on the phone, so the Matches tab shows it at once instead of popping in.
function likesYouCacheKey() {
  const uid = typeof resolveCacheUid === 'function' ? resolveCacheUid() : null;
  return uid ? getScopedStorageKey('likes_you', uid) : null;
}
function restoreLikesYou() {
  try {
    const key = likesYouCacheKey();
    const saved = key ? JSON.parse(localStorage.getItem(key) || 'null') : null;
    if (saved && typeof saved.count === 'number') _likesYou = { count: saved.count, locked: Boolean(saved.locked), likes: Array.isArray(saved.likes) ? saved.likes : [] };
  } catch (_) {}
}
function saveLikesYou() {
  try {
    const key = likesYouCacheKey();
    if (!key) return;
    const web = (u) => typeof u === 'string' && /^https:\/\//.test(u);
    // Photos saved as links; small inline photos (old accounts) are kept too, big ones skipped.
    const keepImg = (u) => web(u) || (typeof u === 'string' && u.startsWith('data:image/') && u.length < 60000) ? u : '';
    const likes = (_likesYou.likes || []).slice(0, 20).map(l => ({ id: l.id, name: l.name, age: l.age, image: keepImg(l.image), superlike: Boolean(l.superlike), note: String(l.note || '').slice(0, 200) }));
    localStorage.setItem(key, JSON.stringify({ count: _likesYou.count, locked: _likesYou.locked, likes }));
  } catch (_) {}
}
async function refreshLikesYou() {
  const isDemo = String(currentUser?.id || '').startsWith('demo_guest_');
  if (isDemo) { renderLikesYou(); return; }
  if (!_likesYou.count && !(_likesYou.likes || []).length) { restoreLikesYou(); renderLikesYou(); }
  if (_likesYouLoading || typeof fbAuth === 'undefined' || !fbAuth || typeof BACKEND_URL === 'undefined') return;
  _likesYouLoading = (async () => {
    try {
      const headers = await getBackendAuthHeaders(); // waits for the session on a cold start
      const res = await fetch(`${BACKEND_URL}/likes/received`, { headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const next = { count: data.count || 0, locked: Boolean(data.locked), likes: data.likes || [] };
        const changed = JSON.stringify(next) !== JSON.stringify(_likesYou);
        _likesYou = next;
        saveLikesYou();
        if (changed) renderLikesYou();
      }
    } catch (_) {} finally { _likesYouLoading = null; }
  })();
}
window.refreshLikesYou = refreshLikesYou;

function renderLikesYou() {
  const section = document.getElementById('likesYouSection');
  const row = document.getElementById('likesYouRow');
  const countEl = document.getElementById('likesYouCount');
  if (!section || !row) return;
  const { count, locked, likes } = _likesYou;
  section.style.display = count > 0 ? '' : 'none';
  if (countEl) countEl.textContent = String(count);
  if (!count) { row.innerHTML = ''; return; }
  if (locked) {
    // No faces without Gold: blurred shapes, the number, and the way to see them.
    const n = Math.min(count, 4);
    row.innerHTML = `<button type="button" class="likes-locked" onclick="openPaywall('likes_you')">
      <span class="likes-locked-stack" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<span class="likes-ghost" style="--i:${i}">${svgIcon('heart')}</span>`).join('')}</span>
      <span class="likes-locked-text"><b>${count} ${count === 1 ? 'person likes' : 'people like'} you</b><span>See who with Gold</span></span>
      ${svgIcon('chevron-right')}
    </button>`;
    return;
  }
  row.innerHTML = likes.map(l => `<button type="button" class="like-tile" role="listitem" data-uid="${escHtml(l.id)}" aria-label="${escHtml(l.name)}${l.age ? ', ' + l.age : ''} liked you">
      ${l.image ? `<img src="${escHtml(mediaUrl(l.image, 'thumb'))}" alt="" decoding="async">` : `<span class="like-tile-initial" aria-hidden="true">${escHtml(String(l.name || '?').trim().charAt(0).toUpperCase() || '?')}</span>`}
      ${l.superlike ? `<span class="like-tile-star">${svgIcon('star')}</span>` : ''}
      <span class="like-tile-name">${escHtml(l.name)}${l.age ? ', ' + l.age : ''}</span>
      ${l.note ? `<span class="like-tile-note">“${escHtml(l.note)}”</span>` : ''}
    </button>`).join('');
  row.querySelectorAll('.like-tile').forEach(b => b.addEventListener('click', () => openLikerProfile(b.dataset.uid)));
}

function openLikerProfile(uid) {
  const l = (_likesYou.likes || []).find(x => x.id === uid);
  if (!l) return;
  const profile = { id: l.id, name: l.name, age: l.age, image: l.image, photos: l.photos, bio: l.bio, tags: l.tags, city: l.city, isRealUser: true, likedYou: true };
  if (typeof openProfileDetailSheet === 'function') openProfileDetailSheet(uid, null, { likerId: uid, profile });
}

// ---------- Today's picks ----------
// Up to five people chosen once a day from who Discover has for you, most in common first.
// The set stays the same all day (so it is worth coming back to) and is chosen again the next
// day. People you already liked, passed, matched or blocked drop out of it.
const DAILY_PICKS_KEY = 'hmbs_daily_picks';
const DAILY_PICKS_MAX = 5;

function dailyPicksDay(now = new Date()) {
  const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, '0'), d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// A steady tie-breaker: the same person gets the same small bump all day, a different one tomorrow.
function dailyPickJitter(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 1000) / 1000;
}

function dailyPickOwner() {
  return (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || currentUser?.uid || 'guest';
}

function loadDailyPicks() {
  try {
    const saved = JSON.parse(localStorage.getItem(DAILY_PICKS_KEY) || 'null');
    if (saved && saved.owner === dailyPickOwner() && saved.day === dailyPicksDay() && Array.isArray(saved.ids)) return saved;
  } catch (_) {}
  return { owner: dailyPickOwner(), day: dailyPicksDay(), ids: [], snap: {} };
}

function saveDailyPicks(state) {
  try { localStorage.setItem(DAILY_PICKS_KEY, JSON.stringify(state)); } catch (_) {}
}

// Who can be a pick right now: real people Discover has for you, with a photo, not yet acted on.
function dailyPickCandidates() {
  const pool = [];
  const seen = new Set();
  const add = (list) => (Array.isArray(list) ? list : []).forEach(p => { if (p && p.id && !seen.has(p.id)) { seen.add(p.id); pool.push(p); } });
  add(typeof profileStack !== 'undefined' ? profileStack : []);
  add(window._masterDiscoveryPool);
  return pool.filter(p => !dailyPickTaken(p.id) && (p.image || (Array.isArray(p.photos) && p.photos[0])));
}

// Already you, matched, liked or passed, or blocked: not a pick any more.
function dailyPickTaken(id) {
  if (id === dailyPickOwner()) return true;
  if ((Array.isArray(matchedUsers) ? matchedUsers : []).some(u => u && u.id === id)) return true;
  if ((window._swipedProfileIds || new Set()).has(id)) return true;
  return typeof isContactBlocked === 'function' && !!isContactBlocked(id);
}

// Chooses today's set, keeps it for the day, and tops it up to five if Discover had fewer
// people when it was first chosen. Returns the picks still open, best first.
function computeDailyPicks() {
  const state = loadDailyPicks();
  const candidates = dailyPickCandidates();
  const byId = new Map(candidates.map(p => [p.id, p]));
  if (state.ids.length < DAILY_PICKS_MAX && candidates.length) {
    const ranked = candidates
      .filter(p => !state.ids.includes(p.id))
      .map(p => ({ p, score: calculateCompatibility(currentUser, p).rank + dailyPickJitter(`${state.day}:${state.owner}:${p.id}`) * 6 }))
      .sort((a, b) => b.score - a.score);
    for (const { p } of ranked) {
      if (state.ids.length >= DAILY_PICKS_MAX) break;
      state.ids.push(p.id);
    }
  }
  const out = [];
  for (const id of state.ids) {
    const p = byId.get(id);
    if (p) {
      const compat = calculateCompatibility(currentUser, p);
      state.snap[id] = { id, name: p.name || '', age: p.age || '', image: p.image || (Array.isArray(p.photos) ? p.photos[0] : '') || '', reason: compat.reasons[0] || '' };
      out.push({ profile: p, reason: state.snap[id].reason });
    } else if (!candidates.length && state.snap[id] && !dailyPickTaken(id)) {
      // Discover hasn't loaded yet: show what was chosen this morning until it does.
      out.push({ profile: { ...state.snap[id], isRealUser: true }, reason: state.snap[id].reason });
    }
  }
  saveDailyPicks(state);
  return out;
}

function renderDailyPicks() {
  const section = document.getElementById('dailyPicksSection');
  const row = document.getElementById('dailyPicksRow');
  if (!section || !row) return;
  let picks = [];
  try { picks = computeDailyPicks(); } catch (err) { console.warn('Daily picks:', err); }
  section.style.display = picks.length ? '' : 'none';
  window._dailyPicks = picks;
  if (!picks.length) { row.innerHTML = ''; return; }
  row.innerHTML = picks.map(({ profile: p, reason }) => {
    const img = p.image || (Array.isArray(p.photos) ? p.photos[0] : '');
    const label = `${p.name || 'Someone'}${p.age ? ', ' + p.age : ''}`;
    return `<button type="button" class="like-tile pick-tile" role="listitem" data-uid="${escHtml(p.id)}" aria-label="${escHtml(label)}${reason ? '. ' + escHtml(reason) : ''}">
      ${img ? `<img src="${escHtml(mediaUrl(img, 'thumb'))}" alt="" decoding="async" loading="lazy">` : `<span class="like-tile-initial" aria-hidden="true">${escHtml(String(p.name || '?').trim().charAt(0).toUpperCase() || '?')}</span>`}
      ${(p.isVerified || p.verified) ? `<span class="like-tile-star pick-tile-verified">${svgIcon('badge-check')}</span>` : ''}
      ${reason ? `<span class="pick-tile-reason">${escHtml(reason)}</span>` : ''}
      <span class="like-tile-name">${escHtml(label)}</span>
    </button>`;
  }).join('');
  row.querySelectorAll('.pick-tile').forEach(b => b.addEventListener('click', () => openDailyPick(b.dataset.uid)));
}
window.renderDailyPicks = renderDailyPicks;

function openDailyPick(uid) {
  const pick = (window._dailyPicks || []).find(x => x.profile.id === uid);
  if (!pick || typeof openProfileDetailSheet !== 'function') return;
  openProfileDetailSheet(uid, null, { profile: pick.profile });
}
window.openDailyPick = openDailyPick;

// Like back = match straight away; pass = they leave the list.
async function answerLiker(uid, like) {
  const l = (_likesYou.likes || []).find(x => x.id === uid);
  _likesYou.likes = (_likesYou.likes || []).filter(x => x.id !== uid);
  _likesYou.count = Math.max(0, (_likesYou.count || 1) - 1);
  renderLikesYou();
  if (typeof recordSwipeInBackend !== 'function') return;
  const result = await recordSwipeInBackend(uid, like ? 'like' : 'pass');
  if (!result || !result.success) {
    // Not saved: put them back in the list.
    if (l && !(_likesYou.likes || []).some(x => x.id === uid)) {
      _likesYou.likes = [l, ...(_likesYou.likes || [])];
      _likesYou.count = (_likesYou.count || 0) + 1;
      renderLikesYou();
    }
    if (result && result.limited) setTimeout(() => openPaywall('swipe_limit'), 300);
    return;
  }
  if (like && result.matched && l) {
    const profile = { id: l.id, name: l.name, age: l.age, image: l.image, photos: l.photos, bio: l.bio, tags: l.tags, isRealUser: true };
    triggerMatchPopup(profile);
    fbAuth.currentUser.getIdToken().then(token => fetch(BACKEND_URL + '/fcm/new-match', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ matchedUserId: l.id, matchedUserName: l.name || 'your new match' })
    })).catch(() => {});
  }
}
window.answerLiker = answerLiker;

// ---------- Boost (Gold and Platinum, once a week) ----------
let _boostTimer = null;
function renderBoostButton() {
  const btn = document.getElementById('boostHeaderBtn');
  const left = document.getElementById('boostTimeLeft');
  if (!btn) return;
  const until = Number(appState.boostedUntil || 0);
  const active = until > Date.now();
  btn.classList.toggle('is-active', active);
  if (left) left.textContent = active ? `${Math.ceil((until - Date.now()) / 60000)}m` : '';
  btn.setAttribute('aria-label', active ? `Boost on, ${Math.ceil((until - Date.now()) / 60000)} minutes left` : 'Boost your profile');
  clearTimeout(_boostTimer);
  if (active) _boostTimer = setTimeout(renderBoostButton, 30000);
}
window.renderBoostButton = renderBoostButton;

async function startBoost() {
  if (!hasVipLevel('gold')) { openPaywall('boost'); return; }
  const until = Number(appState.boostedUntil || 0);
  if (until > Date.now()) { showToast(`Boost is on: ${Math.ceil((until - Date.now()) / 60000)} minutes left.`, 'info'); return; }
  const ok = await confirmDialog({ title: 'Boost your profile?', message: 'For the next 30 minutes you’ll be shown first in Discover. You get one Boost every week.', confirmLabel: 'Boost now', cancelLabel: 'Not now' });
  if (!ok) return;
  try {
    const headers = await getBackendAuthHeaders();
    const res = await fetch(`${BACKEND_URL}/boost`, { method: 'POST', headers, body: '{}' });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      appState.boostedUntil = data.boostedUntil;
      renderBoostButton();
      showToast('Boost is on for 30 minutes.', 'success');
    } else if (data.code === 'boost_used' && data.nextBoostAt) {
      const d = new Date(data.nextBoostAt);
      showToast(`You’ve used this week’s Boost. Next one: ${d.toLocaleDateString(undefined, { weekday: 'long' })}.`, 'info');
    } else {
      showToast(data.error || 'Could not start the Boost. Please try again.', 'error');
    }
  } catch (_) {
    showToast('Could not start the Boost. Check your connection.', 'error');
  }
}
window.startBoost = startBoost;

// ---------- Like with a note (Platinum) ----------
async function likeWithNote(profileId) {
  if (!hasVipLevel('platinum')) { openPaywall('note'); return; }
  const p = findKnownProfile(profileId) || {};
  document.getElementById('likeNoteSheet')?.remove();
  const ov = document.createElement('div');
  ov.id = 'likeNoteSheet';
  ov.className = 'sheet-overlay open';
  ov.style.display = 'flex';
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="likeNoteTitle">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="sheet-head"><h2 class="sheet-title" id="likeNoteTitle">Like ${escHtml(p.name || 'them')} with a note</h2></div>
      <div class="sheet-body">
        <p class="field-hint">They’ll see your note before you match, and your like is shown first.</p>
        <textarea class="input like-note-input" id="likeNoteInput" maxlength="140" rows="3" placeholder="Say something nice…"></textarea>
        <div class="like-note-count"><span id="likeNoteCount">0</span>/140</div>
      </div>
      <div class="sheet-foot"><button type="button" class="btn btn-secondary" data-act="cancel">Cancel</button><button type="button" class="btn btn-primary" data-act="send">Send like</button></div>
    </div>`;
  const input = ov.querySelector('#likeNoteInput');
  input.addEventListener('input', () => { ov.querySelector('#likeNoteCount').textContent = String(input.value.length); });
  const close = () => ov.remove();
  ov.addEventListener('click', async (e) => {
    if (e.target === ov || e.target.closest('[data-act="cancel"]')) { close(); return; }
    if (!e.target.closest('[data-act="send"]')) return;
    const note = input.value.trim();
    if (!note) { input.focus(); return; }
    close();
    if (typeof closeProfileDetailSheet === 'function') { try { closeProfileDetailSheet(); } catch (_) {} }
    // The note goes with a like for THIS person. Only swipe the top card when it's them;
    // from Today's picks or search, like them directly.
    const top = Array.isArray(profileStack) ? profileStack[0] : null;
    if (top && top.id === profileId && appState.activeCard && typeof triggerManualSwipe === 'function') {
      window._pendingLikeNote = { profileId, note };
      triggerManualSwipe('right');
    } else if (p && p.id) {
      likeOrPassDirectly(p, 'like', note);
    }
  });
  (document.querySelector('.app-shell') || document.body).appendChild(ov);
  dialogOpened(ov, { close }); // Back closes it
  setTimeout(() => input.focus(), 120);
}
window.likeWithNote = likeWithNote;

// A profile we already have on this phone: Discover, the open profile sheet, Today's picks, demo data.
function findKnownProfile(id) {
  if (!id) return null;
  const inStack = Array.isArray(profileStack) ? profileStack.find(x => x && x.id === id) : null;
  if (inStack) return inStack;
  if (appState.activeDetailProfile && appState.activeDetailProfile.id === id) return appState.activeDetailProfile;
  const pick = (window._dailyPicks || []).find(x => x && x.profile && x.profile.id === id);
  if (pick) return pick.profile;
  const pool = (window._masterDiscoveryPool || []).find(x => x && x.id === id);
  if (pool) return pool;
  return (typeof PROFILES_DATA !== 'undefined' && PROFILES_DATA.find(x => x.id === id)) || null;
}

function triggerSuperLike() {
  if (!appState.isVip) {
    openPaywall('super_like');
    return;
  }
  triggerManualSwipe('right');
}

function closePaywall() {
  const modal = document.getElementById('paywallModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.style.display = 'none';
  dialogClosed(modal);
}

function selectPricingTier(n) {
  appState.selectedPricingTier = [1, 2, 3].includes(Number(n)) ? Number(n) : 2;
  const plan = PAYWALL_PLANS[_planId()] || PAYWALL_PLANS[2];

  [1, 2, 3].forEach((i) => {
    const card = document.getElementById(`pricingCard${i}`);
    if (!card) return;
    const on = i === appState.selectedPricingTier;
    card.classList.toggle('is-selected', on);
    card.setAttribute('aria-checked', String(on));
  });

  const ctaEl = document.getElementById('paywallCtaLabel');
  if (ctaEl) {
    const play = playBillingAvailable() ? playPlanFor(appState.selectedVipLevel || 'gold', appState.selectedPricingTier) : null;
    ctaEl.textContent = playBillingAvailable() ? `Continue${play ? ' · ' + play.price : ''} with Google Play` : `Pay ${plan.label} with Paystack`;
  }
}

function simulatePurchase() {
  // The Play Store app must sell memberships through Google Play; the website keeps Paystack.
  if (playBillingAvailable()) { buyWithGooglePlay(); return; }
  const btn = document.getElementById('paywallCta');
  const label = document.getElementById('paywallCtaLabel');
  const tier = PAYWALL_PLANS[_planId()] ? _planId() : 2;
  const { price, name } = PAYWALL_PLANS[tier];
  const resetCta = () => { selectPricingTier(appState.selectedPricingTier); if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); } };

  if (typeof triggerPaystackPayment === "function") {
    triggerPaystackPayment(name, price, async (response) => {
      // Paystack's popup saying "success" is just JS running in this
      // browser — it proves nothing by itself. Don't grant VIP until the
      // backend has independently confirmed the payment with Paystack.
      if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
      if (label) { label.textContent = 'Confirming payment…'; }

      const result = await verifyPaymentOnBackend(response.reference, tier);

      resetCta();
      if (result.success) {
        appState.vipLevel = appState.selectedVipLevel || 'gold';
        completeVipUpgrade();
      }
    });
  } else {
    resetCta();
    showToast('Payment service is unavailable. Please try again.', 'error');
  }
}

// ---------- Google Play billing (the Play Store app) ----------
// Plans are Play subscriptions: hookme_plus / hookme_gold / hookme_platinum, each with the base
// plans weekly, monthly and quarterly. The backend checks every purchase with Google before
// granting it (/play/verify); the app never decides who is a member.
const PLAY_PRODUCT_FOR = { plus: 'hookme_plus', gold: 'hookme_gold', platinum: 'hookme_platinum' };
const PLAY_BASE_PLAN_FOR = { 1: 'weekly', 2: 'monthly', 3: 'quarterly' };
let _playProducts = null;
function playBillingAvailable() { return Boolean(nativePlugin('HookBilling')); }
async function loadPlayProducts() {
  if (_playProducts) return _playProducts;
  const r = await nativePlugin('HookBilling').getProducts({ ids: Object.values(PLAY_PRODUCT_FOR) });
  const out = {};
  (r && r.products || []).forEach(p => { out[p.productId] = p; });
  _playProducts = out;
  return out;
}
function playPlanFor(level, tier) {
  const p = _playProducts && _playProducts[PLAY_PRODUCT_FOR[level]];
  return (p && (p.plans || []).find(x => x.basePlanId === PLAY_BASE_PLAN_FOR[tier])) || null;
}
async function _sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function verifyPlayPurchase(productId, purchaseToken) {
  const headers = await getBackendAuthHeaders();
  const res = await fetch(`${BACKEND_URL}/play/verify`, { method: 'POST', headers, body: JSON.stringify({ productId, purchaseToken }) });
  return res.json().catch(() => ({}));
}
function _applyPlayResult(r) {
  if (!r || !r.success || !r.level) return false;
  appState.isVip = true;
  appState.vipLevel = r.level;
  if (typeof currentUser !== 'undefined' && currentUser) { currentUser.isVip = true; currentUser.vipLevel = r.level; }
  return true;
}
async function buyWithGooglePlay() {
  const btn = document.getElementById('paywallCta');
  const label = document.getElementById('paywallCtaLabel');
  const reset = () => { selectPricingTier(appState.selectedPricingTier || 2); if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); } };
  const uid = fbAuth?.currentUser?.uid;
  if (!uid) { showToast('Sign in to get a membership.', 'info'); return; }
  const level = appState.selectedVipLevel || 'gold';
  if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
  try {
    await loadPlayProducts();
    const plan = playPlanFor(level, appState.selectedPricingTier || 2);
    if (!plan) { showToast('This plan isn’t available on Google Play yet.', 'error'); return; }
    const p = await nativePlugin('HookBilling').purchase({ productId: PLAY_PRODUCT_FOR[level], offerToken: plan.offerToken, accountId: await _sha256Hex(uid) });
    if (p.state === 'pending') { showToast('Payment pending. Your membership starts as soon as Google Play confirms it.', 'info', 6000); return; }
    if (label) label.textContent = 'Confirming with Google Play…';
    const r = await verifyPlayPurchase(p.productId, p.purchaseToken);
    if (_applyPlayResult(r)) completeVipUpgrade();
    else showToast('Google Play hasn’t confirmed the payment yet. If you were charged, it will turn on shortly.', 'error', 6000);
  } catch (e) {
    const code = e && (e.code || e.message);
    if (code === 'CANCELLED' || code === 'cancelled') return;
    if (code === 'ALREADY_OWNED') { await restorePlayPurchases(true); return; }
    showToast('Couldn’t complete the purchase. Please try again.', 'error');
  } finally { reset(); }
}
// On start (and when a pending payment completes): memberships this Google account already has,
// e.g. on a new phone or after a renewal, are checked with the backend and switched on.
async function restorePlayPurchases(announce) {
  if (!playBillingAvailable() || !fbAuth?.currentUser) return;
  try {
    const r = await nativePlugin('HookBilling').queryActive();
    let any = false;
    for (const p of (r && r.purchases) || []) {
      if (p.state !== 'purchased') continue;
      if (_applyPlayResult(await verifyPlayPurchase(p.productId, p.purchaseToken))) any = true;
    }
    if (any) { applyVipUI(); saveToStorage(); if (announce) completeVipUpgrade(); }
  } catch (_) {}
}
(function watchPlayPurchases() {
  const hook = nativePlugin('HookBilling');
  if (!hook || typeof hook.addListener !== 'function') return;
  hook.addListener('purchaseUpdated', async (p) => {
    if (p && p.state === 'purchased' && _applyPlayResult(await verifyPlayPurchase(p.productId, p.purchaseToken))) completeVipUpgrade();
  });
})();
window.restorePlayPurchases = restorePlayPurchases;

function completeVipUpgrade() {
  appState.isVip = true;
  applyVipUI();
  saveToStorage();
  closePaywall();

  showToast(`${VIP_LEVEL_TITLE[vipLevel() || 'gold']} is active.`, 'success');
  refreshLikesYou();

  // Persistent VIP state is granted by the backend after verified payment.

  updateMatchesNotificationBadge();
  renderMatchesView();
  renderProfileScreen();
  renderSettingsScreen();
  saveToStorage();
}

function applyVipUI() {
  const isVip = Boolean(appState.isVip);

  // 1. Header VIP badge
  const vipBadge = document.getElementById('headerVipBadge');
  if (vipBadge) vipBadge.style.display = isVip ? 'inline-flex' : 'none';

  // 2. Profile avatar VIP halo ring
  const profileAvatar = document.getElementById('profileAvatar');
  if (profileAvatar) profileAvatar.classList.toggle('vip', isVip);

  // 3. Profile Screen VIP badge
  const profileVipBadge = document.getElementById('profileVipBadge');
  if (profileVipBadge) {
    profileVipBadge.style.display = isVip ? 'inline-flex' : 'none';
    setVipBadgeLabel(profileVipBadge);
  }

  // 4. Badges (Rewind & AI count show infinity for VIP)
  updateLimitBadges();

  // 5. Hide discovery ads for VIP
  const discoveryAd = document.getElementById('discoveryAd');
  if (discoveryAd) discoveryAd.style.display = 'none';

  // 6. Boost button state
  const boostBtn = document.getElementById('boostBtn');
  if (boostBtn && isVip) {
    boostBtn.title = 'Profile Boost (VIP Unlimited)';
  }

}

function updateLimitBadges() {
  const isVip = Boolean(appState.isVip);
  const setBadge = (id, remaining) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = isVip ? '∞' : String(remaining);
    el.style.background = '';
    el.classList.toggle('is-empty', !isVip && remaining <= 0);
  };
  // Signed in, the server's numbers count: a free rewind each day, unlimited on any paid level.
  const rw = appState.rewindsAllowance;
  if (rw && isRealUserLoggedIn()) {
    const el = document.getElementById('rewindBadge');
    if (el) { el.textContent = rw.unlimited ? '∞' : String(rw.left); el.style.background = ''; el.classList.toggle('is-empty', !rw.unlimited && rw.left <= 0); }
  } else {
    setBadge('rewindBadge', appState.freeRewinds);
  }
  setBadge('aiLimitBadge', appState.freeAiGens);
  const sb = document.getElementById('superLikeBadge');
  const sBtn = document.getElementById('superLikeBtn');
  const left = appState.superLikesLeft;
  if (sb) {
    sb.hidden = typeof left !== 'number';
    if (typeof left === 'number') { sb.textContent = String(left); sb.classList.toggle('is-empty', left <= 0); }
  }
  if (sBtn) {
    sBtn.classList.toggle('is-out', left === 0);
    sBtn.setAttribute('aria-label', typeof left === 'number' ? `Super Like this profile (${left} left this week)` : 'Super Like this profile');
  }
}

// ==========================================================
// UTILITIES
// ==========================================================

let _toastTimer = null;
const TOAST_ICONS = {
  success: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  neutral: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  info: '<path d="M12 11v6"/><path d="M12 7.2v.1"/>',
  warning: '<path d="M12 7v6.5"/><path d="M12 17.2v.1"/>',
  error: '<path d="M7.5 7.5l9 9"/><path d="M16.5 7.5l-9 9"/>'
};

function hideToast() {
  const toast = document.getElementById('toastNotification');
  if (_toastTimer) { clearTimeout(_toastTimer); _toastTimer = null; }
  if (!toast || !toast.classList.contains('visible')) return;
  toast.classList.add('leaving');
  toast.classList.remove('visible');
  toast.style.transform = '';
  toast.style.opacity = '';
}
window.hideToast = hideToast;

function _wireToastGestures(toast) {
  let startY = null, dy = 0;
  toast.addEventListener('pointerdown', (e) => {
    startY = e.clientY; dy = 0;
    toast.classList.add('dragging');
    if (_toastTimer) clearTimeout(_toastTimer);
    try { toast.setPointerCapture(e.pointerId); } catch (_) {}
  });
  toast.addEventListener('pointermove', (e) => {
    if (startY === null) return;
    dy = Math.min(0, e.clientY - startY) + Math.max(0, e.clientY - startY) * 0.15;
    toast.style.transform = `translate(-50%, ${dy}px)`;
    toast.style.opacity = String(Math.max(0, 1 + Math.min(0, dy) / 70));
  });
  const end = () => {
    if (startY === null) return;
    startY = null;
    toast.classList.remove('dragging');
    // A tap or an upward flick dismisses; a small wobble snaps back and keeps it a little longer.
    if (Math.abs(dy) < 6 || dy < -24) { hideToast(); return; }
    toast.style.transform = ''; toast.style.opacity = '';
    _toastTimer = setTimeout(hideToast, 1800);
  };
  toast.addEventListener('pointerup', end);
  toast.addEventListener('pointercancel', end);
}

function showToast(msg, type = 'gold') {
  let toast = document.getElementById('toastNotification');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toastNotification';
    // The app's logo, like WhatsApp's banner, with a small badge for the kind of message.
    toast.innerHTML = '<span class="toast-icon" aria-hidden="true"><img class="toast-logo" src="/icons/icon-192.png" alt=""><span class="toast-badge"><svg viewBox="0 0 24 24"></svg></span></span><span class="toast-text"></span>';
    (document.querySelector('.app-shell') || document.body).appendChild(toast);
    _wireToastGestures(toast);
  }

  // "gold" is the legacy default name for a neutral/positive toast.
  const kind = ['error', 'info', 'success', 'warning'].includes(type) ? type : 'neutral';
  toast.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  toast.setAttribute('aria-live', kind === 'error' ? 'assertive' : 'polite');
  toast.className = `toast-notification toast-${kind}`;
  toast.style.cssText = '';
  toast.querySelector('.toast-icon svg').innerHTML = TOAST_ICONS[kind];
  toast.querySelector('.toast-text').textContent = String(msg ?? '').trim();

  if (_toastTimer) clearTimeout(_toastTimer);
  // Force a reflow so the entrance animation replays when toasts follow each other.
  void toast.offsetWidth;
  toast.classList.add('visible');
  const words = String(msg ?? '').split(/\s+/).length;
  const ms = Math.min(6000, Math.max(kind === 'error' ? 4000 : 2400, 1400 + words * 220));
  _toastTimer = setTimeout(hideToast, ms);
}

// One clear sentence for a video that could not be sent.
function videoUploadProblem() {
  const err = window._lastMediaUploadError || '';
  if (err === 'too_big') return 'Videos up to 10 MB can be sent. Try a shorter clip.';
  if (!window._backendMediaUpload && window._firebaseStorageDisabled) return 'Sending videos isn’t switched on yet.';
  return 'The video couldn’t be sent. Check your connection and try again.';
}

// Video thumbnails. Cloudinary makes a real first-frame picture; for other links, a transparent
// poster hides the WebView's grey placeholder and "#t=0.1" asks for the first frame instead.
const BLANK_POSTER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function videoPosterFor(url) {
  const u = String(url || '');
  const m = u.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(.+?)(\.[a-z0-9]+)?(\?.*)?$/i);
  return m ? `${m[1]}so_0,w_480,c_limit,q_auto/${m[2]}.jpg` : BLANK_POSTER;
}
function videoFrameSrc(url) {
  const u = String(url || '');
  if (!u || u.includes('#') || /^https:\/\/res\.cloudinary\.com\//i.test(u)) return u;
  return u + '#t=0.1';
}
window.videoPosterFor = videoPosterFor;

function delay(ms) {
  return new Promise(res => setTimeout(res, ms));
}

// Escapes text for use in HTML text AND double/single-quoted attribute values.
// (The previous version left quotes alone, so a name containing " could break out of alt="...".)
function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeCssUrl(value) {
  return String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r|\n/g, '');
}

// ==========================================================
// SIGNUP SUCCESS SCREEN
// ==========================================================

function handleSignupComplete() {
  showScreen('discovery');
}

// ==========================================================
// TOP PICKS / STORIES ROW
// ==========================================================

const STORY_DATA = [
  {
    id: 's1', name: 'Zainab', age: 22, location: 'Victoria Island, 3 km',
    bio: 'Architecture student & sunset lover. Coffee date or gallery hopping?',
    tags: ['Architecture 🏛️', 'Coffee ☕', 'Art 🎨'],
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=85',
    thumb: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80'
  },
  {
    id: 's2', name: 'Amara', age: 24, location: 'Lekki Phase 1, 7 km',
    bio: 'Fashion label designer. Let\'s find the best pancake spot in Lagos.',
    tags: ['Fashion 👗', 'Aesthetics 📸', 'Brunch 🥂'],
    image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=85',
    thumb: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80'
  },
  {
    id: 's3', name: 'Sade', age: 23, location: 'Ikoyi, 18 km',
    bio: 'Bookworm & content designer. Looking for honest connections only.',
    tags: ['Books 📚', 'Nature 🌿', 'Music 🎧'],
    image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=85',
    thumb: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80'
  },
  {
    id: 's4', name: 'Chidi', age: 27, location: 'Marina, 5 km',
    bio: 'Art gallery host. If you love fitness and museum date nights, let\'s connect.',
    tags: ['Fitness 💪', 'Art 🎨', 'Business 📈'],
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=85',
    thumb: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80'
  },
  {
    id: 's5', name: 'Tunde', age: 25, location: 'Ibadan, 12 km',
    bio: 'Software developer by day, PS5 legend by night. Looking for cool lounge vibes.',
    tags: ['Gamer 🎮', 'Tech 💻', 'Foodie 🍕'],
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=85',
    thumb: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80'
  },
  {
    id: 's6', name: 'Kemi', age: 24, location: 'Surulere, 4 km',
    bio: 'Let\'s explore Lagos galleries. Ready for adventures & good vibes ✨',
    tags: ['Brunch 🥞', 'Travel ✈️', 'Vibes ⚡'],
    image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=85',
    thumb: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=150&q=80'
  }
];

let seenStories = new Set();
let currentStoryIndex = 0;
let storyTimer = null;
let _viewingUserStory = false;
let communityStories = [];

function getAllCommunityStories() {
  const combined = [];
  const seenIds = new Set();
  const nowMs = Date.now();

  // Stories only from real users fetched via Firestore (real matched/chatting users)
  (communityStories || []).forEach(s => {
    if (s && s.id && !seenIds.has(s.id)) {
      if (!s.expiresAt || s.expiresAt > nowMs) {
        seenIds.add(s.id);
        combined.push(s);
      }
    }
  });

  return combined;
}

function initCommunityStoriesListener() {
  if (typeof listenToCommunityStories === 'function') {
    listenToCommunityStories((stories) => {
      const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || currentUser?.uid || '';
      const list = Array.isArray(stories) ? stories : [];

      // Reconcile and purge any deleted or orphan stories owned by this user in Firestore
      if (myUid && typeof fbDb !== 'undefined' && fbDb) {
        const activeIds = new Set((userStories || []).map(s => s.id || s.docId).filter(Boolean));
        const activeMedia = new Set((userStories || []).map(s => s.image || s.video).filter(Boolean));
        const userExplicitlyCleared = localStorage.getItem('hmbs_user_stories_cleared') === 'true';

        list.forEach(s => {
          if (s.ownerId === myUid) {
            const existsLocally = activeIds.has(s.id) || activeMedia.has(s.image) || activeMedia.has(s.video);
            if (userExplicitlyCleared || !existsLocally) {
              console.log('Purging deleted/orphan status doc from Firestore:', s.id);
              fbDb.collection('stories').doc(s.id).delete().catch(() => {});
            }
          }
        });
      }

      communityStories = list.filter(s => {
        if (myUid && s.ownerId) {
          return s.ownerId !== myUid;
        }
        return true;
      });
      renderStoriesRow();

      // If viewing a community story that was just deleted from Firestore, close viewer
      const overlay = document.getElementById('storyViewerOverlay');
      if (overlay && overlay.style.display !== 'none' && !_viewingUserStory) {
        const all = getAllCommunityStories();
        if (all.length === 0 || !all[currentStoryIndex]) {
          closeStoryViewer();
        }
      }
    });
  }
}

function renderStoriesRow() {
  const scroll = document.getElementById('storiesScroll');
  if (!scroll) return;

  const isUploading = Boolean(window._isUploadingStory);
  const hasStory = (typeof userStories !== 'undefined' && Array.isArray(userStories) && userStories.length > 0);
  const myAvatar = currentUser.avatar || currentUser.image || '';

  const tile = ({ onclick, label, avatar, ring, extra = '', aria }) => `
    <button type="button" class="tile" role="listitem" onclick="${onclick}" aria-label="${escHtml(aria || label)}">
      <span class="tile-avatar ${ring}">
        ${avatar ? `<img src="${escHtml(mediaUrl(avatar, 'thumb'))}" alt="" loading="lazy">` : '<svg class="i" aria-hidden="true"><use href="#i-user"/></svg>'}
        ${extra}
      </span>
      <span class="tile-name">${escHtml(label)}</span>
    </button>`;

  let html = '';

  // 1. Your own status
  if (isUploading) {
    html += tile({ onclick: 'event.stopPropagation()', label: 'Sending…', avatar: myAvatar, ring: 'is-busy',
      extra: '<span class="tile-badge" aria-hidden="true"><svg class="i spin"><use href="#i-loader-circle"/></svg></span>' });
  } else if (hasStory) {
    html += tile({ onclick: 'viewYourStory(0)', label: 'Your status', avatar: myAvatar, ring: 'is-unseen',
      extra: '<span class="tile-badge" role="presentation" onclick="event.stopPropagation();openYourStoryUpload(event);" title="Add to your status"><svg class="i"><use href="#i-plus"/></svg></span>' });
  } else {
    html += tile({ onclick: 'openYourStoryUpload(event)', label: 'Add status', avatar: myAvatar, ring: 'is-empty',
      extra: '<span class="tile-badge" aria-hidden="true"><svg class="i"><use href="#i-plus"/></svg></span>' });
  }

  // 2. Other people's statuses (real, unexpired, from Firestore)
  html += getAllCommunityStories().map((s) => {
    const seen = seenStories.has(s.id);
    const avatar = s.avatar || s.thumb || s.image || '';
    const isVid = Boolean(s.isVideo || s.video);
    return tile({
      onclick: `viewStory(${escHtml(JSON.stringify(String(s.id)))})`,
      label: s.name || 'Member', avatar, ring: seen ? 'is-seen' : 'is-unseen',
      aria: `${s.name || 'Member'}'s status${isVid ? ' (video)' : ''}${seen ? ', viewed' : ''}`,
      extra: isVid ? '<span class="tile-badge tile-badge-media" aria-hidden="true"><svg class="i"><use href="#i-video"/></svg></span>' : ''
    });
  }).join('');

  scroll.innerHTML = html;
}

function viewYourStory(startIndex = 0) {
  if (!userStories || userStories.length === 0) {
    openYourStoryUpload();
    return;
  }
  _viewingUserStory = true;
  currentStoryIndex = Math.min(Math.max(0, startIndex), userStories.length - 1);
  showStoryAtIndex(currentStoryIndex);
}

function viewStory(storyId) {
  _viewingUserStory = false;
  const list = getAllCommunityStories();
  const idx = list.findIndex(s => s.id === storyId);
  if (idx === -1) return;
  currentStoryIndex = idx;
  showStoryAtIndex(currentStoryIndex);
}

let _storyPressStartTime = 0;
let _storyHoldTimer = null;

function showStoryAtIndex(idx) {
  const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || currentUser?.uid || '';
  const activeList = _viewingUserStory ? userStories : getAllCommunityStories();

  if (!activeList || activeList.length === 0 || idx < 0 || idx >= activeList.length) {
    closeStoryViewer();
    return;
  }

  currentStoryIndex = idx;
  const story = activeList[currentStoryIndex];

  // Airtight ownership verification
  const isOwn = Boolean(
    _viewingUserStory ||
    story?.isUserStory ||
    (story && story.ownerId && myUid && String(story.ownerId) === String(myUid))
  );

  if (!isOwn) seenStories.add(story.id);
  renderStoriesRow();

  const overlay = document.getElementById('storyViewerOverlay');
  const bgImg = document.getElementById('storyBgImg');
  const storyVid = document.getElementById('storyVideo');
  const avatar = document.getElementById('storyUserAvatar');
  const nameEl = document.getElementById('storyUserName');
  const ageEl = document.getElementById('storyUserAge');
  const locEl = document.getElementById('storyUserLoc');
  const captionEl = document.getElementById('storyBioText');
  const captionOverlay = document.getElementById('storyCaptionOverlay');
  const inputEl = document.getElementById('storyMsgInput');
  const deleteBtn = document.getElementById('storyDeleteBtn');
  const addMoreBtn = document.getElementById('storyAddMoreBtn');
  const ownActionBar = document.getElementById('storyOwnActionBar');
  const commActionRow = document.getElementById('storyCommunityActionRow');

  if (ownActionBar) ownActionBar.style.setProperty('display', isOwn ? 'flex' : 'none', 'important');
  if (commActionRow) commActionRow.style.setProperty('display', isOwn ? 'none' : 'flex', 'important');
  if (deleteBtn) deleteBtn.style.setProperty('display', isOwn ? 'flex' : 'none', 'important');
  if (addMoreBtn) addMoreBtn.style.setProperty('display', isOwn ? 'flex' : 'none', 'important');

  // Handle Photo vs Video Story
  const isVideoStory = Boolean(story.video || story.isVideo);
  if (isVideoStory) {
    if (bgImg) bgImg.style.display = 'none';
    if (storyVid) {
      storyVid.style.display = 'block';
      storyVid.src = mediaUrl(story.video || story.image, 'video');
      storyVid.currentTime = 0;
      storyVid.play().catch(() => {
        storyVid.muted = true;
        storyVid.play().catch(() => {});
      });
      storyVid.onended = () => {
        nextStory();
      };
      storyVid.onloadedmetadata = () => {
        clearTimeout(storyTimer);
        const durationSec = Math.min(30, Math.max(5, storyVid.duration || 6));
        storyTimer = setTimeout(() => { nextStory(); }, durationSec * 1000);
      };
    }
  } else {
    if (storyVid) {
      storyVid.pause();
      storyVid.src = '';
      storyVid.style.display = 'none';
    }
    if (bgImg) {
      bgImg.style.display = 'block';
      bgImg.style.backgroundImage = `url('${safeCssUrl(mediaUrl(story.image, 'card'))}')`;
      bgImg.classList.remove('nsfw-blurred', 'nsfw-checking');
      bgImg.parentElement?.querySelectorAll(':scope > .nsfw-cover').forEach(c => c.remove());
      if (!isOwn && story.image && nsfwBlurEnabled()) {
        const cached = nsfwCachedScore(story.image);
        if (cached !== null) { if (cached >= NSFW_BLUR_AT) _blurBox(bgImg, story.image); }
        else {
          bgImg.classList.add('nsfw-checking');
          const shown = story.image;
          nsfwScore(shown).then(sc => { if (bgImg.style.backgroundImage.includes(shown) && sc >= NSFW_BLUR_AT) _blurBox(bgImg, shown); else bgImg.classList.remove('nsfw-checking'); })
            .catch(() => bgImg.classList.remove('nsfw-checking'));
        }
      }
    }
  }

  if (overlay) {
    overlay.style.display = 'flex';
    overlay.classList.remove('story-paused');

    // Attach gestures & tap-and-hold pause
    if (!overlay._gesturesBound) {
      overlay._gesturesBound = true;

      // Tap-and-hold pause listener
      overlay.addEventListener('pointerdown', (e) => {
        if (e.target.closest('input, button, textarea, a, .story-bottom-area, .story-top-bar')) return;
        _storyPressStartTime = Date.now();
        clearTimeout(_storyHoldTimer);
        _storyHoldTimer = setTimeout(() => {
          overlay.classList.add('story-paused');
          clearTimeout(storyTimer);
          const v = document.getElementById('storyVideo');
          if (v && !v.paused) v.pause();
        }, 160);
      });

      const onPointerRelease = (e) => {
        if (!_storyPressStartTime) return;
        clearTimeout(_storyHoldTimer);
        const holdDuration = Date.now() - _storyPressStartTime;
        const wasPaused = overlay.classList.contains('story-paused');
        overlay.classList.remove('story-paused');
        _storyPressStartTime = 0;

        const v = document.getElementById('storyVideo');
        if (v && v.style.display !== 'none' && v.paused) {
          v.play().catch(() => {});
        }

        if (wasPaused || holdDuration >= 240) {
          // It was a pause hold — resume timer without navigating
          clearTimeout(storyTimer);
          storyTimer = setTimeout(() => { nextStory(); }, 5000);
        } else if (e.type === 'pointerup') {
          // Short tap: navigate left or right
          const rect = overlay.getBoundingClientRect();
          const clientX = e.clientX;
          if (clientX < rect.left + rect.width * 0.35) {
            prevStory();
          } else {
            nextStory();
          }
        }
      };

      overlay.addEventListener('pointerup', onPointerRelease);
      overlay.addEventListener('pointercancel', onPointerRelease);
      overlay.addEventListener('pointerleave', onPointerRelease);

      // Swipe down to dismiss
      let sY = 0;
      let sX = 0;
      let isSwipingDown = false;
      overlay.addEventListener('touchstart', (e) => {
        if (e.target.closest('input, button, textarea, a')) return;
        if (!e.touches || e.touches.length === 0) return;
        sY = e.touches[0].clientY;
        sX = e.touches[0].clientX;
        isSwipingDown = false;
      }, { passive: true });
      overlay.addEventListener('touchmove', (e) => {
        if (!sY || !e.touches || e.touches.length === 0) return;
        const dy = e.touches[0].clientY - sY;
        const dx = e.touches[0].clientX - sX;
        if (dy > 12 && Math.abs(dy) > Math.abs(dx) * 1.2) {
          isSwipingDown = true;
          overlay.style.transform = `translateY(${Math.min(180, dy)}px)`;
          overlay.style.opacity = `${Math.max(0.3, 1 - dy / 400)}`;
        }
      }, { passive: true });
      overlay.addEventListener('touchend', (e) => {
        if (isSwipingDown && e.changedTouches && e.changedTouches.length > 0) {
          const dy = e.changedTouches[0].clientY - sY;
          if (dy > 55) {
            closeStoryViewer();
          }
        }
        overlay.style.transform = '';
        overlay.style.opacity = '';
        isSwipingDown = false;
        sY = 0;
      }, { passive: true });
    }
  }

  // Auto advance after 6s (or video duration)
  clearTimeout(storyTimer);
  storyTimer = setTimeout(() => {
    nextStory();
  }, isVideoStory ? 9000 : 6000);
}

function nextStory(e) {
  if (e && e.stopPropagation) e.stopPropagation();
  clearTimeout(storyTimer);
  const activeList = _viewingUserStory ? userStories : getAllCommunityStories();
  if (currentStoryIndex < activeList.length - 1) {
    showStoryAtIndex(currentStoryIndex + 1);
  } else {
    closeStoryViewer();
  }
}

function prevStory(e) {
  if (e && e.stopPropagation) e.stopPropagation();
  clearTimeout(storyTimer);
  if (currentStoryIndex > 0) {
    showStoryAtIndex(currentStoryIndex - 1);
  } else {
    showStoryAtIndex(0);
  }
}

function closeStoryViewer() {
  clearTimeout(storyTimer);
  const overlay = document.getElementById('storyViewerOverlay');
  if (overlay) {
    overlay.classList.remove('story-paused');
    overlay.style.display = 'none';
  }
  const vid = document.getElementById('storyVideo');
  if (vid) {
    vid.pause();
    vid.src = '';
    vid.style.display = 'none';
  }
  _viewingUserStory = false;
}

async function deleteCurrentUserStory() {
  if (!(await confirmDialog({ title: 'Delete this status?', confirmLabel: 'Delete', danger: true }))) return;
  const activeList = _viewingUserStory ? userStories : getAllCommunityStories();
  const storyToDelete = activeList && activeList[currentStoryIndex];
  if (!storyToDelete) return;

  const storyId = storyToDelete.id || storyToDelete.docId;
  const mediaUrl = storyToDelete.image || storyToDelete.video;
  const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || currentUser?.uid || '';

  // 1. Remove from local userStories
  if (Array.isArray(userStories)) {
    userStories = userStories.filter(s => {
      if (storyId && (s.id === storyId || s.docId === storyId)) return false;
      if (mediaUrl && (s.image === mediaUrl || s.video === mediaUrl || s.mediaUrl === mediaUrl)) return false;
      return true;
    });
    if (userStories.length === 0) {
      try { localStorage.setItem('hmbs_user_stories_cleared', 'true'); } catch (_) {}
    }
    try {
      localStorage.setItem('hmbs_user_stories', JSON.stringify(userStories));
    } catch (_) {}
  }

  // 2. Remove from communityStories
  if (Array.isArray(communityStories)) {
    communityStories = communityStories.filter(s => {
      if (storyId && (s.id === storyId || s.docId === storyId)) return false;
      if (mediaUrl && (s.image === mediaUrl || s.video === mediaUrl || s.mediaUrl === mediaUrl)) return false;
      return true;
    });
  }

  // 3. Delete from Firestore with batch/orphan cleanup
  if (typeof deleteStoryFromFirestore === 'function') {
    deleteStoryFromFirestore(storyId, storyToDelete, userStories.length === 0).catch(() => {});
  } else if (typeof fbDb !== 'undefined' && fbDb) {
    if (storyId) {
      fbDb.collection('stories').doc(storyId).delete().catch(() => {});
    }
    if (myUid) {
      fbDb.collection('stories').where('ownerId', '==', myUid).get().then(snap => {
        snap.forEach(doc => {
          const d = doc.data() || {};
          if (userStories.length === 0 || doc.id === storyId || (mediaUrl && (d.mediaUrl === mediaUrl || d.image === mediaUrl))) {
            doc.ref.delete().catch(() => {});
          }
        });
      }).catch(() => {});
    }
  }

  renderStoriesRow();

  const nextList = _viewingUserStory ? userStories : getAllCommunityStories();
  if (nextList.length > 0) {
    currentStoryIndex = Math.min(currentStoryIndex, nextList.length - 1);
    showStoryAtIndex(currentStoryIndex);
  } else {
    closeStoryViewer();
  }
}

function sendStoryDirectMessage(story, replyText) {
  if (!story) return;
  const partnerId = story.ownerId || story.id || ('contact_' + (story.name || 'user').toLowerCase());
  const partnerName = story.name || 'Member';
  const partnerAvatar = story.thumb || story.image || '';

  // Ensure conversation exists
  let existingUser = matchedUsers.find(u => u.id === partnerId || u.name === partnerName);
  if (!existingUser) {
    existingUser = {
      id: partnerId,
      name: partnerName,
      age: story.age || '',
      bio: story.bio || '',
      image: partnerAvatar,
      tags: story.tags || [],
      distance: story.location || 'Lagos',
      isRealUser: Boolean(story.ownerId)
    };
    matchedUsers.unshift(existingUser);
  }

  if (!conversations[partnerId]) {
    conversations[partnerId] = { messages: [] };
  }

  const newMsg = {
    id: 'story_reply_' + Date.now(),
    sender: 'me',
    text: `Replied to your status: ${replyText}`,
    replyTo: {
      id: story.id,
      author: `${partnerName}'s Status`,
      text: replyText,
      imageUrl: story.thumb || story.image
    },
    read: true,
    timestamp: Date.now()
  };

  conversations[partnerId].messages.push(newMsg);
  movePartnerToTop(partnerId);
  renderConversationList();
  renderChatsInbox();
  saveToStorage();

  // A story reply is a chat message, so it must only be sent to an active mutual match.
  if (typeof sendRealtimeMessage === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    const matchId = [fbAuth.currentUser.uid, partnerId].sort().join('_');
    sendRealtimeMessage(matchId, `Replied to your status: ${replyText}`, false, '', '', {
      id: story.id,
      senderName: `${partnerName}'s Status`,
      text: replyText,
      imageUrl: story.thumb || story.image || ''
    }).then(delivered => {
      if (!delivered) {
        const idx = conversations[partnerId]?.messages?.findIndex(m => m.id === newMsg.id);
        if (idx !== undefined && idx >= 0) {
          conversations[partnerId].messages.splice(idx, 1);
          renderConversationList();
          renderChatsInbox();
          saveToStorage();
        }
        showToast('You can only reply to a status after you match.', 'error', 6000);
      }
    }).catch(() => {
      showToast('Status reply could not be delivered. Please try again.', 'error', 6000);
    });
  }
}

function likeStoryProfile() {
  const list = _viewingUserStory ? userStories : getAllCommunityStories();
  const story = list[currentStoryIndex];
  if (!story || likeStoryProfile._busy) return;

  sendStoryDirectMessage(story, '❤️');
  if (!motionAllowed()) { closeStoryViewer(); return; }
  // Let the heart fill before the status closes.
  likeStoryProfile._busy = true;
  playLiquidHeart(document.querySelector('.story-like-btn'));
  setTimeout(() => { likeStoryProfile._busy = false; closeStoryViewer(); }, 480);
}

function sendStoryReply() {
  const input = document.getElementById('storyMsgInput');
  if (!input) return;
  const val = input.value.trim();
  if (!val) return;
  input.value = '';

  const list = _viewingUserStory ? userStories : getAllCommunityStories();
  const story = list[currentStoryIndex];
  if (!story) return;

  sendStoryDirectMessage(story, val);
  showToast(`Reply sent to ${story.name}`, 'gold');
  closeStoryViewer();
}

function handleStoryKeydown(e) {
  if (e.key === 'Enter') sendStoryReply();
}

// ==========================================================
// CHAT TYPING INDICATOR
// ==========================================================

function showTypingIndicator() {
  const container = document.getElementById('chatMessages');
  if (!container || appState.isTypingVisible) return;
  appState.isTypingVisible = true;

  // Header status indicator
  const partnerId = appState.currentChatId;
  const partner = (typeof matchedUsers !== 'undefined' ? matchedUsers : []).find(u => u.id === partnerId) || (typeof PROFILES_DATA !== 'undefined' ? PROFILES_DATA : []).find(u => u.id === partnerId);
  const pName = partner ? partner.name : 'Match';
  const statusEl = document.getElementById('chatPartnerStatus');
  if (statusEl) {
    if (!statusEl.dataset.prevStatus) {
      statusEl.dataset.prevStatus = statusEl.textContent;
    }
    statusEl.textContent = `${pName} is typing...`;
    statusEl.style.color = 'var(--success)';
  }

  // Bubble in thread
  const typingEl = document.createElement('div');
  typingEl.id = 'typingIndicator';
  typingEl.className = 'msg-typing';
  typingEl.innerHTML = `
    <div class="typing-dot"></div>
    <div class="typing-dot"></div>
    <div class="typing-dot"></div>
  `;
  container.appendChild(typingEl);
  container.scrollTop = container.scrollHeight;
}

function removeTypingIndicator() {
  const el = document.getElementById('typingIndicator');
  if (el) el.remove();
  appState.isTypingVisible = false;

  const statusEl = document.getElementById('chatPartnerStatus');
  if (statusEl && statusEl.dataset.prevStatus) {
    statusEl.textContent = statusEl.dataset.prevStatus;
    statusEl.style.color = '';
    delete statusEl.dataset.prevStatus;
  }
}

// ==========================================================
// BOOST PROFILE
// ==========================================================





// ==========================================================
// REPORT & BLOCK USER
// ==========================================================

// Values must all be accepted by POST /reports (checked in tests/security.test.js).
const REPORT_REASON_OPTIONS = [
  ['inappropriate', 'Inappropriate messages or photos'],
  ['spam', 'Spam, advertising or a scam'],
  ['fake', 'Fake profile or impersonation'],
  ['harassment', 'Harassment, hate speech or abuse'],
  ['underage', 'Someone under 18, or harm to a child'],
  ['other', 'Something else']
];

function reportUser() {
  let partner = null;
  if (appState.currentScreen === 'chat' && appState.currentChatId) {
    partner = matchedUsers.find(u => u.id === appState.currentChatId) || PROFILES_DATA.find(u => u.id === appState.currentChatId);
  }
  if (!partner && appState.currentScreen === 'discovery') {
    if (typeof profileStack !== 'undefined' && profileStack.length > 0) {
      partner = profileStack[0];
    } else if (typeof PROFILES_DATA !== 'undefined' && PROFILES_DATA.length > 0) {
      partner = PROFILES_DATA[0];
    }
  }
  if (!partner && appState.currentChatId) {
    partner = matchedUsers.find(u => u.id === appState.currentChatId) || PROFILES_DATA.find(u => u.id === appState.currentChatId);
  }
  const name = partner?.name || 'this person';
  const userId = partner?.id || '';

  const reasons = REPORT_REASON_OPTIONS;
  const body = document.createElement('div');
  body.className = 'dlg-stack';
  const intro = document.createElement('p');
  intro.className = 'dlg-text';
  intro.textContent = `Blocking ${name} removes your match and stops them from messaging or calling you. They are not told. Reporting also sends your reason to our moderators.`;
  const group = document.createElement('div');
  group.className = 'choice-list';
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', 'Reason for reporting');
  reasons.forEach(([value, label], i) => {
    const row = document.createElement('label');
    row.className = 'choice choice-radio';
    const input = document.createElement('input');
    input.type = 'radio'; input.name = 'reportReason'; input.value = value;
    if (i === 0) input.checked = true;
    const text = document.createElement('span');
    text.textContent = label;
    row.append(input, text);
    group.appendChild(row);
  });
  body.append(intro, group);

  const { close } = openSheetDialog({
    id: 'reportModalOverlay',
    title: `Report or block ${name}?`,
    body,
    foot: '<div class="dlg-actions"><button type="button" class="btn btn-danger-fill btn-block" data-hold="report">Hold to report and block</button><div class="dlg-grid-2"><button type="button" class="btn btn-secondary" data-hold="block">Hold to block</button><button type="button" class="btn btn-ghost" data-act="cancel">Cancel</button></div></div>'
  });
  const ov = document.getElementById('reportModalOverlay');
  setupHoldToConfirm(ov.querySelector('[data-hold="report"]'), () => executeReportAndBlock(userId, name));
  setupHoldToConfirm(ov.querySelector('[data-hold="block"]'), () => blockUser(userId, name));
  ov.querySelector('.sheet-foot').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'cancel') close();
  });
}

function closeReportModal() {
  closeSheetDialog('reportModalOverlay');
}

async function persistBlockToFirestore(userId) {
  if (!fbAuth?.currentUser || !userId) return false;
  const uid = fbAuth.currentUser.uid;
  if (uid === userId) return false;
  if (!window.__blockedUserIds) window.__blockedUserIds = new Set();
  window.__blockedUserIds.add(userId);

  // Mark match document as blocked so real-time listeners drop it immediately
  if (typeof fbDb !== 'undefined' && fbDb) {
    const matchId = [uid, userId].sort().join('_');
    fbDb.collection('matches').doc(matchId).set({
      blocked: true,
      blockedBy: uid,
      lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true }).catch(() => {});
  }

  const token = await fbAuth.currentUser.getIdToken();
  const res = await fetch(BACKEND_URL + '/blocks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ blockedUserId: userId })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not block user.');
  return true;
}

async function deleteBlockFromFirestore(userId) {
  if (!fbAuth?.currentUser || !userId) return false;
  if (window.__blockedUserIds) window.__blockedUserIds.delete(userId);
  const token = await fbAuth.currentUser.getIdToken();
  const res = await fetch(BACKEND_URL + '/blocks/' + encodeURIComponent(userId), {
    method: 'DELETE',
    headers: { Authorization: 'Bearer ' + token }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || 'Could not unblock user.');
  return true;
}

async function blockUser(userId, name) {
  closeReportModal();
  if (typeof closeMatchPopup === 'function') closeMatchPopup();
  if (!userId) return;

  if (!window.__blockedUserIds) window.__blockedUserIds = new Set();
  window.__blockedUserIds.add(userId);

  if (appState.currentChatId === userId) {
    appState.currentChatId = null;
  }

  const existing = matchedUsers.find(u => u.id === userId);
  const fallback = PROFILES_DATA.find(u => u.id === userId) || PREMIUM_MATCHES.find(u => u.id === userId);
  const userObj = existing || fallback || { id: userId, name: name };

  try {
    await persistBlockToFirestore(userId);
  } catch (err) {
    console.warn('Block persistence failed:', err);
    showToast('Could not block this contact right now. Please try again.', 'error');
    return;
  }

  if (!blockedUsers.some(b => b.id === userId)) {
    blockedUsers.unshift({
      id: userId,
      name: userObj.name || name || 'User',
      image: userObj.image || userObj.photoUrl || '',
      bio: userObj.bio || '',
      age: userObj.age || null,
      blockedAt: Date.now()
    });
  }

  matchedUsers = matchedUsers.filter(u => u.id !== userId);
  profileStack = profileStack.filter(p => p.id !== userId);
  delete conversations[userId];

  saveToStorage();
  renderMatchesView();
  renderSettingsScreen();
  updateMatchesNotificationBadge();
  showToast(`${name || 'User'} has been blocked.`, 'info');
  if (appState.currentScreen === 'discovery') {
    renderCardStack();
  } else {
    showScreen('matches');
  }
}

async function executeReportAndBlock(userId, name) {
  const reason = document.querySelector('input[name="reportReason"]:checked')?.value || 'other';
  closeReportModal();
  if (typeof closeMatchPopup === 'function') closeMatchPopup();
  if (!userId || !fbDb || !fbAuth?.currentUser) {
    showToast('Please sign in to report an account.', 'error');
    return;
  }

  if (!window.__blockedUserIds) window.__blockedUserIds = new Set();
  window.__blockedUserIds.add(userId);

  if (appState.currentChatId === userId) {
    appState.currentChatId = null;
  }

  try {
    const token = await fbAuth.currentUser.getIdToken();
    const reportRes = await fetch(BACKEND_URL + '/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify({ reportedUserId: userId, reason })
    });
    const reportData = await reportRes.json().catch(() => ({}));
    if (!reportRes.ok || !reportData.success) {
      throw new Error(reportData.error || 'Could not submit the report.');
    }

    await persistBlockToFirestore(userId);

    if (!blockedUsers.some(b => b.id === userId)) {
      const existing = matchedUsers.find(u => u.id === userId);
      const fallback = PROFILES_DATA.find(u => u.id === userId) || PREMIUM_MATCHES.find(u => u.id === userId);
      const userObj = existing || fallback || { id: userId, name: name };
      blockedUsers.unshift({
        id: userId,
        name: userObj.name || name || 'User',
        image: userObj.image || userObj.photoUrl || '',
        bio: userObj.bio || '',
        age: userObj.age || null,
        blockedAt: Date.now()
      });
    }

    matchedUsers = matchedUsers.filter(u => u.id !== userId);
    profileStack = profileStack.filter(p => p.id !== userId);
    delete conversations[userId];
    saveToStorage();
    renderMatchesView();
    renderSettingsScreen();
    updateMatchesNotificationBadge();
    showToast(`${name || 'This person'} was reported and blocked.`, 'success');
    showScreen('matches');
  } catch (err) {
    console.warn('Report/block failed:', err);
    showToast('Could not submit the report. Please try again.', 'error');
  }
}

// ==========================================================
// SAFETY TOOLKIT, GENTLE UNMATCH & PRIVACY CONTROLS (STEP 5)
// ==========================================================

function openSafetyToolkit(targetProfileId) {
  const partnerId = targetProfileId || appState.currentChatId || appState.activeMatchProfile?.id || appState.activeDetailProfileId || null;
  let partner = null;
  if (partnerId) {
    partner = matchedUsers.find(u => u.id === partnerId) ||
              PROFILES_DATA.find(u => u.id === partnerId) ||
              (typeof PREMIUM_MATCHES !== 'undefined' ? PREMIUM_MATCHES.find(u => u.id === partnerId) : null);
  }
  appState.activeSafetyPartner = partner || null;

  const titleEl = document.getElementById('safetyToolkitTitle');
  const contextEl = document.getElementById('safetyToolkitContext');

  if (partner && titleEl && contextEl) {
    titleEl.textContent = 'Safety centre';
    contextEl.textContent = `Actions for ${partner.name}`;
  } else if (titleEl && contextEl) {
    titleEl.textContent = 'Safety centre';
    contextEl.textContent = 'Tools and tips for staying safe';
  }

  // Actions about a person only make sense when the centre was opened for one
  const personHeading = document.getElementById('safetyPersonHeading');
  const personList = document.getElementById('safetyQuickActionCards');
  if (personHeading) personHeading.hidden = !partner;
  if (personList) personList.hidden = !partner;

  if (typeof hideChatDropdown === 'function') hideChatDropdown();

  const modal = document.getElementById('safetyToolkitModal');
  if (modal) {
    modal.style.display = 'flex';
  }
}
window.openSafetyToolkit = openSafetyToolkit;

function closeSafetyToolkit() {
  const modal = document.getElementById('safetyToolkitModal');
  if (modal) modal.style.display = 'none';
}
window.closeSafetyToolkit = closeSafetyToolkit;

function openGentleUnmatchModal(targetProfileId) {
  closeSafetyToolkit();
  if (typeof hideChatDropdown === 'function') hideChatDropdown();

  const partnerId = targetProfileId || appState.activeSafetyPartner?.id || appState.currentChatId;
  const partner = matchedUsers.find(u => u.id === partnerId) ||
                  PROFILES_DATA.find(u => u.id === partnerId) ||
                  (typeof PREMIUM_MATCHES !== 'undefined' ? PREMIUM_MATCHES.find(u => u.id === partnerId) : null);
  if (partner) {
    appState.activeSafetyPartner = partner;
  }

  const titleEl = document.getElementById('unmatchModalTitle');
  if (titleEl && partner) {
    titleEl.textContent = `Unmatch ${partner.name}?`;
  }

  setupHoldToConfirm(document.getElementById('unmatchHoldBtn'), () => confirmUnmatch());

  const modal = document.getElementById('unmatchReasonModal');
  if (modal) modal.style.display = 'flex';
}
window.openGentleUnmatchModal = openGentleUnmatchModal;

function closeGentleUnmatchModal() {
  const modal = document.getElementById('unmatchReasonModal');
  if (modal) modal.style.display = 'none';
}
window.closeGentleUnmatchModal = closeGentleUnmatchModal;

async function confirmUnmatch() {
  const partner = appState.activeSafetyPartner ||
                  (appState.currentChatId ? matchedUsers.find(u => u.id === appState.currentChatId) : null);

  if (!partner) {
    closeGentleUnmatchModal();
    return;
  }

  const partnerId = partner.id;
  const partnerName = partner.name || 'this contact';

  // Unmatching is enforced on the server (removes the match and its messages for both
  // people and stops further contact). Only report success once that has happened.
  if (typeof fbAuth !== 'undefined' && fbAuth?.currentUser && !DUMMY_USER_IDS.includes(partnerId)) {
    const ok = typeof endMatchOnServer === 'function' && await endMatchOnServer(partnerId, 'unmatch');
    if (!ok) {
      showToast("Couldn't unmatch right now. Check your connection and try again.", 'error');
      return;
    }
    if (window.__blockedUserIds instanceof Set) window.__blockedUserIds.add(partnerId);
  }

  // 1. Remove from matchedUsers
  matchedUsers = matchedUsers.filter(u => u.id !== partnerId);

  // 2. Remove conversation
  if (conversations[partnerId]) {
    delete conversations[partnerId];
  }

  // 4. Save state
  saveToStorage();
  updateMatchesNotificationBadge();
  renderMatchesView();

  // 5. Close sheets/modals if open
  closeGentleUnmatchModal();
  if (typeof closeProfileDetailSheet === 'function') closeProfileDetailSheet();
  if (typeof closeWhatsAppProfile === 'function') closeWhatsAppProfile();

  // 6. If currently inside chat screen with this partner, route back to matches
  if (appState.currentScreen === 'chat' && appState.currentChatId === partnerId) {
    appState.currentChatId = null;
    showScreen('matches');
  }

  if (typeof haptic === 'function') haptic('light');
  showToast(`You unmatched ${partnerName}.`, 'info');
}
window.confirmUnmatch = confirmUnmatch;

function promptBlockActiveUser() {
  closeSafetyToolkit();
  const partner = appState.activeSafetyPartner ||
                  (appState.currentChatId ? (matchedUsers.find(u => u.id === appState.currentChatId) || PROFILES_DATA.find(u => u.id === appState.currentChatId)) : null);
  if (partner) {
    confirmDialog({
      title: `Block ${partner.name || 'this person'}?`,
      message: 'They won’t be able to message or call you. They are not told.',
      confirmLabel: 'Hold to block', danger: true, hold: true
    }).then(ok => { if (ok) blockUser(partner.id, partner.name); });
  } else {
    reportUser();
  }
}
window.promptBlockActiveUser = promptBlockActiveUser;

function openEmergencyHelp() {
  closeSafetyToolkit();
  confirmDialog({
    title: 'If you are in danger',
    message: 'Call your local emergency number now. In Nigeria that is 112.\n\nTo report a person or a safety problem to us, use Report in the app or email hookmebysam@gmail.com.',
    confirmLabel: 'Close', cancelLabel: null
  });
}
window.openEmergencyHelp = openEmergencyHelp;

// ==========================================================
// SHARE MY DATE: tell a trusted friend who you're meeting, where and when,
// then check in afterwards. Everything stays on this phone; the details go
// only to the friend you pick, through WhatsApp or your phone's share sheet.
// ==========================================================
var DATE_PLAN_KEY = 'hmbs_date_plan';
var _datePlanTimer = null;

function _datePlanStoreKey() {
  const uid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || currentUser?.uid || 'me';
  return DATE_PLAN_KEY + ':' + uid;
}
function getDatePlan() {
  try {
    const p = JSON.parse(localStorage.getItem(_datePlanStoreKey()) || 'null');
    return p && p.place && p.checkInAt ? p : null;
  } catch (_) { return null; }
}
function _saveDatePlan(plan) {
  try {
    if (plan) localStorage.setItem(_datePlanStoreKey(), JSON.stringify(plan));
    else localStorage.removeItem(_datePlanStoreKey());
  } catch (_) {}
  scheduleDateCheckIn();
}
function _getTrustedFriend() {
  try { return JSON.parse(localStorage.getItem('hmbs_trusted_friend') || 'null') || {}; } catch (_) { return {}; }
}
function _saveTrustedFriend(f) {
  try { localStorage.setItem('hmbs_trusted_friend', JSON.stringify({ name: f.name || '', phone: f.phone || '' })); } catch (_) {}
}

// A Nigerian number typed any common way (0803…, 803…, +234 803…) → 2348031234567 for wa.me.
function normalizeFriendPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('234')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return d.length === 10 ? '234' + d : '';
}

function _fmtDateTime(ms) {
  try {
    return new Date(ms).toLocaleString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
  } catch (_) { return new Date(ms).toString(); }
}
function _fmtTime(ms) {
  try { return new Date(ms).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true }); } catch (_) { return ''; }
}
// datetime-local wants local time without a zone: 2026-12-12T19:00
function _toLocalInput(ms) {
  const d = new Date(ms);
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildDateShareMessage(plan) {
  const who = plan.partnerName ? `${plan.partnerName}${plan.partnerAge ? ', ' + plan.partnerAge : ''}` : 'someone I met on Hook Me by Sam';
  const lines = [
    'I’m going on a date. Here are the details, just in case:',
    '',
    `Who: ${who} (from Hook Me by Sam${plan.partnerVerified ? ', photo-verified' : ''})`
  ];
  if (plan.partnerPhoto && /^https:\/\//.test(plan.partnerPhoto)) lines.push(`Their photo: ${plan.partnerPhoto}`);
  lines.push(`Where: ${plan.place}`);
  lines.push(`When: ${_fmtDateTime(plan.startAt)}`);
  lines.push('');
  lines.push(`I’ll message you by ${_fmtTime(plan.checkInAt)}. If you don’t hear from me, please call me.`);
  return lines.join('\n');
}

// Opens WhatsApp straight to the friend when we have their number, otherwise the share sheet,
// otherwise copies the text. Returns true when something was handed over.
async function sendToTrustedFriend(text, phone) {
  const num = normalizeFriendPhone(phone);
  if (num) {
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    return true;
  }
  if (navigator.share) {
    try { await navigator.share({ text }); return true; }
    catch (e) { if (e && e.name === 'AbortError') return false; }
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied. Paste it to your friend in WhatsApp or SMS.', 'success');
    return true;
  } catch (_) {
    showToast('Couldn’t open sharing on this phone.', 'error');
    return false;
  }
}

function openShareMyDate(targetProfileId) {
  if (typeof hideChatDropdown === 'function') hideChatDropdown();
  if (typeof closeSafetyToolkit === 'function') closeSafetyToolkit();
  const partnerId = targetProfileId || appState.currentChatId || appState.activeSafetyPartner?.id || null;
  const partner = partnerId ? (matchedUsers.find(u => u.id === partnerId) || PROFILES_DATA.find(u => u.id === partnerId) || null) : null;
  const existing = getDatePlan();
  const plan = existing && (!partner || existing.partnerId === partner.id) ? existing : null;
  const friend = _getTrustedFriend();

  // Default: the next round hour, at least an hour from now; back home three hours later.
  const start = plan ? plan.startAt : (() => { const d = new Date(Date.now() + 60 * 60 * 1000); d.setMinutes(0, 0, 0); return d.getTime(); })();
  const hours = plan ? Math.max(1, Math.round((plan.checkInAt - plan.startAt) / 3600000)) : 3;
  const photo = partner ? (partner.image || partner.photoUrl || (Array.isArray(partner.photos) ? partner.photos[0] : '') || '') : '';
  const name = partner ? partner.name : '';
  const verified = Boolean(partner && (partner.isVerified || partner.verified));

  const body = `
    ${partner ? `<div class="date-who">
      <span class="date-who-avatar" aria-hidden="true">${photo ? `<img src="${escHtml(mediaUrl(photo, 'thumb'))}" alt="">` : escHtml((name || '?').charAt(0).toUpperCase())}</span>
      <span class="date-who-text"><b>${escHtml(name)}${partner.age ? ', ' + escHtml(partner.age) : ''}</b>
        <span>${verified ? '<svg class="i i-sm verified-icon" aria-hidden="true"><use href="#i-badge-check"/></svg>Photo verified' : 'Not photo-verified yet'}</span></span>
    </div>` : ''}
    <div class="field">
      <label class="field-label" for="datePlace">Where are you meeting?</label>
      <div class="input-wrap"><svg class="i" aria-hidden="true"><use href="#i-map-pin"/></svg>
        <input class="input" id="datePlace" type="text" maxlength="120" placeholder="e.g. Cafe Neo, Lekki Phase 1" value="${escHtml(plan?.place || '')}" autocomplete="off"></div>
    </div>
    <div class="field">
      <label class="field-label" for="dateStart">When?</label>
      <input class="input" id="dateStart" type="datetime-local" value="${_toLocalInput(start)}">
    </div>
    <div class="field">
      <label class="field-label" for="dateHours">I’ll check in after</label>
      <select class="select" id="dateHours">
        ${[1, 2, 3, 4, 6].map(h => `<option value="${h}"${h === hours ? ' selected' : ''}>${h} hour${h > 1 ? 's' : ''}</option>`).join('')}
      </select>
      <p class="field-hint">We’ll ask if you’re safe at that time, whenever you open the app.</p>
    </div>
    <div class="field">
      <label class="field-label" for="dateFriendName">Trusted friend</label>
      <input class="input" id="dateFriendName" type="text" maxlength="40" placeholder="Their name (optional)" value="${escHtml(friend.name || '')}" autocomplete="off">
      <div class="phone-field"><span class="phone-prefix" aria-hidden="true">+234</span>
        <input class="input" id="dateFriendPhone" type="tel" inputmode="tel" placeholder="WhatsApp number (optional)" value="${escHtml(friend.phone || '')}" aria-label="Friend’s WhatsApp number, without the country code"></div>
      <p class="field-hint">With a number, WhatsApp opens straight to them. Without one, you pick who to send it to. Only they see these details.</p>
    </div>
    <div class="field-error" id="dateShareError" role="alert"></div>`;

  const foot = `
    <button type="button" class="btn btn-primary btn-block" id="dateShareSend"><svg class="i" aria-hidden="true"><use href="#i-share-2"/></svg>Share with my friend</button>
    ${plan ? '<button type="button" class="btn btn-secondary btn-block" id="dateShareSafe"><svg class="i" aria-hidden="true"><use href="#i-circle-check"/></svg>I’m home safe</button>' : ''}`;

  const { overlay, close } = openSheetDialog({
    id: 'dateShareModal',
    title: 'Share my date',
    sub: 'Tell a friend who you’re meeting, where and when.',
    body, foot,
    focus: '#datePlace'
  });

  overlay.querySelector('#dateShareSend').addEventListener('click', async () => {
    const err = overlay.querySelector('#dateShareError');
    const place = overlay.querySelector('#datePlace').value.trim();
    const startAt = new Date(overlay.querySelector('#dateStart').value).getTime();
    const h = Number(overlay.querySelector('#dateHours').value) || 3;
    const friendName = overlay.querySelector('#dateFriendName').value.trim();
    const friendPhone = overlay.querySelector('#dateFriendPhone').value.trim();
    err.textContent = '';
    if (!place) { err.textContent = 'Add where you’re meeting.'; return; }
    if (!Number.isFinite(startAt)) { err.textContent = 'Pick a date and time.'; return; }
    if (startAt < Date.now() - 6 * 3600000) { err.textContent = 'That time has already passed.'; return; }
    if (friendPhone && !normalizeFriendPhone(friendPhone)) { err.textContent = 'Check your friend’s number, e.g. 803 123 4567.'; return; }
    const next = {
      partnerId: partner?.id || plan?.partnerId || null,
      partnerName: name || plan?.partnerName || '',
      partnerAge: partner?.age || plan?.partnerAge || '',
      partnerPhoto: photo || plan?.partnerPhoto || '',
      partnerVerified: partner ? verified : Boolean(plan?.partnerVerified),
      place, startAt, checkInAt: startAt + h * 3600000,
      friendName, friendPhone,
      createdAt: Date.now()
    };
    _saveTrustedFriend({ name: friendName, phone: friendPhone });
    const sent = await sendToTrustedFriend(buildDateShareMessage(next), friendPhone);
    if (!sent) return;
    _saveDatePlan(next);
    close();
    showToast(`Shared. We’ll check on you at ${_fmtTime(next.checkInAt)}.`, 'success');
  });
  overlay.querySelector('#dateShareSafe')?.addEventListener('click', () => { close(); markDateSafe(); });
}
window.openShareMyDate = openShareMyDate;

function markDateSafe() {
  const plan = getDatePlan();
  _saveDatePlan(null);
  closeSheetDialog('dateCheckInModal');
  if (plan && (plan.friendPhone || plan.friendName)) {
    confirmDialog({
      title: 'Glad you’re safe',
      message: `Let ${plan.friendName || 'your friend'} know you’re home?`,
      confirmLabel: 'Tell them', cancelLabel: 'Not now'
    }).then(ok => { if (ok) sendToTrustedFriend('I’m home safe. Thanks for looking out for me!', plan.friendPhone); });
  } else {
    showToast('Glad you’re safe.', 'success');
  }
}
window.markDateSafe = markDateSafe;

function extendDateCheckIn(hours) {
  const plan = getDatePlan();
  if (!plan) return;
  plan.checkInAt = Date.now() + (hours || 1) * 3600000;
  _saveDatePlan(plan);
  closeSheetDialog('dateCheckInModal');
  showToast(`We’ll check again at ${_fmtTime(plan.checkInAt)}.`, 'info');
}
window.extendDateCheckIn = extendDateCheckIn;

// Sends the friend where you are right now. Location is read only because you tapped this.
async function sendDateHelp() {
  const plan = getDatePlan() || {};
  let where = plan.place ? `I was meeting ${plan.partnerName || 'my date'} at ${plan.place}.` : '';
  try {
    const pos = await new Promise((res, rej) => navigator.geolocation
      ? navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 })
      : rej(new Error('no geolocation')));
    const lat = pos.coords.latitude.toFixed(5), lng = pos.coords.longitude.toFixed(5);
    where = `I’m here right now: https://maps.google.com/?q=${lat},${lng}` + (where ? '\n' + where : '');
  } catch (_) { /* no location: send the plan's place instead */ }
  const text = ['I need help. Please call me now.', where].filter(Boolean).join('\n');
  closeSheetDialog('dateCheckInModal');
  await sendToTrustedFriend(text, plan.friendPhone);
  confirmDialog({
    title: 'If you are in danger',
    message: 'Call your local emergency number now. In Nigeria that is 112.',
    confirmLabel: 'Close', cancelLabel: null
  });
}
window.sendDateHelp = sendDateHelp;

function showDateCheckIn() {
  const plan = getDatePlan();
  if (!plan || document.getElementById('dateCheckInModal')) return;
  const who = plan.partnerName || 'your date';
  openSheetDialog({
    id: 'dateCheckInModal',
    title: 'Are you safe?',
    sub: `How did it go with ${who}?`,
    narrow: true,
    alert: true,
    onEscape: () => extendDateCheckIn(1),
    body: '<p class="dlg-text">Let us know you’re okay. If something’s wrong, we’ll send your friend your location.</p>',
    foot: `<button type="button" class="btn btn-primary btn-block" onclick="markDateSafe()"><svg class="i" aria-hidden="true"><use href="#i-circle-check"/></svg>I’m safe</button>
      <button type="button" class="btn btn-secondary btn-block" onclick="extendDateCheckIn(1)"><svg class="i" aria-hidden="true"><use href="#i-clock"/></svg>Still out, ask in an hour</button>
      <button type="button" class="btn btn-danger btn-block" onclick="sendDateHelp()"><svg class="i" aria-hidden="true"><use href="#i-triangle-alert"/></svg>I need help</button>`
  });
}
window.showDateCheckIn = showDateCheckIn;

// Checks when the app opens, comes back to the front, and once a minute while open.
function scheduleDateCheckIn() {
  if (_datePlanTimer) { clearTimeout(_datePlanTimer); _datePlanTimer = null; }
  const plan = getDatePlan();
  if (!plan) return;
  // A plan left untouched for a day is stale: drop it rather than nag.
  if (Date.now() > plan.checkInAt + 24 * 3600000) { try { localStorage.removeItem(_datePlanStoreKey()); } catch (_) {} return; }
  const wait = plan.checkInAt - Date.now();
  if (wait <= 0) { showDateCheckIn(); return; }
  _datePlanTimer = setTimeout(scheduleDateCheckIn, Math.min(wait, 60000));
}
window.scheduleDateCheckIn = scheduleDateCheckIn;
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleDateCheckIn(); });
}

// ==========================================================
// UNBLOCK & BLOCKED CONTACTS MANAGEMENT
// ==========================================================

function openBlockedUsersModal() {
  openSheetDialog({
    id: 'blockedUsersModalOverlay',
    title: 'Blocked people',
    sub: 'They cannot message or call you.',
    body: '<div id="blockedUsersContainer" class="list"></div>',
    foot: '<button type="button" class="btn btn-secondary btn-block" data-sheet-close>Done</button>'
  });
  renderBlockedUsersListInModal();
}

function closeBlockedUsersModal() {
  closeSheetDialog('blockedUsersModalOverlay');
}

function renderBlockedUsersListInModal() {
  const container = document.getElementById('blockedUsersContainer');
  if (!container) return;

  if (blockedUsers.length === 0) {
    container.innerHTML = `<div class="empty"><svg class="i" aria-hidden="true"><use href="#i-shield-check"/></svg><div class="empty-title">No one is blocked</div><p class="empty-text">People you block will be listed here, and you can unblock them at any time.</p></div>`;
    return;
  }

  container.innerHTML = blockedUsers.map(u => {
    const photo = u.image || '';
    const dateStr = u.blockedAt ? new Date(u.blockedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    return `
      <div class="row">
        <span class="avatar">${photo ? `<img src="${escHtml(mediaUrl(photo, 'thumb'))}" alt="" loading="lazy">` : `<span class="avatar-initial" aria-hidden="true">${escHtml((u.name || '?').charAt(0).toUpperCase())}</span>`}</span>
        <span class="row-body">
          <span class="row-title">${escHtml(u.name || 'Unknown')}</span>
          ${dateStr ? `<span class="row-sub">Blocked ${escHtml(dateStr)}</span>` : ''}
        </span>
        <button type="button" class="btn btn-secondary btn-sm" data-unblock="${escHtml(String(u.id))}">Unblock</button>
      </div>`;
  }).join('');
  container.onclick = (e) => {
    const btn = e.target.closest('[data-unblock]');
    if (!btn) return;
    const id = btn.dataset.unblock;
    const u = blockedUsers.find(b => String(b.id) === id);
    btn.disabled = true;
    unblockUser(id, u?.name).finally(() => { btn.disabled = false; });
  };
}

async function unblockUser(userId, name) {
  const idx = blockedUsers.findIndex(b => b.id === userId);
  let userName = name || 'User';
  let userObj = null;

  if (idx !== -1) {
    userObj = blockedUsers[idx];
    userName = userObj.name || userName;
  }

  try {
    await deleteBlockFromFirestore(userId);
  } catch (err) {
    console.warn('Unblock persistence failed:', err);
    showToast('Could not unblock this contact right now. Please try again.', 'error');
    return;
  }

  if (idx !== -1) blockedUsers.splice(idx, 1);
  if (window.__blockedUserIds) window.__blockedUserIds.delete(userId);

  const restoredProfile = userObj || PROFILES_DATA.find(u => u.id === userId) || PREMIUM_MATCHES.find(u => u.id === userId);
  if (restoredProfile && !matchedUsers.some(u => u.id === userId)) {
    matchedUsers.unshift({
      id: restoredProfile.id,
      name: restoredProfile.name || userName,
      age: restoredProfile.age || null,
      image: restoredProfile.image || '',
      bio: restoredProfile.bio || '',
      tags: restoredProfile.tags || [],
      distance: restoredProfile.distance || ''
    });
  }

  saveToStorage();
  renderMatchesView();
  renderSettingsScreen();
  updateMatchesNotificationBadge();
  showToast(`${userName} was unblocked.`, 'success');
  renderBlockedUsersListInModal();
}


// ==========================================================
// NOTIFICATION PERMISSION PROMPT
// ==========================================================

const NOTIF_PROMPT_SNOOZE_KEY = 'hm_notif_prompt_snoozed_until';

function requestNotificationPermission() {
  // Don't show if already granted/denied or if on unsupported browser
  const perm = notifPermission();
  if (perm === 'unsupported' || perm === 'granted' || perm === 'denied') return;
  // Respect "Not now" for a week
  try {
    if (Number(localStorage.getItem(NOTIF_PROMPT_SNOOZE_KEY) || 0) > Date.now()) return;
  } catch (_) {}
  if (document.getElementById('notifPermBanner')) return;
  // Sample-profile mode has no real matches or messages to notify about.
  if (String(currentUser?.id || '').startsWith('demo_guest_')) return;

  const slot = document.getElementById('shellNotices');
  if (!slot) return;

  const banner = document.createElement('div');
  banner.className = 'notice';
  banner.id = 'notifPermBanner';
  banner.setAttribute('role', 'region');
  banner.setAttribute('aria-label', 'Notifications');
  banner.innerHTML = `
    <svg class="i" aria-hidden="true"><use href="#i-bell"/></svg>
    <div class="notice-body">
      <div class="notice-title">Get notified about matches and messages</div>
      <div class="notice-actions">
        <button type="button" class="btn btn-primary btn-sm" onclick="allowNotifications()">Turn on</button>
        <button type="button" class="btn btn-ghost btn-sm" onclick="dismissNotifBanner(true)">Not now</button>
      </div>
    </div>
  `;
  slot.appendChild(banner);
}

function allowNotifications() {
  dismissNotifBanner();
  if (notifPermission() === 'unsupported') return;
  requestNotifPermission().then(perm => {
    if (perm === 'granted') {
      showToast('Notifications are on.', 'success');
      if (typeof initPushNotifications === 'function') {
        initPushNotifications();
      }
      triggerSystemNotification('hookmebysam', {
        body: 'Notifications are on. You will be alerted to new matches and messages.'
      });
    }
  });
}

function dismissNotifBanner(snooze) {
  document.getElementById('notifPermBanner')?.remove();
  if (snooze === true) {
    try { localStorage.setItem(NOTIF_PROMPT_SNOOZE_KEY, String(Date.now() + 7 * 24 * 3600 * 1000)); } catch (_) {}
  }
}

// OS / Browser Native System Notification Dispatcher
// What this device has already announced, per conversation, kept across restarts. The
// matches listener re-reads every chat's latest message on each start, and without this an
// unread message was announced again every time the app was opened.
const NOTIFIED_KEY = 'hmbs_notified_v1';
function _notifiedLedger() {
  try { return JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}') || {}; } catch (_) { return {}; }
}
function wasAlreadyNotified(chatId, ts, text) {
  const e = _notifiedLedger()[chatId];
  if (!e) return false;
  if (ts && e.t && ts <= e.t) return true;
  return Boolean(text) && e.m === String(text).slice(0, 80) && (!ts || !e.t || Math.abs(ts - e.t) < 5000);
}
function markNotified(chatId, ts, text) {
  if (!chatId) return;
  try {
    const l = _notifiedLedger();
    const prev = l[chatId] || {};
    l[chatId] = { t: Math.max(Number(ts) || 0, Number(prev.t) || 0), m: String(text || prev.m || '').slice(0, 80) };
    const keys = Object.keys(l);
    if (keys.length > 300) keys.sort((a, b) => (l[a].t || 0) - (l[b].t || 0)).slice(0, keys.length - 300).forEach(k => delete l[k]);
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(l));
  } catch (_) {}
}
window.markNotified = markNotified;

function triggerSystemNotification(title, options = {}) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  const defaultOptions = {
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    vibrate: [200, 100, 200],
    tag: options.data?.matchId || 'hmbs-msg',
    renotify: true,
    data: options.data || {}
  };
  const finalOptions = Object.assign({}, defaultOptions, options);

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready.then(reg => {
      reg.showNotification(title, finalOptions).catch(() => {
        try { new Notification(title, finalOptions); } catch (_) {}
      });
    }).catch(() => {
      try { new Notification(title, finalOptions); } catch (_) {}
    });
  } else {
    try {
      new Notification(title, finalOptions);
    } catch (_) {}
  }
}

// Handle notification tap messages sent from Service Worker
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', async (event) => {
    if (event.data?.type === 'PUSH_NOTIFICATION_CLICK' && event.data.matchId) {
      if (typeof openChat === 'function') {
        openChat(event.data.matchId);
      }
    } else if (event.data?.type === 'INCOMING_CALL_CLICK' && event.data.matchId) {
      const { matchId, callId, autoAnswer } = event.data;
      if (typeof openChat === 'function') {
        openChat(matchId);
      }
      if (callId && fbDb && fbAuth?.currentUser) {
        try {
          const cDoc = await fbDb.collection('matches').doc(matchId).collection('calls').doc(callId).get();
          if (cDoc.exists && cDoc.data()?.status === 'ringing') {
            const callData = { ...cDoc.data(), matchId };
            if (autoAnswer && typeof acceptIncomingCall === 'function') {
              pendingIncomingCall = { callId, ...callData };
              acceptIncomingCall();
            } else if (typeof showIncomingCallPrompt === 'function') {
              showIncomingCallPrompt(callId, callData);
            }
          }
        } catch (err) {
          console.warn('Handle incoming call SW message error:', err);
        }
      }
    }
  });
}

// ==========================================================
// USER SEARCH & DIRECT CONNECT ENGINE
// ==========================================================

let searchDebounceTimer = null;

// One search hit: avatar, name, short bio (never an email address), Message button.
function userSearchRowHtml(u, closeFirst) {
  const img = u.image || u.avatar || '';
  const matched = Array.isArray(matchedUsers) && matchedUsers.some(m => m && m.id === u.id);
  // Kept so "View" can open their profile even if they're not in Discover right now.
  window.__searchHits = window.__searchHits || {};
  window.__searchHits[u.id] = u;
  const a = (v) => escHtml(JSON.stringify(String(v == null ? '' : v)));
  const sub = u.bio || u.location || '';
  return `
    <div class="row search-hit">
      <span class="avatar">${img ? `<img src="${escHtml(mediaUrl(img, 'thumb'))}" alt="" loading="lazy">` : ''}</span>
      <span class="row-body">
        <span class="row-title">${escHtml(u.name)}${u.age ? `, ${escHtml(u.age)}` : ''}</span>
        ${sub ? `<span class="row-sub">${escHtml(sub)}</span>` : ''}
      </span>
      ${matched
        ? `<button type="button" class="btn btn-secondary btn-sm" onclick="${closeFirst ? 'closeSearchModal();' : ''}openSearchResult(${a(u.id)})"><svg class="i" aria-hidden="true"><use href="#i-message-circle"/></svg>Message</button>`
        : `<button type="button" class="btn btn-secondary btn-sm" onclick="${closeFirst ? 'closeSearchModal();' : ''}openSearchResult(${a(u.id)}, window.__searchHits && window.__searchHits[${a(u.id)}])"><svg class="i" aria-hidden="true"><use href="#i-eye"/></svg>View</button>`}
    </div>`;
}

async function handleUserSearchInput(e) {
  const query = e.target.value.trim();
  const clearBtn = document.getElementById('clearSearchBtn');
  const resultsContainer = document.getElementById('searchResultsContainer');
  const resultsList = document.getElementById('searchResultsList');
  const resultsCount = document.getElementById('searchResultsCount');
  const mainContentSections = [];

  if (clearBtn) clearBtn.style.display = query.length > 0 ? 'block' : 'none';

  if (!query) {
    if (resultsContainer) resultsContainer.style.display = 'none';
    mainContentSections.forEach(s => { if (s) s.style.display = ''; });
    renderConversationList();
    return;
  }

  // Hide collateral promo sections during search
  mainContentSections.forEach(s => { if (s) s.style.display = 'none'; });

  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(async () => {
    if (resultsContainer) resultsContainer.style.display = 'block';
    if (resultsList) resultsList.innerHTML = `<p class="empty-text search-status">Searching…</p>`;

    let matches = [];

    // Search real Firestore users if connected
    if (typeof searchUsersInFirestore === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
      matches = await searchUsersInFirestore(query);
    }

    // Combine with local pool: only include demo profiles for guests
    const qLower = query.toLowerCase();
    const localPool = isRealUserLoggedIn() ? (matchedUsers || []) : [...PROFILES_DATA, ...matchedUsers];
    const localMatches = localPool.filter(u =>
      !DUMMY_USER_IDS.includes(u.id) || !isRealUserLoggedIn()
    ).filter(u => u.name && u.name.toLowerCase().includes(qLower));

    // Merge without duplicates
    const seenIds = new Set(matches.map(m => m.id));
    localMatches.forEach(lm => {
      if (!seenIds.has(lm.id)) {
        matches.push(lm);
        seenIds.add(lm.id);
      }
    });

    if (resultsCount) resultsCount.textContent = matches.length;

    if (matches.length === 0) {
      if (resultsList) {
        resultsList.innerHTML = `
          <div class="empty">
            <svg class="i" aria-hidden="true"><use href="#i-search"/></svg>
            <div class="empty-title">No one found</div>
            <p class="empty-text">Nobody matches “${escHtml(query)}”.</p>
          </div>`;
      }
      return;
    }

    if (resultsList) {
      resultsList.innerHTML = matches.map(u => userSearchRowHtml(u, false)).join('');
    }
  }, 250);
}

function clearUserSearch() {
  const input = document.getElementById('userSearchInput');
  if (input) input.value = '';
  handleUserSearchInput({ target: { value: '' } });
}

// Search can open a chat only with someone you have matched with (the backend makes a match when
// two people like each other). Anyone else opens as a profile you can like or pass.
function openSearchResult(userId, profile) {
  const matched = Array.isArray(matchedUsers) && matchedUsers.some(u => u && u.id === userId);
  if (matched) { openChat(userId); return; }
  openProfileDetailSheet(userId, null, { profile });
}
window.openSearchResult = openSearchResult;

function openSearchModal() {
  const overlay = document.getElementById('searchModalOverlay');
  const input = document.getElementById('searchModalInput');
  if (overlay) overlay.style.display = 'flex';
  if (input) {
    input.value = '';
    setTimeout(() => input.focus(), 150);
  }
}

function closeSearchModal() {
  const overlay = document.getElementById('searchModalOverlay');
  if (overlay) overlay.style.display = 'none';
}

function focusUserSearch() {
  openSearchModal();
}

let modalSearchDebounce = null;

async function handleModalSearchInput(e) {
  const query = e.target.value.trim();
  const clearBtn = document.getElementById('clearModalSearchBtn');
  const resultsBody = document.getElementById('searchModalResults');

  if (clearBtn) clearBtn.style.display = query.length > 0 ? '' : 'none';

  if (!query) {
    if (resultsBody) {
      resultsBody.innerHTML = `
        <div class="empty">
          <svg class="i" aria-hidden="true"><use href="#i-search"/></svg>
          <p class="empty-text">Type a name to find people on Hook Me by Sam.</p>
        </div>`;
    }
    return;
  }

  clearTimeout(modalSearchDebounce);
  modalSearchDebounce = setTimeout(async () => {
    if (resultsBody) {
      resultsBody.innerHTML = `<p class="empty-text search-status">Searching…</p>`;
    }

    let matches = [];

    // Query Firestore if connected
    if (typeof searchUsersInFirestore === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
      matches = await searchUsersInFirestore(query);
    }

    // Combine with local pool: only include demo profiles for guests
    const qLower = query.toLowerCase();
    const localPool = isRealUserLoggedIn() ? (matchedUsers || []) : [...PROFILES_DATA, ...matchedUsers];
    const localMatches = localPool.filter(u =>
      !DUMMY_USER_IDS.includes(u.id) || !isRealUserLoggedIn()
    ).filter(u => u.name && u.name.toLowerCase().includes(qLower));

    const seenIds = new Set(matches.map(m => m.id));
    localMatches.forEach(lm => {
      if (!seenIds.has(lm.id)) {
        matches.push(lm);
        seenIds.add(lm.id);
      }
    });

    if (matches.length === 0) {
      if (resultsBody) {
        resultsBody.innerHTML = `
          <div class="empty">
            <svg class="i" aria-hidden="true"><use href="#i-search"/></svg>
            <div class="empty-title">No one found</div>
            <p class="empty-text">Nobody matches “${escHtml(query)}”.</p>
          </div>`;
      }
      return;
    }

    if (resultsBody) {
      resultsBody.innerHTML = matches.map(u => userSearchRowHtml(u, true)).join('');
    }
  }, 220);
}

function clearModalSearch() {
  const input = document.getElementById('searchModalInput');
  if (input) input.value = '';
  handleModalSearchInput({ target: { value: '' } });
}

// ==========================================================
// MESSAGE REACTIONS & ACTION SHEET — Long press picker
// ==========================================================

_longPressTimer = null;
_reactionPickerOpen = false;
let _editingState = null;
let _pendingForwardMsgId = null;

// Like WhatsApp: your own text can be edited for 15 minutes after sending, then never again.
// The security rules enforce the same window, so an old message can't be rewritten another way.
const MESSAGE_EDIT_WINDOW_MS = 15 * 60 * 1000;
function messageTimeMs(m) {
  const t = m && m.timestamp;
  if (typeof t === 'number') return t;
  if (t && typeof t.toMillis === 'function') return t.toMillis();
  if (t && t.seconds) return t.seconds * 1000;
  if (typeof t === 'string') return new Date(t).getTime() || 0;
  return 0;
}
function canEditMessage(m) {
  if (!m || m.sender !== 'me' || m.isCall || m.viewOnce || m.deleted || m.imageUrl || m.videoUrl || m.isVoice || !m.text) return false;
  const at = messageTimeMs(m);
  return at > 0 && (Date.now() - at) < MESSAGE_EDIT_WINDOW_MS;
}
window.canEditMessage = canEditMessage;

const REACTION_EMOJIS_SET = ['\u2764\uFE0F', '\uD83D\uDE02', '\uD83D\uDE2E', '\uD83D\uDE22', '\uD83D\uDC4D', '\uD83D\uDD25'];

function stepDetailPhoto(dir) {
  const c = document.getElementById('detailCarousel');
  if (!c) return;
  const n = c.children.length;
  const i = Math.round(c.scrollLeft / Math.max(1, c.clientWidth));
  const next = Math.max(0, Math.min(n - 1, i + dir));
  c.scrollTo({ left: next * c.clientWidth, behavior: 'smooth' });
}
window.stepDetailPhoto = stepDetailPhoto;

function getMessageInfo(msgId) {
  const currentChatId = appState.currentChatId;
  const hist = (currentChatId && conversations[currentChatId]?.messages) ? conversations[currentChatId].messages : [];
  if (!msgId) return { msg: null, idx: -1, hist };
  const sId = String(msgId);

  // 1. Direct match by id, firestoreId, or localId
  let idx = hist.findIndex(m => m && (m.id === sId || m.firestoreId === sId || m.localId === sId));

  // 2. Numeric local index fallback: "local_0", "local_1"
  if (idx === -1 && /^local_\d+$/.test(sId)) {
    const num = parseInt(sId.replace('local_', ''), 10);
    if (!isNaN(num) && hist[num]) {
      idx = num;
    }
  }

  // 3. Fallback position index check
  if (idx === -1) {
    idx = hist.findIndex((m, i) => `local_${i}` === sId);
  }

  return { msg: idx !== -1 ? hist[idx] : null, idx, hist };
}

let _longPressStartX = 0;
let _longPressStartY = 0;

function startLongPress(event, matchId, msgId) {
  clearTimeout(_longPressTimer);
  if (_selectMode) return; // in select mode a tap picks the message instead
  if (event && event.touches && event.touches[0]) {
    _longPressStartX = event.touches[0].clientX;
    _longPressStartY = event.touches[0].clientY;
  } else if (event && typeof event.clientX === 'number') {
    _longPressStartX = event.clientX;
    _longPressStartY = event.clientY;
  }
  _longPressTimer = setTimeout(() => {
    if (navigator.vibrate) {
      try { navigator.vibrate(35); } catch (_) {}
    }
    showReactionPicker(event, matchId, msgId);
  }, 550);
}

function handleTouchMove(event) {
  if (!_longPressTimer) return;
  if (event && event.touches && event.touches[0]) {
    const dx = Math.abs(event.touches[0].clientX - _longPressStartX);
    const dy = Math.abs(event.touches[0].clientY - _longPressStartY);
    if (dx > 10 || dy > 10) {
      cancelLongPress();
    }
  }
}

function cancelLongPress() {
  clearTimeout(_longPressTimer);
  _longPressTimer = null;
}
window.startLongPress = startLongPress;
window.handleTouchMove = handleTouchMove;
window.cancelLongPress = cancelLongPress;

function showReactionPicker(event, matchId, msgId) {
  clearTimeout(_longPressTimer);
  _longPressTimer = null;
  closeReactionPicker();

  const msgInfo = getMessageInfo(msgId);
  const msg = msgInfo.msg;
  const isSent = msg ? (msg.sender === 'me') : false;
  const isText = msg ? (!msg.imageUrl && !msg.isVoice && msg.text) : true;

  const shell = document.querySelector('.app-shell') || document.body;
  const shellRect = shell.getBoundingClientRect();

  // 1. Full-screen backdrop for outside click/tap dismissal, bound to shell
  const backdrop = document.createElement('div');
  backdrop.id = 'reactionPickerBackdrop';
  backdrop.className = 'msg-action-backdrop';
  const dismiss = (e) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    closeReactionPicker();
  };
  backdrop.onclick = dismiss;
  backdrop.ontouchstart = dismiss;
  shell.appendChild(backdrop);

  // 2. Action sheet popup
  const picker = document.createElement('div');
  picker.id = 'reactionPickerPopup';
  picker.className = 'reaction-picker-popup';
  picker.onclick = (e) => e.stopPropagation();
  picker.ontouchstart = (e) => e.stopPropagation();
  picker.ontouchend = (e) => e.stopPropagation();

  // Strict boundary containment inside the app container
  const pickerW = Math.min(240, Math.floor(shellRect.width - 24));
  const pickerH = 320; // safe maximum estimate for emojis + 6 action buttons

  // Determine client touch/click coordinates
  const clientX = event?.touches?.[0]?.clientX ?? event?.clientX ?? (shellRect.left + shellRect.width / 2);
  const clientY = event?.touches?.[0]?.clientY ?? event?.clientY ?? (shellRect.top + shellRect.height / 2);

  // Convert to relative coordinates inside shell
  const relX = clientX - shellRect.left;
  const relY = clientY - shellRect.top;

  // Clamped horizontal position strictly inside shell (min 12px padding on both sides)
  const minLeft = 12;
  const maxLeft = Math.max(minLeft, shellRect.width - pickerW - 12);
  const idealLeft = relX - (pickerW / 2);
  const left = Math.max(minLeft, Math.min(idealLeft, maxLeft));

  // Clamped vertical position: show above touch if in lower half, below touch if in upper half
  const minTop = 64; // strictly below WhatsApp chat header
  const maxTop = Math.max(minTop, shellRect.height - pickerH - 74); // strictly above chat input bar
  let idealTop = (relY > shellRect.height * 0.52) ? (relY - pickerH - 12) : (relY + 12);
  const top = Math.max(minTop, Math.min(idealTop, maxTop));

  picker.setAttribute('role', 'menu');
  picker.setAttribute('aria-label', 'Message options');
  picker.style.left = `${Math.round(left)}px`;
  picker.style.top = `${Math.round(top)}px`;
  picker.style.width = `${pickerW}px`;

  const ic = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;

  // Reactions
  const emojiRow = document.createElement('div');
  emojiRow.className = 'reaction-row';
  const _myRid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || 'local_me';
  const _myPick = msg && msg.reactions ? Object.keys(msg.reactions).find(k => Array.isArray(msg.reactions[k]) && msg.reactions[k].includes(_myRid)) : '';
  emojiRow.innerHTML = REACTION_EMOJIS_SET.map(emoji =>
    `<button type="button" class="reaction-btn ${emoji === _myPick ? 'is-picked' : ''}" aria-label="React ${emoji}" onclick="event.stopPropagation();toggleMsgReaction('${matchId}','${msgId}','${emoji}');closeReactionPicker();">${emoji}</button>`
  ).join('') + `<button type="button" class="reaction-btn reaction-more" aria-label="More emoji" onclick="event.stopPropagation();closeReactionPicker();openEmojiSheet((e) => toggleMsgReaction('${matchId}','${msgId}', e));">${ic('plus')}</button>`;
  picker.appendChild(emojiRow);

  // Actions
  const actionsList = document.createElement('div');
  actionsList.className = 'reaction-actions';

  let actionsHtml = `
    <button type="button" class="menu-item" role="menuitem" onclick="event.stopPropagation();startReplyToMessage('${msgId}');closeReactionPicker();">${ic('reply')}Reply</button>`;

  if (isSent && isText && canEditMessage(msg)) {
    actionsHtml += `
      <button type="button" class="menu-item" role="menuitem" onclick="event.stopPropagation();startEditMessage('${matchId}','${msgId}');closeReactionPicker();">${ic('pencil')}Edit message</button>`;
  }

  if (isSent && msg && !msg.isCall) {
    actionsHtml += `
      <button type="button" class="menu-item" role="menuitem" onclick="event.stopPropagation();closeReactionPicker();showMessageInfo('${msgId}');">${ic('info')}Info</button>`;
  }

  // A sticker: keep it in your stickers (or take it out again), like WhatsApp.
  if (msg && msg.sticker && msg.imageUrl && window.HMStickers) {
    const saved = HMStickers.isSavedUrl(msg.imageUrl);
    actionsHtml += `
      <button type="button" class="menu-item" role="menuitem" onclick="event.stopPropagation();closeReactionPicker();HMStickers.toggleFromMessage('${escHtml(msg.imageUrl)}');">${ic(saved ? 'star-off' : 'star')}${saved ? 'Remove from your stickers' : 'Save sticker'}</button>`;
  }

  actionsHtml += `
    <button type="button" class="menu-item" role="menuitem" onclick="event.stopPropagation();forwardMessagePrompt('${msgId}');closeReactionPicker();">${ic('forward')}Forward</button>
    <button type="button" class="menu-item" role="menuitem" onclick="event.stopPropagation();shareMessageOutside('${msgId}');closeReactionPicker();">${ic('share-2')}Share</button>${(msg && msg.text && !msg.isCall && !msg.sticker) ? `
    <button type="button" class="menu-item" role="menuitem" onclick="event.stopPropagation();copyMessageText('${msgId}');closeReactionPicker();">${ic('copy')}Copy text</button>` : ''}
    <button type="button" class="menu-item" role="menuitem" onclick="event.stopPropagation();closeReactionPicker();enterSelectMode('${msgId}');">${ic('circle-check')}Select</button>
    <button type="button" class="menu-item is-danger" role="menuitem" onclick="event.stopPropagation();deleteMessagePrompt('${matchId}','${msgId}');closeReactionPicker();">${ic('trash-2')}Delete</button>
  `;
  actionsList.innerHTML = actionsHtml;
  picker.appendChild(actionsList);

  shell.appendChild(picker);
  _reactionPickerOpen = true;
}

function closeReactionPicker() {
  if (typeof _longPressTimer !== 'undefined' && _longPressTimer) {
    clearTimeout(_longPressTimer);
    _longPressTimer = null;
  }
  document.querySelectorAll('#reactionPickerPopup, #reactionPickerBackdrop, .msg-action-backdrop').forEach(el => el.remove());
  _reactionPickerOpen = false;
}

// Global outside-dismissal listener: intercept pointerdown everywhere to cleanly dismiss reaction picker and menus
document.addEventListener('pointerdown', (e) => {
  if (_reactionPickerOpen) {
    const popup = document.getElementById('reactionPickerPopup');
    if (popup && !popup.contains(e.target)) {
      closeReactionPicker();
    }
  }
  const chatDropdown = document.getElementById('chatDropdownMenu');
  const chatTrigger = document.getElementById('chatMenuTrigger');
  if (chatDropdown && chatDropdown.style.display === 'block') {
    if (!chatDropdown.contains(e.target) && (!chatTrigger || !chatTrigger.contains(e.target))) {
      chatDropdown.style.display = 'none';
    }
  }
  const lbDropdown = document.getElementById('lightboxDropdownMenu');
  if (lbDropdown && lbDropdown.style.display === 'block') {
    if (!lbDropdown.contains(e.target)) {
      lbDropdown.style.display = 'none';
    }
  }
}, true);

function startEditMessage(matchId, msgId) {
  const { msg, idx } = getMessageInfo(msgId);
  if (!msg || idx === -1) return;
  if (!canEditMessage(msg)) { showToast('Messages can only be edited for 15 minutes after sending', 'info'); return; }

  _editingState = { matchId, msgId, originalText: msg.text, msgIdx: idx };

  const editBar = document.getElementById('chatEditBar');
  const editPreview = document.getElementById('chatEditPreview');
  const input = document.getElementById('chatInput');
  const sendBtn = document.getElementById('chatSendBtn');

  if (editPreview) editPreview.textContent = `Editing: "${msg.text}"`;
  if (editBar) editBar.style.display = 'flex';
  if (input) {
    input.value = msg.text;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
  if (sendBtn) sendBtn.style.display = 'flex';
}

function cancelEditMessage() {
  _editingState = null;
  const editBar = document.getElementById('chatEditBar');
  const input = document.getElementById('chatInput');
  if (editBar) editBar.style.display = 'none';
  if (input) input.value = '';
  onChatInputChange();
}

// ---------- Deleting messages (like WhatsApp) ----------
// Your own message: "Delete for me" or "Delete for everyone".
// Their message: "Delete for me" only. Nobody can remove the other person's words for them
// (the security rules enforce this too: only the sender can delete a message document).
const HIDDEN_MSGS_KEY = () => 'hmbs_hidden_msgs_' + ((typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || 'local');
function _hiddenMessageIds() {
  try { return new Set(JSON.parse(localStorage.getItem(HIDDEN_MSGS_KEY()) || '[]')); } catch (_) { return new Set(); }
}
function isMessageHiddenForMe(m) {
  if (!m) return false;
  const ids = _hiddenMessageIds();
  return ids.has(String(m.firestoreId || '')) || ids.has(String(m.id || ''));
}
window.isMessageHiddenForMe = isMessageHiddenForMe;
function _rememberHiddenMessage(...ids) {
  const set = _hiddenMessageIds();
  ids.filter(Boolean).forEach(id => set.add(String(id)));
  try { localStorage.setItem(HIDDEN_MSGS_KEY(), JSON.stringify([...set].slice(-2000))); } catch (_) {}
}

function chooseDeleteMode(canDeleteForEveryone, count = 1) {
  return new Promise((resolve) => {
    document.getElementById('deleteChoiceSheet')?.remove();
    const ov = document.createElement('div');
    ov.id = 'deleteChoiceSheet';
    ov.className = 'sheet-overlay open';
    ov.style.display = 'flex';
    ov.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="deleteChoiceTitle">
        <div class="sheet-body">
          <h2 class="sheet-title" id="deleteChoiceTitle">${count > 1 ? `Delete ${count} messages?` : 'Delete message?'}</h2>
          <p class="u-muted" style="margin:8px 0 16px">${canDeleteForEveryone
            ? 'Delete for everyone removes it from both chats.'
            : 'This removes it from your chat only. They will still see it.'}</p>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${canDeleteForEveryone ? '<button type="button" class="btn btn-danger btn-lg btn-block" data-mode="everyone">Delete for everyone</button>' : ''}
            <button type="button" class="btn ${canDeleteForEveryone ? 'btn-secondary' : 'btn-danger'} btn-lg btn-block" data-mode="me">Delete for me</button>
            <button type="button" class="btn btn-ghost btn-lg btn-block" data-mode="">Cancel</button>
          </div>
        </div>
      </div>`;
    const done = (mode) => {
      if (typeof dialogClosed === 'function') dialogClosed(ov);
      ov.remove();
      resolve(mode || null);
    };
    ov.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (btn) done(btn.getAttribute('data-mode'));
      else if (e.target === ov) done(null);
    });
    document.body.appendChild(ov);
    if (typeof dialogOpened === 'function') dialogOpened(ov, { close: () => done(null), focus: '[data-mode="me"]' });
  });
}

async function deleteMessagePrompt(matchId, msgId) {
  const { msg } = getMessageInfo(msgId);
  if (!msg) return;
  const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || null;
  const isMine = msg.sender === 'me' || (myUid && (msg.senderId === myUid));
  const mode = await chooseDeleteMode(isMine);
  if (!mode) return;
  _deleteOneMessage(matchId, msgId, mode);
  saveToStorage();
  renderChatThread();
  renderConversationList();
}

function _deleteOneMessage(matchId, msgId, mode) {
  const { msg, idx, hist } = getMessageInfo(msgId);
  if (!msg) return;
  const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || null;
  const isMine = msg.sender === 'me' || (myUid && (msg.senderId === myUid));

  const targetFirestoreId = msg?.firestoreId && !String(msg.firestoreId).startsWith('local_')
    ? msg.firestoreId
    : (!String(msgId).startsWith('local_') ? msgId : (msg?.id && !String(msg.id).startsWith('local_') ? msg.id : null));
  const activeMatchId = matchId && matchId !== 'null' ? matchId
    : ((typeof getActiveMatchId === 'function' ? getActiveMatchId() : null) || (myUid && appState.currentChatId ? [myUid, appState.currentChatId].sort().join('_') : null));

  // Remove it from this chat right away.
  const wasLatest = Boolean(hist && idx === hist.length - 1);
  if (hist && idx !== -1 && hist[idx]) hist.splice(idx, 1);
  // The chat list must not keep showing a message you deleted (it falls back to the match summary).
  if (wasLatest && appState.currentChatId) _hidePreviewUpTo(appState.currentChatId, messageTimeMs(msg) || Date.now());

  if (mode === 'everyone' && isMine) {
    if (targetFirestoreId && activeMatchId && typeof deleteRealtimeMessage === 'function') {
      Promise.resolve(deleteRealtimeMessage(activeMatchId, targetFirestoreId))
        .then(() => { if (wasLatest && typeof refreshMatchPreview === 'function') refreshMatchPreview(activeMatchId); });
    }
  } else {
    // Delete for me: remembered on this phone and on the message (only your own id is added),
    // so it stays gone after a reload or on your other devices.
    _rememberHiddenMessage(targetFirestoreId, msg.id, msgId);
    if (targetFirestoreId && activeMatchId && myUid && typeof fbDb !== 'undefined' && fbDb && typeof firebase !== 'undefined') {
      fbDb.collection('matches').doc(activeMatchId).collection('messages').doc(targetFirestoreId)
        .update({ hiddenFor: firebase.firestore.FieldValue.arrayUnion(myUid) })
        .catch((err) => console.warn('Could not save "delete for me":', err.message));
    }
  }
}

function copyMessageText(msgId) {
  const { msg } = getMessageInfo(msgId);
  if (!msg) return;
  const shareText = msg.text || msg.imageUrl || 'Message from Hook Me by Sam';

  if (navigator.clipboard) {
    navigator.clipboard.writeText(shareText).then(() => {
      showToast('Copied', 'success');
    }).catch(() => {
      showToast('Copied', 'success');
    });
  } else {
    showToast('Copied', 'success');
  }
}

function shareMessageOutside(msgId) {
  const { msg } = getMessageInfo(msgId);
  if (!msg) return;
  const media = msg.videoUrl || msg.imageUrl || (msg.isVoice ? msg.audioUrl : '') || '';
  shareMediaOutside(media, { isVideo: Boolean(msg.videoUrl || msg.isVideo), text: msg.text || '' });
}
window.shareMessageOutside = shareMessageOutside;

function copyOrShareMessage(msgId) {
  shareMessageToUserPrompt(msgId);
}

function populateForwardModalList(actionLabel = 'Forward') {
  const list = document.getElementById('forwardMatchesList');
  if (!list) return;

  // Only people you are actually matched with
  const currentId = appState.currentChatId;
  const candidates = matchedUsers
    .filter(u => u && u.id !== currentId)
    .filter((u, index, self) => index === self.findIndex(t => t.id === u.id));

  if (candidates.length === 0) {
    list.innerHTML = `<div class="empty"><div class="empty-title">No one to send to yet</div><p class="empty-text">Your matches will appear here.</p></div>`;
    return;
  }
  list.innerHTML = candidates.map(c => {
    const img = c.image || c.avatar || '';
    return `
      <button type="button" class="row" onclick="forwardMessageToUser(${escHtml(JSON.stringify(String(c.id)))})">
        <span class="avatar">${img ? `<img src="${escHtml(mediaUrl(img, 'thumb'))}" alt="" loading="lazy">` : ''}</span>
        <span class="row-body">
          <span class="row-title">${escHtml(c.name)}${c.age ? `, ${escHtml(c.age)}` : ''}</span>
        </span>
        <span class="btn btn-secondary btn-sm" aria-hidden="true">${escHtml(actionLabel)}</span>
      </button>`;
  }).join('');
}

function forwardMessagePrompt(msgId) {
  const pid = appState.currentChatId;
  const fm = pid && conversations[pid]?.messages?.find(m => m.id === msgId || m.firestoreId === msgId);
  if (fm && fm.viewOnce) { showToast('View once messages can’t be forwarded.', 'info'); return; }
  _pendingForwardMsgId = msgId;
  const modal = document.getElementById('forwardModal');
  const title = document.getElementById('forwardModalTitle');
  if (title) title.textContent = 'Forward to a match';
  populateForwardModalList('Forward');
  if (modal) modal.style.display = 'flex';
}

function shareMessageToUserPrompt(msgId) {
  _pendingForwardMsgId = msgId;
  const modal = document.getElementById('forwardModal');
  const title = document.getElementById('forwardModalTitle');
  if (title) title.textContent = 'Send to a match';
  populateForwardModalList('Share');
  if (modal) modal.style.display = 'flex';
}

function closeForwardModal() {
  const modal = document.getElementById('forwardModal');
  if (modal) modal.style.display = 'none';
  _pendingForwardMsgId = null;
}

async function forwardMessageToUser(targetUserId) {
  if (!_pendingForwardMsgId) return;
  // One message, or several picked in select mode (sent in the order they were written).
  const ids = [].concat(_pendingForwardMsgId);
  const sources = ids.map(id => getMessageInfo(id).msg).filter(m => m && !m.viewOnce && !m.isCall && !m.deleted)
    .sort((a, b) => messageTimeMs(a) - messageTimeMs(b));
  if (!sources.length) { closeForwardModal(); return; }
  const targetUserForToast = matchedUsers.find(u => u.id === targetUserId);
  for (const sourceMsg of sources) _forwardOneMessage(sourceMsg, targetUserId);
  closeForwardModal();
  renderConversationList();
  if (appState.currentChatId === targetUserId) renderChatThread();
  showToast(`Sent ${sources.length > 1 ? sources.length + ' messages ' : ''}to ${targetUserForToast ? targetUserForToast.name : 'contact'}`, 'gold');
}

function _forwardOneMessage(sourceMsg, targetUserId) {
  const targetUser = matchedUsers.find(u => u.id === targetUserId);
  const targetName = targetUser ? targetUser.name : 'contact';

  if (!conversations[targetUserId]) {
    conversations[targetUserId] = { messages: [] };
  }

  const localId = 'local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
  const forwardedMsg = {
    id: localId,
    localId,
    sender: 'me',
    text: sourceMsg.text || '',
    imageUrl: sourceMsg.imageUrl || '',
    videoUrl: sourceMsg.videoUrl || '',
    isVideo: Boolean(sourceMsg.videoUrl || sourceMsg.isVideo),
    isVoice: sourceMsg.isVoice || false,
    audioUrl: sourceMsg.audioUrl || '',
    duration: sourceMsg.duration || '',
    forwarded: true,
    read: true,
    timestamp: Date.now()
  };

  conversations[targetUserId].messages.push(forwardedMsg);
  movePartnerToTop(targetUserId);
  saveToStorage();

  if (typeof sendRealtimeMessage === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
    const matchId = [fbAuth.currentUser.uid, targetUserId].sort().join('_');
    sendRealtimeMessage(matchId, forwardedMsg.text, forwardedMsg.isVoice, forwardedMsg.audioUrl, forwardedMsg.imageUrl,
      null, forwardedMsg.videoUrl, forwardedMsg.isVideo, localId, forwardedMsg.duration);
  }
  void targetName;
}

async function toggleMsgReaction(matchId, msgId, emoji) {
  if (!msgId || !emoji) return;

  const { msg } = getMessageInfo(msgId);
  const myId = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) ? fbAuth.currentUser.uid : (currentUser?.id || 'local_me');
  const partnerId = appState.currentChatId;
  const realMatchId = (matchId && matchId.includes('_'))
    ? matchId
    : ((myId && partnerId) ? [myId, partnerId].sort().join('_') : matchId);

  if (msg) {
    if (!msg.reactions) msg.reactions = {};
    const reactors = Array.isArray(msg.reactions[emoji]) ? msg.reactions[emoji] : [];
    if (reactors.includes(myId)) {
      msg.reactions[emoji] = reactors.filter(id => id !== myId);
    } else {
      // One reaction per person, like WhatsApp: picking a new one replaces your old one.
      Object.keys(msg.reactions).forEach(k => {
        if (Array.isArray(msg.reactions[k])) msg.reactions[k] = msg.reactions[k].filter(id => id !== myId);
        if (!msg.reactions[k] || !msg.reactions[k].length) delete msg.reactions[k];
      });
      msg.reactions[emoji] = [...reactors.filter(id => id !== myId), myId];
      if (navigator.vibrate) { try { navigator.vibrate(12); } catch (_) {} }
    }
    saveToStorage();
    renderChatThread();
  }

  // Update in Firestore in real-time
  if (realMatchId && realMatchId !== 'null' && typeof reactRealtimeMessage === 'function') {
    const targetDocId = (msg && msg.firestoreId && !msg.firestoreId.startsWith('local_'))
      ? msg.firestoreId
      : (!msgId.startsWith('local_') ? msgId : '');
    const fallbackLocalId = (msg && msg.id && msg.id.startsWith('local_'))
      ? msg.id
      : (msgId.startsWith('local_') ? msgId : '');
    reactRealtimeMessage(realMatchId, targetDocId, emoji, fallbackLocalId);
  }
}

// ==========================================================
// WHATSAPP REACTION BOTTOM SHEET (Screenshot 3)
// ==========================================================
_currentReactionSheetData = null;

function openReactionSheet(matchId, msgId, defaultEmojiFilter = 'all') {
  const { msg } = getMessageInfo(msgId);
  if (!msg) return;

  const reactions = msg.reactions || {};
  const reactionKeys = Object.keys(reactions).filter(k => Array.isArray(reactions[k]) && reactions[k].length > 0);
  if (reactionKeys.length === 0) return;

  _currentReactionSheetData = {
    matchId,
    msgId,
    reactions,
    activeFilter: (defaultEmojiFilter && defaultEmojiFilter !== 'all') ? defaultEmojiFilter : 'all'
  };

  renderReactionSheetContent();
  const modal = document.getElementById('reactionInfoModal');
  if (modal) modal.style.display = 'flex';
}

function filterReactionSheet(emoji) {
  if (!_currentReactionSheetData) return;
  _currentReactionSheetData.activeFilter = emoji;
  renderReactionSheetContent();
}

function closeReactionSheet() {
  const modal = document.getElementById('reactionInfoModal');
  if (modal) modal.style.display = 'none';
  if (typeof _currentReactionSheetData !== 'undefined') {
    _currentReactionSheetData = null;
  }
}

function renderReactionSheetContent() {
  if (!_currentReactionSheetData) return;
  const { matchId, msgId, reactions, activeFilter } = _currentReactionSheetData;
  const reactionKeys = Object.keys(reactions).filter(k => Array.isArray(reactions[k]) && reactions[k].length > 0);

  let totalCount = 0;
  reactionKeys.forEach(k => { totalCount += reactions[k].length; });

  const countEl = document.getElementById('reactionSheetCount');
  if (countEl) {
    countEl.textContent = `${totalCount} ${totalCount !== 1 ? 'reactions' : 'reaction'}`;
  }

  // Render tabs
  const tabsEl = document.getElementById('reactionSheetTabs');
  if (tabsEl) {
    const tab = (value, label, count) => `<button type="button" class="chip${activeFilter === value ? ' active' : ''}" aria-pressed="${activeFilter === value}" data-filter="${escHtml(value)}">${escHtml(label)} ${count}</button>`;
    tabsEl.innerHTML = tab('all', 'All', totalCount) + reactionKeys.map(emoji => tab(emoji, emoji, reactions[emoji].length)).join('');
    tabsEl.onclick = (e) => {
      const b = e.target.closest('[data-filter]');
      if (b) filterReactionSheet(b.dataset.filter);
    };
  }

  // Render reactors
  const listEl = document.getElementById('reactionSheetList');
  if (listEl) {
    const myId = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) ? fbAuth.currentUser.uid : 'local_me';
    const partner = matchedUsers.find(u => u.id === appState.currentChatId) ||
                    PROFILES_DATA.find(u => u.id === appState.currentChatId) ||
                    conversations[appState.currentChatId]?.partner || {};
    const partnerName = partner.name || document.getElementById('chatPartnerName')?.textContent?.trim() || 'Match';
    const partnerAvatar = partner.avatar || partner.image || '';
    const myAvatar = currentUser.avatar || currentUser.image || '';

    const emojisToShow = activeFilter === 'all' ? reactionKeys : [activeFilter];
    let rowsHtml = '';

    emojisToShow.forEach(emoji => {
      (reactions[emoji] || []).forEach(reactorId => {
        const isMe = (reactorId === myId || reactorId === 'local_me' || reactorId === 'me');
        const avatar = isMe ? myAvatar : partnerAvatar;
        const inner = `
          <span class="avatar">${avatar ? `<img src="${escHtml(mediaUrl(avatar, 'thumb'))}" alt="" loading="lazy">` : ''}</span>
          <span class="row-body">
            <span class="row-title">${isMe ? 'You' : escHtml(partnerName)}</span>
            ${isMe ? '<span class="row-sub">Tap to remove</span>' : ''}
          </span>
          <span class="reaction-emoji" aria-label="Reacted with ${escHtml(emoji)}">${escHtml(emoji)}</span>`;
        rowsHtml += isMe
          ? `<button type="button" class="row" data-remove="${escHtml(emoji)}">${inner}</button>`
          : `<div class="row">${inner}</div>`;
      });
    });

    listEl.innerHTML = rowsHtml || '<div class="empty"><p class="empty-text">No reactions</p></div>';
    listEl.onclick = (e) => {
      const b = e.target.closest('[data-remove]');
      if (b && _currentReactionSheetData) removeMyReaction(_currentReactionSheetData.matchId, _currentReactionSheetData.msgId, b.dataset.remove);
    };
  }
}

async function removeMyReaction(matchId, msgId, emoji) {
  closeReactionSheet();
  const { msg } = getMessageInfo(msgId);
  const myId = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) ? fbAuth.currentUser.uid : 'local_me';

  if (msg && msg.reactions && Array.isArray(msg.reactions[emoji])) {
    msg.reactions[emoji] = msg.reactions[emoji].filter(id => id !== myId && id !== 'local_me' && id !== 'me');
    if (msg.reactions[emoji].length === 0) {
      delete msg.reactions[emoji];
    }
    saveToStorage();
    renderChatThread();
  }

  if (!msgId.startsWith('local_') && matchId && matchId !== 'null') {
    if (typeof reactRealtimeMessage === 'function') {
      reactRealtimeMessage(matchId, msgId, emoji);
    }
  }
}

// ==========================================================
// FORGOT PASSWORD — Real Firebase password reset
// ==========================================================

function handleForgotPassword() {
  const modal = document.getElementById('forgotPasswordModal');
  if (!modal) return;
  const loginEmail = document.getElementById('loginEmail');
  const fpEmail = document.getElementById('forgotPasswordEmail');
  if (fpEmail && loginEmail && loginEmail.value) fpEmail.value = loginEmail.value;
  const err = document.getElementById('forgotPasswordError');
  if (err) err.textContent = '';
  modal.style.display = 'flex';
  if (fpEmail) setTimeout(() => fpEmail.focus(), 150);
}

function closeForgotPasswordModal() {
  const modal = document.getElementById('forgotPasswordModal');
  if (modal) modal.style.display = 'none';
}

async function submitForgotPassword() {
  const emailEl = document.getElementById('forgotPasswordEmail');
  const errEl = document.getElementById('forgotPasswordError');
  const btn = document.getElementById('forgotPasswordBtn');
  const email = emailEl ? emailEl.value.trim() : '';

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!email || !emailRegex.test(email)) {
    if (errEl) errEl.textContent = 'Please enter a valid, real email address.';
    return;
  }

  if (errEl) errEl.textContent = '';
  if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }

  if (typeof fbAuth !== 'undefined' && fbAuth) {
    try {
      await fbAuth.sendPasswordResetEmail(email);
      showToast('Password reset email sent! Check your inbox and spam folder.', 'info');
      closeForgotPasswordModal();
    } catch (err) {
      console.warn("Forgot password error:", err.code, err.message);
      let msg = 'Could not send reset email. Please try again.';
      if (err.code === 'auth/user-not-found') {
        msg = 'No account found with this email. Please check spelling or sign up.';
      } else if (err.code === 'auth/invalid-email') {
        msg = 'Invalid email address format.';
      } else if (err.code === 'auth/too-many-requests') {
        msg = 'Too many requests. Please wait a few minutes before trying again.';
      } else if (err.message) {
        msg = err.message;
      }
      if (errEl) errEl.textContent = msg;
    }
  } else {
    if (errEl) {
      errEl.textContent = 'Authentication service is offline. Please check your internet connection.';
    }
    showToast('Cannot connect to authentication service right now.', 'error');
  }

  if (btn) { btn.disabled = false; btn.textContent = 'Send Reset Email'; }
}

let _fpPhoneOtpSent = false;
let _fpPendingPhone = '';

async function submitForgotPasswordPhone() {
  const phoneInp = document.getElementById('forgotPasswordPhone');
  const otpInp = document.getElementById('forgotPasswordOtp');
  const otpGroup = document.getElementById('fpPhoneOtpGroup');
  const errEl = document.getElementById('forgotPasswordPhoneError');
  const btn = document.getElementById('forgotPasswordPhoneBtn');
  if (errEl) errEl.textContent = '';

  const phone = ngLocalDigits(phoneInp?.value || '');

  if (phone.length !== 10) {
    if (errEl) errEl.textContent = 'Please enter a valid 10-digit Nigerian phone number.';
    return;
  }

  const fullPhone = '+234' + phone;

  if (!_fpPhoneOtpSent) {
    if (btn) { btn.disabled = true; btn.textContent = 'Sending SMS...'; }
    _fpPendingPhone = phone;

    let sent = false;
    if (typeof sendOtpToPhone === 'function') {
      try { sent = await sendOtpToPhone(fullPhone, { purpose: 'login' }); } catch (_) { sent = false; }
    }

    if (btn) btn.disabled = false;

    if (sent) {
      _fpPhoneOtpSent = true;
      if (otpGroup) otpGroup.style.display = 'block';
      if (btn) btn.textContent = 'Verify Code & Reset';
      if (otpInp) {
        otpInp.value = '';
        setTimeout(() => otpInp.focus(), 150);
      }
      showToast('SMS code sent to +234 ' + phone, 'info');
    } else {
      if (errEl) errEl.textContent = window._otpSendError || 'Could not send SMS code. Please try again.';
    }
    return;
  }

  const otp = (otpInp?.value || '').trim();
  if (!/^\d{4,6}$/.test(otp)) {
    if (errEl) errEl.textContent = 'Enter the verification code from your SMS.';
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }

  let verified = false;
  if (typeof verifyOtp === 'function') {
    try {
      const res = await verifyOtp(fullPhone, otp);
      verified = res && res.success;
    } catch (_) { verified = false; }
  }

  if (btn) btn.disabled = false;

  if (verified) {
    _fpPhoneOtpSent = false;
    showToast('Phone verified. Signing you in to the account linked to this number.', 'success');
    closeForgotPasswordModal();
  } else {
    if (errEl) errEl.textContent = 'Invalid verification code. Please try again.';
  }
}

// ==========================================================
// PHONE VERIFICATION MODAL
// ==========================================================

let _pendingPhoneNumber = '';

// Phone numbers are stored as "+2348012345678" (sometimes "8012345678"): the 10 local digits…
function ngLocalDigits(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('234') && d.length >= 13) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return d;
}
// …and how to show them: "+234 801 234 5678".
function formatNgPhone(p) {
  const d = ngLocalDigits(p);
  return d.length === 10 ? `+234 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : String(p || '');
}
window.ngLocalDigits = ngLocalDigits;
window.formatNgPhone = formatNgPhone;

function openPhoneVerificationModal() {
  const modal = document.getElementById('phoneVerifyModal');
  if (!modal) return;
  showPhoneStep1();
  const saved = currentUser.phone || '';
  const sub = document.getElementById('settingsPhoneSub');
  if (saved && (currentUser.phoneVerified || currentUser.isPhoneVerified) && sub) {
    sub.textContent = `${formatNgPhone(saved)} · Verified`;
  }
  modal.style.display = 'flex';
  const inp = document.getElementById('phoneNumberInput');
  if (inp) { inp.value = ngLocalDigits(saved); setTimeout(() => inp.focus(), 150); }
}

function closePhoneVerificationModal() {
  const modal = document.getElementById('phoneVerifyModal');
  if (modal) modal.style.display = 'none';
}

function showPhoneStep1() {
  const s1 = document.getElementById('phoneStep1');
  const s2 = document.getElementById('phoneStep2');
  if (s1) s1.style.display = 'flex';
  if (s2) s2.style.display = 'none';
  const err = document.getElementById('phoneStep1Error');
  if (err) err.textContent = '';
}

async function sendPhoneOtp() {
  const phoneEl = document.getElementById('phoneNumberInput');
  const errEl = document.getElementById('phoneStep1Error');
  const btn = document.getElementById('phoneSendOtpBtn');
  let phone = ngLocalDigits(phoneEl ? phoneEl.value : '');
  if (phone.length !== 10) {
    if (errEl) errEl.textContent = 'Enter a valid 10-digit Nigerian phone number.';
    return;
  }

  const fullPhone = '+234' + phone;
  _pendingPhoneNumber = phone;

  if (errEl) errEl.textContent = '';
  btn.disabled = true;
  btn.textContent = 'Sending code...';

  let sent = false;
  if (typeof sendOtpToPhone === 'function') {
    try { sent = await sendOtpToPhone(fullPhone); } catch (e) { sent = false; }
  }

  btn.disabled = false;
  btn.textContent = 'Send Verification Code';

  if (sent) {
    const s1 = document.getElementById('phoneStep1');
    const s2 = document.getElementById('phoneStep2');
    if (s1) s1.style.display = 'none';
    if (s2) s2.style.display = 'flex';
    const sentTo = document.getElementById('phoneOtpSentTo');
    if (sentTo) sentTo.textContent = 'Code sent to ' + formatNgPhone(_pendingPhoneNumber);

    const helper = document.getElementById('phoneOtpHelper');
    if (helper) helper.style.display = 'none';

    const otpInp = document.getElementById('otpInput');
    if (otpInp) {
      otpInp.value = '';
      setTimeout(() => otpInp.focus(), 150);
    }
  } else if (errEl) {
    errEl.textContent = window._otpSendError || 'We couldn’t send a code. Please try again.';
  }
}

async function verifyPhoneOtp() {
  const otpEl = document.getElementById('otpInput');
  const errEl = document.getElementById('phoneStep2Error');
  const btn = document.getElementById('phoneVerifyOtpBtn');
  const otp = otpEl ? otpEl.value.trim() : '';

  if (!/^\d{4,6}$/.test(otp)) {
    if (errEl) errEl.textContent = 'Enter the verification code.';
    return;
  }

  if (errEl) errEl.textContent = '';
  btn.disabled = true;
  btn.textContent = 'Verifying...';

  const fullPhone = '+234' + _pendingPhoneNumber;
  let verified = false;
  let failReason = '';

  if (typeof verifyPhoneOwnershipOnly === 'function') {
    try {
      const result = await verifyPhoneOwnershipOnly(fullPhone, otp);
      verified = result && result.success;
      // e.g. "This phone number is already used on another Hook Me by Sam account…"
      failReason = (result && result.error) || '';
    } catch (e) { verified = false; }
  }

  btn.disabled = false;
  btn.textContent = 'Verify Code';

  if (verified) {
    currentUser.phone = _pendingPhoneNumber;
    currentUser.phoneVerified = true;
    currentUser.isPhoneVerified = true;
    saveToStorage();
    // Backend already marks the authenticated account as phoneVerified.
    renderSettingsScreen();
    showToast('Phone number verified!', 'gold');
    closePhoneVerificationModal();
  } else {
    if (errEl) errEl.textContent = failReason || 'Incorrect code. Please try again.';
  }
}

// ==========================================================
// STORY UPLOADS — user can post their own photo story
// ==========================================================

// ==========================================================
// STORY UPLOADS — Fast canvas compression & multiple stories
// ==========================================================

let userStories = (() => {
  try {
    const parsed = JSON.parse(localStorage.getItem('hmbs_user_stories') || '[]');
    const now = Date.now();
    return Array.isArray(parsed) ? parsed.filter(s => !s.createdAt || (now - s.createdAt < 24 * 60 * 60 * 1000)) : [];
  } catch (e) {
    return [];
  }
})();

function compressStoryImage(file, maxDim = 1080, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function openYourStoryUpload(event) {
  if (event && event.stopPropagation) event.stopPropagation();
  let fileInput = document.getElementById('storyFileInput');
  if (!fileInput) {
    fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.id = 'storyFileInput';
    fileInput.accept = 'image/*,video/*';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', handleStoryPhotoSelected);
    document.body.appendChild(fileInput);
  } else {
    fileInput.accept = 'image/*,video/*';
  }
  fileInput.value = '';
  fileInput.click();
}

async function handleStoryPhotoSelected(event) {
  const file = event.target.files && event.target.files[0];
  if (event.target) event.target.value = '';
  if (!file) return;
  const isVideo = Boolean(
    (file.type && file.type.startsWith('video/')) ||
    (file.name && file.name.match(/\.(mp4|mov|webm|m4v|3gp|mkv)$/i))
  );

  if (isVideo && file.size > 30 * 1024 * 1024) {
    showToast('Video exceeds 30MB limit. Please choose a shorter video.', 'error');
    return;
  }

  // Photo stories are checked on the phone first; explicit ones aren't posted.
  if (!isVideo) {
    try {
      const probe = URL.createObjectURL(file);
      const score = await nsfwScore(probe);
      URL.revokeObjectURL(probe);
      if (score >= NSFW_BLOCK_AT) {
        showToast('This photo can’t be posted because it may contain nudity.', 'error');
        return;
      }
    } catch (_) { /* checker unavailable: post as normal; viewers' phones still blur */ }
  }

  // 1. Instantly start circular progress loader across the status card!
  const previewUrl = URL.createObjectURL(file);
  window._isUploadingStory = true;
  window._uploadingStoryPreview = previewUrl;
  renderStoriesRow();

  try {
    let finalUrl = '';
    let storagePath = '';
    let blobToUpload = file;

    if (!isVideo) {
      // Compress image
      try {
        const compressedDataUrl = await compressStoryImage(file, 1080, 0.78);
        blobToUpload = await (await fetch(compressedDataUrl)).blob();
        blobToUpload.name = `story_${Date.now()}.jpg`;
      } catch (cErr) {
        console.warn('Story image compression warning:', cErr);
        blobToUpload = file;
      }
    }

    // 2. Upload directly to Firebase Storage
    // The app may have opened before the server finished updating: ask again before giving up on a video.
    if (isVideo && !window._backendMediaUpload && typeof refreshMediaHost === 'function') await refreshMediaHost();
    if (typeof uploadFileToBackend === 'function' && typeof canUploadMedia === 'function' && canUploadMedia()) {
      try {
        const uploadPromise = uploadFileToBackend(
          blobToUpload,
          'stories',
          true,
          isVideo ? (file.type || 'video/mp4') : 'image/jpeg'
        );
        const timeoutPromise = new Promise(res => setTimeout(() => res(null), 60000));
        const uploaded = await Promise.race([uploadPromise, timeoutPromise]);
        const cloudUrl = typeof uploaded === 'string' ? uploaded : (uploaded?.url || null);
        if (cloudUrl) {
          finalUrl = cloudUrl;
          storagePath = uploaded?.storagePath || '';
        } else {
          console.warn('Story upload timed out or returned no URL');
        }
      } catch (err) {
        console.warn('Story media upload warning:', err.message);
      }
    }

    // Fallback URL for local display if offline/no storage
    if (!finalUrl) {
      if (isVideo) {
        window._isUploadingStory = false;
        window._uploadingStoryPreview = null;
        renderStoriesRow();
        showToast(videoUploadProblem(), 'error');
        return;
      } else {
        finalUrl = previewUrl;
      }
    }

    const myUid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || currentUser?.id || currentUser?.uid || '';
    const storyDocId = 'story_' + myUid + '_' + Date.now();
    const story = {
      id: storyDocId,
      docId: storyDocId,
      name: currentUser.name || 'You',
      image: finalUrl,
      thumb: currentUser.avatar || currentUser.image || finalUrl,
      video: isVideo ? finalUrl : null,
      isVideo: isVideo,
      mediaType: isVideo ? 'video' : 'image',
      storagePath,
      location: currentUser.location || 'Lagos',
      bio: isVideo ? 'Video status' : 'My latest story',
      tags: currentUser.interests || [],
      isUserStory: true,
      ownerId: myUid,
      createdAt: Date.now(),
      expiresAt: Date.now() + 24 * 60 * 60 * 1000
    };

    // 3. Save to Firestore so other users can see it immediately
    if (typeof uploadStoryToFirestore === 'function' && typeof fbAuth !== 'undefined' && fbAuth?.currentUser) {
      try {
        await uploadStoryToFirestore(story);
      } catch (fErr) {
        console.warn('uploadStoryToFirestore error:', fErr);
      }
    }

    // 4. Update local user stories list
    try { localStorage.removeItem('hmbs_user_stories_cleared'); } catch (_) {}
    if (!Array.isArray(userStories)) userStories = [];
    userStories.push(story);
    if (userStories.length > 15) userStories = userStories.slice(userStories.length - 15);
    try {
      localStorage.setItem('hmbs_user_stories', JSON.stringify(userStories));
    } catch (e) {
      console.warn('Story local storage write warning:', e);
    }

    // Complete upload state and refresh UI
    window._isUploadingStory = false;
    window._uploadingStoryPreview = null;
    renderStoriesRow();
    showToast(isVideo ? 'Video status posted!' : 'Status posted!', 'gold');

    // 5. View story smoothly
    setTimeout(() => {
      viewYourStory(userStories.length - 1);
    }, 250);
  } catch (err) {
    console.error('Story upload failed:', err);
    window._isUploadingStory = false;
    window._uploadingStoryPreview = null;
    renderStoriesRow();
    showToast('Could not process status media. Please try again.', 'error');
  }
}

// ==========================================================
// LEGAL MODALS: Terms, Privacy Policy, DMCA
// ==========================================================

// The documents themselves live in legal-content.js (shared with the public /terms,
// /privacy, /guidelines and /copyright pages).
function legalDoc(type) {
  const all = window.HMBS_LEGAL || {};
  return all[type] || all.terms || { title: 'Terms of Service', body: '<p>Loading…</p>' };
}

function showLegalModal(type) {
  const modal   = document.getElementById('legalModal');
  const titleEl = document.getElementById('legalModalTitle');
  const bodyEl  = document.getElementById('legalModalBody');
  const content = legalDoc(type);
  if (!modal) return;
  if (titleEl) titleEl.textContent = content.title;
  if (bodyEl)  {
    bodyEl.innerHTML = content.body;
    bodyEl.scrollTop = 0;
    // Contents links scroll inside the sheet; links to another document switch to it.
    bodyEl.onclick = (e) => {
      const other = e.target.closest('[data-legal]');
      if (other) { e.preventDefault(); showLegalModal(other.dataset.legal); return; }
      const jump = e.target.closest('a[href^="#s"]');
      if (jump) { e.preventDefault(); const t = bodyEl.querySelector(jump.getAttribute('href')); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    };
  }
  modal.style.display = 'flex';
}
window.showLegalModal = showLegalModal;

function closeLegalModal() {
  const modal = document.getElementById('legalModal');
  if (modal) modal.style.display = 'none';
}

function openTermsModal() {
  showLegalModal('terms');
}
window.openTermsModal = openTermsModal;

function openPrivacyModal() {
  showLegalModal('privacy');
}
window.openPrivacyModal = openPrivacyModal;

// Ensure hardware back/forward navigation is initialized
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initNavigationHistory);
} else {
  initNavigationHistory();
}

// Mobile Keyboard Behavior: Lock chat header at top (WhatsApp style), adjust safe area, and handle dismissals
(function initMobileKeyboardHandler() {
  const chatInputEl = document.getElementById('chatInput');
  const chatMessagesEl = document.getElementById('chatMessages');
  const appShell = document.querySelector('.app-shell');
  let kbBlurTimer = null;

  function updateKeyboardState(isKbOpen) {
    document.body.classList.toggle('keyboard-visible', isKbOpen);
    document.body.classList.toggle('keyboard-open', isKbOpen);
    if (appShell) {
      appShell.classList.toggle('keyboard-visible', isKbOpen);
      appShell.classList.toggle('keyboard-open', isKbOpen);
    }
  }

  let scrollRaf = null;

  function alignViewport() {
    const isKbOpen = window.visualViewport
      ? (window.visualViewport.height < window.innerHeight - 70)
      : false;
    updateKeyboardState(isKbOpen);

    if (appState.currentScreen === 'chat' && chatMessagesEl) {
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      scrollRaf = requestAnimationFrame(() => {
        chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
      });
    }
  }

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', alignViewport);
  }

  // Global focusin / focusout for instant virtual keyboard reaction across all screens
  document.addEventListener('focusin', (e) => {
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      const type = (target.getAttribute('type') || '').toLowerCase();
      if (!['checkbox', 'radio', 'range', 'file', 'button', 'submit'].includes(type)) {
        if (kbBlurTimer) {
          clearTimeout(kbBlurTimer);
          kbBlurTimer = null;
        }
        updateKeyboardState(true);
        if (appState.currentScreen === 'chat') {
          setTimeout(alignViewport, 150);
        }
      }
    }
  }, { passive: true });

  document.addEventListener('focusout', (e) => {
    const target = e.target;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      kbBlurTimer = setTimeout(() => {
        const active = document.activeElement;
        const stillTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable);
        if (!stillTyping) {
          const isKbOpen = window.visualViewport ? (window.visualViewport.height < window.innerHeight - 70) : false;
          updateKeyboardState(isKbOpen);
        }
      }, 150);
    }
  }, { passive: true });

  // Tap on chat messages area dismisses virtual keyboard (WhatsApp & Telegram style)
  if (chatMessagesEl) {
    chatMessagesEl.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('.msg-reaction-pill') || e.target.closest('a') || e.target.closest('.chat-empty-ib-btn')) return;
      if (chatInputEl && document.activeElement === chatInputEl) {
        chatInputEl.blur();
      }
    });

    let touchStartY = 0;
    chatMessagesEl.addEventListener('touchstart', (e) => {
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    chatMessagesEl.addEventListener('touchmove', (e) => {
      const currentY = e.touches[0].clientY;
      if (currentY - touchStartY > 35 && chatInputEl && document.activeElement === chatInputEl) {
        chatInputEl.blur();
      }
    }, { passive: true });
  }
})();

// =====================================================
// HOOKME PROFILE PREVIEW & SAFETY TOOLKIT LOGIC
// =====================================================
let _hkPreviewPhotoIndex = 0;
let _hkPreviewPhotosList = [];

function openProfileCardPreview() {
  const modal = document.getElementById('profilePreviewModal');
  if (!modal) return;

  _hkPreviewPhotosList = Array.isArray(currentUser.photos) && currentUser.photos.length > 0
    ? currentUser.photos.filter(Boolean)
    : (currentUser.image ? [currentUser.image] : []);

  _hkPreviewPhotoIndex = 0;

  const nameEl = document.getElementById('hkPreviewName');
  const locEl = document.getElementById('hkPreviewLoc');
  const bioEl = document.getElementById('hkPreviewBio');
  const tagsEl = document.getElementById('hkPreviewTags');

  const displayName = currentUser.name || currentUser.displayName || 'You';
  const rawAge = Number(currentUser.age);
  const displayAge = Number.isFinite(rawAge) && rawAge >= 18 ? rawAge : null;
  const displayLoc = String(currentUser.location || '').replace(/^[📍\s]+/, '').trim();
  const displayBio = String(currentUser.bio || '').trim();
  const displayInterests = Array.isArray(currentUser.interests)
    ? currentUser.interests.filter(t => typeof t === 'string' && t.trim())
    : [];

  if (nameEl) nameEl.textContent = displayAge ? displayName + ', ' + displayAge : displayName;
  if (locEl) { locEl.textContent = displayLoc; locEl.style.display = displayLoc ? '' : 'none'; }
  if (bioEl) { bioEl.textContent = displayBio; bioEl.style.display = displayBio ? '' : 'none'; }
  if (tagsEl) {
    tagsEl.innerHTML = displayInterests.map(t => `<span class="preview-tag">${escHtml(t)}</span>`).join('');
  }


  _renderPreviewCardPhoto();
  modal.style.display = 'flex';
}

function closeProfileCardPreview() {
  const modal = document.getElementById('profilePreviewModal');
  if (modal) modal.style.display = 'none';
}

function _renderPreviewCardPhoto() {
  const imgEl = document.getElementById('hkPreviewPhotoImg');
  const barsEl = document.getElementById('hkPreviewBars');
  const emptyEl = document.getElementById('hkPreviewEmpty');
  const hasPhotos = _hkPreviewPhotosList.length > 0;

  if (imgEl && !hasPhotos) imgEl.removeAttribute('src');
  if (imgEl && hasPhotos) {
    const currentUrl = _hkPreviewPhotosList[_hkPreviewPhotoIndex] || _hkPreviewPhotosList[0];
    imgEl.src = currentUrl;
  }
  if (imgEl) imgEl.hidden = !hasPhotos;
  if (emptyEl) emptyEl.hidden = hasPhotos;
  document.querySelectorAll('#hkPreviewPhotoWrap .preview-tap').forEach(b => { b.hidden = _hkPreviewPhotosList.length < 2; });

  if (barsEl) {
    if (_hkPreviewPhotosList.length > 1) {
      barsEl.style.display = 'flex';
      barsEl.innerHTML = _hkPreviewPhotosList.map((_, i) => `
        <span class="preview-bar${i === _hkPreviewPhotoIndex ? ' active' : ''}"></span>
      `).join('');
    } else {
      barsEl.style.display = 'none';
      barsEl.innerHTML = '';
    }
  }
}

function hkNextPreviewPhoto(e) {
  if (e) e.stopPropagation();
  if (_hkPreviewPhotosList.length <= 1) return;
  _hkPreviewPhotoIndex = (_hkPreviewPhotoIndex + 1) % _hkPreviewPhotosList.length;
  _renderPreviewCardPhoto();
}

function hkPrevPreviewPhoto(e) {
  if (e) e.stopPropagation();
  if (_hkPreviewPhotosList.length <= 1) return;
  _hkPreviewPhotoIndex = (_hkPreviewPhotoIndex - 1 + _hkPreviewPhotosList.length) % _hkPreviewPhotosList.length;
  _renderPreviewCardPhoto();
}

function openSafetyToolkitModal() {
  if (typeof openSafetyToolkit === 'function') {
    openSafetyToolkit();
  } else {
    const m = document.getElementById('safetyToolkitModal');
    if (m) m.style.display = 'flex';
  }
}
window.openSafetyToolkitModal = openSafetyToolkitModal;

function closeSafetyToolkitModal() {
  if (typeof closeSafetyToolkit === 'function') {
    closeSafetyToolkit();
  } else {
    const m = document.getElementById('safetyToolkitModal');
    if (m) m.style.display = 'none';
  }
}
window.closeSafetyToolkitModal = closeSafetyToolkitModal;

// ==========================================================
// DEVICE PERMISSIONS & VIDEO CALL QUALITY MODALS
// ==========================================================

function updateDevicePermissionsSubtext(el) {
  if (!el) return;
  if (!navigator.permissions) {
    el.textContent = 'Manage camera, microphone and location';
    return;
  }
  Promise.all([
    navigator.permissions.query({ name: 'camera' }).catch(() => null),
    navigator.permissions.query({ name: 'microphone' }).catch(() => null)
  ]).then(([cam, mic]) => {
    if (cam?.state === 'granted' && mic?.state === 'granted') {
      el.textContent = 'Camera and microphone are allowed';
    } else if (cam?.state === 'denied' || mic?.state === 'denied') {
      el.textContent = isNativeApp() ? 'Blocked. Allow them in your phone settings.' : 'Blocked. Allow them in your browser settings.';
    } else {
      el.textContent = 'Tap to check and allow';
    }
  }).catch(() => {
    el.textContent = 'Tap to check permissions';
  });
}
window.updateDevicePermissionsSubtext = updateDevicePermissionsSubtext;

const DEVICE_PERMS = [
  { key: 'camera', label: 'Camera', icon: 'video', why: 'Video calls', query: 'camera' },
  { key: 'microphone', label: 'Microphone', icon: 'mic', why: 'Voice notes and calls', query: 'microphone' },
  { key: 'location', label: 'Location', icon: 'map-pin', why: 'Showing people near you', query: 'geolocation' },
  { key: 'notifications', label: 'Notifications', icon: 'bell', why: 'New messages and calls', query: null }
];

async function openDevicePermissionsModal() {
  const rows = DEVICE_PERMS.map(p => `
    <div class="row">
      <span class="row-icon"><svg class="i" aria-hidden="true"><use href="#i-${p.icon}"/></svg></span>
      <span class="row-body">
        <span class="row-title">${p.label}</span>
        <span class="row-sub" id="perm-${p.key}-why">${p.why}</span>
        <span class="perm-status" id="perm-${p.key}-status" role="status">Checking…</span>
      </span>
      <button type="button" class="btn btn-secondary btn-sm" id="perm-${p.key}-btn" data-perm="${p.key}" hidden>Allow</button>
    </div>`).join('');
  const { overlay } = openSheetDialog({
    id: 'devicePermissionsModalOverlay',
    title: 'Camera, microphone and more',
    sub: 'Only used for the features listed. You can turn any of them off in your ' + (isNativeApp() ? 'phone' : 'browser') + ' settings.',
    body: `<div class="list">${rows}</div>`,
    foot: '<button type="button" class="btn btn-secondary" data-sheet-close>Done</button><button type="button" class="btn btn-primary" data-perm-all>Allow all</button>',
    onClose: () => { renderSettingsScreen(); }
  });
  overlay.addEventListener('click', (e) => {
    const one = e.target.closest('[data-perm]');
    if (one) requestDevicePermission(one.dataset.perm);
    if (e.target.closest('[data-perm-all]')) requestAllDevicePermissions();
  });
  refreshDevicePermissionsUI();
}
window.openDevicePermissionsModal = openDevicePermissionsModal;

function closeDevicePermissionsModal() {
  closeSheetDialog('devicePermissionsModalOverlay');
}
window.closeDevicePermissionsModal = closeDevicePermissionsModal;

async function refreshDevicePermissionsUI() {
  const apply = (key, state) => {
    const status = document.getElementById(`perm-${key}-status`);
    const btn = document.getElementById(`perm-${key}-btn`);
    if (!status || !btn) return;
    status.className = 'perm-status' + (state === 'granted' ? ' is-ok' : state === 'denied' ? ' is-bad' : '');
    if (state === 'granted') { status.textContent = 'Allowed'; btn.hidden = true; }
    else if (state === 'denied' && key === 'notifications' && isNativeApp()) { status.textContent = 'Blocked. Tap to turn them on in your phone settings.'; btn.hidden = false; }
    else if (state === 'denied') { status.textContent = 'Blocked. Change this in your browser’s site settings.'; btn.hidden = true; }
    else if (state === 'unsupported') { status.textContent = 'Not available on this device'; btn.hidden = true; }
    else { status.textContent = 'Not allowed yet'; btn.hidden = false; }
  };
  for (const p of DEVICE_PERMS) {
    if (p.key === 'notifications') {
      const np = notifPermission();
      apply(p.key, np === 'default' ? 'prompt' : np);
      continue;
    }
    let state = 'prompt';
    if (navigator.permissions) {
      try { state = (await navigator.permissions.query({ name: p.query })).state; } catch (_) { state = 'prompt'; }
    }
    apply(p.key, state);
  }
}

async function requestDevicePermission(type) {
  try {
    if (type === 'camera') {
      const s = await navigator.mediaDevices.getUserMedia({ video: true });
      s.getTracks().forEach(t => t.stop());
    } else if (type === 'microphone') {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach(t => t.stop());
    } else if (type === 'location') {
      await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000 }));
    } else if (type === 'notifications') {
      if (notifPermission() === 'denied' && openAppNotificationSettings()) return;
      await requestNotifPermission();
      if (notifPermission() === 'granted' && typeof initPushNotifications === 'function') initPushNotifications();
    }
  } catch (err) {
    console.warn(`Permission request for ${type} failed:`, err);
    showToast(`Could not turn on ${type}. Check your browser’s site settings.`, 'warning');
  }
  refreshDevicePermissionsUI();
}
window.requestDevicePermission = requestDevicePermission;

async function requestAllDevicePermissions() {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    s.getTracks().forEach(t => t.stop());
  } catch (_) {}
  try {
    await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 6000 }));
  } catch (_) {}
  try {
    if (notifPermission() === 'default') await requestNotifPermission();
  } catch (_) {}
  refreshDevicePermissionsUI();
}
window.requestAllDevicePermissions = requestAllDevicePermissions;

// Video Call Quality Selection Modal
function openVideoQualityModal() {
  const current = localStorage.getItem('videoCallQuality') || '1080p';
  const options = [
    ['1080p', '1080p', 'Sharpest picture (1920×1080). Uses the most data.'],
    ['720p', '720p', 'Balanced picture (1280×720). Moderate data use.'],
    ['480p', '480p', 'Lowest data use (640×480). Best on slow connections.']
  ];
  const body = document.createElement('div');
  body.className = 'choice-list';
  body.setAttribute('role', 'radiogroup');
  body.setAttribute('aria-label', 'Video call quality');
  options.forEach(([value, label, desc]) => {
    const row = document.createElement('label');
    row.className = 'choice choice-radio';
    const input = document.createElement('input');
    input.type = 'radio'; input.name = 'videoQuality'; input.value = value;
    input.checked = value === current;
    const text = document.createElement('span');
    text.className = 'choice-text';
    const t = document.createElement('span'); t.textContent = label;
    const d = document.createElement('span'); d.className = 'choice-sub'; d.textContent = desc;
    text.append(t, d);
    row.append(input, text);
    body.appendChild(row);
  });
  const { overlay } = openSheetDialog({
    id: 'videoQualityModalOverlay',
    title: 'Video call quality',
    sub: 'Higher quality looks sharper but uses more mobile data.',
    body,
    foot: '<button type="button" class="btn btn-primary btn-block" data-sheet-close>Done</button>',
    onClose: () => { renderSettingsScreen(); }
  });
  overlay.addEventListener('change', (e) => {
    if (e.target.name === 'videoQuality') selectVideoQuality(e.target.value);
  });
}
window.openVideoQualityModal = openVideoQualityModal;

function closeVideoQualityModal() {
  closeSheetDialog('videoQualityModalOverlay');
}
window.closeVideoQualityModal = closeVideoQualityModal;

function selectVideoQuality(quality) {
  try { localStorage.setItem('videoCallQuality', quality); } catch (_) {}
}
window.selectVideoQuality = selectVideoQuality;

// ==========================================================
// HAPTIC FEEDBACK — Unified helper
// ==========================================================
function haptic(type = 'light') {
  if (!navigator.vibrate) return;
  try {
    switch (type) {
      case 'light':   navigator.vibrate(8);          break;
      case 'medium':  navigator.vibrate(18);         break;
      case 'heavy':   navigator.vibrate(35);         break;
      case 'success': navigator.vibrate([10, 40, 15]);  break;
      case 'match':   navigator.vibrate([20, 40, 30, 60, 20]); break;
      case 'swipe':   navigator.vibrate(12);         break;
      case 'error':   navigator.vibrate([30, 20, 30]); break;
      default:        navigator.vibrate(10);
    }
  } catch (_) {}
}
window.haptic = haptic;

// Patch pulseClick to add haptic
const _origPulseClick = window.pulseClick;
window.pulseClick = function(el) {
  haptic('light');
  if (typeof _origPulseClick === 'function') _origPulseClick(el);
};

// ==========================================================
// SKELETON LOADING CARDS
// ==========================================================
function showSkeletonCards() {
  const stack = document.getElementById('cardStack');
  const emptyState = document.getElementById('stackEmpty');
  const controls = document.getElementById('actionRow');
  if (!stack) return;

  if (emptyState) emptyState.style.display = 'none';
  if (controls) { controls.style.opacity = '0.3'; controls.style.pointerEvents = 'none'; }

  stack.innerHTML = `
    <div class="skeleton-card sk-back">
      <div class="sk-photo sk-shimmer"></div>
      <div class="sk-info">
        <div class="sk-line wide sk-shimmer"></div>
        <div class="sk-tags">
          <div class="sk-tag sk-shimmer"></div>
          <div class="sk-tag sk-shimmer"></div>
          <div class="sk-tag sk-shimmer"></div>
        </div>
        <div class="sk-line short sk-shimmer"></div>
      </div>
    </div>
    <div class="skeleton-card sk-front">
      <div class="sk-photo sk-shimmer"></div>
      <div class="sk-info">
        <div class="sk-line wide sk-shimmer"></div>
        <div class="sk-tags">
          <div class="sk-tag sk-shimmer"></div>
          <div class="sk-tag sk-shimmer"></div>
          <div class="sk-tag sk-shimmer"></div>
        </div>
        <div class="sk-line short sk-shimmer"></div>
      </div>
    </div>
  `;
}
window.showSkeletonCards = showSkeletonCards;

// Patch loadProfilesForDiscovery to show skeletons first
const _origLoadProfiles = window.loadProfilesForDiscovery;
window.loadProfilesForDiscovery = async function() {
  // Shimmer only when there's nothing to show yet; saved cards stay on screen while fresh ones load.
  if (isRealUserLoggedIn() && !(profileStack && profileStack.length) && !document.querySelector('#cardStack .profile-card')) {
    showSkeletonCards();
  }
  if (typeof _origLoadProfiles === 'function') {
    return _origLoadProfiles.call(this, ...arguments);
  }
};

// ==========================================================
// ONBOARDING WIZARD: 5 steps for a new account. Nothing is pre-selected and
// only what the person chose is saved.
// ==========================================================
const OB_STEPS = 5;
const _obState = {
  currentStep: 1,
  name: '',
  username: '',
  age: '',
  gender: '',
  interestedIn: '',
  intent: '',
  interests: [],
  bio: ''
};

function showOnboardingWizard(prefillName) {
  const wiz = document.getElementById('onboardingWizard');
  if (!wiz) return;

  const curUser = (typeof currentUser !== 'undefined' ? currentUser : window.currentUser) || {};
  const targetName = (prefillName || curUser.name || curUser.displayName || '').trim();
  const targetUsername = (curUser.username || '').replace(/@.*$/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
  const rawAge = Number(curUser.age);
  const targetAge = (Number.isFinite(rawAge) && rawAge >= 18 && rawAge <= 99) ? Math.floor(rawAge) : '';

  _obState.name = targetName;
  _obState.username = targetUsername;
  _obState.age = targetAge;
  _obState.gender = curUser.gender || '';
  _obState.interestedIn = curUser.interestedIn || '';
  _obState.intent = curUser.intent || '';
  _obState.interests = Array.isArray(curUser.interests) ? [...curUser.interests] : [];
  _obState.bio = curUser.bio || '';

  const nameInput = document.getElementById('obNameInput');
  if (nameInput) nameInput.value = _obState.name;
  const usernameInput = document.getElementById('obUsernameInput');
  if (usernameInput) usernameInput.value = _obState.username;
  const ageInput = document.getElementById('obAgeInput');
  if (ageInput) ageInput.value = _obState.age;
  const bioInput = document.getElementById('obBioInput');
  if (bioInput) {
    bioInput.value = _obState.bio;
    const count = document.getElementById('obBioCount');
    if (count) count.textContent = bioInput.value.length;
  }

  // Pre-select gender in wizard
  const genderGrid = document.getElementById('obGenderGrid');
  if (genderGrid) {
    genderGrid.querySelectorAll('[role="radio"]').forEach(o => {
      const match = _obState.gender && o.dataset.val && o.dataset.val.toLowerCase() === _obState.gender.toLowerCase();
      o.classList.toggle('selected', Boolean(match));
      o.setAttribute('aria-checked', String(Boolean(match)));
    });
  }

  // Pre-select interestedIn
  const interestedGrid = document.getElementById('obInterestedGrid');
  if (interestedGrid) {
    interestedGrid.querySelectorAll('[role="radio"]').forEach(o => {
      const match = _obState.interestedIn && o.dataset.val && o.dataset.val.toLowerCase() === _obState.interestedIn.toLowerCase();
      o.classList.toggle('selected', Boolean(match));
      o.setAttribute('aria-checked', String(Boolean(match)));
    });
  }

  // Pre-select intent
  const intentGrid = document.getElementById('obIntentGrid');
  if (intentGrid) {
    intentGrid.querySelectorAll('[role="radio"]').forEach(o => {
      const match = _obState.intent && o.dataset.intent && o.dataset.intent.toLowerCase() === _obState.intent.toLowerCase();
      o.classList.toggle('selected', Boolean(match));
      o.setAttribute('aria-checked', String(Boolean(match)));
    });
  }

  // Pre-select interests
  const interestsGrid = document.getElementById('obInterestsGrid');
  if (interestsGrid) {
    const curSet = new Set(_obState.interests.map(i => i.toLowerCase()));
    interestsGrid.querySelectorAll('.chip-choice').forEach(chip => {
      const chipText = chip.textContent.trim().toLowerCase();
      const match = curSet.has(chipText);
      chip.classList.toggle('selected', match);
      chip.setAttribute('aria-pressed', String(match));
    });
    const countEl = document.getElementById('obInterestCount');
    if (countEl) countEl.textContent = `${_obState.interests.length} of 5 selected`;
  }

  // If existing user is completing their profile:
  const obTitle = document.getElementById('obTitle');
  const obSub = document.querySelector('#obStep1 .wiz-sub');
  if (targetName && (!targetAge || !_obState.gender || !_obState.username)) {
    if (obTitle) obTitle.textContent = `Complete your profile, ${targetName}`;
    if (obSub) obSub.textContent = 'An adult age (18+), gender, and username are required so people can discover you.';
  } else {
    if (obTitle) obTitle.textContent = 'Welcome to Hook Me by Sam';
    if (obSub) obSub.textContent = 'Set up your profile in a minute. Everything except your name, username, and age is optional.';
  }

  _obState.currentStep = 1;
  wiz.style.display = 'flex';
  _obShowStep(1);

  let focusTarget = '#obNameInput';
  if (targetName && !_obState.username) focusTarget = '#obUsernameInput';
  else if (targetName && _obState.username && !targetAge) focusTarget = '#obAgeInput';
  else if (targetName && !targetAge) focusTarget = '#obAgeInput';
  dialogOpened(wiz, { focus: focusTarget });

  if (bioInput && !bioInput._counterBound) {
    bioInput._counterBound = true;
    bioInput.addEventListener('input', () => {
      const count = document.getElementById('obBioCount');
      if (count) count.textContent = bioInput.value.length;
    });
  }
}
window.showOnboardingWizard = showOnboardingWizard;

function _obCloseWizard() {
  const wiz = document.getElementById('onboardingWizard');
  if (wiz) { wiz.style.display = 'none'; dialogClosed(wiz); }
}

function _obShowStep(stepNum) {
  document.querySelectorAll('.ob-step').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('obStep' + stepNum);
  if (target) target.classList.add('active');

  const label = document.getElementById('obStepLabel');
  if (label) label.textContent = `Step ${stepNum} of ${OB_STEPS}`;
  const fill = document.getElementById('obProgressFill');
  if (fill) fill.style.width = (stepNum / OB_STEPS * 100) + '%';
  document.getElementById('obProgress')?.setAttribute('aria-valuenow', String(stepNum));

  const skipBtn = document.getElementById('obSkipBtn');
  if (skipBtn) skipBtn.style.visibility = stepNum < OB_STEPS ? 'visible' : 'hidden';
  const backBtn = document.getElementById('obBackBtn');
  if (backBtn) backBtn.style.visibility = stepNum > 1 ? 'visible' : 'hidden';
  const nextBtn = document.getElementById('obNextBtn');
  if (nextBtn) nextBtn.textContent = stepNum === OB_STEPS ? 'Finish' : 'Continue';

  document.querySelector('#onboardingWizard .wiz-scroll')?.scrollTo(0, 0);
  _obState.currentStep = stepNum;
  const heading = target?.querySelector('h1');
  if (heading) { heading.setAttribute('tabindex', '-1'); if (stepNum > 1) heading.focus({ preventScroll: true }); }
}

function obBackCurrent() {
  if (_obState.currentStep > 1) _obShowStep(_obState.currentStep - 1);
}
window.obBackCurrent = obBackCurrent;

// Radio-style groups: one choice at most, and clicking the chosen one again clears it.
function _obPickOne(el, key, value) {
  const group = el.parentElement;
  const wasOn = el.getAttribute('aria-checked') === 'true';
  group.querySelectorAll('[role="radio"]').forEach(o => { o.classList.remove('selected'); o.setAttribute('aria-checked', 'false'); });
  if (!wasOn) { el.classList.add('selected'); el.setAttribute('aria-checked', 'true'); }
  _obState[key] = wasOn ? '' : value;
}

function selectObGender(el) { _obPickOne(el, 'gender', el.dataset.val); }
window.selectObGender = selectObGender;

function selectObInterestIn(el) { _obPickOne(el, 'interestedIn', el.dataset.val); }
window.selectObInterestIn = selectObInterestIn;

function selectObIntent(el) { _obPickOne(el, 'intent', el.dataset.intent); }
window.selectObIntent = selectObIntent;

function selectSignupIntent(intent, el) {
  document.querySelectorAll('#signupIntentGrid .signup-intent-pill').forEach(p => { p.classList.remove('selected'); p.setAttribute('aria-checked', 'false'); });
  if (el) { el.classList.add('selected'); el.setAttribute('aria-checked', 'true'); }
  appState.signupIntent = intent;
  currentUser.intent = intent;
  haptic('light');
}
window.selectSignupIntent = selectSignupIntent;

function toggleObInterest(el) {
  const label = el.textContent.trim();
  const isSelected = el.classList.contains('selected');
  if (!isSelected && _obState.interests.length >= 5) {
    const countEl = document.getElementById('obInterestCount');
    if (countEl) countEl.textContent = 'You can pick up to 5. Remove one to add another.';
    return;
  }
  el.classList.toggle('selected');
  el.setAttribute('aria-pressed', String(el.classList.contains('selected')));
  if (el.classList.contains('selected')) _obState.interests.push(label);
  else _obState.interests = _obState.interests.filter(i => i !== label);
  const countEl = document.getElementById('obInterestCount');
  if (countEl) countEl.textContent = `${_obState.interests.length} of 5 selected`;
}
window.toggleObInterest = toggleObInterest;

function _obFieldError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(errorId);
  if (err) err.textContent = message || '';
  if (input) { if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
}

function obContinue() {
  obNext(_obState.currentStep);
}
window.obContinue = obContinue;

function obNext(fromStep) {
  if (fromStep === 1) {
    const nameInput = document.getElementById('obNameInput');
    const usernameInput = document.getElementById('obUsernameInput');
    const ageInput  = document.getElementById('obAgeInput');
    const name = (nameInput?.value || '').trim();
    const rawUsername = (usernameInput?.value || '').trim().toLowerCase().replace(/^@/, '');
    const age  = parseInt(ageInput?.value || '0', 10);
    _obFieldError('obNameInput', 'obNameError', '');
    _obFieldError('obUsernameInput', 'obUsernameError', '');
    _obFieldError('obAgeInput', 'obAgeError', '');
    if (!name) {
      _obFieldError('obNameInput', 'obNameError', 'Enter your first name.');
      nameInput?.focus();
      return;
    }
    if (!rawUsername || !/^[a-z0-9_]{3,30}$/i.test(rawUsername)) {
      _obFieldError('obUsernameInput', 'obUsernameError', 'Enter a username (3-30 letters, numbers, or underscores).');
      usernameInput?.focus();
      return;
    }
    if (!age || age < 18 || age > 99) {
      _obFieldError('obAgeInput', 'obAgeError', 'Enter an age from 18 to 99. Hook Me by Sam is for adults.');
      ageInput?.focus();
      return;
    }
    _obState.name = name;
    _obState.username = rawUsername;
    _obState.age  = age;
    _obShowStep(2);
  } else if (fromStep === 2) {
    if (!_obState.gender) {
      if (typeof showToast === 'function') showToast('Please select your gender to continue.', 'error');
      return;
    }
    _obShowStep(3);
  } else if (fromStep < OB_STEPS) {
    _obShowStep(fromStep + 1);
  } else {
    obFinish();
  }
}
window.obNext = obNext;

async function obFinish() {
  const bioInput = document.getElementById('obBioInput');
  _obState.bio = (bioInput?.value || '').trim();

  const btn = document.getElementById('obNextBtn');
  if (btn) { btn.disabled = true; btn.textContent = 'Saving…'; }

  // Apply only what the person entered
  if (_obState.name) currentUser.name = _obState.name;
  if (_obState.username) currentUser.username = _obState.username;
  if (_obState.age) currentUser.age = _obState.age;
  if (_obState.gender) currentUser.gender = _obState.gender;
  if (_obState.bio) currentUser.bio = _obState.bio;
  if (_obState.interests.length) currentUser.interests = _obState.interests;
  if (_obState.interestedIn) currentUser.interestedIn = normalizeInterestedIn(_obState.interestedIn) || 'everyone';
  if (_obState.intent) currentUser.intent = _obState.intent;

  if (typeof calculateProfileCompleteness === 'function') {
    calculateProfileCompleteness();
  }

  currentUser.displayName = currentUser.name;
  currentUser.onboardingComplete = true;
  currentUser.accountStatus = 'active';

  if (!currentUser.image && currentUser.avatar) currentUser.image = currentUser.avatar;
  if (!currentUser.avatar && currentUser.image) currentUser.avatar = currentUser.image;
  if (!Array.isArray(currentUser.photos) || currentUser.photos.length === 0) {
    if (currentUser.image) currentUser.photos = [currentUser.image];
  }

  appState.isLoggedIn = true;
  saveToStorage();

  try {
    await saveUserProfileToFirestore(currentUser);
  } catch (err) {
    console.warn('obFinish saveUserProfileToFirestore notice:', err.message);
  }

  _obCloseWizard();
  if (btn) { btn.disabled = false; btn.textContent = 'Finish'; }

  showScreen('discovery');
  initMainApp();
  setTimeout(() => {
    setTimeout(tryShowPwaBanner, 3500);
  }, 600);
}
window.obFinish = obFinish;

async function saveUserProfileToFirestore(user) {
  const target = user || currentUser;
  const uid = (typeof fbAuth !== 'undefined' && fbAuth?.currentUser?.uid) || target?.id;
  if (!uid || uid === 'me') return false;

  const validAge = Number(target.age);
  const cleanAge = (Number.isFinite(validAge) && validAge >= 18 && validAge <= 100) ? Math.floor(validAge) : null;
  const userName = target.name || target.displayName || 'User';
  const cleanUsername = (target.username || userName).toLowerCase().replace(/[^a-z0-9_]/g, '');
  const userPhoto = target.image || target.avatar || '';
  const userPhotos = Array.isArray(target.photos) && target.photos.length > 0 ? target.photos : (userPhoto ? [userPhoto] : []);

  const payload = {
    id: uid,
    name: userName,
    displayName: userName,
    username: cleanUsername || 'user',
    age: cleanAge,
    gender: target.gender || '',
    bio: target.bio || '',
    interests: Array.isArray(target.interests) ? target.interests : [],
    image: userPhoto,
    avatar: userPhoto,
    photos: userPhotos,
    location: target.location || '',
    onboardingComplete: target.onboardingComplete === true,
    accountStatus: (cleanAge && target.gender && cleanUsername && target.onboardingComplete === true) ? 'active' : 'pending_onboarding',
    updatedAt: (typeof firebase !== 'undefined' && firebase.firestore?.FieldValue?.serverTimestamp)
      ? firebase.firestore.FieldValue.serverTimestamp()
      : Date.now()
  };

  // Who they want to meet and what they are looking for go to the account too. They used to
  // stay only on this phone, so Discover fell back to showing everyone after a reinstall.
  const meet = normalizeInterestedIn(target.interestedIn);
  if (meet) payload.interestedIn = meet;
  const goal = normalizeIntent(target.intent);
  if (goal) payload.intent = goal;

  if (typeof fbDb !== 'undefined' && fbDb) {
    try {
      await fbDb.collection('users').doc(uid).set(payload, { merge: true });
    } catch (e) {
      console.warn('Could not save user profile to Firestore:', e.message);
    }
  }

  if (cleanAge && cleanAge >= 18 && target.gender && target.onboardingComplete === true) {
    try {
      await syncPublicProfileToFirestore(payload);
    } catch (e) {
      console.warn('Could not sync public profile after save:', e.message);
    }
  }
  return true;
}
window.saveUserProfileToFirestore = saveUserProfileToFirestore;

function skipOnboarding() {
  const age = Number(currentUser.age);
  const isComplete = Number.isFinite(age) && age >= 18 && currentUser.gender && currentUser.username;
  if (!isComplete) {
    showToast('Age (18+), gender, and username are required before entering Discovery.', 'error');
    return;
  }
  _obCloseWizard();
  currentUser.onboardingComplete = true;
  currentUser.accountStatus = 'active';
  appState.isLoggedIn = true;
  saveToStorage();
  showScreen('discovery');
  initMainApp();
}
window.skipOnboarding = skipOnboarding;

// Override handleGoogleLoginSuccess for brand new users to use the wizard
const _origGoogleSuccess = window.handleGoogleLoginSuccess;
window.handleGoogleLoginSuccess = async function(user, credential) {
  if (typeof _origGoogleSuccess === 'function') {
    await _origGoogleSuccess(user, credential);
  }
};

// ==========================================================
// PWA INSTALL BANNER
// ==========================================================
let _pwaInstallEvent = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  _pwaInstallEvent = e;
  // Only show after user is logged in and has been using app for a bit
  setTimeout(tryShowPwaBanner, 8000);
});

function tryShowPwaBanner() {
  // Don't show if: already installed, dismissed before, no install event
  if (!_pwaInstallEvent) return;
  if (localStorage.getItem('hmbs_pwa_dismissed') === '1') return;
  if (window.matchMedia('(display-mode: standalone)').matches) return;
  if (!appState.isLoggedIn) return;

  const banner = document.getElementById('pwaBanner');
  if (banner) banner.style.display = 'block';
}
window.tryShowPwaBanner = tryShowPwaBanner;

function dismissPwaBanner() {
  haptic('light');
  const banner = document.getElementById('pwaBanner');
  if (banner) {
    banner.style.transition = 'transform 0.3s ease, opacity 0.3s ease';
    banner.style.transform = 'translateY(100%)';
    banner.style.opacity = '0';
    setTimeout(() => { banner.style.display = 'none'; }, 320);
  }
  localStorage.setItem('hmbs_pwa_dismissed', '1');
}
window.dismissPwaBanner = dismissPwaBanner;

async function triggerPwaInstall() {
  haptic('medium');
  if (!_pwaInstallEvent) {
    // iOS fallback — show instructions
    showToast('Tap the Share button → "Add to Home Screen"', 'gold');
    dismissPwaBanner();
    return;
  }
  try {
    _pwaInstallEvent.prompt();
    const { outcome } = await _pwaInstallEvent.userChoice;
    if (outcome === 'accepted') {
      haptic('success');
      showToast('App installed! Check your home screen', 'gold');
    }
    _pwaInstallEvent = null;
  } catch (_) {}
  dismissPwaBanner();
}
window.triggerPwaInstall = triggerPwaInstall;

// Show PWA banner on app resume if conditions met
window.addEventListener('focus', () => {
  if (appState.isLoggedIn && _pwaInstallEvent) {
    setTimeout(tryShowPwaBanner, 2000);
  }
});

// ==========================================================
// AI SMART ICEBREAKERS IN MATCH POPUP
// ==========================================================
const ICEBREAKER_TEMPLATES = [
  { key: 'music',    lines: ['Your music taste is fire \uD83C\uDFB5 What\'s on your playlist right now?', 'Amapiano or Afrobeats for a first date vibe? \uD83C\uDFB7'] },
  { key: 'food',     lines: ['Best suya spot in Lagos? I need recommendations \uD83E\uDD56', 'Tell me your go-to comfort food and I\'ll tell you mine \uD83D\uDE0B'] },
  { key: 'travel',   lines: ['If you could travel anywhere tomorrow, where would you go? \u2708\uFE0F', 'Hidden gem spots in Nigeria you think I should visit?'] },
  { key: 'fitness',  lines: ['Morning workout or evening grind? \uD83D\uDCAA', 'What keeps you consistent with fitness? Share the secret \uD83C\uDFCB\uFE0F'] },
  { key: 'tech',     lines: ['Are you more a builder or a dreamer? \uD83D\uDCBB', 'What\'s the last app that genuinely impressed you?'] },
  { key: 'books',    lines: ['Last book that changed your perspective? \uD83D\uDCDA', 'Fiction or non-fiction? And what\'s your pick right now?'] },
  { key: 'gaming',   lines: ['PS5 or PC? And what are you playing lately? \uD83C\uDFAE', 'We should settle this with a game \u2014 what do you play?'] },
  { key: 'fashion',  lines: ['Where do you shop? I need to upgrade my wardrobe \uD83D\uDE05', 'Describe your style in three emojis \uD83D\uDC57\u2728\uD83D\uDD25'] },
  { key: 'default',  lines: [
    'So what\'s a regular Tuesday evening look like for you? \uD83D\uDE0A',
    'Hot take: pineapple on pizza \u2014 yes or absolutely not? \uD83C\uDF55',
    'If we could do one thing together this weekend, what would it be? \uD83C\uDF1F',
    'What\'s something on your bucket list that most people don\'t know about?',
    'Describe your perfect Sunday in Lagos \uD83C\uDF05'
  ]}
];


function generateIcebreakers(profile) {
  // Match icebreakers to profile interests
  const tags = (Array.isArray(profile?.tags) ? profile.tags : []).map(t => t.toLowerCase());
  const bio  = (profile?.bio || '').toLowerCase();
  let chosen = [];

  for (const tmpl of ICEBREAKER_TEMPLATES) {
    if (tmpl.key === 'default') continue;
    const match = tags.some(t => t.includes(tmpl.key)) || bio.includes(tmpl.key);
    if (match) {
      const line = tmpl.lines[Math.floor(Math.random() * tmpl.lines.length)];
      chosen.push(line);
      if (chosen.length >= 2) break;
    }
  }

  // Fill up to 3 with defaults
  const defaults = [...ICEBREAKER_TEMPLATES.find(t => t.key === 'default').lines];
  while (chosen.length < 3 && defaults.length) {
    const idx = Math.floor(Math.random() * defaults.length);
    chosen.push(defaults.splice(idx, 1)[0]);
  }

  return chosen.slice(0, 3);
}
window.generateIcebreakers = generateIcebreakers;

// Note: triggerMatchPopup natively renders celebration, confetti, and smart icebreaker chips.


function sendIcebreakerFromMatch(partnerId, btn) {
  haptic('medium');
  if (!partnerId) return;
  const text = btn?.textContent?.trim();
  if (!text) return;
  // Send the message
  if (typeof sendIcebreaker === 'function') {
    sendIcebreaker(text);
    btn.style.background = 'rgba(33,176,107,0.2)';
    btn.style.borderColor = 'rgba(33,176,107,0.5)';
    btn.style.color = '#21B06B';
    btn.disabled = true;
    closeMatchPopup();
    // Navigate to chat
    openChat(partnerId);
  } else {
    // Fallback: add to conversation and navigate
    if (!conversations[partnerId]) conversations[partnerId] = { messages: [] };
    conversations[partnerId].messages.push({
      id: 'ib_' + Date.now(),
      sender: 'me',
      text,
      timestamp: Date.now(),
      read: true
    });
    saveToStorage();
    closeMatchPopup();
    openChat(partnerId);
  }
}
window.sendIcebreakerFromMatch = sendIcebreakerFromMatch;

// ==========================================================
// ENHANCED SWIPE HAPTICS
// ==========================================================
const _origDoSwipe = window.doSwipe;
window.doSwipe = async function(dir) {
  haptic(dir === 'right' ? 'medium' : 'swipe');
  if (typeof _origDoSwipe === 'function') {
    return _origDoSwipe.apply(this, arguments);
  }
};

// ==========================================================
// PWA BANNER — Show on first Discovery visit after login
// ==========================================================
(function patchInitMainAppForPwaBanner() {
  const _origInitMainApp = window.initMainApp;
  window.initMainApp = function() {
    if (typeof _origInitMainApp === 'function') _origInitMainApp.apply(this, arguments);
    // After 15 seconds in-app, try to show PWA banner
    setTimeout(tryShowPwaBanner, 15000);
    // Initialize GPS Geolocation and Daily Swipe Timer
    initUserGeolocation();
    initSwipeResetTimer();
    // No rating ask here: opening the app is not a reason to ask. Just note today as a day of use.
    if (typeof noteRatingDayUsed === 'function') noteRatingDayUsed();
  };
})();

// ==========================================================
// MATCH CONFETTI CELEBRATION ENGINE
// ==========================================================
function launchMatchConfetti() {
  const canvas = document.getElementById('matchConfettiCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.style.display = 'block';

  const colors = ['#FF2E70', '#E3B34D', '#FF6584', '#21B06B', '#7000FF', '#FFFFFF', '#00C6FF'];
  const particles = [];
  const count = 110;

  for (let i = 0; i < count; i++) {
    particles.push({
      x: canvas.width / 2 + (Math.random() - 0.5) * 80,
      y: canvas.height * 0.45 + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 16,
      vy: (Math.random() * -17) - 4,
      size: Math.random() * 8 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 10,
      shape: Math.random() > 0.6 ? 'rect' : (Math.random() > 0.5 ? 'heart' : 'circle'),
      opacity: 1
    });
  }

  let animationFrame;
  const startTime = Date.now();

  function render() {
    const elapsed = Date.now() - startTime;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let activeParticles = 0;
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.42; // gravity
      p.vx *= 0.985; // air drag
      p.rotation += p.rotSpeed;

      if (elapsed > 1800) {
        p.opacity -= 0.025;
      }

      if (p.opacity > 0 && p.y < canvas.height + 50) {
        activeParticles++;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.fillStyle = p.color;

        if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        } else if (p.shape === 'heart') {
          const s = p.size * 0.65;
          ctx.beginPath();
          ctx.moveTo(0, s * 0.3);
          ctx.bezierCurveTo(-s, -s * 0.5, -s * 1.2, s * 0.3, 0, s * 1.1);
          ctx.bezierCurveTo(s * 1.2, s * 0.3, s, -s * 0.5, 0, s * 0.3);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    });

    if (activeParticles > 0 && elapsed < 3500) {
      animationFrame = requestAnimationFrame(render);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.style.display = 'none';
      if (animationFrame) cancelAnimationFrame(animationFrame);
    }
  }

  animationFrame = requestAnimationFrame(render);
}
window.launchMatchConfetti = launchMatchConfetti;

// ==========================================================
// SWIPE REFILL COUNTDOWN TIMER
// ==========================================================
let _swipeResetTimerInterval = null;
function initSwipeResetTimer() {
  if (_swipeResetTimerInterval) clearInterval(_swipeResetTimerInterval);

  const updateTimer = () => {
    const timerEl = document.getElementById('swipeResetTimer');
    if (!timerEl) return;

    const now = new Date();
    // Midnight tonight (end of local day)
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const diff = Math.max(0, midnight.getTime() - now.getTime());

    const hrs = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const secs = Math.floor((diff % (1000 * 60)) / 1000);

    const pad = n => String(n).padStart(2, '0');
    timerEl.textContent = `Refills in ${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  };

  updateTimer();
  _swipeResetTimerInterval = setInterval(updateTimer, 1000);
}
window.initSwipeResetTimer = initSwipeResetTimer;

// ==========================================================
// REAL GPS GEOLOCATION & DYNAMIC DISTANCE
// ==========================================================
const NIGERIAN_CITIES_COORDS = {
  'victoria island': { lat: 6.4281, lng: 3.4219 },
  'ikoyi': { lat: 6.4549, lng: 3.4358 },
  'lekki': { lat: 6.4474, lng: 3.4849 },
  'ikeja': { lat: 6.5954, lng: 3.3364 },
  'yaba': { lat: 6.5095, lng: 3.3711 },
  'surulere': { lat: 6.4969, lng: 3.3515 },
  'gbagada': { lat: 6.5540, lng: 3.3850 },
  'ajah': { lat: 6.4698, lng: 3.5852 },
  'lagos': { lat: 6.4549, lng: 3.4246 },
  'abuja': { lat: 9.0765, lng: 7.3986 },
  'port harcourt': { lat: 4.8156, lng: 7.0498 },
  'ibadan': { lat: 7.3775, lng: 3.9470 },
  'enugu': { lat: 6.4584, lng: 7.5464 }
};

let _userGeoCoords = null;

function initUserGeolocation() {
  if ('geolocation' in navigator) {
    try {
      const cached = localStorage.getItem('hmbs_user_coords');
      if (cached) _userGeoCoords = JSON.parse(cached);
    } catch (_) {}

    navigator.geolocation.getCurrentPosition(
      pos => {
        _userGeoCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        };
        try {
          localStorage.setItem('hmbs_user_coords', JSON.stringify(_userGeoCoords));
        } catch (_) {}
      },
      () => {
        // Fallback default: Victoria Island, Lagos
        if (!_userGeoCoords) _userGeoCoords = { lat: 6.4281, lng: 3.4219 };
      },
      { timeout: 8000, maximumAge: 3600000 }
    );
  }
}
window.initUserGeolocation = initUserGeolocation;

function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
window.calculateDistanceKm = calculateDistanceKm;

function getDynamicProfileDistance(profile) {
  if (!profile) return '';
  if (_userGeoCoords) {
    let targetCoords = profile.coords;
    if (!targetCoords && (profile.location || profile.city)) {
      const locLower = (profile.location || profile.city || '').toLowerCase();
      for (const [cityName, coords] of Object.entries(NIGERIAN_CITIES_COORDS)) {
        if (locLower.includes(cityName)) {
          targetCoords = coords;
          break;
        }
      }
    }
    if (targetCoords) {
      const km = calculateDistanceKm(_userGeoCoords.lat, _userGeoCoords.lng, targetCoords.lat, targetCoords.lng);
      if (km < 1) return `${Math.max(200, Math.round(km * 1000))} m away`;
      return `${km.toFixed(1)} km away`;
    }
  }
  return profile.distance || '';
}
window.getDynamicProfileDistance = getDynamicProfileDistance;

// ==========================================================
// POLISHED SUPER LIKE WITH STARBURST ANIMATION
// ==========================================================
const _origTriggerSuperLike = window.triggerSuperLike;
window.triggerSuperLike = function() {
  haptic('medium');
  if (!profileStack.length) return;
  // Everyone gets Super Likes each week (more on each paid level); the server keeps count.
  if (appState.superLikesLeft === 0) { superLikesUsedUp(); return; }

  // Visual Starburst overlay
  const burst = document.getElementById('superLikeFxBurst');
  const starsContainer = document.getElementById('superLikeFxStars');
  if (burst) {
    if (starsContainer) {
      starsContainer.innerHTML = '';
      for (let i = 0; i < 18; i++) {
        const star = document.createElement('div');
        star.className = 'super-star-particle';
        star.textContent = ['⭐', '✨', '💙', '💫'][Math.floor(Math.random() * 4)];
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * 160 + 80;
        star.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
        star.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
        starsContainer.appendChild(star);
      }
    }
    burst.style.display = 'flex';
    setTimeout(() => { burst.style.display = 'none'; }, 1100);
  }

  // Card animation
  const card = appState.activeCard || document.querySelector('.profile-card');
  if (card) {
    const stamp = document.createElement('div');
    stamp.className = 'stamp stamp-super';
    stamp.textContent = 'SUPER LIKE';
    stamp.style.opacity = '1';
    card.appendChild(stamp);

    card.style.transition = 'transform 0.65s cubic-bezier(0.175, 0.885, 0.32, 1.275), opacity 0.6s ease';
    card.style.transform = 'translateY(-130%) scale(1.08) rotate(3deg)';
    card.style.boxShadow = '0 0 50px rgba(29, 161, 242, 0.9)';
    card.style.opacity = '0';
  }

  haptic('success');

  setTimeout(() => {
    doSwipe('right', { superLike: true });
  }, 450);
};

// ==========================================================
// IN-APP RATING & FEEDBACK MODAL SYSTEM
// ==========================================================
let _currentRatingScore = 0;

function showRatingModal() {
  const overlay = document.getElementById('ratingModalOverlay');
  if (!overlay) return;
  // Start with no stars picked, so the rating is the person's own choice.
  setRatingScore(0);
  overlay.style.display = 'flex';
  haptic('light');
}
window.showRatingModal = showRatingModal;

function setRatingScore(score) {
  _currentRatingScore = score;
  document.querySelectorAll('.rating-star-btn').forEach((btn, idx) => {
    btn.classList.toggle('active', idx < score);
    btn.setAttribute('aria-checked', String(idx + 1 === score));
  });

  const feedbackArea = document.getElementById('ratingFeedbackArea');
  if (feedbackArea) {
    feedbackArea.style.display = score >= 1 && score <= 4 ? '' : 'none';
  }
  const sendBtn = document.getElementById('ratingSubmitBtn');
  if (sendBtn) sendBtn.disabled = !(score >= 1);
}
window.setRatingScore = setRatingScore;

// Feedback is stored in Firestore (collection app_feedback, create-only, see firestore.rules).
// The thank-you only appears once the write has actually succeeded.
async function submitRating() {
  const feedback = (document.getElementById('ratingFeedbackText')?.value || '').trim().slice(0, 1000);
  const errEl = document.getElementById('ratingError');
  const btn = document.getElementById('ratingSubmitBtn');
  if (errEl) errEl.textContent = '';
  if (!(_currentRatingScore >= 1)) {
    if (errEl) errEl.textContent = 'Pick a star rating first.';
    return;
  }

  if (typeof fbDb === 'undefined' || !fbDb || typeof fbAuth === 'undefined' || !fbAuth?.currentUser) {
    if (errEl) errEl.textContent = 'Sign in to send feedback.';
    return;
  }
  if (btn) btn.disabled = true;
  try {
    await fbDb.collection('app_feedback').add({
      uid: fbAuth.currentUser.uid,
      userName: currentUser.name || '',
      rating: _currentRatingScore,
      feedback,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch (err) {
    console.warn('Feedback write failed:', err);
    if (errEl) errEl.textContent = 'Could not send your feedback. Please try again.';
    if (btn) btn.disabled = false;
    return;
  }
  if (btn) btn.disabled = false;
  try { localStorage.setItem('hmbs_has_rated', Date.now().toString()); } catch (_) {}
  closeRatingModal(false);
  showToast('Thanks for your feedback.', 'success');
}
window.submitRating = submitRating;

function closeRatingModal(isDismiss) {
  const overlay = document.getElementById('ratingModalOverlay');
  if (overlay) overlay.style.display = 'none';
  if (isDismiss) {
    try {
      localStorage.setItem('hmbs_rating_dismissed', Date.now().toString());
    } catch (_) {}
  }
}
window.closeRatingModal = closeRatingModal;

// When to ask for a rating. Change the numbers here.
// The ask never shows when the app opens or right after sign-in. It waits for a good
// moment (just after a match, or after leaving a chat where they sent a message), and
// only once the person has really used the app.
const RATING_RULES = {
  minDaysUsed: 3,          // opened the app on at least 3 different days
  minMatches: 1,           // has at least 1 match
  minMessagesSent: 3,      // has sent at least 3 chat messages
  minMinutesInSession: 1,  // has been in the app at least 1 minute this time
  snoozeDays: 14,          // after "Not now", wait 14 days before asking again
  maxTimesAsked: 3         // stop asking after 3 times
};
window.RATING_RULES = RATING_RULES;

const _ratingSessionStart = Date.now();
let _ratingAskedThisSession = false;
let _ratingSentInThisChat = false;

function _ratingToday() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function _ratingDaysUsed() {
  try {
    const days = JSON.parse(localStorage.getItem('hmbs_days_used') || '[]');
    return Array.isArray(days) ? days : [];
  } catch (_) { return []; }
}

// Remember each different day the app is used (the last 30 are kept).
function noteRatingDayUsed() {
  try {
    const today = _ratingToday();
    const days = _ratingDaysUsed();
    if (!days.includes(today)) {
      days.push(today);
      localStorage.setItem('hmbs_days_used', JSON.stringify(days.slice(-30)));
    }
  } catch (_) {}
}
window.noteRatingDayUsed = noteRatingDayUsed;

// Called when a chat message is sent.
function noteRatingMessageSent() {
  try {
    const n = parseInt(localStorage.getItem('hmbs_messages_sent') || '0', 10) + 1;
    localStorage.setItem('hmbs_messages_sent', n.toString());
  } catch (_) {}
  noteRatingDayUsed();
  _ratingSentInThisChat = true;
}
window.noteRatingMessageSent = noteRatingMessageSent;

// Called when a screen changes: leaving a chat where they sent a message is a good moment.
function onRatingMomentLeftChat(nextScreen) {
  if (nextScreen === 'chat' || !_ratingSentInThisChat) return;
  _ratingSentInThisChat = false;
  setTimeout(checkShowRatingPrompt, 1500);
}
window.onRatingMomentLeftChat = onRatingMomentLeftChat;

// Only true when the person has really used the app and hasn't said no lately.
function isRatingAskDue() {
  if (localStorage.getItem('hmbs_has_rated')) return false;
  if (typeof fbAuth === 'undefined' || !fbAuth?.currentUser) return false; // feedback needs a signed-in account
  if (_ratingAskedThisSession) return false;
  if (Date.now() - _ratingSessionStart < RATING_RULES.minMinutesInSession * 60000) return false;

  const timesAsked = parseInt(localStorage.getItem('hmbs_rating_asked_count') || '0', 10);
  if (timesAsked >= RATING_RULES.maxTimesAsked) return false;
  const dismissed = parseInt(localStorage.getItem('hmbs_rating_dismissed') || '0', 10);
  if (dismissed && Date.now() - dismissed < RATING_RULES.snoozeDays * 86400000) return false;

  if (_ratingDaysUsed().length < RATING_RULES.minDaysUsed) return false;

  const matchCount = Math.max(
    typeof matchedUsers !== 'undefined' && Array.isArray(matchedUsers) ? matchedUsers.length : 0,
    parseInt(localStorage.getItem('hmbs_match_count') || '0', 10)
  );
  if (matchCount < RATING_RULES.minMatches) return false;
  const messagesSent = parseInt(localStorage.getItem('hmbs_messages_sent') || '0', 10);
  if (messagesSent < RATING_RULES.minMessagesSent) return false;
  return true;
}
window.isRatingAskDue = isRatingAskDue;

function checkShowRatingPrompt() {
  try {
    if (!isRatingAskDue()) return;
    // Don't cover a chat or the match screen.
    if (typeof appState !== 'undefined' && appState.currentChatId) return;
    const matchPopup = document.getElementById('matchPopup');
    if (matchPopup && matchPopup.style.display === 'flex') return;

    _ratingAskedThisSession = true;
    const timesAsked = parseInt(localStorage.getItem('hmbs_rating_asked_count') || '0', 10) + 1;
    localStorage.setItem('hmbs_rating_asked_count', timesAsked.toString());
    showRatingModal();
  } catch (_) {}
}
window.checkShowRatingPrompt = checkShowRatingPrompt;

// Count swipes as use of the app on that day.
(function patchDoSwipeForRating() {
  const existingDoSwipe = window.doSwipe;
  window.doSwipe = async function(dir) {
    noteRatingDayUsed();
    if (typeof existingDoSwipe === 'function') {
      return existingDoSwipe.apply(this, arguments);
    }
  };
})();

// Start timers on load
setTimeout(initSwipeResetTimer, 1000);
setTimeout(initUserGeolocation, 1500);





// Voice Intro Recording in Profile
let _editVoiceRecorder = null;
let _editVoiceChunks = [];
let _editVoiceTimer = null;
let _editVoiceSeconds = 0;

async function toggleEditVoiceRecord() {
  const btn = document.getElementById('editVoiceRecordBtn');
  const status = document.getElementById('editVoiceStatus');
  if (!_editVoiceRecorder || _editVoiceRecorder.state === 'inactive') {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      _editVoiceRecorder = new MediaRecorder(stream);
      _editVoiceChunks = [];
      _editVoiceSeconds = 0;

      _editVoiceRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) _editVoiceChunks.push(e.data);
      };

      _editVoiceRecorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        clearInterval(_editVoiceTimer);
        const blob = new Blob(_editVoiceChunks, { type: _editVoiceRecorder.mimeType || 'audio/webm' });
        const seconds = Math.min(20, Math.max(1, _editVoiceSeconds));
        if (status) status.textContent = 'Saving your voice intro…';
        try {
          currentUser.voiceIntro = await uploadVoiceIntro(blob, seconds);
          _myVoiceIntroBlobUrl = URL.createObjectURL(blob);
          saveToStorage();
          renderProfileScreen();
          showToast('Voice intro saved.', 'success');
        } catch (err) {
          console.warn('Voice intro upload failed:', err.message);
          if (status) status.textContent = err.message || "Couldn't save your voice intro. Check your connection and try again.";
          showToast("Couldn't save your voice intro.", 'error');
        }
      };

      _editVoiceRecorder.start();
      _editVoiceTimer = setInterval(() => {
        _editVoiceSeconds++;
        if (status) status.textContent = 'Recording… 0:' + String(_editVoiceSeconds).padStart(2, '0') + '. Tap Stop when you are done.';
        if (_editVoiceSeconds >= 20) toggleEditVoiceRecord();
      }, 1000);

      if (btn) btn.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-square"/></svg><span>Stop</span>';
      if (status) status.textContent = 'Recording… 0:00. Tap Stop when you are done.';
      if (typeof haptic === 'function') haptic('medium');
    } catch (err) {
      console.warn('Voice record error:', err);
      showToast('Microphone access needed to record voice intro', 'error');
    }
  } else {
    _editVoiceRecorder.stop();
    if (btn) btn.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-mic"/></svg><span>Record intro</span>';
  }
}
window.toggleEditVoiceRecord = toggleEditVoiceRecord;

// Voice intros are saved on the server (POST from here, never kept as a data URL on the phone)
// and fetched when someone presses play.
let _myVoiceIntroBlobUrl = null;
const _voiceIntroAudioCache = new Map(); // profileId -> playable URL

function _blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the recording.'));
    reader.readAsDataURL(blob);
  });
}

async function uploadVoiceIntro(blob, seconds) {
  if (typeof fbAuth === 'undefined' || !fbAuth?.currentUser || typeof BACKEND_URL === 'undefined') {
    throw new Error('Sign in and connect to the internet to save a voice intro.');
  }
  const token = await fbAuth.currentUser.getIdToken();
  const res = await fetch(BACKEND_URL + '/profiles/voice-intro', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ dataBase64: await _blobToBase64(blob), contentType: blob.type || 'audio/webm', durationSeconds: seconds })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) throw new Error(data.error || "Couldn't save your voice intro.");
  return data.voiceIntro;
}

// Returns a playable URL for a person's real recorded intro, or null if there is none.
async function getVoiceIntroAudioUrl(profileId) {
  if (_voiceIntroAudioCache.has(profileId)) return _voiceIntroAudioCache.get(profileId);
  if (typeof fbAuth === 'undefined' || !fbAuth?.currentUser || typeof BACKEND_URL === 'undefined') return null;
  const token = await fbAuth.currentUser.getIdToken();
  const res = await fetch(BACKEND_URL + '/profiles/' + encodeURIComponent(profileId) + '/voice-intro', {
    headers: { Authorization: 'Bearer ' + token }
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => ({}));
  let url = data.url || null;
  if (!url && data.dataBase64) {
    const bytes = Uint8Array.from(atob(data.dataBase64), c => c.charCodeAt(0));
    url = URL.createObjectURL(new Blob([bytes], { type: data.contentType || 'audio/webm' }));
  }
  if (url) _voiceIntroAudioCache.set(profileId, url);
  return url;
}

// Older versions kept the recording as a base64 data URL in local storage, where nobody
// else could hear it. Upload it once, then keep only the metadata.
async function migrateLocalVoiceIntro() {
  const vi = typeof currentUser !== 'undefined' ? currentUser?.voiceIntro : null;
  if (!vi || typeof vi.audioUrl !== 'string' || !vi.audioUrl.startsWith('data:')) return;
  try {
    const blob = await (await fetch(vi.audioUrl)).blob();
    const parts = String(vi.duration || '').split(':').map(Number);
    const seconds = parts.length === 2 && parts.every(Number.isFinite) ? parts[0] * 60 + parts[1] : 20;
    currentUser.voiceIntro = await uploadVoiceIntro(blob, Math.min(20, Math.max(1, seconds)));
    saveToStorage();
  } catch (err) {
    console.warn('Could not move the saved voice intro to the server:', err.message);
  }
}
window.migrateLocalVoiceIntro = migrateLocalVoiceIntro;

async function playMyVoiceIntro() {
  if (!currentUser?.voiceIntro) {
    showToast('No voice intro recorded yet', 'info');
    return;
  }
  try {
    const myId = fbAuth?.currentUser?.uid;
    const url = _myVoiceIntroBlobUrl || currentUser.voiceIntro.url || currentUser.voiceIntro.audioUrl || (myId ? await getVoiceIntroAudioUrl(myId) : null);
    if (!url) throw new Error('missing');
    await new Audio(url).play();
  } catch (e) {
    console.warn('Audio play error:', e);
    showToast('Could not play your voice intro', 'error');
  }
}
window.playMyVoiceIntro = playMyVoiceIntro;

async function deleteMyVoiceIntro() {
  if (!(await confirmDialog({ title: 'Remove your voice introduction?', confirmLabel: 'Remove', danger: true }))) return;
  try {
    if (typeof fbAuth !== 'undefined' && fbAuth?.currentUser && typeof BACKEND_URL !== 'undefined') {
      const token = await fbAuth.currentUser.getIdToken();
      const res = await fetch(BACKEND_URL + '/profiles/voice-intro', { method: 'DELETE', headers: { Authorization: 'Bearer ' + token } });
      if (!res.ok) throw new Error('delete failed');
    }
  } catch (_) {
    showToast("Couldn't remove your voice intro. Check your connection and try again.", 'error');
    return;
  }
  currentUser.voiceIntro = null;
  _myVoiceIntroBlobUrl = null;
  saveToStorage();
  renderProfileScreen();
}
window.deleteMyVoiceIntro = deleteMyVoiceIntro;

// ==========================================================
// LIVE NETWORK CONNECTIVITY MONITOR
// ==========================================================
let _networkBannerTimer = null;

function updateNetworkStatus(isOnline, isManualRetry = false) {
  const banner = document.getElementById('networkStatusBanner');
  const icon = document.getElementById('netStatusIcon');
  const text = document.getElementById('netStatusText');
  const retryBtn = document.getElementById('netStatusRetryBtn');
  if (!banner) return;

  if (_networkBannerTimer) {
    clearTimeout(_networkBannerTimer);
    _networkBannerTimer = null;
  }

  const setIcon = (name) => {
    const use = icon && icon.querySelector('use');
    if (use) use.setAttribute('href', `#i-${name}`);
  };

  if (!isOnline) {
    banner.className = 'network-status-banner offline';
    setIcon('wifi-off');
    if (text) text.textContent = "You're offline. Messages will send when you reconnect.";
    if (retryBtn) {
      retryBtn.style.display = '';
      retryBtn.textContent = 'Retry';
    }
    banner.style.display = 'flex';
  } else {
    banner.className = 'network-status-banner online';
    setIcon('check');
    if (text) text.textContent = 'Back online';
    if (retryBtn) retryBtn.style.display = 'none';
    banner.style.display = 'flex';

    // Auto-sync active screen / conversations
    if (typeof appState !== 'undefined' && appState.currentChatId && typeof renderChatThread === 'function') {
      renderChatThread();
    }
    if (typeof loadProfilesForDiscovery === 'function' && appState?.currentScreen === 'discovery') {
      loadProfilesForDiscovery();
    }

    _networkBannerTimer = setTimeout(() => {
      banner.style.display = 'none';
    }, 2500);
  }
}
window.updateNetworkStatus = updateNetworkStatus;

async function retryNetworkConnection() {
  const banner = document.getElementById('networkStatusBanner');
  const retryBtn = document.getElementById('netStatusRetryBtn');
  if (retryBtn) retryBtn.textContent = 'Checking...';

  try {
    await fetch(`https://www.gstatic.com/generate_204?_=${Date.now()}`, { mode: 'no-cors', cache: 'no-store' });
    updateNetworkStatus(true, true);
  } catch (_) {
    if (retryBtn) retryBtn.textContent = 'Retry';
    if (banner) {
      banner.classList.remove('shake');
      banner.offsetWidth; // trigger reflow
      banner.classList.add('shake');
    }
    if (typeof showToast === 'function') {
      showToast('Still offline. Check your connection and try again.', 'error');
    }
  }
}
window.retryNetworkConnection = retryNetworkConnection;

function initNetworkMonitor() {
  window.addEventListener('online', () => updateNetworkStatus(true));
  window.addEventListener('offline', () => updateNetworkStatus(false));
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    updateNetworkStatus(false);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initNetworkMonitor);
} else {
  initNetworkMonitor();
}


// Keep the app saved on the phone (sw.js) so it opens at once, even on a weak network.
// A new release downloads quietly in the background and shows the next time the app starts.
// The page is never reloaded under the person (no double load).
(function keepAppOnPhone() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  let reg = null, lastCheck = Date.now();
  const start = () => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(r => { reg = r; }).catch(() => {});
  if (document.readyState === 'complete') setTimeout(start, 1500);
  else window.addEventListener('load', () => setTimeout(start, 1500), { once: true });
  // The app can stay open for days: look for a new release when it comes back to the front.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && reg && Date.now() - lastCheck > 30 * 60 * 1000) { lastCheck = Date.now(); reg.update().catch(() => {}); }
  });
})();
