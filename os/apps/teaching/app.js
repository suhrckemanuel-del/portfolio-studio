// Teaching: the trainings the owner has made, for anyone to look at and reuse. The items are the
// entries of content/projects.json with kind "training" (content/README.md). In the room this is the
// page on the laptop. A training with a licence says plainly how it may be reused.
import { collection } from '../../lib/collection.js';

export default collection({
  id: 'teaching',
  title: 'Teaching',
  icon: '<svg viewBox="0 0 24 24"><path d="M3.5 5.5h17v10h-17z"/><path class="a" d="M8 20h8M12 15.5V20"/></svg>',
  kind: 'training', field: 'training',
  lead: 'Trainings I have made and given, free to look at and to reuse.',
  all: 'All of the trainings',
  facts: t => [['Audience', t.audience], ['Length', t.length], ['Licence', t.licence]],
  note: t => (t.licence ? `Free to reuse and adapt under ${t.licence}, with credit.` : ''),
});
