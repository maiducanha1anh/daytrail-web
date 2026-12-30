/** The dawn trail. The same drawing is in public/favicon.svg and the phone icons. */
export function Logo() {
  return <svg className="mark" viewBox="0 0 64 64" aria-hidden="true">
    <rect width="64" height="64" fill="#234438" />
    <circle cx="41" cy="22" r="8.5" fill="#f2b84b" />
    <Trail />
  </svg>
}

/** The hill and its path, which run to the edges of a 64 by 64 picture. */
export function Trail() {
  return <>
    <path d="M0 41C12 31 25 31 36 37s20 5 28-2v29H0z" fill="#6f9a5b" />
    <path d="M17 65c-1-11 26-11 25-19-.5-4-9-5-8.5-10l2.5 1c0 3 13.5 3.2 14 9.5C51 55 35 55 37 65z" fill="#fffaf0" />
  </>
}
