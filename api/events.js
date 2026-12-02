import { createHash, timingSafeEqual, randomUUID } from 'node:crypto';
import { put, list } from '@vercel/blob';

const DEFAULT_EVENTS = [
  {
    id: "clip-tourney-1",
    tag: "ACTIVE NOW",
    title: "COMMUNITY CLIP TOURNAMENT OPEN FOR ENTRIES!",
    description: "Post your best Rocket League clip in #tournament-channel on Discord! Entries are reviewed within 24 hours. The winner earns the prestigious @👑Tournament Winner title for the week and gets exclusive 1-on-1 games with @THE FISH anytime!",
    btnText: "Submit Clip",
    btnLink: "https://discord.gg/2Vaf8YgwUU",
    icon: "trophy"
  }
];

const BLOB_FILENAME = 'fish-rl-events-v1.json';
const fieldLimits = { id: 128, title: 250, description: 5000, tag: 100, btnText: 150, btnLink: 2048, icon: 50 };

function validEvent(event) {
  if (!event || !Object.entries(fieldLimits).every(([key, limit]) =>
    typeof event[key] === 'string' && event[key].length <= limit)) return false;
  if (!event.id || !event.title.trim() || !URL.canParse(event.btnLink)) return false;
  const url = new URL(event.btnLink);
  return url.protocol === 'https:' && !url.username && !url.password &&
    Object.keys(event).every(key => Object.hasOwn(fieldLimits, key));
}

function digest(value) {
  return createHash('sha256').update(value).digest();
}

async function readEvents() {
  const { blobs } = await list({ prefix: BLOB_FILENAME });
  const blob = blobs.find(item => item.pathname === BLOB_FILENAME);
  if (!blob) return DEFAULT_EVENTS;
  const response = await fetch(blob.url + '?v=' + Date.now(), { cache: 'no-store' });
  if (!response.ok) throw new Error('Unable to read saved events');
  const events = await response.json();
  if (!Array.isArray(events)) throw new Error('Invalid saved events');
  return events;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // GET: Return all active events
  if (req.method === 'GET') {
    try {
      return res.status(200).json({ events: await readEvents() });
    } catch (err) {
      console.error('Error fetching events blob:', err);
      return res.status(200).json({ events: DEFAULT_EVENTS });
    }
  }

  // POST: Update, Add, or Delete events (Protected by password)
  if (req.method === 'POST') {
    try {
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
        return res.status(415).json({ error: 'Expected JSON.' });
      }
      const { password, action, event, eventId, events } = req.body || {};

      const secret = process.env.FISHRL_OWNER_PASSWORD;
      if (!secret || typeof password !== 'string' || !timingSafeEqual(digest(password), digest(secret))) {
        return res.status(401).json({ error: 'Incorrect password! Access denied.' });
      }

      if (action === 'verify') return res.status(200).json({ success: true });
      const currentEvents = await readEvents();
      let updatedEvents = [...currentEvents];

      if (action === 'set_all' && Array.isArray(events)) {
        updatedEvents = events;
      } else if (action === 'add' && event) {
        const newEvent = {
          id: 'event_' + randomUUID(),
          tag: event.tag || 'UPCOMING',
          title: event.title || 'New Tournament',
          description: event.description || '',
          btnText: event.btnText || 'Join Event',
          btnLink: event.btnLink || 'https://discord.gg/2Vaf8YgwUU',
          icon: event.icon || 'trophy'
        };
        updatedEvents.unshift(newEvent);
      } else if (action === 'edit' && event && event.id) {
        updatedEvents = updatedEvents.map(ev => ev.id === event.id ? { ...ev, ...event } : ev);
      } else if (action === 'delete' && eventId) {
        updatedEvents = updatedEvents.filter(ev => ev.id !== eventId);
      } else if (action === 'reset') {
        updatedEvents = [...DEFAULT_EVENTS];
      } else {
        return res.status(400).json({ error: 'Invalid action or missing parameters.' });
      }

      if (updatedEvents.length > 100 || !updatedEvents.every(validEvent) ||
          new Set(updatedEvents.map(item => item.id)).size !== updatedEvents.length) {
        return res.status(400).json({ error: 'Invalid event fields or link. Use an HTTPS link.' });
      }
      // Save updated list to Vercel Blob
      await put(BLOB_FILENAME, JSON.stringify(updatedEvents, null, 2), {
        access: 'public',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/json'
      });

      return res.status(200).json({ success: true, events: updatedEvents });
    } catch (err) {
      console.error('Error saving events:', err);
      return res.status(500).json({ error: 'Server error saving events.' });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
