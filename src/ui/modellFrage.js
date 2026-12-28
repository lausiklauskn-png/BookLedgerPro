// src/ui/modellFrage.js — das Sprachmodell für einen Knopf, der nach Bedeutung sucht: liegt es auf dem Gerät, kommt es von dort; sonst wird vorher gefragt.
// Wer auf Tipp nach Bedeutung sucht, nimmt modellHolen(); wer nebenbei sucht, embedderWennDa() aus sbkim/embed.js. loadEmbedder nie unmittelbar.
import { t } from './i18n.js';
import { loadEmbedder, modellStand } from '../sbkim/embed.js';

/** @returns {Promise<{embedQuery:Function, embedPassage:Function}|null>} null = die Person wollte nicht laden; dann ist nichts geholt worden. */
export async function modellHolen(opts = {}) {
  if (window.__blpEmbedderStub) return window.__blpEmbedderStub;   // Probe-Haken
  const wo = await modellStand();
  if (wo !== 'da' && !window.confirm(t(wo === 'zu' ? 'modell.frageZu' : 'modell.frage'))) return null;
  return loadEmbedder({ ...opts, neu: wo === 'zu' });
}
