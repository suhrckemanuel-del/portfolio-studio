// Library: what the owner has read and learned from (books, courses, notes, models), listed by topic,
// and a reader for one item. The items are the entries of content/projects.json with kind "library"
// (content/README.md). In the room they stand as books in the bookcase. The list and the reader are
// the shared collection in os/lib/collection.js.
import { collection } from '../../lib/collection.js';

export default collection({
  id: 'library',
  title: 'Library',
  icon: '<svg viewBox="0 0 24 24"><path d="M5 4.5v15M9 4.5v15"/><path class="a" d="M13 5.2l4.2-1 3 14.6-4.2 1z"/></svg>',
  kind: 'library', field: 'library',
  lead: 'Books, courses, notes and models, sorted by topic.',
  all: 'All of the library',
});
