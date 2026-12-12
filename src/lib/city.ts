import { getCollection } from 'astro:content';
import { buildLayout, type CityLayout } from '../data/layout';

/** Build the city layout from content collections (server-side, at build time). */
export async function loadCity(): Promise<CityLayout> {
  const projects = await getCollection('projects');
  const jobs = await getCollection('jobs');
  const interests = await getCollection('interests');
  return buildLayout(
    projects.map((p) => ({
      id: p.id,
      title: p.data.title,
      tagline: p.data.tagline,
      district: p.data.district,
      order: p.data.order,
      draft: p.data.draft,
    })),
    jobs.map((j) => ({
      id: j.id,
      role: j.data.role,
      org: j.data.org,
      order: j.data.order,
      draft: j.data.draft,
    })),
    interests.map((i) => ({
      id: i.id,
      title: i.data.title,
      tagline: i.data.tagline,
      order: i.data.order,
      draft: i.data.draft,
    })),
  );
}
