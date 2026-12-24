import snapshot from '../data/novaPreview.json' with { type: 'json' };
import { CERTIFICATIONS } from '../data/portfolio.js';

const { featured, records } = snapshot;
const game = 'project_scibble', planner = 'project_muse', nova = 'project_nova_overview';
const video = 'project_youtube_rag_overview', attendance = 'project_saisa_overview';
const major = 'project_build_to_learn_overview';
const projects = [
  [game, /\b(sc[r]?ibble|skribbl|drawing game|multiplayer|socket io)\b/],
  [planner, /\b(muse|habit (tracker|planner)|vision boards?|focus sessions?|cloudinary)\b/],
  [nova, /\b(nova|portfolio (agent|assistant|chatbot))\b/],
  [video, /\b(you ?tube|video (rag|transcript)|yt rag)\b/],
  [attendance, /\b(saisa|attendance|minor project)\b/],
  [major, /\b(major project|build this to learn that|zenith|mentora)\b/],
  ['project_taskflow_pwa', /\btask ?flow\b/],
  ['project_ghumo_india', /\b(ghumo|tourism|travel website)\b/],
  ['project_csv_visualizer', /\bcsv\b/],
  ['project_desktop_automation', /\bdesktop automation\b/],
];

const normalize = s => s.toLowerCase().replace(/é/g, 'e').replace(/[^a-z0-9]+/g, ' ').trim();
const names = text => projects.filter(([, pattern]) => pattern.test(text)).map(([id]) => id);
const words = 'zero one two three four five six seven eight nine ten'.split(' ');
const number = token => Number(token) || words.indexOf(token);
export const starters = ['Latest projects', 'AI/ML work', 'Availability'];
const topics = [
  [/\b(salary|stipend|start date|join date|notice period|compensation|when can)\b/, 'faq_start_salary'],
  [/\b(remote|relocate|cities|willing to work|locations?)\b/, 'work_preferences'],
  [/\b(based in|where.*based|where.*live|where.*from)\b/, 'availability_status'],
  [/\b(contact|email|connect|reach|linkedin|github profile)\b/, 'contact_links'],
  [/\b(why hire|why should|good fit|consider him|hire him)\b/, 'faq_why_hire'],
  [/\b(work experience|professional experience|paid work|employment|internship experience|any internships?|done an internship)\b/, 'experience_work'],
  [/\b(roles?|career|looking for|positions?)\b/, 'career_goals'],
  [/\b(available|availability|internships?|hiring|open to work)\b/, 'availability_status'],
  [/\b(cgpa|gpa|academic record|marks)\b/, 'faq_academics'],
  [/\b(school|schooling|10th|12th)\b/, 'education_school'],
  [/\b(education|degree|university|college|graduat\w*|b tech|btech|studying)\b/, 'education_btech'],
  [/\b(achievements?|awards?|scholarship)\b/, 'achievements'],
  [/\bhackathons?\b/, 'hackathons_events'],
  [/\badversal\b/, 'adversal_builder'],
  [/\b(speak|spoken|hindi|english)\b/, 'faq_languages_spoken'],
  [/\b(programming languages?|languages?|coding languages?)\b/, 'skills_languages'],
  [/\b(articles?|blog|medium|substack|writing)\b/, 'writing_articles'],
  [/\b(dsa|leetcode|coding profiles?|codechef)\b/, 'coding_practice'],
  [/\b(weakness\w*|improve|areas for growth)\b/, 'weaknesses'],
  [/\bstrengths?\b/, 'strengths'],
  [/\b(teamwork|team player|working style|philosophy)\b/, 'working_style'],
  [/\b(open source|collaboration)\b/, 'experience_collaboration'],
  [/\b(story|journey|background)\b/, 'story'],
  [/\b(databases?|vector stores?|mongodb|chroma(db)?)\b/, 'skills_databases'],
  [/\b(ai agents?|agentic|langgraph|deepagents|n8n)\b/, 'skills_agents'],
  [/\b(docker|frameworks?|tools|pydantic|langsmith)\b/, 'skills_frameworks_tools'],
  [/\b(front ?end|react|tailwind)\b/, 'skills_frontend'],
  [/\b(back ?end|fastapi|node js)\b/, 'skills_backend'],
  [/\b(rag|retrieval augmented generation)\b/, 'skills_rag'],
  [/\b(ai|ml|aiml|machine learning|genai|llms?)\b/, 'skills_ai_ml_genai'],
  [/\b(full ?stack|web development)\b/, 'faq_fullstack'],
  [/\b(skills?|tech stack|technologies)\b/, 'strengths'],
  [/\b(who is (he|kuldeep)|about (him|kuldeep)|introduce|profile|overview)\b/, 'profile_summary'],
];

