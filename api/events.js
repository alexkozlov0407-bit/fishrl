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
const OWNER_PASSWORD = 'Fish2026';

export default async function handler(req, res) {
  // CORS & caching headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Return all active events
  if (req.method === 'GET') {
    try {
      const { blobs } = await list({ prefix: BLOB_FILENAME });
      if (blobs.length > 0) {
        // Fetch the latest blob content
        const latestBlob = blobs[0];
        const response = await fetch(latestBlob.url, { cache: 'no-store' });
        if (response.ok) {
          const data = await response.json();
          return res.status(200).json({ events: data });
        }
      }
      return res.status(200).json({ events: DEFAULT_EVENTS });
    } catch (err) {
      console.error('Error fetching events blob:', err);
      return res.status(200).json({ events: DEFAULT_EVENTS });
    }
  }

  // POST: Update, Add, or Delete events (Protected by password)
  if (req.method === 'POST') {
    try {
      const { password, action, event, eventId, events } = req.body || {};

      if (password !== OWNER_PASSWORD) {
        return res.status(401).json({ error: 'Incorrect password! Access denied.' });
      }

      // Fetch current events
      let currentEvents = [...DEFAULT_EVENTS];
      try {
        const { blobs } = await list({ prefix: BLOB_FILENAME });
        if (blobs.length > 0) {
          const resp = await fetch(blobs[0].url, { cache: 'no-store' });
          if (resp.ok) {
            currentEvents = await resp.json();
          }
        }
      } catch (e) {
        console.warn('Could not read existing blob, using defaults:', e);
      }

      let updatedEvents = [...currentEvents];

      if (action === 'set_all' && Array.isArray(events)) {
        updatedEvents = events;
      } else if (action === 'add' && event) {
        const newEvent = {
          id: 'event_' + Date.now(),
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
      return res.status(500).json({ error: err.message || 'Server error saving events.' });
    }
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
