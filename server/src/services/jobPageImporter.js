const dns = require('dns').promises;
const http = require('http');
const https = require('https');
const net = require('net');

const MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const blockedAddresses = new net.BlockList();

[
  ['0.0.0.0', 8, 'ipv4'],
  ['10.0.0.0', 8, 'ipv4'],
  ['100.64.0.0', 10, 'ipv4'],
  ['127.0.0.0', 8, 'ipv4'],
  ['169.254.0.0', 16, 'ipv4'],
  ['172.16.0.0', 12, 'ipv4'],
  ['192.0.0.0', 24, 'ipv4'],
  ['192.0.2.0', 24, 'ipv4'],
  ['192.88.99.0', 24, 'ipv4'],
  ['192.168.0.0', 16, 'ipv4'],
  ['198.18.0.0', 15, 'ipv4'],
  ['198.51.100.0', 24, 'ipv4'],
  ['203.0.113.0', 24, 'ipv4'],
  ['224.0.0.0', 4, 'ipv4'],
  ['240.0.0.0', 4, 'ipv4'],
  ['::', 128, 'ipv6'],
  ['::1', 128, 'ipv6'],
  ['100::', 64, 'ipv6'],
  ['64:ff9b::', 96, 'ipv6'],
  ['2001::', 23, 'ipv6'],
  ['2001:db8::', 32, 'ipv6'],
  ['2002::', 16, 'ipv6'],
  ['fc00::', 7, 'ipv6'],
  ['fe80::', 10, 'ipv6'],
  ['ff00::', 8, 'ipv6'],
].forEach(([address, prefix, family]) => blockedAddresses.addSubnet(address, prefix, family));

function importError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validateUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw importError('Enter a valid public job page URL.', 400);
  }

  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !hostname ||
    url.username ||
    url.password ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw importError('Only public http:// or https:// job page URLs are allowed.', 400);
  }

  return url;
}

