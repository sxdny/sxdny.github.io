import { getPrettyTag, getUglyTag } from "./tags";

export interface Post {
  frontmatter: {
    layout: string;
    title: string;
    description: string;
    date: string;
    tags: Array<String>;
  };
  [key: string]: any;
}

export function getPosts(): Array<Post> {
  return Object.values(
    import.meta.glob("/src/pages/posts/*.md", { eager: true }),
  );
}

export function getPostsWithTag(param_tag: string): Array<Post> {
  let posts = getPosts();
  let postsWithTag: Array<Post> = [];

  posts.map((post) => {
    post.frontmatter.tags.map((tag) => {
      if (getUglyTag(tag) == param_tag) {
        postsWithTag.push(post)
      }
    })
  });

  return postsWithTag
}

/**
 * Convierte una fecha ("2026-11-29" o ISO completa) en un array [año, mes, día].
 * Devuelve números; el mes va de 1 a 12.
 */
export function getDateArray(date: string): [number, number, number] {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return [year, month, day];
}

/** Atajo para usarlo directamente con un post. */
export function getPostDateArray(post: Post): [number, number, number] {
  return getDateArray(post.frontmatter.date);
}

/** "11-11-2026" (dd-mm-aaaa) -> timestamp */
export function parsePostDate(d: string): number {
  const [day, month, year] = d.split("-").map(Number);
  return new Date(year, month - 1, day).getTime();
}

/** Publicaciones ordenadas de la más reciente a la más antigua. */
export function getSortedPosts(): Array<Post> {
  return [...getPosts()].sort(
    (a, b) => parsePostDate(b.frontmatter.date) - parsePostDate(a.frontmatter.date),
  );
}