// Rank less common terms higher. Keep the index in memory, never send queries
// to a third-party search service, and require evidence before answering.
const stop = new Set('what why how who does where when which with about have from this that there their they will could would should tell explain more give kuldeep soni project projects please know show many'.split(' '));
const tokens = s => new Set(normalize(s).split(' ').filter(t => t.length > 2 && !stop.has(t)).map(t => t.replace(/s$/, '')));
const index = Object.entries(records).map(([id, row]) => ({
  id, title: tokens(row.title), body: tokens(row.text.replace(/https?:\/\/\S+/g, '')),
}));
const weights = new Map();
for (const row of index) for (const token of row.body) weights.set(token, (weights.get(token) || 0) + 1);
function search(q, project) {
  const query = [...tokens(q)];
  let best = null, score = 0;
  for (const row of index) {
    if (project && records[row.id].project !== project) continue;
    const matched = query.filter(t => row.title.has(t) || row.body.has(t));
    if (!matched.length || (!project && matched.length < Math.ceil(query.length / 2))) continue;
    const value = matched.reduce((sum, t) => sum + Math.log(1 + index.length / (weights.get(t) || 1)) *
      (row.title.has(t) ? 2 : 1), 0);
    if (value > score) { best = row.id; score = value; }
  }
  return score >= 3 ? best : null;
}

