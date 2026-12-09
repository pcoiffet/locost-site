import { lireManifeste, json } from '../lib/stud.js';

export const onRequestGet = async ({ env }) => json(await lireManifeste(env));
