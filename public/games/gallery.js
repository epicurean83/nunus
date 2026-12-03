import { games } from './catalog.js';

const gallery = document.querySelector('#games');
const template = document.querySelector('#game-card');

for (const game of games) {
  const card = template.content.cloneNode(true);
  card.querySelector('a').href = '/games/' + game.id + '/';
  card.querySelector('img').src = '/games/' + game.id + '/cover.webp';
  card.querySelector('.genre').textContent = game.genre;
  card.querySelector('h2').textContent = game.title;
  card.querySelector('p').textContent = game.description;
  gallery.append(card);
}
