import { getCollection, type CollectionEntry } from 'astro:content';
import { tracks } from '@/data/site';

/** Every project in the order the card shows them: by track, then by the project's own order. */
export async function cardProjects(): Promise<CollectionEntry<'projects'>[]> {
  const rank = (p: CollectionEntry<'projects'>) => tracks.findIndex((t) => t.id === p.data.track);
  return (await getCollection('projects')).sort((a, b) => rank(a) - rank(b) || a.data.order - b.data.order);
}
