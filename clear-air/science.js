// Every claim the app makes lives here, next to the paper it comes from.
export const PAPERS = {
  budney:   { cite: 'Budney et al., 2003, J Abnorm Psychol', url: 'https://pubmed.ncbi.nlm.nih.gov/12943018/' },
  bahji:    { cite: 'Bahji et al., 2020, JAMA Netw Open', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7146100' },
  dsouza:   { cite: "D'Souza et al., 2016, Biol Psychiatry CNNI", url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4742341' },
  hirvonen: { cite: 'Hirvonen et al., 2012, Mol Psychiatry', url: 'https://pubmed.ncbi.nlm.nih.gov/21747398/' },
  schuster: { cite: 'Schuster et al., 2018, J Clin Psychiatry', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6587572' },
  goodwin:  { cite: 'Goodwin et al., 2008, J Anal Toxicol', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2587336' },
  bergamaschi: { cite: 'Bergamaschi et al., 2013, Clin Chem', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3717350' },
  hancox:   { cite: 'Hancox et al., 2015, Eur Respir J', url: 'https://publications.ersnet.org/content/erj/46/1/80.abstract' },
  tashkin:  { cite: 'Tashkin et al., 2012, COPD', url: 'https://informahealthcare.com/doi/abs/10.3109/15412555.2012.671868' },
  bolla:    { cite: 'Bolla et al., 2010, Sleep Med', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2938870' },
  cohenzion:{ cite: 'Cohen-Zion et al., 2009, Addict Behav', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2727851' },
  hser:     { cite: 'Hser et al., 2017, J Subst Abuse Treat', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5607644' },
  mccartney:{ cite: 'McCartney et al., 2021, Neurosci Biobehav Rev', url: 'https://www.drugsandalcohol.ie/34039/' },
  mittleman:{ cite: 'Mittleman et al., 2001, Circulation', url: 'https://pubmed.ncbi.nlm.nih.gov/11401936/' },
  jeffers:  { cite: 'Jeffers et al., 2024, J Am Heart Assoc', url: 'https://pubmed.ncbi.nlm.nih.gov/38415581/' },
  diforti:  { cite: 'Di Forti et al., 2019, Lancet Psychiatry', url: 'https://www.repository.cam.ac.uk/handle/1810/299359' },
  leung:    { cite: 'Leung et al., 2020, Addict Behav', url: 'https://doi.org/10.1016/j.addbeh.2020.106479' },
  gates:    { cite: 'Gates et al., 2016, Cochrane review', url: 'https://www.cochrane.org/evidence/CD005336_psychosocial-interventions-cannabis-use-disorder' },
  ariss:    { cite: 'Ariss and Fairbairn, 2020, J Consult Clin Psychol', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7228856' },
  buchowski:{ cite: 'Buchowski et al., 2011, PLoS One', url: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3050879/' }
};

export const H = 1, D = 24, W = 168;

// Mean days to the last positive urine test in three groups (Goodwin 2008), plus the
// 30-day upper end seen in heavy daily users. Mapping them to habits is our simplification.
export const FREQ = {
  some:   { label: 'Now and then', clear: 4.3 },
  weekly: { label: 'A few times a week', clear: 9.7 },
  daily:  { label: 'Every day', clear: 15.4 },
  heavy:  { label: 'Several times a day', clear: 30 }
};

// Anchor points are [hours, 0..1]. Values between anchors are interpolated, not measured.
export const ORGANS = [
  { id: 'thc', name: 'THC in your body', short: 'THC', pts: null, papers: ['goodwin', 'bergamaschi'],
    brief: 'Leaves your body fat slowly, over days to weeks.',
    what: 'THC hides in body fat and leaks out slowly. In a monitored study, people had their last positive urine test after 4.3, 9.7 or 15.4 days on average, depending on how much they started with. Heavy daily users can take about 30 days.',
    limit: 'This is an estimate from your habit. Do not use it to predict a drug test.' },
  { id: 'brain', name: 'Brain receptors', short: 'Brain', pts: [[0, 0], [48, .55], [672, 1]], papers: ['dsouza', 'hirvonen'],
    brief: 'The receptors THC sticks to recover within about 4 weeks.',
    what: 'Daily smoking makes the brain pull back its CB1 receptors, the ones THC sticks to. Brain scans found the gap to non-users was no longer detectable after 2 days, and levels were back to normal after about 4 weeks.',
    limit: 'Small scan studies: 11 people in one, 14 rescanned in the other.' },
  { id: 'memory', name: 'Memory', short: 'Memory', pts: [[0, 0], [168, .7], [720, 1]], papers: ['schuster'],
    brief: 'Most of the gain shows up in the first week.',
    what: 'People aged 16 to 25 who stopped for a month got better at learning and recalling new things. Most of the gain came in the first week. The group that kept using did not improve.',
    limit: 'Attention did not change in that study, and it only tested young people.' },
  { id: 'heart', name: 'Heart strain', short: 'Heart', pts: [[0, 0], [1, .6], [24, 1]], papers: ['mittleman', 'jeffers'],
    brief: 'The risky spike is mostly the first hour after smoking.',
    what: 'In the hour after smoking, the risk of a heart attack was 4.8 times the usual level, then fell quickly. For a young healthy person the starting risk is very low, but daily use is linked to more heart attacks and strokes.',
    limit: 'This bar covers the strain right after smoking only. Nobody has mapped the long-term recovery day by day.' },
  { id: 'lungs', name: 'Lungs', short: 'Lungs', pts: [[0, 0], [168, .08], [720, .25], [2160, .5], [8760, 1]], papers: ['hancox', 'tashkin'],
    brief: 'Cough and phlegm ease off, but this one takes the longest.',
    what: 'People who quit or cut down ended up with cough, phlegm and wheeze at about the same rate as people who never smoked weed.',
    limit: 'Those studies checked in years apart, so the pace shown here is our guess. If you also smoke tobacco, this will be slower.' },
  { id: 'sleep', name: 'Sleep', short: 'Sleep', pts: [[0, .4], [48, .12], [336, .3], [672, .75], [1080, 1]], papers: ['bolla', 'cohenzion', 'hser'],
    brief: 'Gets worse first, then better. Hang in there.',
    what: 'Sleep gets worse before it gets better. In heavy users it was still disturbed 14 days in. In teens followed for 28 days, most sleep problems eased within several weeks, and cutting down went together with better sleep.',
    limit: 'The dip is normal. It is one of the most common reasons people start again.' }
];

export const STAGES = [
  [0, 'The smoke is still settling', 'Your heart is working harder than usual this hour. Sit down, drink some water, and let it pass.'],
  [1, 'The high is wearing off', 'Reaction time and focus are still off. After 20 mg of inhaled THC, most driving skills need about 5 hours and nearly all need 7. Don\'t drive yet.'],
  [7, 'Your head is clearing', 'The first day is mostly about habit. Notice when you would normally smoke and plan something else for that hour.'],
  [24, 'Withdrawal may be starting', 'Irritable, restless, not hungry? In the main study symptoms started on days 1 to 3. It means your body is adjusting.'],
  [48, 'You are in the hardest stretch', 'Symptoms usually peak between days 2 and 6. It is uncomfortable, but it does pass, and the curve goes down from here.'],
  [144, 'The peak is behind you', 'Most symptoms fade between days 4 and 14. Strange, vivid dreams are common now, and so is a short temper. Both fade.'],
  [336, 'Withdrawal is mostly over', 'Sleep can still be rough. Cravings now come more from places, people and moods than from your body.'],
  [672, 'Brain receptors back to normal', 'At about 4 weeks, scans of former daily smokers looked like those of non-users.'],
  [720, 'A month clear', 'From here it is about keeping it. Your lungs carry on recovering, and your triggers get weaker each time you don\'t follow them.'],
  [2160, 'Three months clear', 'Your body has done most of the work. Watch out for "just one" on holidays, at parties and after bad days.'],
  [8760, 'A full year', 'You have been through every season, birthday and bad week without it.']
];

export const MILESTONES = [
  { h: 1, t: 'Heart risk falls', d: 'The 4.8x spike is limited to about the first hour.', p: 'mittleman' },
  { h: 7, t: 'Skills are back', d: 'Nearly all driving-related skills recover within 7 hours of 20 mg inhaled THC.', p: 'mccartney' },
  { h: 24, t: 'First full day', d: 'One full round of habits without it.' },
  { h: 48, t: 'Receptors bounce', d: 'The gap to non-users is no longer detectable on brain scans.', p: 'dsouza' },
  { h: 144, t: 'Past the peak', d: 'The worst withdrawal days are usually 2 to 6.', p: 'budney' },
  { h: 168, t: 'Memory gains', d: 'Most of the memory improvement shows up in week one.', p: 'schuster' },
  { h: 336, t: 'Withdrawal fades', d: 'Most symptoms last 4 to 14 days.', p: 'budney' },
  { h: 672, t: 'Receptors normal', d: 'About 4 weeks in, CB1 levels match non-users.', p: 'hirvonen' },
  { h: 720, t: 'THC cleared', d: 'Even heavy daily users are usually clear around day 30, though a few still show traces.', p: 'bergamaschi' },
  { h: 2160, t: 'Three months', d: 'A personal milestone. No study behind this one, just you.' },
  { h: 8760, t: 'One year', d: 'Studies with years of follow-up found quitters coughing no more than never-smokers.', p: 'hancox' }
];

// [days, relative intensity]. Shape drawn through the onset, peak and duration windows in Budney 2003.
export const WITHDRAWAL = [[0, .04], [1, .35], [2, .75], [4, 1], [6, .78], [10, .42], [14, .18], [21, .07], [30, .03]];

export const RISKS = [
  { n: '1 in 3', t: 'became dependent', d: 'among people who use weekly or daily. Across all users, 22% had a cannabis use disorder.', c: 'Pooled from many studies that define it differently.', p: 'leung' },
  { n: '3.2x', t: 'odds of psychosis with daily use', d: 'compared with never using. With daily high-potency weed (10% THC or more) it was 4.8x.', c: 'Shows a link, not proof of cause. The absolute risk is low for most people, higher if psychosis runs in your family.', p: 'diforti' },
  { n: '+42%', t: 'odds of stroke with daily use', d: 'and 25% higher odds of a heart attack, in 434,000 US adults.', c: 'Self-reported survey at one point in time. It cannot prove weed was the cause.', p: 'jeffers' },
  { n: '47%', t: 'get withdrawal syndrome', d: 'among regular or dependent users. So if you feel bad, it is real, and you are not alone.', c: 'Ranges from 17% in the general population to 87% in hospital patients.', p: 'bahji' }
];

export const WORKS = [
  { t: 'Therapy that builds skills', d: 'CBT combined with motivational therapy has the best evidence. People in treatment used on about 6 fewer days a month than those without. Only about 1 in 4 were fully abstinent at the end, so a slip is common and not the end.', p: 'gates' },
  { t: 'People who back you', d: 'Bringing a partner or family into treatment cut use by about 6% more than going alone, roughly 3 fewer weeks of use a year. That covers alcohol and drugs in general, not weed alone.', p: 'ariss' },
  { t: 'Moving your body', d: 'Ten 30-minute treadmill sessions over two weeks lowered craving and use. Promising, but only 12 people took part.', p: 'buchowski' },
  { t: 'Cutting down counts too', d: 'In 302 adults, those who reduced their use also had less anxiety, less depression and better sleep.', p: 'hser' }
];
