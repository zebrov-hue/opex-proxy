const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: '*', methods: ['GET','OPTIONS'], allowedHeaders: ['Content-Type'] }));
app.options('*', cors());
app.use(express.json());

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'fr-CA,fr;q=0.9,en;q=0.8',
  'Accept': 'text/html,application/xhtml+xml',
  'Referer': 'https://www.google.com/',
};

const slugify = s => s.toLowerCase()
  .replace(/[éèêë]/g,'e').replace(/[àâä]/g,'a').replace(/[ùûü]/g,'u')
  .replace(/[îï]/g,'i').replace(/[ôö]/g,'o').replace(/ç/g,'c')
  .replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'');

app.get('/', (req, res) => res.json({ status: 'ok', service: 'Opex Proxy v2' }));

app.get('/jobillico', async (req, res) => {
  const { q = '', ville = '' } = req.query;
  const url = ville
    ? `https://www.jobillico.com/recherche-emploi/${slugify(q)}/${slugify(ville)}/quebec`
    : `https://www.jobillico.com/recherche-emploi/${slugify(q)}`;
  try {
    const r = await axios.get(url, { headers: HEADERS, timeout: 20000 });
    const $ = cheerio.load(r.data);
    const jobs = [];
    const tried = ['.job-offer-item','article','[data-job-id]','.JobItem','li.job'];
    for (const sel of tried) {
      $(sel).each((i, el) => {
        const title = $(el).find('h2,h3,.title,[class*="title"]').first().text().trim();
        const company = $(el).find('[class*="company"],[class*="employer"],[class*="compagnie"]').first().text().trim();
        const location = $(el).find('[class*="location"],[class*="city"],[class*="ville"]').first().text().trim();
        const link = $(el).find('a').first().attr('href');
        if (title && title.length > 3) jobs.push({ title, company: company||'—', location: location||ville, salary:'', link: link?(link.startsWith('http')?link:'https://www.jobillico.com'+link):url, source:'Jobillico' });
      });
      if (jobs.length > 0) break;
    }
    console.log(`Jobillico "${q}"/${ville}: ${jobs.length} jobs`);
    res.json({ query:q, ville, url, count:jobs.length, jobs });
  } catch(e) { console.error(e.message); res.json({ error:e.message, jobs:[] }); }
});

app.get('/guichet', async (req, res) => {
  const { q = '', province = 'QC' } = req.query;
  const url = `https://www.jobbank.gc.ca/jobsearch/jobsearch?searchstring=${encodeURIComponent(q)}&fprov=${province}&sort=D`;
  try {
    const r = await axios.get(url, { headers: HEADERS, timeout: 20000 });
    const $ = cheerio.load(r.data);
    const jobs = [];
    $('article.resultJobItem').each((i, el) => {
      const title = $(el).find('span.noctitle,h3').first().text().trim();
      const company = $(el).find('li.business').first().text().trim();
      const location = $(el).find('li.location').first().text().trim();
      const link = $(el).find('a').first().attr('href');
      if (title) jobs.push({ title, company, location, salary:'', link: link?(link.startsWith('http')?link:'https://www.jobbank.gc.ca'+link):url, source:'Guichet Emplois' });
    });
    console.log(`Guichet "${q}": ${jobs.length} jobs`);
    res.json({ query:q, province, url, count:jobs.length, jobs });
  } catch(e) { console.error(e.message); res.json({ error:e.message, jobs:[] }); }
});

app.listen(PORT, () => console.log(`Opex Proxy v2 on port ${PORT}`));
