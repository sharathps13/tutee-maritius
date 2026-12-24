/* Tutee AI — local answer engine for the Mauritius page.
 *
 * Used when the live model (/api/ask) is unavailable: offline, in previews, or
 * before ANTHROPIC_API_KEY is set on Netlify. It answers from this page's own
 * facts (the same sourced figures the README lists) and from the HEC register
 * in universities-data.js. It never invents: anything it can't match gets an
 * honest "I don't know that one" and a route to a human counsellor.
 *
 * Exposes window.TuteeLocalAI.answer(question) -> { text, chips }
 */
(function () {
  'use strict';

  var CONTACT = 'Call **' + (window.TCRG ? TCRG.tel : '+91 7358364959') + '**, email **info@tuteeconnect.com**, or [book free counselling](#contact).';

  // ------------------------------------------------------------------ knowledge
  // k: keywords (stemmed by norm()), w: optional weight boost, a: answer
  var KB = (window.TCRG ? TCRG.data : function (v) { return v; })([
    { id: 'visa', k: ['visa', 'student visa', 'apply visa', 'visa process', 'pio', 'passport immigration', 'how long visa', 'visa time', 'processing', 'visa approval', 'interview', 'refus', 'reject'],
      a: 'The **Student Visa** is filed **by your institution**, not by you, with the Passport and Immigration Office. There is no online portal and no credibility interview, and decisions typically take **about two weeks**.\n\nTwo conditions matter most:\n- The institution must be **registered with the Higher Education Commission (HEC)**. Without that, there is no visa to apply for.\n- You must **redo your medical tests in Mauritius within one month** of arriving, or your provisional permit is cancelled.\n\nWe put the file together with you and track it.' },
    { id: 'hec', k: ['hec', 'higher education commission', 'register', 'registered', 'accredit', 'recognis', 'recogniz', 'valid degree', 'legit', 'approved institution'],
      a: 'Every institution on this page is on the **Higher Education Commission (HEC)** register, which is the legal precondition for a Student Visa. The same check returns later: the **Young Professional Occupation Permit** requires an **HEC-recognised degree**.\n\nRecognition of the degree itself depends on who awards it. Some institutions award their own degrees, while **26 of the 41** teach toward a partner university\'s award from the UK, Australia, France or India. We show you whose qualification you\'d earn before you choose.' },
    { id: 'medical', k: ['medical', 'medicals', 'health test', 'test after landing', 'arrival', 'after land', 'land', 'provisional permit', 'first week', 'arrive', 'when i reach'],
      a: 'You enter on a **3-month provisional entry permit**. You must **repeat your medical tests in Mauritius within one month of arrival**, or the permit is cancelled. This is the deadline applicants miss most often, so we send you a checklist and reminders.' },
    { id: 'work', k: ['work', 'part time', 'job', 'earn', 'income', 'salary while studying', 'work hours', 'work permit student', 'side job'],
      a: 'You can work **up to 20 hours a week**, but it is **not automatic**. You make a written request through your institution, which goes to the Ministry for approval. Don\'t budget on that income until the approval arrives. For reference, the national minimum wage from 1 January 2026 is **Rs 17,745 a month**.' },
    { id: 'poststudy', k: ['after graduat', 'post study', 'stay back', 'stay after', 'young professional', 'ypop', 'occupation permit', 'job after', 'career', 'settle', 'pr', 'permanent residen', 'citizenship'],
      a: 'After graduating, the **Young Professional Occupation Permit** lets you work for **up to 3 years**. You need an **HEC-recognised degree**, a job offer of at least **MUR 25,000 a month** in one of six sectors (AI, biotechnology, fintech, robotics, financial services, IT), and you apply within **six months** of your results.\n\nUnder the 2026 EDB guidance, the Professional Occupation Permit starts at **Rs 50,000 a month**, with permanent residence possible after 5 years. This is a live policy area, so we re-check it for you before you commit.' },
    { id: 'family', k: ['spouse', 'wife', 'husband', 'children', 'kids', 'family', 'dependant', 'dependent', 'bring partner', 'parents visit'],
      a: '**No.** The Student Visa makes **no dependant provision**. Dependant permits are tied to the Occupation Permit regime, and even then a dependant permit carries **no right to work**.' },
    { id: 'fees', k: ['fee', 'fees', 'cost', 'tuition', 'price', 'expens', 'cheap', 'afford', 'budget', 'how much', 'usd', 'rupee', 'lakh'],
      a: 'At the **University of Mauritius**, the block fee for international students is about **USD 6,000 a year** for science and technology and **USD 5,000** for other programmes. Indian applicants can get a **50% block-fee scholarship**, bringing it to roughly **USD 2,500–3,000**. The Doctor of Medicine programme is **Rs 189,300 a year**.\n\nPrivate institutions price against whichever university awards the degree, so they vary widely. We give you exact figures for your shortlist.' },
    { id: 'scholarship', k: ['scholarship', 'funding', 'financial aid', 'bursar', 'discount', 'waiver', 'free study', 'grant'],
      a: 'The key one is the **University of Mauritius block-fee scholarship**: **50% off the block fee** for international students from Africa and named Asian developing countries, **India included**, or for anyone applying through an approved recruitment agent. Individual institutions add their own merit awards, and we help you apply where your chances are strongest.' },
    { id: 'loan', k: ['loan', 'education loan', 'finance my', 'bank', 'lender', 'poonawalla', 'credila', 'icici', 'hdfc', 'idfc', 'incred', 'auxilo', 'avanse', 'union bank', 'prodigy', 'axis', 'mpower', 'emi', 'collateral'],
      a: 'Yes. We have tie-ups with **11 lenders** for **collateral and non-collateral** education loans, which can cover **tuition, housing and living costs**:\n- ICICI Bank\n- HDFC Credila\n- Poonawalla Fincorp\n- IDFC First Bank\n- InCred\n- Auxilo\n- Avanse\n- Union Bank of India\n- Prodigy Finance\n- Axis Bank\n- MPOWER Financing\n\nYour counsellor compares their offers and prepares the loan file with you. Loan terms are set by each lender, so [ask us for a quote](#contact) for your profile.' },
    { id: 'language', k: ['ielts', 'toefl', 'pte', 'duolingo', 'english test', 'language', 'english requirement', 'moi', 'medium of instruction', 'french'],
      a: 'There is **no language requirement for the Student Visa** itself, and programmes are taught in **English**. Each institution sets its own admission rule: many accept a **medium-of-instruction letter** from an English-medium school, and where a test is needed, **IELTS Academic, TOEFL iBT and PTE Academic** are the usual ones. Acceptance of Duolingo varies, so we confirm it with your institution in writing.\n\nOutside class you\'ll hear French and Kreol, a bilingual edge employers notice.' },
    { id: 'ranking', k: ['rank', 'ranking', 'best university', 'top university', 'qs', 'times higher', 'the ranking'],
      a: 'The **University of Mauritius** is the only Mauritian institution with a world ranking: **1201–1500** in the THE World University Rankings 2026. QS ranks none. For many students the bigger question is whose degree they earn, since 26 institutions teach toward a partner university\'s award.' },
    { id: 'medicine', k: ['mbbs', 'medicine', 'doctor', 'md programme', 'medical degree', 'nursing', 'pharmacy'],
      a: 'Medicine is offered on the island, including the University of Mauritius Doctor of Medicine programme at **Rs 189,300 a year**. Ask me "which institutions teach health and medicine" for the full list from the HEC register, or [book free counselling](#contact) and we\'ll check recognition for practice in India with you.' },
    { id: 'why', k: ['why mauritius', 'why study', 'benefit', 'advantage', 'good for indian', 'culture', 'indian food', 'diwali', 'time zone', 'ist', 'flight', 'distance', 'dubai', 'uae'],
      a: 'A few reasons Indian students pick Mauritius:\n- **English-medium** degrees, with French and Kreol around you.\n- **26 of 41** institutions teach toward a UK, Australian, French or Indian partner\'s award.\n- **1½ hours behind IST**, with direct flights from Indian metros.\n- Most Mauritians have Indian roots: **Diwali is a public holiday** and home food is everywhere.\n- Work **up to 20 hours a week** once authorised, and stay on **up to 3 years** with the Young Professional Occupation Permit.' },
    { id: 'process', k: ['process', 'steps', 'how to apply', 'apply', 'admission', 'application', 'procedure', 'timeline', 'start', 'begin', 'documents', 'requirement', 'eligib'],
      a: 'The route has six stops:\n1. **Shortlist** HEC-registered institutions that fit your marks, budget and goals (free with us).\n2. **Apply** and secure your offer letter.\n3. **Student visa**, filed through your institution, about two weeks.\n4. **Land** and redo your medicals within one month.\n5. **Study**, and work up to 20 hours a week once authorised.\n6. **Stay on** with the Young Professional Occupation Permit.\n\nDocument lists differ by institution, so your counsellor gives you the exact checklist.' },
    { id: 'tutee', k: ['tutee', 'tutee connect', 'your service', 'you help', 'what do you do', 'counsell', 'agent', 'consultant', 'charge', 'service fee', 'free counselling'],
      a: 'Tutee Connect gives you **free counselling and shortlisting**, then handles applications, student visa paperwork, education loans through our lending partners, and pre-departure support, from the first call to your first week on the island. ' + CONTACT },
    { id: 'contact', k: ['contact', 'phone', 'call', 'email', 'whatsapp', 'number', 'reach you', 'talk to', 'talk', 'whom', 'human', 'speak', 'office', 'book', 'appointment', 'meeting'],
      a: 'You can reach a counsellor directly:\n- Phone / WhatsApp: **+91 7358364959**\n- Email: **info@tuteeconnect.com**\n- Website: **www.tuteeconnect.com**\n\nOr [request a free call back](#contact) and a Mauritius counsellor will get in touch.' },
    { id: 'intake', k: ['intake', 'when start', 'semester', 'september', 'january', 'deadline', 'session', 'academic year'],
      a: 'Intakes and deadlines are set by each institution, and there is **no central admissions service** in Mauritius, so dates vary. Tell us your preferred year on the [counselling form](#contact) and we\'ll map the deadlines for your shortlist.' },
    { id: 'count', k: ['how many', 'number of universit', 'number of institution', 'list of universit', 'all universit', 'all institution', 'public', 'private', 'government universit'],
      a: 'There are **41** HEC-registered institutions an international student can enrol in: **8 publicly funded** and **33 private**. **26** of them teach toward an overseas partner\'s degree. [Explore the full directory](island-institutions.html) to filter by subject, region and who awards the degree.' },
  ]);   // the UAE wording, from assets/js/region.js

  var SUBJECTS = [
    { s: 'Health & Medicine', k: ['medicine', 'medical', 'mbbs', 'doctor', 'health', 'nursing', 'pharmacy', 'dental'] },
    { s: 'IT & Computing', k: ['it', 'computer', 'computing', 'software', 'cs', 'data science', 'ai', 'cyber', 'programming', 'tech'] },
    { s: 'Business & Management', k: ['business', 'management', 'mba', 'bba', 'commerce', 'entrepreneur'] },
    { s: 'Accounting & Finance', k: ['accounting', 'finance', 'acca', 'ca', 'banking', 'fintech', 'economics'] },
    { s: 'Engineering', k: ['engineering', 'engineer', 'mechanical', 'civil', 'electrical'] },
    { s: 'Law', k: ['law', 'llb', 'legal', 'lawyer'] },
    { s: 'Tourism & Hospitality', k: ['tourism', 'hospitality', 'hotel', 'culinary', 'travel'] },
    { s: 'Education', k: ['education', 'teaching', 'teacher', 'b.ed'] },
    { s: 'Agriculture', k: ['agriculture', 'farming', 'agri'] },
    { s: 'Natural Sciences', k: ['science', 'biology', 'chemistry', 'physics', 'marine'] },
    { s: 'Arts & Humanities', k: ['arts', 'humanities', 'history', 'literature', 'philosophy'] },
    { s: 'Architecture & Design', k: ['architecture', 'design', 'interior', 'fashion'] },
    { s: 'Social Sciences', k: ['social science', 'psychology', 'sociology', 'political'] },
    { s: 'Marketing & Communication', k: ['marketing', 'communication', 'media', 'journalism', 'advertising'] },
  ];

  var CHIPS = ['How much are the fees?', 'Can I work while studying?', 'Which universities teach IT?', 'How do I apply?'];

  // ------------------------------------------------------------------ text helpers
  function norm(t) {
    return ' ' + String(t || '').toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9.&\s]/g, ' ')
      .replace(/\s+/g, ' ').trim() + ' ';
  }
  function has(q, k) {
    // whole-word start match, so "it" doesn't fire inside "with", but "recognis" matches "recognised"
    return q.indexOf(' ' + k) !== -1 && (k.length > 3 || q.indexOf(' ' + k + ' ') !== -1);
  }
  function unis() { return (window.MU_UNIVERSITIES || []); }

  // ------------------------------------------------------------------ intents
  function findInstitution(q) {
    var best = null, bestScore = 0;
    unis().forEach(function (u) {
      var names = [u.name].concat(String(u.alt || '').split(',').slice(0, 1));
      names.forEach(function (n) {
        var nn = norm(n).trim();
        if (!nn || nn.length < 2) return;
        var score = 0;
        if (nn.length <= 5 && q.indexOf(' ' + nn + ' ') !== -1) score = 3;           // abbreviation: UoM, UTM
        else if (q.indexOf(' ' + nn + ' ') !== -1) score = 5;                         // full name
        else {
          var words = nn.split(' ').filter(function (w) { return w.length > 3 && ['university', 'mauritius', 'institute', 'college', 'school', 'campus', 'international', 'business'].indexOf(w) === -1; });
          var hit = words.filter(function (w) { return q.indexOf(' ' + w) !== -1; }).length;
          if (words.length && hit === words.length) score = 2 + hit * .1;
          else if (hit >= 2) score = 1.5;
        }
        if (score > bestScore) { bestScore = score; best = u; }
      });
    });
    return bestScore >= 2 ? best : null;
  }
  function subjectIn(q) {
    for (var i = 0; i < SUBJECTS.length; i++) {
      for (var j = 0; j < SUBJECTS[i].k.length; j++) if (has(q, SUBJECTS[i].k[j])) return SUBJECTS[i].s;
    }
    return null;
  }
  var PLACES = ['ebene', 'moka', 'reduit', 'port louis', 'quatre bornes', 'curepipe', 'pamplemousses', 'flic en flac', 'pierrefonds', 'vacoas', 'highlands', 'forest side', 'beau plan', 'goodlands'];
  function placeIn(q) { for (var i = 0; i < PLACES.length; i++) if (q.indexOf(' ' + PLACES[i]) !== -1) return PLACES[i]; return null; }

  function describe(u) {
    return '**' + u.name + '** — ' + u.type + ', ' + u.location + '.\n- Awards: ' + u.awards + '\n- Subjects: ' + u.programs +
      (u.ranked ? '\n- Ranked 1201–1500 in the THE World University Rankings 2026.' : '') +
      '\n\nIt\'s on the HEC register, so it can host a Student Visa. [See it in the directory](island-institutions.html) or [ask a counsellor](#contact) about entry requirements and fees.';
  }

  function listBy(subject, place, q) {
    var list = unis().filter(function (u) {
      return (!subject || u.programs.indexOf(subject) !== -1) && (!place || norm(u.location + ' ' + u.alt).indexOf(' ' + place) !== -1);
    });
    if (/ public| government| state/.test(q)) list = list.filter(function (u) { return /Public|Specialised|Degree-Awarding/.test(u.type) && u.awards.indexOf('Partner') === -1; });
    if (/ partner| foreign degree| uk degree| british| australian/.test(q)) list = list.filter(function (u) { return u.awards === 'Partner awards'; });
    var label = (subject ? subject : 'all subjects') + (place ? ' in ' + place.replace(/\b\w/g, function (c) { return c.toUpperCase(); }) : '');
    if (!list.length) return 'I couldn\'t find an HEC-registered institution for **' + label + '**. A counsellor can suggest the closest options: ' + CONTACT;
    var top = list.slice(0, 7).map(function (u) { return '- **' + u.name + '** · ' + u.location + (u.awards === 'Partner awards' ? ' · partner degree' : ''); }).join('\n');
    return '**' + list.length + '** HEC-registered institution' + (list.length === 1 ? '' : 's') + ' teach **' + label + '**:\n' + top +
      (list.length > 7 ? '\n- …and ' + (list.length - 7) + ' more' : '') + '\n\n[Open the directory](island-institutions.html) to compare them side by side.';
  }

  function kbMatch(q) {
    var best = null, bestScore = 0;
    KB.forEach(function (e) {
      var s = 0;
      e.k.forEach(function (k) { if (has(q, k)) s += k.indexOf(' ') !== -1 ? 2 : 1; });
      if (s > bestScore) { bestScore = s; best = e; }
    });
    return bestScore > 0 ? best : null;
  }

  // Questions this page can't answer reliably: say so, then hand over (pattern from the Finland page's engine).
  var NEEDS_COUNSELLOR = [
    [/ (how far|distance (from|to|between)|commut|travel time|minutes (from|to)|km (from|to)|by (bus|car|taxi|metro))/, null,
      'I can\'t give reliable distances or travel times: they depend on the exact campus and where you\'d live.'],
    [/ \d{2}(\.\d+)? ?(%|percent)| (percentage|marks|cgpa|gpa|backlog|gap year|study gap|year gap)/, / (admission|admit|get in|eligib|accept|apply|qualify|enough|chance|possible)/,
      'Whether your marks are enough depends on the institution, the course and the rest of your profile, so I won\'t guess.'],
    [/ (best|good|safe|safest|cheap\w*) (area|areas|place|places|locality) (to live|to stay|for students)| where (should|can|do) (i|students) (live|stay)| (accommodation|hostel|rent|housing)/, null,
      'Housing depends on your campus and budget, and this page doesn\'t compare areas or rents.'],
    [/ (ielts|pte|toefl|duolingo) .*(score|band|minimum)| (score|band|minimum) .*(ielts|pte|toefl|duolingo)/, null,
      'Each institution sets its own minimum English score, and it varies by course, so I won\'t quote one.'],
    [/ (online|distance) (course|degree|study|learning|programme|program)/, null,
      'A Student Visa is for full-time study on campus, and this page doesn\'t cover online or distance courses.'],
  ];
  function needsCounsellor(q) {
    for (var i = 0; i < NEEDS_COUNSELLOR.length; i++) { var n = NEEDS_COUNSELLOR[i]; if (n[0].test(q) && (!n[1] || n[1].test(q))) return n[2]; }
    return '';
  }
  var ctx = { uni: null };

  function answer(raw) {
    var q = norm(raw);
    if (!q.trim()) return { text: 'Ask me anything about studying in Mauritius.', chips: CHIPS };
    if (/^ (hi|hello|hey|hii+|namaste|good (morning|afternoon|evening))\b/.test(q) && q.split(' ').length < 6)
      return { text: 'Hi! I\'m **Tutee AI**. Ask me about visas, fees, work rights, institutions or anything else about studying in Mauritius.', chips: CHIPS };
    if (/ (thanks|thank you|thx|ty) /.test(q)) return { text: 'Happy to help! Anything else about studying in Mauritius?', chips: CHIPS };

    if (/ rank/.test(q)) return { text: KB.filter(function (e) { return e.id === 'ranking'; })[0].a, chips: CHIPS };
    var unsure = needsCounsellor(q);
    if (unsure) return { text: unsure + ' A counsellor can check it for you: ' + CONTACT, chips: ['How do I apply?', 'Which universities teach IT?'] };
    var uni = findInstitution(q);
    // "it", "this one" refer back to the institution just discussed
    if (!uni && ctx.uni && / (it|its|this (university|college|one|institution)|that (one|university|college)|there) /.test(q)) uni = ctx.uni;
    if (uni) ctx.uni = uni;
    var money = / (how much|fee|fees|tuition|cost|costs|price|expens|cheap|afford|lakh|rupee|usd)/.test(q);
    if (money) {
      var fees = KB.filter(function (e) { return e.id === 'fees'; })[0].a;
      var pre = uni && uni.id !== 'university-of-mauritius' ? 'Fees at **' + uni.name + '** depend on the programme and on who awards the degree, so ask a counsellor for its current figures. For comparison: ' : '';
      return { text: pre + fees, chips: ['Is there a scholarship for Indians?', 'Tell me about education loans'] };
    }
    var subject = subjectIn(q), place = placeIn(q);
    var listy = / (which|list|what|show|name|options|universit|institution|college|where can|offer|teach)/.test(q);
    if (uni && !(/ (which|list) /.test(q) && subject)) return { text: describe(uni), chips: ['What are the fees?', 'How does the visa work?'] };
    if ((subject || place) && listy && !/ fee| cost| visa /.test(q)) return { text: listBy(subject, place, q), chips: ['How much are the fees?', 'How do I apply?'] };

    var hit = kbMatch(q);
    if (hit) return { text: hit.a, chips: CHIPS.filter(function (c) { return norm(c).indexOf(hit.id) === -1; }).slice(0, 3) };

    return {
      text: 'I don\'t have a reliable answer to that one, and I\'d rather not guess. A Mauritius counsellor can help: ' + CONTACT,
      chips: CHIPS,
    };
  }

  window.TuteeLocalAI = { answer: answer, chips: CHIPS, reset: function () { ctx = { uni: null }; } };
})();
