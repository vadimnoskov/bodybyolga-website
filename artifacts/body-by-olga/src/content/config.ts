import { defineCollection, z } from 'astro:content';

// Blog posts are Markdown files in src/content/blog. A post shows on the site when draft is false
// and its pubDate is today or earlier (posts dated in the future appear on that day's next build).
const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    category: z.enum(['Workouts', 'Nutrition', 'Mindset', 'Family', 'Homeschooling']),
    author: z.string().default('Olga Noskov'),
    image: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
