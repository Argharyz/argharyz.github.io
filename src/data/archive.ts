export const navigation = [
  { name: 'Home', href: '/' },
  { name: 'Courses', href: '/courses/' },
  { name: 'Library', href: '/library/' },
  { name: 'Journal', href: '/journal/' },
  { name: 'About', href: '/about/' },
];

export const plates = [
  { id: 'ascent', name: 'The Celestial Stair' },
  { id: 'orbits', name: 'The Armillary Sphere' },
  { id: 'nocturne', name: 'The Reading Room' },
];

// Only original, public sample texts belong here. Never read a personal notes directory.
export const collections = [
  {
    slug: 'courses', title: 'Courses', plate: 'orbits',
    intro: 'Open study paths, arranged by subject. Each begins with a question.',
    entries: [
      { id: 'geometry', tag: 'Mathematics', title: 'The geometry of the sky',
        text: 'How can a flat chart show a curved sky? Try peeling an orange in one piece and pressing the peel flat. The gaps and folds show why a mapmaker must choose which distances, angles or areas to preserve.' },
      { id: 'perspective', tag: 'Art history', title: 'Perspective and architecture',
        text: 'How does a painter give a flat surface depth? Follow the edges of a staircase in a painting. Where parallel lines appear to meet, mark the vanishing point. Its height tells you where the painter placed your eyes.' },
    ],
  },
  {
    slug: 'library', title: 'Recent Discoveries', plate: 'nocturne',
    intro: 'A reading shelf of ideas, instruments and observations.',
    entries: [
      { id: 'sphere', tag: 'Astronomy', title: 'Reading an armillary sphere',
        text: 'An armillary sphere turns the invisible circles of the sky into physical rings. Find the celestial equator and the tilted ecliptic. Their two crossings mark the equinoxes, when the Sun passes from one celestial hemisphere to the other.' },
      { id: 'atmosphere', tag: 'Visual studies', title: 'Why distant mountains turn blue',
        text: 'Look from the nearest ridge to the farthest. Edges soften and shadows grow pale as more scattered light reaches you from the air between you and the mountain. Painters recreate that sense of distance by lowering contrast and cooling the colours of successive ridges.' },
    ],
  },
  {
    slug: 'journal', title: 'Academic Journal', plate: 'ascent',
    intro: 'Short essays on reading, observation and the practice of study.',
    entries: [
      { id: 'questions', tag: 'Essay 01', title: 'A question in the margin',
        text: 'A useful margin can hold a single question. Beside a passage on perspective, try writing “Where am I standing?” Return to it with a second painting. The same question now connects two images and gives the next page of notes a place to begin.' },
    ],
  },
];

export const index = [
  ...navigation,
  ...collections.flatMap(section => section.entries.map(item => ({
    name: item.title, href: '/' + section.slug + '/#' + item.id, tag: item.tag,
  }))),
];
