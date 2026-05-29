const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const app = express();
const PORT = process.env.PORT || 3000;

// CORS — allow all origins (your scanner)
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

app.use(express.json());

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept-Language': 'fr-CA,fr;q=0.9,en;q=0.8',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
};

// ── HEALTH CHECK ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => res.json({ status: 'ok', service: 'Opex House Proxy' }));

// ── JOBILLICO ─────────────────────────────────────────────────────────────────
// GET /jobillico?q=secrétaire médicale&ville=montreal
app.get('/jobillico', async (req, res) => {
  const { q = '', ville = '' } = req.query;
  const slug = q.toLowerCase().replace(/[éèê]/g,'e').replace(/[àâ]/g,'a').replace(/[ùû]/g,'u').replace(/[îï]/g,'i').replace(/[ôö]/g,'o').replace(/[ç]/g,'c').replace(/\s+/g,'-');
  const villeSlug = ville.toLowerCase().replace(/\s+/g,'-');
  const url = ville
    ? `https://www.jobillico.com/recherche-emploi/${slug}/${villeSlug}/quebec`
    : `https://www.jobillico.com/recherche-emploi/${slug}`;
  try {
    const r = await axios.get(url, { headers: HEADERS, timeout: 15000 });
    const $ = cheerio.load(r.data);
    const jobs = [];

    // Jobillico job cards
    $('[class*="job-card"], [class*="offer-card"], [class*="JobItem"], article').each((i, el) => {
      const title = $(el).find('[class*="title"], h2, h3').first().text().trim();
      const company = $(el).find('[class*="company"], [class*="employer"]').first().text().trim();
      const location = $(el).find('[class*="location"], [class*="city"]').first().text().trim();
      const salary = $(el).find('[class*="salary"], [class*="wage"]').first().text().trim();
      const link = $(el).find('a').first().attr('href');
      if (title && company) {
        jobs.push({
          title, company, location, salary,
          link: link ? (link.startsWith('http') ? link : 'https://www.jobillico.com' + link) : url,
          source: 'Jobillico'
        });
      }
    });

    // Fallback — try list items
    if (jobs.length === 0) {
      $('li').each((i, el) => {
        const title = $(el).find('h2, h3, strong, [class*="title"]').first().text().trim();
        const company = $(el).find('[class*="company"], [class*="employer"]').first().text().trim();
        const link = $(el).find('a').first().attr('href');
        if (title && title.length > 5) {
          jobs.push({
            title, company, location: ville, salary: '',
            link: link ? (link.startsWith('http') ? link : 'https://www.jobillico.com' + link) : url,
            source: 'Jobillico'
          });
        }
      });
    }

    res.json({ query: q, ville, url, count: jobs.length, jobs });
  } catch (e) {
    res.status(500).json({ error: e.message, url });
  }
});

// ── GUICHET EMPLOIS ───────────────────────────────────────────────────────────
// GET /guichet?q=secrétaire médicale&province=QC
app.get('/guichet', async (req, res) => {
  const { q = '', province = 'QC' } = req.query;
  const url = `https://www.jobbank.gc.ca/jobsearch/jobsearch?searchstring=${encodeURIComponent(q)}&fprov=${province}&sort=D`;
  try {
    const r = await axios.get(url, { headers: HEADERS, timeout: 15000 });
    const $ = cheerio.load(r.data);
    const jobs = [];

    // Guichet emplois job listings
    $('article.resultJobItem, [class*="job-posting"], .found-jobs-title').each((i, el) => {
      const title = $(el).find('span[class*="noctitle"], h3, .title').first().text().trim();
      const company = $(el).find('[class*="business"], .business').first().text().trim();
      const location = $(el).find('[class*="location"], address').first().text().trim();
      const salary = $(el).find('[class*="salary"], .salary').first().text().trim();
      const link = $(el).find('a').first().attr('href');
      if (title) {
        jobs.push({
          title, company, location, salary,
          link: link ? (link.startsWith('http') ? link : 'https://www.jobbank.gc.ca' + link) : url,
          source: 'Guichet Emplois'
        });
      }
    });

    res.json({ query: q, province, url, count: jobs.length, jobs });
  } catch (e) {
    res.status(500).json({ error: e.message, url });
  }
});

// ── INDEED ────────────────────────────────────────────────────────────────────
// GET /indeed?q=secrétaire médicale&l=Quebec
app.get('/indeed', async (req, res) => {
  const { q = '', l = 'Quebec, QC' } = req.query;
  const url = `https://ca.indeed.com/emplois?q=${encodeURIComponent(q)}&l=${encodeURIComponent(l)}&sort=date`;
  try {
    const r = await axios.get(url, {
      headers: { ...HEADERS, 'Accept-Encoding': 'gzip, deflate' },
      timeout: 15000
    });
    const $ = cheerio.load(r.data);
    const jobs = [];

    $('[class*="job_seen_beacon"], [class*="jobsearch-SerpJobCard"], .job_seen_beacon').each((i, el) => {
      const title = $(el).find('[class*="jobTitle"], .jobTitle').first().text().trim();
      const company = $(el).find('[class*="companyName"], .companyName').first().text().trim();
      const location = $(el).find('[class*="companyLocation"], .companyLocation').first().text().trim();
      const salary = $(el).find('[class*="salary"], .salary-snippet').first().text().trim();
      const link = $(el).find('a').first().attr('href');
      if (title) {
        jobs.push({
          title, company, location, salary,
          link: link ? (link.startsWith('http') ? link : 'https://ca.indeed.com' + link) : url,
          source: 'Indeed'
        });
      }
    });

    res.json({ query: q, location: l, url, count: jobs.length, jobs });
  } catch (e) {
    res.status(500).json({ error: e.message, url });
  }
});

app.listen(PORT, () => console.log(`Opex Proxy running on port ${PORT}`));
