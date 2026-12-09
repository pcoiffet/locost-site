import { servirObjet } from '../../lib/stud.js';

export const onRequestGet = ({ request, env, params }) =>
  servirObjet(request, env, 'pochettes/' + [].concat(params.chemin).join('/'));
