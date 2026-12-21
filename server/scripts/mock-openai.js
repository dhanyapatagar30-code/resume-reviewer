// A tiny fake OpenAI API so you can run the whole app without a key or any cost.
//   node scripts/mock-openai.js
//   OPENAI_API_KEY=mock OPENAI_BASE_URL=http://localhost:5999/v1 npm start
const http = require('http');


// ---------- Practice cover letter: built from the resume and job description you scan ----------
const KNOWN_SKILLS = [
  'React', 'Node.js', 'Express', 'JavaScript', 'TypeScript', 'Python', 'Java', 'SQL', 'SQLite', 'MySQL',
  'PostgreSQL', 'MongoDB', 'HTML', 'CSS', 'REST APIs', 'Docker', 'Git', 'GitHub Actions', 'CI/CD', 'AWS',
  'Jest', 'Agile', 'Flask', 'Django', 'Spring Boot', 'C++', 'Linux', 'Tailwind', 'Vite',
];

function between(text, tag) {
  const m = text.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : '';
}

function titleCase(w) {
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

function guessName(resume) {
  // PDF text can glue the name to the next word ("SHARMAMysuru"); add the missing space first.
  const firstLine = (resume.split('\n')[0] || '').replace(/([A-Z]{2,})(?=[A-Z][a-z])/g, '$1 ');
  const m = firstLine.match(/^\s*([A-Z][A-Za-z'.-]+)(?:\s+([A-Z][A-Za-z'.-]+))?/);
  if (!m) return 'Candidate';
  return [m[1], m[2]].filter(Boolean).map(titleCase).join(' ');
}

function guessRole(jd) {
  const first = jd.split('\n').map((l) => l.trim()).find(Boolean) || '';
  return first && first.length <= 70 ? first : 'the open position';
}

function pickSkills(resume, jd) {
  const has = (t, k) => t.toLowerCase().includes(k.toLowerCase());
  const inResume = KNOWN_SKILLS.filter((k) => has(resume, k));
  const matched = inResume.filter((k) => jd && has(jd, k));
  const rest = inResume.filter((k) => !matched.includes(k));
  return [...matched, ...rest].slice(0, 5);
}