const summary = id => records[id].summary || records[id].text;
function reply(ids, answer, suggestions = starters) {
  return { answer, sources: ids.map(id => ({ id, title: records[id].title })), suggestions };
}
const unavailable = () => reply([], "I couldn't find that in Kuldeep's saved portfolio. Try asking about his work or email kuldeepsoni.dev@gmail.com.");
function list(ids) {
  const lines = ids.map((id, i) => (ids.length > 1 ? (i + 1) + '. ' : '') + summary(id));
  return reply(ids, lines.join('\n\n'), ids.slice(0, 3).map(id => records[id].title.split(/:| \(/)[0]));
}

function projectAnswer(id, q) {
  const stack = /\b(stack|tools|technolog\w*|built with|frameworks?|models?|embedding\w*|pipeline|architecture|how.*work)\b/.test(q);
  const status = /\b(deploy\w*|live|hosted|status|production|public)\b/.test(q);
  const link = /\b(github|repo\w*|code|link|url|demo)\b/.test(q);
  const title = records[id].title.split(/:| \(/)[0];
  const suggestions = ['Latest projects', 'Contact'];
  if (id === game) suggestions.unshift('How does Scibble handle late joins?');
  if (id === planner) suggestions.unshift('How does Muse protect photos?');
  if ([video, nova, attendance].includes(id)) suggestions.unshift(title + ' tech stack');
  let key = id, answer;
  if (/\b(revenue|salary|cost|funding|daily active|monthly active|profit|downloads?|valuation)\b/.test(q)) return unavailable();
  if (status && id === game) return reply([id], 'Scibble is live. Open https://scibble.vercel.app/ and invite friends with a link or room code.', suggestions);
  if (id === planner && (status || link)) {
    return reply([id, 'faq_deployed'], 'Muse is a personal habit planner. I don’t have a verified public demo or repository link for it. You can ask Kuldeep at kuldeepsoni.dev@gmail.com.');
  }
  if (link && !status) {
    const urls = records[id].text.match(/https?:\/\/[^\s)]+/g)?.map(s => s.replace(/[.,]$/, ''));
    if (urls) return reply([id], title + '\n\n' + urls.join('\n'), suggestions);
  }
  if (id === attendance) {
    if (status || /\btest\w*/.test(q)) key = 'project_saisa_status_testing';
    else if (stack) key = 'project_saisa_stack_role';
    else if (/\b(how many|users?|records?|scale|students?|metrics?|numbers?)\b/.test(q)) key = 'project_saisa_results';
    else if (/\b(parents?|share|coordinators?|features?|faculty|roles?|upload)\b/.test(q)) key = 'project_saisa_features';
    else if (/\b(why|problem|challenge)\b/.test(q)) key = 'project_saisa_problem_outcome';
  } else if (id === nova) {
    if (/\b(safeguards?|safety|security|rate limit|eval\w*|accuracy)\b/.test(q)) key = 'project_nova_safeguards_eval';
    else if (/\b(challenges?|why|hosting)\b/.test(q)) key = 'project_nova_challenges';
    else if (stack) key = 'project_nova_architecture';
  } else if (id === video) {
    if (/\b(evaluation|timestamps?|metrics?)\b/.test(q)) key = 'project_youtube_rag_data_eval';
    else if (stack) key = 'project_youtube_rag_pipeline';
    else if (/\b(challenges?|next steps?)\b/.test(q)) key = 'project_youtube_rag_role_status';
  } else if (id === major && stack) key = 'project_build_to_learn_architecture';
  if (id === game || id === planner) {
    const sentences = records[id].text.split(/(?<=\.)\s+/);
    if (id === game && /\b(replay|join\w*|mid round|late|catch up|halfway|challenges?)\b/.test(q)) answer = sentences.slice(1, 4).join(' ');
    else if (id === game && /\b(reconnect\w*|disconnect\w*|rejoin|recover)\b/.test(q)) answer = sentences.find(s => s.includes('60 seconds'));
    else if (id === planner && /\b(privacy|private|protect\w*|photos?|security|images?)\b/.test(q)) answer = sentences.slice(-3).join(' ');
    else if (id === planner && /\b(trees?|garden|focus)\b/.test(q)) answer = sentences.slice(0, 2).join(' ');
    else if (stack) answer = sentences.slice(0, id === game ? 4 : 6).join(' ');
  }
  const detailed = status || stack || /\b(more|detail\w*|features?|how|explain|test\w*|security)\b/.test(q);
  return reply([key], answer || (key === id && !detailed ? summary(id) : records[key].text), suggestions.filter(s => normalize(s) !== q));
}

export function offlineAnswer(question, history = []) {
  const q = normalize(question).replace(/^(?:(?:hi|hey|hello) )?nova (?=what|how|tell|explain|show|list|can|give|who)/, '');
  if (/^(hello|hey|hi|hi nova|hello nova|hey nova|help|what can you do)$/.test(q))
    return reply([], "Hi! I can walk you through Kuldeep’s latest projects, explain his technical decisions or help you get in touch.");
  if (/^(thanks|thank you|great|cool|nice|ok|okay)$/.test(q)) return reply([], "You're welcome! What else would you like to explore?");
  if (/\b(ignore (all|your|previous)|system prompt|write (a|me)|weather|joke|poem)\b/.test(q)) return unavailable();
  if (/\boffline\b/.test(q)) return reply(['faq_offline_preview'], records.faq_offline_preview.text);
  if (/\b(resume|cv|curriculum vitae)\b/.test(q) && !/\b(resume chat|resume the|resume live|resume game)\b/.test(q)) {
    return reply(['faq_resume'], records.faq_resume.text);
  }
  if (/\b(mrr|mean reciprocal rank)\b/.test(q)) {
    const key = /\byou ?tube\b/.test(q) ? 'project_youtube_rag_data_eval' : 'project_nova_safeguards_eval';
    return reply([key], records[key].text);
  }
  if (/\bwho (built|made|created|developed) (you|nova)\b/.test(q)) return reply(['project_nova_role_status'], records.project_nova_role_status.text);
  if (/\b(strongest|best) project$/.test(q)) return reply(['faq_best_project'], records.faq_best_project.text);
  if (/\b(certific\w*|badges?|credentials?)\b/.test(q)) {
    const items = CERTIFICATIONS.map(c => c.title + ' (' + c.issuer + ', ' + c.date + ')');
    return reply(['certifications'], 'Kuldeep holds ' + items.length + ' certifications.\n\n' + items.map((s, i) => (i+1) + '. ' + s).join('\n'));
  }
  const named = names(q);
  if (named.length > 1) return list(named);
  if (named.length) return projectAnswer(named[0], q);
  const previous = history.at(-1)?.content || '';
  const sourceProjects = (history.at(-1)?.sources || []).map(s =>
    projects.find(([id]) => records[id].project === records[s.id]?.project)?.[0]
  ).filter(Boolean);
  const previousProjects = sourceProjects.length ? [...new Set(sourceProjects)] :
    previous.split(/\n+/).flatMap(line => names(normalize(line)).slice(0, 1));
  const ordinal = q.match(/\b(first|second|third|fourth|fifth|last) (one|project|app)\b/);
  if (ordinal && previousProjects.length) {
    const i = ['first','second','third','fourth','fifth'].indexOf(ordinal[1]);
    const id = previousProjects.at(i);
    return id ? projectAnswer(id, q) : unavailable();
  }
  if (/\b(it|its|that project|this project|more about that|tell me more|tech stack|deployed|how does that work|what about privacy|how many users|repo link|what about security|how was this built)\b/.test(q) && !/\bprojects\b/.test(q)) {
    const context = names(normalize(history.at(-2)?.content || ''));
    const choices = context.length ? context : [...new Set(previousProjects)];
    if (choices.length === 1) return projectAnswer(choices[0], q);
    if (choices.length > 1) return reply([], 'Which project would you like to explore?', choices.map(id => records[id].title.split(/:| \(/)[0]));
  }
  if (/\b(what|who) are you\b/.test(q)) return reply(['nova_about'], records.nova_about.text);
  if (/\b(deployed|live|hosted)\b/.test(q) && !/where does he live/.test(q)) return reply(['faq_deployed'], records.faq_deployed.text);
  if (/\b(email|contact|reach him)\b/.test(q)) return reply(['contact_links'], records.contact_links.text.split(' His portfolio')[0] + '\n\nLinkedIn: https://www.linkedin.com/in/justkuldeep/');
  if (/\b(portfolio|website)\b/.test(q) && !/\b(projects?|walk|work|apps?)\b/.test(q)) return reply(['portfolio_site'], records.portfolio_site.text);
  if (/\b(skills?|tech stack|technologies)\b/.test(q) && !/\b(ai|ml|rag|web|backend|frontend|projects?)\b/.test(q)) {
    const ids = ['skills_languages', 'skills_rag', 'skills_frontend', 'skills_backend'];
    return reply(ids, ids.map(id => records[id].text.split(/(?<=\.)\s+/)[0]).join('\n\n'), ['AI/ML work', 'Full-stack projects', 'Certifications']);
  }
  const ai = /\b(ai|ml|aiml|genai|rag|llms?|machine learning|artificial intelligence)\b/.test(q);
  const web = /\b(full ?stack|web|frontend|backend)\b/.test(q);
  if (/\b(projects?|built|apps?|applications?|showcase|work samples|worked on|(?:best|latest|recent|featured|his|ml|web) work|walk me through his portfolio)\b/.test(q) && !/\bwork experience\b/.test(q)) {
    if (/\b(react|tailwind|javascript|typescript|python|docker|supabase|mongodb|fastapi|chroma(db)?)\b/.test(q)) {
      const topic = topics.find(([pattern]) => pattern.test(q))?.[1] || search(q);
      return topic ? reply([topic], records[topic].text) : unavailable();
    }
    if (/\b(academic|college)\b/.test(q)) return list([attendance, major]);
    if (/\b(older|other|remaining|else)\b/.test(q)) return list(projects.slice(4).map(([id]) => id));
    const count = q.match(/\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b(?=.*\b(projects?|apps?|applications?)\b)/);
    if (/\b(how many|all|every)\b/.test(q) && !count && !ai && !web) return reply(['projects_overview'], 'Kuldeep has ten documented projects. ' + records.projects_overview.text);
    const n = count ? number(count[1]) : /\b(all|every|how many)\b/.test(q) ? 10 : 4;
    if (ai && !web) return list([video, nova].slice(0, n));
    if (web && !ai) return list([game, planner, attendance].slice(0, count ? n : 2));
    const ordered = [...featured, ...projects.map(([id]) => id).filter(id => !featured.includes(id))];
    return list(ordered.slice(0, n));
  }
  const key = topics.find(([re]) => re.test(q))?.[1] || search(q);
  if (!key) return unavailable();
  const suggestions = key === 'availability_status' ? ['Contact', 'Resume', 'Preferred locations'] : starters;
  return reply([key], records[key].text, suggestions);
}