function isBlockedAddress(address, family) {
  if (family === 6) {
    let normalized = address.toLowerCase();
    const dotted = /^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(normalized);
    if (dotted) {
      const octets = dotted[2].split('.').map(Number);
      normalized = `${dotted[1]}${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`;
    }

    const halves = normalized.split('::');
    let groups = halves[0].split(':').filter(Boolean);
    if (halves.length === 2) {
      const right = halves[1].split(':').filter(Boolean);
      groups = [...groups, ...Array(8 - groups.length - right.length).fill('0'), ...right];
    }
    if (groups.length === 8 && groups.slice(0, 6).every((group) => group === '0')) return true;
    if (groups.length === 8 && groups.slice(0, 5).every((group) => group === '0') && groups[5] === 'ffff') {
      const high = parseInt(groups[6], 16);
      const low = parseInt(groups[7], 16);
      const ipv4 = `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
      return blockedAddresses.check(ipv4, 'ipv4');
    }
  }
  return blockedAddresses.check(address, family === 4 ? 'ipv4' : 'ipv6');
}

async function lookupPublicAddress(hostname, deadline) {
  const family = net.isIP(hostname);
  let addresses;
  if (family) {
    addresses = [{ address: hostname, family }];
  } else {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw importError('The job page took too long to respond.', 422);
    addresses = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(importError('The job page took too long to respond.', 422)), remaining);
      dns.lookup(hostname, { all: true, verbatim: true }).then(
        (results) => {
          clearTimeout(timer);
          resolve(results);
        },
        () => {
          clearTimeout(timer);
          reject(importError('This site could not be reached. You can enter the details manually.', 422));
        }
      );
    });
  }

  if (!addresses.length || addresses.some(({ address, family: addressFamily }) => isBlockedAddress(address, addressFamily))) {
    throw importError('Only public job page URLs are allowed.', 400);
  }
  return addresses[0];
}

function requestPage(url, address, deadline) {
  const transport = url.protocol === 'https:' ? https : http;
  const remaining = deadline - Date.now();
  if (remaining <= 0) return Promise.reject(importError('The job page took too long to respond.', 422));

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value);
    };

    const timer = setTimeout(() => req.destroy(importError('The job page took too long to respond.', 422)), remaining);
    const req = transport.request(
      url,
      {
        method: 'GET',
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Encoding': 'identity',
          'User-Agent': 'InternTrack job-link importer',
        },
        lookup: (_hostname, _options, callback) => callback(null, address.address, address.family),
      },
      (response) => {
        if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
          const location = response.headers.location;
          response.destroy();
          if (!location) {
            return finish(importError('This job page returned an invalid redirect. You can enter the details manually.', 422));
          }
          return finish(null, { redirect: location });
        }

        if (response.statusCode < 200 || response.statusCode >= 300) {
          response.destroy();
          return finish(importError('This site did not allow the job page to be read. You can enter the details manually.', 422));
        }
        if (Number(response.headers['content-length']) > MAX_BYTES) {
          response.destroy();
          return finish(importError('This job page is too large to import. You can enter the details manually.', 422));
        }
        const contentType = response.headers['content-type'] || '';
        if (contentType && !/text\/html|application\/xhtml\+xml/i.test(contentType)) {
          response.destroy();
          return finish(importError('This URL did not return a readable job page. You can enter the details manually.', 422));
        }

        const chunks = [];
        let size = 0;
        response.on('data', (chunk) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            response.destroy();
            return finish(importError('This job page is too large to import. You can enter the details manually.', 422));
          }
          chunks.push(chunk);
        });
        response.on('end', () => finish(null, { html: Buffer.concat(chunks).toString('utf8') }));
        response.on('error', (error) => finish(error));
      }
    );

    req.on('error', (error) => {
      if (error.statusCode) return finish(error);
      finish(importError('This site could not be reached. You can enter the details manually.', 422));
    });
    req.end();
  });
}

async function fetchPage(value) {
  const deadline = Date.now() + TIMEOUT_MS;
  let url = validateUrl(value);

  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    const address = await lookupPublicAddress(url.hostname.replace(/^\[|\]$/g, ''), deadline);
    const result = await requestPage(url, address, deadline);
    if (!result.redirect) return { url, html: result.html };
    if (redirects === MAX_REDIRECTS) {
      throw importError('This job page redirected too many times. You can enter the details manually.', 422);
    }
    try {
      url = validateUrl(new URL(result.redirect, url).toString());
    } catch (error) {
      if (error.statusCode) throw error;
      throw importError('This job page redirected to an invalid address. You can enter the details manually.', 422);
    }
  }
  throw importError('This job page redirected too many times. You can enter the details manually.', 422);
}

function decodeEntities(value) {
  const entities = { amp: '&', apos: "'", gt: '>', lt: '<', nbsp: ' ', quot: '"' };
  return value
    .replace(/&#(x[0-9a-f]+|\d+);?/gi, (match, code) => {
      const number = code[0].toLowerCase() === 'x' ? parseInt(code.slice(1), 16) : parseInt(code, 10);
      return Number.isFinite(number) && number <= 0x10ffff ? String.fromCodePoint(number) : match;
    })
    .replace(/&([a-z]+);/gi, (match, name) => entities[name.toLowerCase()] || match);
}

function cleanText(value) {
  return decodeEntities(String(value || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function attributes(tag) {
  const attrs = {};
  const pattern = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match;
  while ((match = pattern.exec(tag))) {
    attrs[match[1].toLowerCase()] = match[2] || match[3] || match[4] || '';
  }
  return attrs;
}

function findJobPostings(value) {
  const postings = [];
  const scripts = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let match;
  while ((match = scripts.exec(value))) {
    if (!/application\/ld\+json/i.test(attributes(match[1]).type || '')) continue;
    try {
      const data = JSON.parse(match[2].replace(/^\s*<!--|-->\s*$/g, '').trim());
      const visit = (item) => {
        if (!item || typeof item !== 'object') return;
        const types = Array.isArray(item['@type']) ? item['@type'] : [item['@type']];
        if (types.some((type) => type === 'JobPosting' || String(type).endsWith('/JobPosting'))) postings.push(item);
        if (Array.isArray(item)) item.forEach(visit);
        else Object.values(item).forEach(visit);
      };
      visit(data);
    } catch {
      continue;
    }
  }
  return postings;
}

function locationText(jobLocation) {
  const locations = Array.isArray(jobLocation) ? jobLocation : [jobLocation];
  const values = locations.map((item) => {
    const address = item?.address || item;
    if (typeof address === 'string') return cleanText(address);
    return ['addressLocality', 'addressRegion', 'addressCountry']
      .map((key) => {
        const value = address?.[key];
        return typeof value === 'object' ? value.name : value;
      })
      .map(cleanText)
      .filter(Boolean)
      .join(', ');
  }).filter(Boolean);
  return [...new Set(values)].join(' / ');
}

function parseJobPage(html, url) {
  const meta = {};
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  tags.forEach((tag) => {
    const attrs = attributes(tag);
    const key = (attrs.property || attrs.name || '').toLowerCase();
    if (key) meta[key] = cleanText(attrs.content);
  });

  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(html);
  const title = meta['og:title'] || cleanText(titleMatch?.[1]);
  const posting = findJobPostings(html)[0] || {};
  const organization = typeof posting.hiringOrganization === 'string'
    ? posting.hiringOrganization
    : posting.hiringOrganization?.name;
  const company = cleanText(organization || meta['og:site_name'] || (title ? url.hostname.replace(/^www\./i, '') : '')).slice(0, 100);
  const role = cleanText(posting.title || title).slice(0, 100);
  let location = locationText(posting.jobLocation);
  if (!location && /TELECOMMUTE/i.test(posting.jobLocationType || '')) location = 'Remote';
  location = location.slice(0, 100);

  if (!company && !role && !location) {
    throw importError('We could not find job details on that page. You can enter the details manually.', 422);
  }
  return { company, role, location };
}

async function importJobPage(value) {
  const { url, html } = await fetchPage(value);
  return parseJobPage(html, url);
}

module.exports = { importJobPage, parseJobPage };