function listWords(items) {
  if (items.length === 0) return 'modern software development';
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function findResult(resume) {
  // Join wrapped lines, then split into sentences and bullet items.
  const lines = resume
    .replace(/\n/g, ' ')
    .split(/(?<=[.;])\s+|\s+-\s+(?=[A-Z])/)
    .map((l) => l.replace(/^[-•\s]+/, '').trim());
  const hit = lines.find((l) => /\d+\s?%|\d{2,}\+?\s?(users|students|testers|endpoints)/i.test(l) && l.length > 30);
  return hit ? hit.replace(/[.;]$/, '').slice(0, 170) : '';
}

function coverLetter(system, user) {
  const resume = between(user, 'resume') || user;
  const jd = between(user, 'job_description');
  const name = guessName(resume);
  const role = guessRole(jd);
  const skills = pickSkills(resume, jd);
  const result = findResult(resume);
  const skillText = listWords(skills);
  const forRole = jd ? `the ${role} position` : 'a software development role on your team';

  const tone = /formal, traditional/i.test(system) ? 'formal' : /warm, conversational/i.test(system) ? 'friendly' : 'confident';

  const resultLine = result
    ? `One example of the impact I deliver: ${result.charAt(0).toLowerCase()}${result.slice(1)}. I approach every project with that same focus on measurable outcomes.`
    : 'I approach every project with a focus on measurable outcomes, clear communication and dependable delivery.';

  if (tone === 'formal') {
    return `Dear Hiring Manager,

I am writing to formally express my interest in ${forRole}. With hands-on experience in ${skillText}, I am confident that I can make a meaningful contribution to your organisation from my first week.

My professional background has given me practical experience designing, building and testing complete web applications. I have worked across the full development cycle, from planning and implementation to automated testing and deployment, and I have learned to write code that is clear, secure and maintainable.

${resultLine}

${jd ? 'The requirements outlined in your job description align closely with my training and project experience, particularly in ' + skillText + '. ' : ''}I am a disciplined and reliable team member who communicates clearly, accepts feedback constructively and takes full ownership of the work assigned to me.

I would welcome the opportunity to discuss my qualifications in an interview. Thank you for your time and consideration.

Yours sincerely,
${name}`;
  }

  if (tone === 'friendly') {
    return `Dear Hiring Team,

I was excited to see ${forRole}, and I would love to be part of your team. I enjoy building things people actually use, and my experience with ${skillText} has taught me how to turn ideas into working software.

Over the past year I have built complete projects from the first sketch to a running product. I like solving real problems, learning from teammates and making things a little better with every release.

${resultLine}

${jd ? 'Your job description feels like a great match for what I enjoy doing and what I have practised, especially ' + skillText + '. ' : ''}I am a quick learner, I ask good questions and I care about doing work I can be proud of.

I would really enjoy chatting about how I can help your team. Thank you so much for reading my application!

Warm regards,
${name}`;
  }

  return `Dear Hiring Manager,

I am applying for ${forRole} because I build reliable software and I deliver results. My hands-on experience with ${skillText} means I can contribute to your team immediately, with very little ramp-up time.

Here is what I bring. I have taken full-stack projects from idea to deployment, designing the interface, building the backend, securing the data and testing the result. I do not just write features. I make sure they work, they are secure and they ship on time.

${resultLine}

${jd ? 'Your job description asks for ' + skillText + ', and these are exactly the tools I use and have proven with real projects. ' : ''}I learn fast, take ownership of problems and communicate clearly with teammates, so you can count on me to move work forward without constant supervision.

I would welcome a conversation about how I can help your team reach its goals. Thank you for your time. I look forward to speaking with you.

Sincerely,
${name}`;
}

// ---------- Practice scoring: simple keyword and structure checks, so scores react to your resume ----------
const SKILL_PATTERNS = {
  'React': /\breact(\.js)?\b/i,
  'Node.js': /\bnode(\.js)?\b/i,
  'Express': /\bexpress(\.js)?\b/i,
  'JavaScript': /\bjavascript\b|\bes6\b/i,
  'TypeScript': /\btypescript\b/i,
  'Python': /\bpython\b/i,
  'Java': /\bjava\b/i,
  'SQL': /\bsql\b|\bsqlite\b|\bmysql\b|\bpostgres(ql)?\b/i,
  'MongoDB': /\bmongo(db)?\b/i,
  'HTML': /\bhtml5?\b/i,
  'CSS': /\bcss3?\b/i,
  'REST APIs': /\brest(ful)?\b/i,
  'JWT / authentication': /\bjwt\b|\bauthentication\b/i,
  'Git': /\bgit(hub)?\b/i,
  'Docker': /\bdocker\b/i,
  'CI/CD': /\bci\/cd\b|github actions|\bpipelines?\b/i,
  'Automated testing': /\btests?\b|\btesting\b|\bjest\b/i,
  'Agile': /\bagile\b|\bscrum\b/i,
  'AWS': /\baws\b/i,
  'Linux': /\blinux\b/i,
};

const SECTION_PATTERNS = {
  summary: /\b(summary|profile|objective)\b/i,
  experience: /\b(experience|internship|employment)\b/i,
  education: /\beducation\b|\bbachelor\b|\bdegree\b|\bbca\b|\bb\.?tech\b/i,
  skills: /\b(skills|technologies)\b/i,
  projects: /\bprojects?\b/i,
  certifications: /\bcertifications?\b/i,
};

const clampScore = (n) => Math.max(0, Math.min(98, Math.round(n)));

function skillsIn(text) {
  return Object.keys(SKILL_PATTERNS).filter((k) => SKILL_PATTERNS[k].test(text));
}

function resumeSentences(resume) {
  return resume
    .replace(/\n/g, ' ')
    .split(/(?<=[.;])\s+|\s+-\s+(?=[A-Z])/)
    .map((l) => l.replace(/^[-•\s]+/, '').trim())
    .filter(Boolean);
}

const VERBS = /^(built|developed|designed|implemented|created|wrote|worked|helped|managed|led|made|used|handled|assisted|responsible)/i;

function reviewResponse(system, user) {
  const resume = between(user, 'resume') || user;
  const jd = between(user, 'job_description');
  const withJd = Boolean(jd);

  const inResume = skillsIn(resume);
  const wanted = withJd ? skillsIn(jd) : [];
  const matched = wanted.filter((k) => inResume.includes(k));
  const gaps = wanted.filter((k) => !inResume.includes(k));

  // keywords
  const keywords = withJd && wanted.length
    ? clampScore(30 + (matched.length / wanted.length) * 68)
    : clampScore(35 + inResume.length * 6);

  // impact: how many sentences carry real numbers
  const sentences = resumeSentences(resume);
  const withNumbers = sentences.filter((l) => /\d+\s?%|\d{2,}|\d+\+|\d+x\b/i.test(l) && l.length > 25);
  const impact = clampScore(32 + withNumbers.length * 9);

  // structure: standard sections and contact details
  const sectionsFound = Object.keys(SECTION_PATTERNS).filter((k) => SECTION_PATTERNS[k].test(resume));
  const hasEmail = /[\w.+-]+@[\w-]+\.[\w.]+/.test(resume);
  const hasPhone = /(\+?\d[\d\s-]{8,}\d)/.test(resume);
  const structure = clampScore(34 + sectionsFound.length * 9 + (hasEmail ? 5 : 0) + (hasPhone ? 5 : 0));

  // formatting: sensible length, contact info, no huge unbroken text
  const words = resume.split(/\s+/).filter(Boolean).length;
  const lengthOk = words >= 150 && words <= 900;
  const formatting = clampScore(62 + (lengthOk ? 18 : 0) + (hasEmail ? 8 : 0) + (hasPhone ? 6 : 0) + (/[|•-]/.test(resume) ? 4 : 0));

  // grammar: starts high, small penalties for sloppy typing
  const doubleSpaces = (resume.match(/ {2,}/g) || []).length;
  const lowerStarts = sentences.filter((l) => /^[a-z]/.test(l)).length;
  const grammar = clampScore(93 - Math.min(20, doubleSpaces * 2 + lowerStarts * 2));

  const breakdown = { keywords, impact, structure, formatting, grammar };
  const overall = keywords * 0.3 + impact * 0.25 + structure * 0.2 + formatting * 0.15 + grammar * 0.1;

  // wording that reflects what was found
  const strengths = [];
  const coverage = withJd && wanted.length ? matched.length / wanted.length : 0;
  if (withJd && wanted.length && coverage >= 0.5) strengths.push(`Your resume covers ${matched.length} of the ${wanted.length} skills named in the job description (${matched.slice(0, 5).join(', ')}).`);
  else if (!withJd && inResume.length) strengths.push(`Clear technical skills listed: ${inResume.slice(0, 6).join(', ')}.`);
  else if (matched.length) strengths.push(`Relevant skills found: ${matched.slice(0, 4).join(', ')}.`);
  if (withNumbers.length >= 3) strengths.push(`${withNumbers.length} bullets include measurable results such as percentages or user counts.`);
  if (sectionsFound.length >= 5) strengths.push('Standard sections are all present, so an ATS can read the layout easily.');
  if (strengths.length === 0) strengths.push('The resume has readable content to build on.');

  const weaknesses = [];
  if (withJd && wanted.length && coverage < 0.5) weaknesses.push(`Only ${matched.length} of the ${wanted.length} skills in the job description appear in your resume. Add the ones you genuinely have.`);
  if (withNumbers.length < 3) weaknesses.push('Few bullets contain numbers. Add percentages, user counts or time saved to show impact.');
  const missingSections = Object.keys(SECTION_PATTERNS).filter((k) => !sectionsFound.includes(k));
  if (missingSections.length) weaknesses.push(`No clear ${missingSections.join(', ')} section found. Use standard headings so an ATS can find them.`);
  if (!hasEmail || !hasPhone) weaknesses.push('Contact details look incomplete. Include an email address and phone number.');
  if (!lengthOk) weaknesses.push(words < 150 ? 'The resume is very short. Add more detail about projects and results.' : 'The resume is long. Aim for one or two pages.');
  if (weaknesses.length === 0) weaknesses.push('Very few weaknesses found. Keep tailoring the resume to each job.');

  const missing = (withJd ? gaps : ['Docker', 'CI/CD', 'Automated testing', 'AWS'].filter((k) => !inResume.includes(k))).slice(0, 6);

  // pick weak bullets (start with a vague verb, no numbers) and show an improved version
  const weakBullets = sentences
    .filter((l) => l.length > 30 && l.length < 170 && !/\d/.test(l) && VERBS.test(l))
    .slice(0, 3);
  const STRONGER = [
    [/^worked on\b/i, 'Built'], [/^worked with\b/i, 'Collaborated with'], [/^worked\b/i, 'Contributed'],
    [/^helped\b/i, 'Supported'], [/^assisted\b/i, 'Supported'], [/^used\b/i, 'Applied'],
    [/^made\b/i, 'Created'], [/^handled\b/i, 'Managed'], [/^responsible for\b/i, 'Owned'],
  ];
  const strengthen = (b) => {
    let t = b.replace(/[.;]$/, '');
    for (const [re, verb] of STRONGER) if (re.test(t)) { t = t.replace(re, verb); break; }
    t = t.charAt(0).toUpperCase() + t.slice(1);
    return `${t}, resulting in [X]% improvement in [what you measured]`;
  };
  const improved = weakBullets.map((b) => ({
    original: b.replace(/[.;]$/, ''),
    improved: strengthen(b),
  }));

  const projectIdeas = {
    'Docker': 'Containerise one of your projects with Docker and document how to run it.',
    'CI/CD': 'Add a GitHub Actions pipeline that runs tests on every push.',
    'Automated testing': 'Add unit tests to one project and report the coverage percentage.',
    'AWS': 'Deploy a small project to AWS and describe the architecture.',
  };
  const recommended = missing.map((k) => projectIdeas[k]).filter(Boolean).slice(0, 3);

  const band = overall >= 90 ? 'Excellent match. Keep it tailored to each role and you are ready to apply.'
    : overall >= 75 ? 'Strong resume. Add a few more measurable results and cover the missing skills to stand out.'
    : overall >= 60 ? 'Decent base. Add numbers to your bullets, cover the missing skills and use standard section headings.'
    : 'Needs work. Add the missing sections, list your skills clearly and quantify your results.';

  const out = {
    score_breakdown: breakdown,
    strengths,
    weaknesses,
    missing_skills: missing,
    improved_bullet_points: improved,
    grammar_fixes: doubleSpaces ? ['Remove double spaces between words.'] : [],
    recommended_projects: recommended,
    final_recommendation: band + ' (Practice mode: scores come from a simple keyword check, not real AI.)',
  };
  if (withJd) {
    out.match_score = wanted.length ? clampScore(matched.length / wanted.length * 100) : 50;
    out.matched_keywords = matched;
    out.gap_keywords = gaps;
  }
  return JSON.stringify(out);
}

// ---------- Practice interview questions: built from the skills and job in the scan ----------
const SKILL_QUESTIONS = {
  'React': 'How do you manage state in a React app, and when would you use context or a state library instead of local state?',
  'Node.js': 'How does the Node.js event loop work, and why does it matter when you build an API?',
  'Express': 'How do you structure an Express app, and how do middleware functions help with things like authentication and error handling?',
  'JavaScript': 'Explain closures and the difference between let, const and var, with an example from your own code.',
  'TypeScript': 'What problems does TypeScript solve compared with plain JavaScript, and when is it not worth it?',
  'Python': 'How do you decide between a list, a dictionary and a set in Python? Give an example from a project.',
  'Java': 'Explain the difference between an interface and an abstract class in Java and when you would use each.',
  'SQL': 'Walk me through how you would design tables for a small app and speed up a slow query using an index.',
  'MongoDB': 'When would you choose MongoDB over a relational database, and what do you give up?',
  'HTML': 'How do you make a page accessible, and which HTML elements help most?',
  'CSS': 'How do you build a layout that works on both phones and desktops?',
  'REST APIs': 'How do you design REST endpoints, and which status codes and error messages do you return?',
  'JWT / authentication': 'How does token-based authentication work, and how do you store passwords and tokens safely?',
  'Git': 'How do you resolve a merge conflict, and what is your branching workflow in a team?',
  'Docker': 'What is the difference between a Docker image and a container, and why would you containerise an app?',
  'CI/CD': 'What happens in a CI/CD pipeline from the moment you push code to the moment it is deployed?',
  'Automated testing': 'What is the difference between a unit test and an integration test, and what would you test first in a new feature?',
  'Agile': 'What happens in a sprint, and what is your role in the daily stand-up?',
  'AWS': 'Which AWS services have you used or would you use to host a web app, and why?',
  'Linux': 'Which Linux commands do you use to find out why a server process is failing?',
};

function interviewQuestions(user) {
  const resume = between(user, 'resume') || user;
  const jd = between(user, 'job_description');
  const role = jd ? guessRole(jd) : '';
  const inResume = skillsIn(resume);
  const wanted = jd ? skillsIn(jd) : [];
  const matched = wanted.filter((k) => inResume.includes(k));
  const gaps = wanted.filter((k) => !inResume.includes(k));
  const result = findResult(resume);

  const technical = [];
  const order = [...matched, ...inResume.filter((k) => !matched.includes(k))];
  for (const k of order) {
    if (technical.length >= 4 || !SKILL_QUESTIONS[k]) continue;
    technical.push({
      question: SKILL_QUESTIONS[k],
      category: 'technical',
      tip: `${k} is on your resume${matched.includes(k) ? ' and in the job description' : ''}. Answer with a concrete example from your own project.`,
    });
  }
  for (const g of gaps.slice(0, 2)) {
    technical.push({
      question: `The job asks for ${g}, which is not on your resume. How would you get productive with it in your first month?`,
      category: 'technical',
      tip: 'Be honest. Describe related experience and a clear plan to learn it.',
    });
  }
  technical.push({
    question: 'Walk me through the project you are proudest of: the problem, your role, the technologies and the result.',
    category: 'technical',
    tip: result ? `Consider mentioning: ${result}.` : 'Finish with a measurable result, such as users, speed or time saved.',
  });
  const generic = [
    ['How do you debug a problem you cannot reproduce on your own machine?', 'Describe logs, isolating the cause and testing a fix step by step.'],
    ['How do you keep a web application secure?', 'Mention input validation, hashed passwords, rate limiting and keeping dependencies updated.'],
    ['How do you test your code before you ship it?', 'Name the kinds of tests you write and what they catch.'],
  ];
  for (const [question, tip] of generic) {
    if (technical.length >= 7) break;
    technical.push({ question, category: 'technical', tip });
  }

  const behavioral = [
    { question: 'Tell me about a time you disagreed with a teammate. How did you handle it?', tip: 'Use the STAR method: situation, task, action, result. End on what you learned.' },
    { question: 'Describe a time you had to learn a new technology quickly.', tip: `Pick a real example${inResume.length ? `, such as ${inResume[0]}` : ''}, and say how you learned it and what you built.` },
    { question: 'Tell me about a mistake or bug you caused and how you fixed it.', tip: 'Own the mistake, explain the fix and what you changed so it would not happen again.' },
    { question: `Why do you want this ${role ? role + ' ' : ''}role, and why now?`, tip: 'Link your skills and goals to what the company does. Avoid generic answers.' },
  ].map((q) => ({ ...q, category: 'behavioral' }));

  const situational = [
    { question: 'The night before a release, you notice a serious security flaw. What do you do?', tip: 'Say who you tell first, how you judge the risk and how you decide whether to delay.' },
    { question: 'A user reports that the app has become very slow. How do you find the cause?', tip: 'Walk through measuring first: logs, network, database queries, then fixing the biggest cause.' },
    { question: 'You are given a task with unclear requirements. What is your first step?', tip: 'Ask clarifying questions, write down assumptions and confirm them before building.' },
    { question: 'You find a better approach after finishing most of a feature. Do you change it?', tip: 'Weigh the cost, the deadline and the benefit, and discuss it with your team.' },
  ].map((q) => ({ ...q, category: 'situational' }));

  return JSON.stringify({ questions: [...technical.slice(0, 7), ...behavioral, ...situational] });
}

function reply(system, user) {
  if (system.includes('interview coach')) {
    return interviewQuestions(user);
  }
  if (system.includes('cover letters')) {
    return coverLetter(system, user);
  }
  return reviewResponse(system, user);
}

http
  .createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const json = JSON.parse(body || '{}');
      const system = json.messages?.[0]?.content || '';
      const user = json.messages?.[1]?.content || '';
      res.setHeader('Content-Type', 'application/json');
      res.end(
        JSON.stringify({
          id: 'mock',
          object: 'chat.completion',
          choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: reply(system, user) } }],
          _received: { response_format: json.response_format, model: json.model },
        })
      );
    });
  })
  .listen(process.env.MOCK_PORT || 5999, () => console.log('Mock OpenAI API on http://localhost:5999/v1'));
